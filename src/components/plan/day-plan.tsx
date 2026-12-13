"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  DndContext,
  DragOverlay,
  pointerWithin,
  useDraggable,
  useDroppable,
  type DragEndEvent,
  type DragMoveEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { AlertTriangle, CalendarPlus, ChevronDown, Clock, GripHorizontal, Inbox, MapPin } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { AUTO_SCROLL, haptic, useDndSensors } from "@/components/dnd/sensors";
import { EventChip, IcalTag } from "@/components/events/event-chip";
import { EventDialog } from "@/components/events/event-dialog";
import { CategoryDot } from "@/components/todo/category-dot";
import { TodoDialog } from "@/components/todo/todo-dialog";
import { useToday } from "@/hooks/use-today";
import { addDaysStr, fmtDay, fmtDuration, minToTime, nowMinutes, timeToMin } from "@/lib/date";
import {
  byImportance,
  scheduleTodo,
  updateTodo,
  useCategoryList,
  useEvents,
  useTodos,
  type CalendarEvent,
  type Category,
  type Todo,
} from "@/lib/data";
import { cn } from "@/lib/utils";
import { clamp, DAY_END, DAY_START, layoutBlocks, overlaps, SLOT_COUNT, SLOT_MIN, type Block, type PlacedBlock } from "./layout";

const SLOT_H = 44; // Pixel pro 30 Minuten
const PX_PER_MIN = SLOT_H / SLOT_MIN;
const RESIZE_STEP = 15;

type Preview = { id: string; start: number; dur: number } | null;

