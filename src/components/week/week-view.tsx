"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  DndContext,
  DragOverlay,
  pointerWithin,
  rectIntersection,
  useDraggable,
  useDroppable,
  type CollisionDetection,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { CalendarPlus, ChevronDown, ChevronLeft, ChevronRight, Inbox } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { takeWeekGoto, WEEK_GOTO_EVENT } from "@/components/search/command-palette";
import { Button } from "@/components/ui/button";
import { AUTO_SCROLL, haptic, useDndSensors } from "@/components/dnd/sensors";
import { EventChip } from "@/components/events/event-chip";
import { EventDialog } from "@/components/events/event-dialog";
import { TodoCard } from "@/components/todo/todo-card";
import { TodoDialog } from "@/components/todo/todo-dialog";
import { useToday } from "@/hooks/use-today";
import { addDaysStr, fmtDay, fmtDuration, isValidDay, weekDays } from "@/lib/date";
import {
  byImportance,
  planTodo,
  useCategoryList,
  useEvents,
  useTodos,
  type CalendarEvent,
  type Category,
  type Todo,
} from "@/lib/data";
import { cn } from "@/lib/utils";
import { toggleDone } from "@/components/todo/complete";

/** Tages-Tabs (Handy) haben Vorrang, dann was unter dem Finger liegt. */
const collision: CollisionDetection = (args) => {
  const hits = pointerWithin(args);
  if (hits.length) {
    const chip = hits.find((h) => String(h.id).startsWith("chip:"));
    return [chip ?? hits[0]];
  }
  return rectIntersection(args);
};

