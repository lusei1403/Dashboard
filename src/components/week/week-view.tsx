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
import { CalendarPlus, ChevronDown, ChevronLeft, ChevronRight, Inbox, Plus } from "lucide-react";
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

/**
 * Am Handy bleiben die Tageskästchen oben stehen – die Seite soll beim Ziehen
 * nicht wegscrollen, sonst rutscht das Ziel unter dem Finger weg.
 */
const WEEK_AUTO_SCROLL = {
  ...AUTO_SCROLL,
  canScroll: (el: Element) => AUTO_SCROLL.canScroll(el) && window.matchMedia("(min-width: 768px)").matches,
};

/** Tageskästchen (Handy) haben Vorrang, dann was unter dem Finger liegt. */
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
  const chipBar = useRef<HTMLDivElement>(null);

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

  const isPhone = () => !window.matchMedia("(min-width: 768px)").matches;

  // Am Handy zum gewählten Tag scrollen (Tage stehen untereinander)
  function scrollToDay(day: string, smooth = true) {
    setSelectedDay(day);
    if (!isPhone()) return;
    const el = document.querySelector<HTMLElement>(`[data-day="${day}"]`);
    if (!el) return;
    const offset = (chipBar.current?.getBoundingClientRect().height ?? 80) + 12;
    window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - offset, behavior: smooth ? "smooth" : "auto" });
  }

  useEffect(() => {
    // beim Wochenwechsel: heute bzw. Montag zeigen
    const target = days.includes(anchor) ? anchor : days.includes(today) ? today : days[0];
    const id = requestAnimationFrame(() => scrollToDay(target, false));
    return () => cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [days[0]]);

  // Beim Scrollen am Handy den sichtbaren Tag oben markieren
  useEffect(() => {
    const onScroll = () => {
      if (!isPhone()) return;
      const line = (chipBar.current?.getBoundingClientRect().bottom ?? 80) + 40;
      let cur = days[0];
      for (const el of document.querySelectorAll<HTMLElement>("[data-day]"))
        if (el.getBoundingClientRect().top <= line && el.dataset.day) cur = el.dataset.day;
      setSelectedDay((prev) => (prev === cur ? prev : cur));
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [days]);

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
        autoScroll={WEEK_AUTO_SCROLL}
        collisionDetection={collision}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
        onDragCancel={() => setActiveId(null)}
      >
        <Legend />

        {/* Tageskästchen (Handy) – auch Ablageziele */}
        <div ref={chipBar} className="sticky top-[env(safe-area-inset-top)] z-20 bg-background/90 px-3 py-2 backdrop-blur md:hidden">
          <div className="grid grid-cols-7 gap-1.5">
            {days.map((d) => {
              const evs = eventsByDay.get(d) ?? [];
              return (
                <DayChip
                  key={d}
                  day={d}
                  today={today}
                  selected={d === selectedDay}
                  dragging={!!activeId}
                  load={{
                    own: evs.filter((e) => !e.external).length,
                    ext: evs.filter((e) => e.external).length,
                    todos: todosByDay.get(d)?.filter((t) => t.status !== "done").length ?? 0,
                  }}
                  onClick={() => scrollToDay(d)}
                />
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-4 pb-6 2xl:flex-row 2xl:px-8">
          <div className="flex flex-1 flex-col gap-3 px-4 pt-1 md:grid md:grid-cols-7 md:gap-2 md:px-8 md:pt-0 2xl:px-0">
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

function Legend() {
  return (
    <div
      data-testid="week-legend"
      className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 pb-1 text-xs text-muted-foreground md:px-8"
    >
      <span className="flex items-center gap-1.5">
        <span className="size-2.5 rounded-sm bg-event" /> Termin
      </span>
      <span className="flex items-center gap-1.5">
        <span className="size-2.5 rounded-sm bg-ical" /> iPhone-Kalender
      </span>
      <span className="flex items-center gap-1.5">
        <span className="size-2.5 rounded-full border-2 border-muted-foreground/40" /> To-do
      </span>
    </div>
  );
}

const barH = (n: number) => Math.min(14, 2 + n * 3);

function DayChip({
  day,
  today,
  selected,
  dragging,
  load,
  onClick,
}: {
  day: string;
  today: string;
  selected: boolean;
  dragging: boolean;
  load: { own: number; ext: number; todos: number };
  onClick: () => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `chip:${day}` });
  const isToday = day === today;
  const strong = isToday && !isOver;
  const bars = [
    { n: load.own, cls: strong ? "bg-primary-foreground" : "bg-event" },
    { n: load.ext, cls: strong ? "bg-primary-foreground/70" : "bg-ical" },
    { n: load.todos, cls: strong ? "bg-primary-foreground/45" : "bg-muted-foreground/35" },
  ].filter((b) => b.n > 0);
  return (
    <button
      ref={setNodeRef}
      type="button"
      onClick={onClick}
      data-testid={`chip-${day}`}
      aria-label={`${fmtDay(day, "EEEE d. MMMM")}: ${load.own + load.ext} Termine, ${load.todos} To-dos`}
      className={cn(
        "flex h-[4.25rem] flex-col items-center justify-start rounded-xl border bg-card pt-1.5 text-foreground transition-all",
        selected && !isToday && "border-primary/50 ring-1 ring-primary/30",
        strong && "border-primary bg-primary text-primary-foreground",
        dragging && "border-dashed",
        isOver && "scale-105 border-primary bg-primary text-primary-foreground",
      )}
    >
      <span className={cn("text-[10px] font-medium uppercase", strong ? "text-primary-foreground/80" : "text-muted-foreground")}>
        {fmtDay(day, "EEEEEE")}
      </span>
      <span className="text-base leading-5 font-semibold tabular-nums">{fmtDay(day, "d")}</span>
      <span className="mt-1 flex h-3.5 items-end gap-0.5" aria-hidden>
        {bars.map((b, i) => (
          <span key={i} data-testid="load-bar" className={cn("w-1.5 rounded-sm", b.cls)} style={{ height: barH(b.n) }} />
        ))}
      </span>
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
  const empty = todos.length === 0 && events.length === 0;
  const allDay = events.filter((e) => e.allDay);
  const timed = events.filter((e) => !e.allDay);
  const label = `${isToday ? "Heute · " : ""}${fmtDay(day, "EEEE d.")}`;
  const counts = [
    events.length > 0 && `${events.length} ${events.length === 1 ? "Termin" : "Termine"}`,
    todos.length > 0 && `${todos.length} ${todos.length === 1 ? "To-do" : "To-dos"}`,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <section
      ref={setNodeRef}
      data-day={day}
      data-testid={`day-${day}`}
      data-empty={empty || undefined}
      className={cn(
        "flex w-full scroll-mt-24 flex-col transition-colors md:w-auto md:min-w-0 md:gap-2 md:rounded-2xl md:border md:bg-card/60 md:p-2",
        empty
          ? "max-md:rounded-2xl max-md:border max-md:border-dashed max-md:border-muted-foreground/30"
          : "max-md:overflow-hidden max-md:rounded-2xl max-md:border max-md:bg-card max-md:pb-2 max-md:shadow-xs",
        isToday && "md:border-primary/40 md:bg-primary/[0.04]",
        past && "opacity-70",
        isOver && "border-primary bg-primary/5 md:border-primary md:bg-primary/10",
      )}
    >
      {/* Handy: leerer Tag als schlanke Zeile */}
      {empty && (
        <div className="flex items-center justify-between gap-2 py-1 pr-1 pl-4 text-sm text-muted-foreground md:hidden">
          <span className={cn(isToday && "font-medium text-primary")}>{label} · frei 🌿</span>
          <Button variant="ghost" size="icon-sm" onClick={onAddEvent} aria-label={`Termin am ${fmtDay(day, "EEEE")} anlegen`}>
            <Plus />
          </Button>
        </div>
      )}

      <header className={cn("flex items-start justify-between gap-1 md:px-1 md:pt-1", empty ? "max-md:hidden" : "max-md:pt-2.5 max-md:pr-2 max-md:pb-1 max-md:pl-4")}>
        <div className="min-w-0">
          <div className={cn("truncate text-base font-semibold md:text-sm", isToday && "text-primary")}>
            <span className="md:hidden">{label}</span>
            <span className="max-md:hidden">{fmtDay(day, "EEEE")}</span>
          </div>
          <div className="truncate text-xs text-muted-foreground md:text-[11px]">
            <span className="md:hidden">{counts}</span>
            <span className="max-md:hidden">{fmtDay(day, "d.M.")}</span>
            {planned > 0 && <span className="before:content-['_·_']">{fmtDuration(planned)} geplant</span>}
          </div>
        </div>
        <Button variant="ghost" size="icon-sm" className="shrink-0 md:-mr-1" onClick={onAddEvent} aria-label={`Termin am ${fmtDay(day, "EEEE")} anlegen`}>
          <CalendarPlus />
        </Button>
      </header>

      {allDay.length > 0 && (
        <div className="flex flex-col gap-1 px-3 pb-1 md:px-0 md:pb-0">
          {allDay.map((e) => (
            <EventChip key={e.id} event={e} onClick={() => onOpenEvent(e)} past={past} />
          ))}
        </div>
      )}
      {timed.length > 0 && (
        <div className="flex flex-col gap-0.5 px-1 md:gap-1.5 md:px-0">
          {timed.map((e) => (
            <EventChip key={e.id} event={e} onClick={() => onOpenEvent(e)} past={past} />
          ))}
        </div>
      )}

      {todos.length > 0 && (
        <div className="mx-4 mt-1.5 border-t border-dashed pt-2 pb-0.5 text-[11px] font-bold tracking-wider text-muted-foreground/80 uppercase md:hidden">
          To-dos
        </div>
      )}
      <div className={cn("flex flex-col md:min-h-24 md:flex-1 md:gap-1.5", empty && "max-md:hidden")}>
        {todos.map((t) => (
          <DraggableTodo
            key={t.id}
            todo={t}
            category={catById.get(t.categoryId ?? "")}
            today={today}
            isActive={activeId === t.id}
            onOpen={() => onOpenTodo(t)}
            row
          />
        ))}
        {empty && (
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
  row = false,
}: {
  todo: Todo;
  category?: Category;
  today: string;
  isActive: boolean;
  onOpen: () => void;
  showMeta?: boolean;
  row?: boolean;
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
        row={row}
        className={cn("py-2", row && "max-md:py-1.5 max-md:pl-4")}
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