export function DayPlan() {
  const today = useToday();
  const [which, setWhich] = useState<"today" | "tomorrow">("tomorrow");
  const day = which === "today" ? today : addDaysStr(today, 1);

  const todos = useTodos();
  const events = useEvents();
  const categories = useCategoryList();
  const sensors = useDndSensors();
  const catById = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const byId = useMemo(() => new Map((todos ?? []).map((t) => [t.id, t])), [todos]);

  const [activeId, setActiveId] = useState<string | null>(null);
  const [preview, setPreview] = useState<Preview>(null);
  const [resizing, setResizing] = useState<{ id: string; dur: number } | null>(null);
  const [editing, setEditing] = useState<Todo | null>(null);
  const [eventDialog, setEventDialog] = useState<{ event?: CalendarEvent; start?: string } | null>(null);
  const [showMore, setShowMore] = useState(false);
  const lastDragEnd = useRef(0);
  const timelineRef = useRef<HTMLDivElement>(null);

  const dayEvents = useMemo(() => (events ?? []).filter((e) => e.date === day && !e.allDay), [events, day]);
  const allDayEvents = useMemo(() => (events ?? []).filter((e) => e.date === day && e.allDay), [events, day]);
  const scheduled = useMemo(
    () => (todos ?? []).filter((t) => t.plannedDate === day && t.scheduledTime && t.status !== "done"),
    [todos, day],
  );
  const doneScheduled = useMemo(
    () => (todos ?? []).filter((t) => t.plannedDate === day && t.scheduledTime && t.status === "done"),
    [todos, day],
  );
  const plannedNoTime = useMemo(
    () => (todos ?? []).filter((t) => t.plannedDate === day && !t.scheduledTime && t.status !== "done").sort(byImportance),
    [todos, day],
  );
  const moreTodos = useMemo(
    () =>
      (todos ?? [])
        .filter((t) => !t.plannedDate && (t.status === "week" || t.status === "backlog"))
        .sort((a, b) => (a.status === b.status ? byImportance(a, b) : a.status === "week" ? -1 : 1)),
    [todos],
  );

  const blocks: Block[] = useMemo(() => {
    const list: Block[] = dayEvents.map((e) => ({
      key: `event:${e.id}`,
      kind: "event",
      id: e.id,
      title: e.title,
      start: timeToMin(e.start),
      end: timeToMin(e.end),
    }));
    for (const t of [...scheduled, ...doneScheduled]) {
      const start = timeToMin(t.scheduledTime!);
      const dur = resizing?.id === t.id ? resizing.dur : t.durationMin;
      list.push({ key: `todo:${t.id}`, kind: "todo", id: t.id, title: t.title, start, end: start + dur });
    }
    return list;
  }, [dayEvents, scheduled, doneScheduled, resizing]);

  const placed = useMemo(() => layoutBlocks(blocks), [blocks]);
  const conflictCount = useMemo(() => {
    let n = 0;
    for (let i = 0; i < blocks.length; i++)
      for (let j = i + 1; j < blocks.length; j++) if (overlaps(blocks[i], blocks[j])) n++;
    return n;
  }, [blocks]);

  const eventMin = dayEvents.reduce((s, e) => s + timeToMin(e.end) - timeToMin(e.start), 0);
  const todoMin = scheduled.reduce((s, t) => s + t.durationMin, 0);
  const freeMin = Math.max(0, DAY_END - DAY_START - eventMin - todoMin);

  // Beim Öffnen zur Uhrzeit bzw. 08:00 scrollen
  useEffect(() => {
    const target = which === "today" ? Math.max(DAY_START, nowMinutes() - 60) : 8 * 60;
    const el = timelineRef.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY + (target - DAY_START) * PX_PER_MIN - 140;
    window.scrollTo({ top: Math.max(0, top), behavior: "auto" });
  }, [which, todos === undefined]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- Drag & Drop ----
  function targetFor(e: DragMoveEvent | DragEndEvent): Preview | "tray" {
    const raw = String(e.active.id);
    const [kind, id] = raw.split(":") as ["tray" | "block", string];
    const todo = byId.get(id);
    if (!todo) return null;
    const dur = todo.durationMin;
    const overId = e.over ? String(e.over.id) : null;
    if (overId === "tray") return "tray";
    if (kind === "block" && todo.scheduledTime) {
      const orig = timeToMin(todo.scheduledTime);
      const moved = orig + Math.round(e.delta.y / PX_PER_MIN / SLOT_MIN) * SLOT_MIN;
      return { id, start: clamp(moved, DAY_START, DAY_END - Math.min(dur, DAY_END - DAY_START)), dur };
    }
    if (overId?.startsWith("slot:")) {
      const start = Number(overId.slice(5));
      return { id, start: clamp(start, DAY_START, Math.max(DAY_START, DAY_END - dur)), dur };
    }
    return null;
  }

  function onDragStart(e: DragStartEvent) {
    setActiveId(String(e.active.id));
    haptic();
  }

  function onDragMove(e: DragMoveEvent) {
    const t = targetFor(e);
    setPreview(t === "tray" ? null : t);
  }

  function onDragEnd(e: DragEndEvent) {
    const t = targetFor(e);
    const id = String(e.active.id).split(":")[1];
    setActiveId(null);
    setPreview(null);
    lastDragEnd.current = Date.now();
    if (t === "tray") {
      if (byId.get(id)?.scheduledTime) void scheduleTodo(id, day, null);
      return;
    }
    if (!t) return;
    const todo = byId.get(id);
    const newTime = minToTime(t.start);
    if (todo && (todo.scheduledTime !== newTime || todo.plannedDate !== day)) void scheduleTodo(id, day, newTime);
  }

  const previewConflict =
    preview && blocks.some((b) => !(b.kind === "todo" && b.id === preview.id) && overlaps(b, { start: preview.start, end: preview.start + preview.dur }));

  const activeTodo = activeId ? byId.get(activeId.split(":")[1]) : undefined;
  const nowMin = which === "today" ? nowMinutes() : -1;

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title={which === "today" ? "Tagesplan heute" : "Tagesplan morgen"}
        subtitle={fmtDay(day, "EEEE, d. MMMM")}
        actions={
          <Button size="sm" className="hidden md:inline-flex" onClick={() => setEventDialog({})}>
            <CalendarPlus /> Termin
          </Button>
        }
      />

      <div className="flex flex-wrap items-center gap-2 px-4 md:px-8">
        <Segmented
          value={which}
          onChange={setWhich}
          options={[
            { value: "today", label: "Heute" },
            { value: "tomorrow", label: "Morgen" },
          ]}
        />
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span>Termine {fmtDuration(eventMin)}</span>
          <span>To-dos {fmtDuration(todoMin)}</span>
          <span>Frei {fmtDuration(freeMin)}</span>
        </div>
      </div>

      {allDayEvents.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2 px-4 md:px-8" data-testid="allday-events">
          {allDayEvents.map((e) => (
            <EventChip key={e.id} event={e} onClick={() => setEventDialog({ event: e })} className="w-auto max-w-full" />
          ))}
        </div>
      )}

      {conflictCount > 0 && (
        <div
          role="alert"
          data-testid="conflict-banner"
          className="mx-4 mt-3 flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive md:mx-8"
        >
          <AlertTriangle className="size-4 shrink-0" />
          {conflictCount === 1 ? "1 Überschneidung" : `${conflictCount} Überschneidungen`} – rot markiert
        </div>
      )}

      <DndContext
        sensors={sensors}
        autoScroll={AUTO_SCROLL}
        collisionDetection={pointerWithin}
        onDragStart={onDragStart}
        onDragMove={onDragMove}
        onDragEnd={onDragEnd}
        onDragCancel={() => {
          setActiveId(null);
          setPreview(null);
        }}
      >
        <div className="mt-3 flex flex-col gap-4 pb-8 md:flex-row-reverse md:px-8">
          <Tray
            planned={plannedNoTime}
            more={moreTodos}
            showMore={showMore}
            setShowMore={setShowMore}
            catById={catById}
            activeId={activeId}
            dayLabel={which === "today" ? "heute" : "morgen"}
          />

          {/* Zeitleiste */}
          <div ref={timelineRef} className="relative flex-1 px-4 md:px-0" data-testid="timeline">
            <div className="relative ml-12 rounded-xl border bg-card" style={{ height: SLOT_COUNT * SLOT_H }}>
              {Array.from({ length: SLOT_COUNT }, (_, i) => {
                const start = DAY_START + i * SLOT_MIN;
                return (
                  <Slot
                    key={start}
                    start={start}
                    index={i}
                    onClick={() => {
                      if (Date.now() - lastDragEnd.current > 300) setEventDialog({ start: minToTime(start) });
                    }}
                  />
                );
              })}

              {/* Stundenbeschriftung */}
              {Array.from({ length: SLOT_COUNT / 2 + 1 }, (_, h) => (
                <div
                  key={h}
                  className="pointer-events-none absolute -left-12 w-10 -translate-y-1/2 text-right text-[11px] text-muted-foreground tabular-nums"
                  style={{ top: h * 2 * SLOT_H }}
                >
                  {minToTime(DAY_START + h * 60)}
                </div>
              ))}

              {/* Vorschau beim Ziehen */}
              {preview && (
                <div
                  data-testid="drop-preview"
                  className={cn(
                    "pointer-events-none absolute inset-x-1 z-10 rounded-lg border-2 border-dashed transition-[top] duration-75",
                    previewConflict ? "border-destructive bg-destructive/10" : "border-success bg-success/10",
                  )}
                  style={{ top: (preview.start - DAY_START) * PX_PER_MIN, height: Math.max(preview.dur * PX_PER_MIN, 18) }}
                >
                  <span
                    className={cn(
                      "absolute top-1 right-2 text-[11px] font-semibold tabular-nums",
                      previewConflict ? "text-destructive" : "text-success",
                    )}
                  >
                    {minToTime(preview.start)}–{minToTime(preview.start + preview.dur)}
                  </span>
                </div>
              )}

              {/* Aktuelle Uhrzeit */}
              {nowMin >= DAY_START && nowMin <= DAY_END && (
                <div
                  className="pointer-events-none absolute inset-x-0 z-20 h-0.5 bg-destructive"
                  style={{ top: (nowMin - DAY_START) * PX_PER_MIN }}
                >
                  <span className="absolute -top-1 -left-1 size-2.5 rounded-full bg-destructive" />
                </div>
              )}

              {placed.map((b) =>
                b.kind === "event" ? (
                  <EventBlock
                    key={b.key}
                    block={b}
                    event={dayEvents.find((e) => e.id === b.id)!}
                    onOpen={(ev) => setEventDialog({ event: ev })}
                  />
                ) : (
                  <TodoBlock
                    key={b.key}
                    block={b}
                    todo={byId.get(b.id)!}
                    category={catById.get(byId.get(b.id)?.categoryId ?? "")}
                    dragging={activeId === `block:${b.id}`}
                    onOpen={(t) => {
                      if (Date.now() - lastDragEnd.current > 300) setEditing(t);
                    }}
                    onResize={(dur) => setResizing({ id: b.id, dur })}
                    onResizeEnd={(dur) => {
                      setResizing(null);
                      lastDragEnd.current = Date.now();
                      void updateTodo(b.id, { durationMin: dur });
                    }}
                  />
                ),
              )}
            </div>
          </div>
        </div>

        <DragOverlay dropAnimation={null}>
          {activeTodo && activeId?.startsWith("tray:") ? (
            <TrayCard todo={activeTodo} category={catById.get(activeTodo.categoryId ?? "")} overlay />
          ) : null}
        </DragOverlay>
      </DndContext>

      <Button
        size="icon"
        className="fixed right-4 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-30 size-14 rounded-full shadow-lg md:hidden"
        onClick={() => setEventDialog({})}
        aria-label="Neuer Termin"
      >
        <CalendarPlus className="size-6" />
      </Button>

      {editing && <TodoDialog key={editing.id} open onOpenChange={(o) => !o && setEditing(null)} todo={editing} />}
      {eventDialog && (
        <EventDialog
          key={eventDialog.event?.id ?? `new-${eventDialog.start}`}
          open
          onOpenChange={(o) => !o && setEventDialog(null)}
          event={eventDialog.event}
          defaultDate={day}
          defaultStart={eventDialog.start ?? "09:00"}
        />
      )}
    </div>
  );
}