export function WeekView() {
  const today = useToday();
  const todos = useTodos();
  const events = useEvents();
  const categories = useCategoryList();
  const sensors = useDndSensors();

  // ?tag=JJJJ-MM-TT (z. B. aus der Suche) springt direkt zu diesem Tag
  const [anchor, setAnchor] = useState(() => {
    const d = takeWeekGoto() ?? new URLSearchParams(window.location.search).get("tag");
    return isValidDay(d) ? d : today;
  });
  const days = useMemo(() => weekDays(anchor), [anchor]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [editing, setEditing] = useState<Todo | null>(null);
  const [eventDialog, setEventDialog] = useState<{ event?: CalendarEvent; date: string } | null>(null);
  const [selectedDay, setSelectedDay] = useState(anchor);
  useEffect(() => {
    const go = (e: Event) => {
      const d = (e as CustomEvent<string>).detail;
      if (!isValidDay(d)) return;
      takeWeekGoto();
      setAnchor(d);
      setSelectedDay(d);
    };
    window.addEventListener(WEEK_GOTO_EVENT, go);
    return () => window.removeEventListener(WEEK_GOTO_EVENT, go);
  }, []);
  const [showBacklog, setShowBacklog] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);

  const catById = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const byId = useMemo(() => new Map((todos ?? []).map((t) => [t.id, t])), [todos]);

  const todosByDay = useMemo(() => {
    const m = new Map<string, Todo[]>();
    for (const t of todos ?? []) {
      if (!t.plannedDate) continue;
      if (!m.has(t.plannedDate)) m.set(t.plannedDate, []);
      m.get(t.plannedDate)!.push(t);
    }
    for (const list of m.values())
      list.sort((a, b) => {
        if (a.status === "done" && b.status !== "done") return 1;
        if (b.status === "done" && a.status !== "done") return -1;
        if (a.scheduledTime && b.scheduledTime) return a.scheduledTime < b.scheduledTime ? -1 : 1;
        if (a.scheduledTime) return -1;
        if (b.scheduledTime) return 1;
        return byImportance(a, b);
      });
    return m;
  }, [todos]);

  const eventsByDay = useMemo(() => {
    const m = new Map<string, CalendarEvent[]>();
    for (const e of events ?? []) {
      if (!m.has(e.date)) m.set(e.date, []);
      m.get(e.date)!.push(e);
    }
    return m;
  }, [events]);

  const unplanned = useMemo(
    () => (todos ?? []).filter((t) => !t.plannedDate && t.status === "week").sort(byImportance),
    [todos],
  );
  const backlog = useMemo(
    () => (todos ?? []).filter((t) => !t.plannedDate && t.status === "backlog").sort(byImportance),
    [todos],
  );

  // Am Handy zum ausgewählten Tag wischen
  function scrollToDay(day: string, smooth = true) {
    setSelectedDay(day);
    const el = scroller.current?.querySelector<HTMLElement>(`[data-day="${day}"]`);
    if (el && scroller.current) {
      scroller.current.scrollTo({ left: el.offsetLeft - scroller.current.offsetLeft, behavior: smooth ? "smooth" : "auto" });
    }
  }

  useEffect(() => {
    // beim Wochenwechsel: heute bzw. Montag zeigen
    const target = days.includes(today) ? today : days[0];
    const id = requestAnimationFrame(() => scrollToDay(target, false));
    return () => cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [days[0]]);

  function onScroll() {
    const el = scroller.current;
    if (!el || window.matchMedia("(min-width: 768px)").matches) return;
    const i = Math.round(el.scrollLeft / Math.max(1, el.clientWidth));
    const d = days[Math.min(6, Math.max(0, i))];
    if (d !== selectedDay) setSelectedDay(d);
  }

  function onDragStart(e: DragStartEvent) {
    setActiveId(String(e.active.id).replace("todo:", ""));
    haptic();
  }

  function onDragEnd({ active, over }: DragEndEvent) {
    setActiveId(null);
    if (!over) return;
    const id = String(active.id).replace("todo:", "");
    const t = byId.get(id);
    const target = String(over.id);
    if (target === "tray") {
      if (t?.plannedDate) void planTodo(id, null);
      return;
    }
    const day = target.replace(/^(day|chip):/, "");
    if (t && t.plannedDate !== day) void planTodo(id, day);
  }

  const active = activeId ? byId.get(activeId) : undefined;
  const isCurrentWeek = days.includes(today);

  return (
    <div className="mx-auto max-w-[1600px]">
      <PageHeader
        title="Woche"
        subtitle={`KW ${fmtDay(days[0], "I")} · ${fmtDay(days[0], "d.M.")}–${fmtDay(days[6], "d.M.yyyy")}`}
        actions={
          <div className="flex items-center gap-1">
            <Button variant="outline" size="icon-sm" onClick={() => setAnchor(addDaysStr(days[0], -7))} aria-label="Vorige Woche">
              <ChevronLeft />
            </Button>
            {!isCurrentWeek && (
              <Button variant="outline" size="sm" onClick={() => setAnchor(today)}>
                Heute
              </Button>
            )}
            <Button variant="outline" size="icon-sm" onClick={() => setAnchor(addDaysStr(days[0], 7))} aria-label="Nächste Woche">
              <ChevronRight />
            </Button>
            <Button
              size="sm"
              className="ml-1 hidden md:inline-flex"
              onClick={() => setEventDialog({ date: days.includes(today) ? today : days[0] })}
            >
              <CalendarPlus /> Termin
            </Button>
          </div>
        }
      />

      <DndContext
        sensors={sensors}
        autoScroll={AUTO_SCROLL}
        collisionDetection={collision}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
        onDragCancel={() => setActiveId(null)}
      >
        {/* Tages-Tabs (Handy) */}
        <div className="sticky top-[env(safe-area-inset-top)] z-20 bg-background/90 px-3 py-2 backdrop-blur md:hidden">
          <div className="grid grid-cols-7 gap-1">
            {days.map((d) => (
              <DayChip
                key={d}
                day={d}
                today={today}
                selected={d === selectedDay}
                dragging={!!activeId}
                count={(todosByDay.get(d)?.filter((t) => t.status !== "done").length ?? 0) + (eventsByDay.get(d)?.length ?? 0)}
                onClick={() => scrollToDay(d)}
              />
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-4 pb-6 2xl:flex-row 2xl:px-8">
          <div
            ref={scroller}
            onScroll={onScroll}
            className="no-scrollbar flex flex-1 snap-x snap-mandatory overflow-x-auto md:grid md:snap-none md:grid-cols-7 md:gap-2 md:overflow-visible md:px-8 2xl:px-0"
          >
            {days.map((d) => (
              <DayColumn
                key={d}
                day={d}
                today={today}
                todos={todosByDay.get(d) ?? []}
                events={eventsByDay.get(d) ?? []}
                catById={catById}
                activeId={activeId}
                onOpenTodo={setEditing}
                onOpenEvent={(ev) => setEventDialog({ event: ev, date: ev.date })}
                onAddEvent={() => setEventDialog({ date: d })}
              />
            ))}
          </div>

          <Tray
            unplanned={unplanned}
            backlog={backlog}
            showBacklog={showBacklog}
            setShowBacklog={setShowBacklog}
            catById={catById}
            today={today}
            activeId={activeId}
            onOpen={setEditing}
          />
        </div>

        <DragOverlay dropAnimation={{ duration: 160, easing: "ease-out" }}>
          {active ? (
            <TodoCard
              todo={active}
              category={catById.get(active.categoryId ?? "")}
              today={today}
              overlay
              compact
              className="w-56"
            />
          ) : null}
        </DragOverlay>
      </DndContext>

      <Button
        size="icon"
        className="fixed right-4 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-30 size-14 rounded-full shadow-lg md:hidden"
        onClick={() => setEventDialog({ date: selectedDay })}
        aria-label="Neuer Termin"
      >
        <CalendarPlus className="size-6" />
      </Button>

      {editing && <TodoDialog key={editing.id} open onOpenChange={(o) => !o && setEditing(null)} todo={editing} />}
      {eventDialog && (
        <EventDialog
          key={eventDialog.event?.id ?? `new-${eventDialog.date}`}
          open
          onOpenChange={(o) => !o && setEventDialog(null)}
          event={eventDialog.event}
          defaultDate={eventDialog.date}
        />
      )}
    </div>
  );
}

function DayChip({
  day,
  today,
  selected,
  dragging,
  count,
  onClick,
}: {
  day: string;
  today: string;
  selected: boolean;
  dragging: boolean;
  count: number;
  onClick: () => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `chip:${day}` });
  const isToday = day === today;
  return (
    <button
      ref={setNodeRef}
      type="button"
      onClick={onClick}
      data-testid={`chip-${day}`}
      className={cn(
        "relative flex h-14 flex-col items-center justify-center rounded-xl border border-transparent text-muted-foreground transition-all",
        selected && "border-border bg-card text-foreground shadow-xs",
        dragging && "border-dashed border-border",
        isOver && "scale-105 border-primary bg-primary text-primary-foreground",
      )}
    >
      <span className="text-[11px] font-medium uppercase">{fmtDay(day, "EEEEEE")}</span>
      <span
        className={cn(
          "grid size-7 place-items-center rounded-full text-sm font-semibold tabular-nums",
          isToday && !isOver && "bg-primary text-primary-foreground",
        )}
      >
        {fmtDay(day, "d")}
      </span>
      {count > 0 && !isOver && <span className="absolute top-1.5 right-1.5 size-1.5 rounded-full bg-primary/60" />}
    </button>
  );
}

function DayColumn({
  day,
  today,
  todos,
  events,
  catById,
  activeId,
  onOpenTodo,
  onOpenEvent,
  onAddEvent,
}: {
  day: string;
  today: string;
  todos: Todo[];
  events: CalendarEvent[];
  catById: Map<string, Category>;
  activeId: string | null;
  onOpenTodo: (t: Todo) => void;
  onOpenEvent: (e: CalendarEvent) => void;
  onAddEvent: () => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `day:${day}` });
  const isToday = day === today;
  const past = day < today;
  const planned = todos.filter((t) => t.status !== "done").reduce((s, t) => s + t.durationMin, 0);

  return (
    <section
      ref={setNodeRef}
      data-day={day}
      data-testid={`day-${day}`}
      className={cn(
        "flex w-full shrink-0 snap-center flex-col gap-2 px-4 transition-colors md:w-auto md:min-w-0 md:rounded-2xl md:border md:bg-card/60 md:p-2",
        isToday && "md:border-primary/40 md:bg-primary/[0.04]",
        past && "md:opacity-70",
        isOver && "bg-primary/5 md:border-primary md:bg-primary/10",
      )}
    >
      <header className="flex items-start justify-between gap-1 px-1 pt-1">
        <div className="min-w-0">
          <div className={cn("truncate text-sm font-semibold", isToday && "text-primary")}>
            {fmtDay(day, "EEEE")}
            <span className="ml-1.5 font-normal text-muted-foreground md:hidden">{fmtDay(day, "d. MMMM")}</span>
          </div>
          <div className="truncate text-[11px] text-muted-foreground">
            <span className="max-md:hidden">{fmtDay(day, "d.M.")}</span>
            {planned > 0 && <span className="md:before:content-['_·_']">{fmtDuration(planned)} geplant</span>}
          </div>
        </div>
        <Button variant="ghost" size="icon-sm" className="-mr-1 shrink-0" onClick={onAddEvent} aria-label={`Termin am ${fmtDay(day, "EEEE")} anlegen`}>
          <CalendarPlus />
        </Button>
      </header>

      <div className="flex flex-col gap-1.5">
        {events.map((e) => (
          <EventChip key={e.id} event={e} onClick={() => onOpenEvent(e)} past={past} />
        ))}
      </div>

      <div className="flex min-h-24 flex-1 flex-col gap-1.5">
        {todos.map((t) => (
          <DraggableTodo
            key={t.id}
            todo={t}
            category={catById.get(t.categoryId ?? "")}
            today={today}
            isActive={activeId === t.id}
            onOpen={() => onOpenTodo(t)}
          />
        ))}
        {todos.length === 0 && events.length === 0 && (
          <div
            className={cn(
              "grid flex-1 place-items-center rounded-xl border border-dashed p-4 text-center text-xs text-muted-foreground",
              isOver && "border-primary text-primary",
            )}
          >
            Frei – To-dos hierher ziehen
          </div>
        )}
      </div>
    </section>
  );
}

function DraggableTodo({
  todo,
  category,
  today,
  isActive,
  onOpen,
  showMeta = false,
}: {
  todo: Todo;
  category?: Category;
  today: string;
  isActive: boolean;
  onOpen: () => void;
  showMeta?: boolean;
}) {
  const { attributes, listeners, setNodeRef } = useDraggable({ id: `todo:${todo.id}` });
  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      data-testid="week-todo"
      data-todo-id={todo.id}
      className="touch-manipulation outline-none"
    >
      <TodoCard
        todo={todo}
        category={category}
        today={today}
        dragging={isActive}
        compact={!showMeta}
        className="py-2"
        onToggle={(d, o) => toggleDone(todo.id, d, o)}
        onOpen={onOpen}
      />
    </div>
  );
}

function Tray({
  unplanned,
  backlog,
  showBacklog,
  setShowBacklog,
  catById,
  today,
  activeId,
  onOpen,
}: {
  unplanned: Todo[];
  backlog: Todo[];
  showBacklog: boolean;
  setShowBacklog: (v: boolean) => void;
  catById: Map<string, Category>;
  today: string;
  activeId: string | null;
  onOpen: (t: Todo) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: "tray" });
  return (
    <aside
      ref={setNodeRef}
      data-no-autoscroll
      data-testid="tray"
      className={cn(
        "mx-4 flex flex-col gap-2 rounded-2xl border bg-muted/50 p-3 transition-colors md:order-first md:mx-8 2xl:order-last 2xl:sticky 2xl:top-4 2xl:mx-0 2xl:max-h-[calc(100dvh-2rem)] 2xl:w-72 2xl:shrink-0 2xl:self-start 2xl:overflow-y-auto",
        isOver && "border-primary bg-primary/5",
      )}
    >
      <div className="flex items-center gap-2 px-1">
        <Inbox className="size-4 text-muted-foreground" />
        <h2 className="text-sm font-semibold">Noch ohne Tag</h2>
        <span className="text-sm text-muted-foreground tabular-nums">{unplanned.length}</span>
      </div>
      <p className="px-1 text-xs text-muted-foreground">
        <span className="md:hidden">Gedrückt halten und auf einen Tag oben ziehen.</span>
        <span className="max-md:hidden">Auf einen Tag ziehen, um ihn einzuplanen.</span>
      </p>
      <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-1">
        {unplanned.map((t) => (
          <DraggableTodo
            key={t.id}
            todo={t}
            category={catById.get(t.categoryId ?? "")}
            today={today}
            isActive={activeId === t.id}
            onOpen={() => onOpen(t)}
            showMeta
          />
        ))}
        {unplanned.length === 0 && <p className="px-1 py-2 text-xs text-muted-foreground">Alles für diese Woche ist eingeplant.</p>}
      </div>
      {backlog.length > 0 && (
        <>
          <button
            type="button"
            onClick={() => setShowBacklog(!showBacklog)}
            className="mt-1 flex h-9 items-center gap-1 px-1 text-sm font-medium text-muted-foreground"
          >
            <ChevronDown className={cn("size-4 transition-transform", !showBacklog && "-rotate-90")} />
            Später ({backlog.length})
          </button>
          {showBacklog && (
            <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-1">
              {backlog.map((t) => (
                <DraggableTodo
                  key={t.id}
                  todo={t}
                  category={catById.get(t.categoryId ?? "")}
                  today={today}
                  isActive={activeId === t.id}
                  onOpen={() => onOpen(t)}
                  showMeta
                />
              ))}
            </div>
          )}
        </>
      )}
    </aside>
  );
}