function Slot({ start, index, onClick }: { start: number; index: number; onClick: () => void }) {
  const { setNodeRef, isOver } = useDroppable({ id: `slot:${start}` });
  return (
    <div
      ref={setNodeRef}
      onClick={onClick}
      data-testid={`slot-${minToTime(start)}`}
      className={cn(
        "absolute inset-x-0 transition-colors",
        index > 0 && (index % 2 === 0 ? "border-t" : "border-t border-dashed border-border/60"),
        isOver && "bg-primary/5",
      )}
      style={{ top: index * SLOT_H, height: SLOT_H }}
    />
  );
}

function blockStyle(b: PlacedBlock): React.CSSProperties {
  const gap = 4;
  return {
    top: (b.start - DAY_START) * PX_PER_MIN + 1,
    height: Math.max((b.end - b.start) * PX_PER_MIN - 2, 20),
    left: `calc(${(b.lane / b.lanes) * 100}% + ${gap}px)`,
    width: `calc(${100 / b.lanes}% - ${gap * 1.5}px)`,
  };
}

function EventBlock({ block, event, onOpen }: { block: PlacedBlock; event: CalendarEvent; onOpen: (e: CalendarEvent) => void }) {
  const short = block.end - block.start <= 30;
  return (
    <button
      type="button"
      onClick={() => onOpen(event)}
      data-testid="plan-event"
      data-overlap={block.overlaps || undefined}
      className={cn(
        "absolute z-[5] flex flex-col justify-start overflow-hidden rounded-lg border-l-[3px] px-2 py-1 text-left",
        event.external ? "border-ical bg-ical/15 text-ical" : "border-event bg-event/15 text-event",
        block.overlaps && "border-destructive bg-[repeating-linear-gradient(135deg,transparent,transparent_6px,color-mix(in_oklch,var(--destructive)_14%,transparent)_6px,color-mix(in_oklch,var(--destructive)_14%,transparent)_12px)] text-destructive ring-2 ring-destructive",
      )}
      style={blockStyle(block)}
    >
      <div className={cn("flex gap-1.5", short ? "items-center" : "flex-col")}>
        <span className="flex items-center gap-1 text-[11px] font-medium tabular-nums">
          {event.start}–{event.end}
          {event.external && <IcalTag className="ml-0.5" />}
        </span>
        <span className="truncate text-xs font-semibold text-foreground">{event.title}</span>
      </div>
      {!short && event.location && (
        <div className="mt-0.5 flex items-center gap-1 truncate text-[11px] text-muted-foreground">
          <MapPin className="size-3" />
          {event.location}
        </div>
      )}
    </button>
  );
}

function TodoBlock({
  block,
  todo,
  category,
  dragging,
  onOpen,
  onResize,
  onResizeEnd,
}: {
  block: PlacedBlock;
  todo: Todo;
  category?: Category;
  dragging: boolean;
  onOpen: (t: Todo) => void;
  onResize: (dur: number) => void;
  onResizeEnd: (dur: number) => void;
}) {
  const { attributes, listeners, setNodeRef, transform } = useDraggable({ id: `block:${todo.id}` });
  const resize = useRef<{ y: number; dur: number; current: number } | null>(null);
  const dur = block.end - block.start;
  const short = dur <= 30;
  const done = todo.status === "done";
  const maxDur = DAY_END - block.start;

  function onPointerDown(e: React.PointerEvent) {
    e.stopPropagation();
    e.preventDefault();
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    resize.current = { y: e.clientY, dur: todo.durationMin, current: todo.durationMin };
  }
  function onPointerMove(e: React.PointerEvent) {
    const r = resize.current;
    if (!r) return;
    const raw = r.dur + (e.clientY - r.y) / PX_PER_MIN;
    const next = clamp(Math.round(raw / RESIZE_STEP) * RESIZE_STEP, RESIZE_STEP, maxDur);
    if (next !== r.current) {
      r.current = next;
      onResize(next);
    }
  }
  function onPointerUp() {
    const r = resize.current;
    if (!r) return;
    resize.current = null;
    if (r.current !== r.dur) onResizeEnd(r.current);
    else onResize(r.dur);
  }

  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      data-testid="plan-todo"
      data-todo-id={todo.id}
      data-overlap={block.overlaps || undefined}
      onClick={() => onOpen(todo)}
      className={cn(
        "absolute z-[6] cursor-grab touch-manipulation overflow-hidden rounded-lg border bg-card text-left shadow-sm outline-none select-none [-webkit-touch-callout:none]",
        dragging && "z-30 cursor-grabbing opacity-90 shadow-xl ring-2 ring-primary",
        block.overlaps && "border-destructive bg-[repeating-linear-gradient(135deg,var(--card),var(--card)_6px,color-mix(in_oklch,var(--destructive)_12%,var(--card))_6px,color-mix(in_oklch,var(--destructive)_12%,var(--card))_12px)] ring-2 ring-destructive",
        done && "opacity-60",
      )}
      style={{
        ...blockStyle(block),
        transform: transform ? `translate3d(${transform.x}px, ${transform.y}px, 0)` : undefined,
      }}
    >
      <span className="absolute inset-y-0 left-0 w-1" style={{ backgroundColor: category?.color ?? "var(--primary)" }} />
      <div className={cn("flex gap-1.5 py-1 pr-2 pl-3", short ? "items-center" : "flex-col")}>
        <span className={cn("truncate text-xs font-semibold", done && "line-through")}>{todo.title}</span>
        <span className={cn("text-[11px] text-muted-foreground tabular-nums", block.overlaps && "text-destructive")}>
          {minToTime(block.start)}–{minToTime(block.end)}
          {!short && ` · ${fmtDuration(dur)}`}
        </span>
      </div>
      {/* Griff zum Ändern der Länge */}
      <div
        role="slider"
        aria-label="Dauer ändern"
        aria-valuenow={dur}
        aria-valuemin={RESIZE_STEP}
        aria-valuemax={maxDur}
        tabIndex={-1}
        data-testid="resize-handle"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onMouseDown={(e) => e.stopPropagation()}
        onTouchStart={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        className="absolute inset-x-0 bottom-0 flex h-3.5 cursor-ns-resize touch-none items-end justify-center pb-px"
      >
        <GripHorizontal className="size-3.5 text-muted-foreground/70" />
      </div>
    </div>
  );
}

function TrayCard({ todo, category, overlay, dragging }: { todo: Todo; category?: Category; overlay?: boolean; dragging?: boolean }) {
  return (
    <div
      className={cn(
        "flex w-52 shrink-0 items-center gap-2 rounded-xl border bg-card px-3 py-2.5 shadow-xs select-none [-webkit-touch-callout:none] md:w-full",
        overlay && "cursor-grabbing shadow-xl ring-2 ring-primary/40",
        dragging && "opacity-40",
      )}
    >
      <CategoryDot color={category?.color} />
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-medium">{todo.title}</div>
        <div className="flex items-center gap-1 text-xs text-muted-foreground">
          <Clock className="size-3" /> {fmtDuration(todo.durationMin)}
        </div>
      </div>
    </div>
  );
}

function DraggableTrayCard({ todo, category, activeId }: { todo: Todo; category?: Category; activeId: string | null }) {
  const { attributes, listeners, setNodeRef } = useDraggable({ id: `tray:${todo.id}` });
  return (
    <div ref={setNodeRef} {...attributes} {...listeners} data-testid="tray-todo" data-todo-id={todo.id} className="touch-manipulation outline-none">
      <TrayCard todo={todo} category={category} dragging={activeId === `tray:${todo.id}`} />
    </div>
  );
}

function Tray({
  planned,
  more,
  showMore,
  setShowMore,
  catById,
  activeId,
  dayLabel,
}: {
  planned: Todo[];
  more: Todo[];
  showMore: boolean;
  setShowMore: (v: boolean) => void;
  catById: Map<string, Category>;
  activeId: string | null;
  dayLabel: string;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: "tray" });
  return (
    <aside
      ref={setNodeRef}
      data-testid="plan-tray"
      className={cn(
        "sticky top-[env(safe-area-inset-top)] z-20 border-b bg-background/95 py-2 backdrop-blur transition-colors md:top-4 md:w-72 md:shrink-0 md:self-start md:rounded-2xl md:border md:bg-muted/50 md:p-3",
        isOver && "bg-primary/10 md:border-primary",
      )}
    >
      <div className="flex items-center gap-2 px-4 pb-2 md:px-1">
        <Inbox className="size-4 text-muted-foreground" />
        <h2 className="text-sm font-semibold">Noch ohne Uhrzeit</h2>
        <span className="text-sm text-muted-foreground tabular-nums">{planned.length}</span>
        <span className="ml-auto text-[11px] text-muted-foreground md:hidden">halten & in die Zeitleiste ziehen</span>
      </div>
      <div data-no-autoscroll className="no-scrollbar flex gap-2 overflow-x-auto px-4 md:flex-col md:overflow-visible md:px-0">
        {planned.map((t) => (
          <DraggableTrayCard key={t.id} todo={t} category={catById.get(t.categoryId ?? "")} activeId={activeId} />
        ))}
        {planned.length === 0 && (
          <p className="px-1 py-2 text-xs text-muted-foreground">Keine offenen To-dos für {dayLabel} ohne Uhrzeit.</p>
        )}
        {showMore &&
          more.map((t) => (
            <DraggableTrayCard key={t.id} todo={t} category={catById.get(t.categoryId ?? "")} activeId={activeId} />
          ))}
      </div>
      {more.length > 0 && (
        <button
          type="button"
          onClick={() => setShowMore(!showMore)}
          className="mt-1 flex h-8 items-center gap-1 px-4 text-xs font-medium text-muted-foreground md:px-1"
        >
          <ChevronDown className={cn("size-4 transition-transform", !showMore && "-rotate-90")} />
          {showMore ? "Weitere ausblenden" : `Weitere To-dos ohne Tag (${more.length})`}
        </button>
      )}
    </aside>
  );
}
