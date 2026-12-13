"use client";

import { useMemo, useState } from "react";
import {
  closestCorners,
  DndContext,
  DragOverlay,
  pointerWithin,
  useDroppable,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import { arrayMove, SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ChevronRight, Plus, SlidersHorizontal } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { AUTO_SCROLL, haptic, useDndSensors } from "@/components/dnd/sensors";
import { QuickAdd } from "@/components/todo/quick-add";
import { TodoCard } from "@/components/todo/todo-card";
import { TodoDialog } from "@/components/todo/todo-dialog";
import { useToday } from "@/hooks/use-today";
import { fmtDuration } from "@/lib/date";
import {
  byOrder,
  moveTodo,
  STATUS_LABEL,
  TODO_STATUSES,
  useCategoryList,
  useTodos,
  type Category,
  type Todo,
  type TodoStatus,
} from "@/lib/data";
import { cn } from "@/lib/utils";
import { completeWithUndo, postponeWithUndo, toggleDone } from "@/components/todo/complete";
import { Swipeable } from "@/components/todo/swipeable";
import { EMPTY_FILTER, isFiltering, matchesFilter, TodoFilters, type TodoFilter } from "@/components/todo/todo-filters";

type Columns = Record<TodoStatus, string[]>;

const isColumn = (id: UniqueIdentifier): id is TodoStatus => (TODO_STATUSES as string[]).includes(String(id));

/** Am Handy untereinander (Heute zuerst, Erledigt zuletzt); am PC bleibt die Tafel-Reihenfolge Später → Erledigt. */
const LIST_ORDER: TodoStatus[] = ["today", "week", "backlog", "done"];
const DESKTOP_ORDER: Record<TodoStatus, string> = {
  backlog: "md:order-1",
  week: "md:order-2",
  today: "md:order-3",
  done: "md:order-4",
};

/** Bevorzugt Karten, dann Spalten unter dem Finger/Zeiger. */
const collision: CollisionDetection = (args) => {
  const hits = pointerWithin(args);
  if (hits.length) {
    const item = hits.find((h) => !isColumn(h.id) && h.id !== args.active.id);
    return [item ?? hits[0]];
  }
  return closestCorners(args);
};

export function TodoBoard() {
  const todos = useTodos();
  const categories = useCategoryList();
  const today = useToday();
  const sensors = useDndSensors();
  const [drag, setDrag] = useState<Columns | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [editing, setEditing] = useState<Todo | null>(null);
  const [creating, setCreating] = useState(false);
  const [filter, setFilter] = useState<TodoFilter>(EMPTY_FILTER);
  const [showFilters, setShowFilters] = useState(false);
  // Am Handy: „Später“ und „Erledigt“ zugeklappt
  const [open, setOpen] = useState<Record<TodoStatus, boolean>>({
    today: true,
    week: true,
    backlog: false,
    done: false,
  });

  const byId = useMemo(() => new Map((todos ?? []).map((t) => [t.id, t])), [todos]);
  const catById = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const base: Columns = useMemo(() => {
    const cols: Columns = { backlog: [], week: [], today: [], done: [] };
    [...(todos ?? [])]
      .filter((t) => matchesFilter(t, filter))
      .sort(byOrder)
      .forEach((t) => cols[t.status].push(t.id));
    return cols;
  }, [todos, filter]);
  const columns = drag ?? base;

  function containerOf(id: UniqueIdentifier, cols: Columns): TodoStatus | undefined {
    if (isColumn(id)) return id;
    return TODO_STATUSES.find((s) => cols[s].includes(String(id)));
  }

  function onDragStart(e: DragStartEvent) {
    setActiveId(String(e.active.id));
    setDrag(base);
    haptic();
  }

  function onDragOver({ active, over }: DragOverEvent) {
    if (!over) return;
    setDrag((prev) => {
      const cols = prev ?? base;
      const from = containerOf(active.id, cols);
      const to = containerOf(over.id, cols);
      if (!from || !to || from === to) return prev;
      const fromItems = cols[from].filter((id) => id !== active.id);
      const toItems = [...cols[to]];
      let index = toItems.length;
      if (!isColumn(over.id)) {
        const overIndex = toItems.indexOf(String(over.id));
        const r = active.rect.current.translated;
        const below = r ? r.top + r.height / 2 > over.rect.top + over.rect.height / 2 : false;
        index = overIndex + (below ? 1 : 0);
      }
      toItems.splice(index, 0, String(active.id));
      return { ...cols, [from]: fromItems, [to]: toItems };
    });
  }

  function onDragEnd({ active, over }: DragEndEvent) {
    const cols = drag ?? base;
    const id = String(active.id);
    const target = containerOf(id, cols);
    setActiveId(null);
    if (!over || !target) {
      setDrag(null);
      return;
    }
    let list = cols[target];
    if (!isColumn(over.id) && containerOf(over.id, cols) === target) {
      const oldIndex = list.indexOf(id);
      const newIndex = list.indexOf(String(over.id));
      if (oldIndex !== newIndex && newIndex >= 0) list = arrayMove(list, oldIndex, newIndex);
    }
    const original = byId.get(id);
    const unchanged = original?.status === target && base[target].join() === list.join();
    if (!unchanged) void moveTodo(id, target, list);
    setDrag(null);
  }

  const active = activeId ? byId.get(activeId) : undefined;
  const openCount = (todos ?? []).filter((t) => t.status !== "done").length;
  const todayCount = (todos ?? []).filter((t) => t.status === "today").length;
  const filtering = isFiltering(filter);

  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader
        title="To-dos"
        subtitle={todos ? `${openCount} offen · ${todayCount} für heute` : " "}
        actions={
          <Button size="sm" onClick={() => setCreating(true)} className="hidden md:inline-flex">
            <Plus /> Neues To-do
          </Button>
        }
      />
      <div className="flex flex-col gap-3 px-4 md:px-8">
        <div className="flex items-start gap-2">
          <QuickAdd defaultStatus="backlog" placeholder="Neues To-do … (Enter)" className="min-w-0 flex-1" />
          <Button
            variant="outline"
            size="icon"
            className={cn("size-12 shrink-0 bg-card md:hidden", (showFilters || filtering) && "border-primary text-primary")}
            aria-label="Suchen und filtern"
            aria-expanded={showFilters || filtering}
            onClick={() => setShowFilters((v) => !v)}
          >
            <SlidersHorizontal className="size-5" />
          </Button>
        </div>
        <div className={cn(!(showFilters || filtering) && "max-md:hidden")}>
          <TodoFilters value={filter} onChange={setFilter} categories={categories} />
        </div>
        {filtering && (
          <p className="text-xs text-muted-foreground">
            Gefiltert: {Object.values(columns).reduce((n, c) => n + c.length, 0)} von {(todos ?? []).length} To-dos.{" "}
            <button type="button" className="font-medium text-primary" onClick={() => setFilter(EMPTY_FILTER)}>
              Filter löschen
            </button>
          </p>
        )}
      </div>

      <DndContext
        sensors={sensors}
        autoScroll={AUTO_SCROLL}
        collisionDetection={collision}
        onDragStart={onDragStart}
        onDragOver={onDragOver}
        onDragEnd={onDragEnd}
        onDragCancel={() => {
          setDrag(null);
          setActiveId(null);
        }}
      >
        {!todos ? (
          <div className="grid gap-4 p-4 md:grid-cols-4 md:px-8">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-64" />
            ))}
          </div>
        ) : (
          <div className="flex flex-col gap-5 px-4 pt-5 pb-6 md:grid md:grid-cols-4 md:gap-4 md:px-8">
            {LIST_ORDER.map((s) => (
              <Column
                key={s}
                status={s}
                ids={columns[s]}
                byId={byId}
                catById={catById}
                today={today}
                activeId={activeId}
                onOpen={setEditing}
                expanded={open[s] || filtering}
                onToggle={() => setOpen((o) => ({ ...o, [s]: !o[s] }))}
              />
            ))}
          </div>
        )}

        <DragOverlay
          dropAnimation={{
            duration: 180,
            easing: "cubic-bezier(0.2, 0, 0, 1)",
          }}
        >
          {active ? (
            <TodoCard todo={active} category={catById.get(active.categoryId ?? "")} today={today} overlay onToggle={() => {}} />
          ) : null}
        </DragOverlay>
      </DndContext>

      {editing && <TodoDialog key={editing.id} open onOpenChange={(o) => !o && setEditing(null)} todo={editing} />}
      {creating && <TodoDialog key="new" open onOpenChange={setCreating} />}
    </div>
  );
}

function Column({
  status,
  ids,
  byId,
  catById,
  today,
  activeId,
  onOpen,
  expanded,
  onToggle,
}: {
  status: TodoStatus;
  ids: string[];
  byId: Map<string, Todo>;
  catById: Map<string, Category>;
  today: string;
  activeId: string | null;
  onOpen: (t: Todo) => void;
  /** Nur am Handy: zugeklappte Abschnitte zeigen bloß die Überschrift. */
  expanded: boolean;
  onToggle: () => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  const total = ids.reduce((sum, id) => sum + (byId.get(id)?.durationMin ?? 0), 0);
  return (
    <section
      ref={setNodeRef}
      data-column={status}
      data-testid={`column-${status}`}
      className={cn(
        "flex flex-col rounded-2xl transition-colors md:bg-muted/60 md:p-2",
        DESKTOP_ORDER[status],
        !expanded && "max-md:border max-md:bg-card max-md:shadow-xs",
        isOver && "bg-primary/5 ring-2 ring-primary/40 md:bg-primary/5",
      )}
    >
      <h2>
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={expanded}
          className={cn(
            "flex w-full items-center justify-between gap-2 px-1 pb-2 text-left md:pointer-events-none md:px-2 md:pt-1",
            !expanded && "max-md:px-4 max-md:py-3.5",
          )}
        >
          <span className="flex items-center gap-2 text-base font-semibold md:text-sm">
            <ChevronRight
              aria-hidden
              className={cn("size-4 text-muted-foreground transition-transform md:hidden", expanded && "rotate-90")}
            />
            <span
              className={cn(
                "hidden size-2 rounded-full md:inline-block",
                status === "backlog" && "bg-muted-foreground/50",
                status === "week" && "bg-event",
                status === "today" && "bg-warning",
                status === "done" && "bg-success",
              )}
            />
            {STATUS_LABEL[status]}
            <span
              className={cn(
                "rounded-full px-2 text-xs leading-5 font-semibold tabular-nums",
                status === "today"
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground md:bg-transparent md:px-0 md:text-sm md:font-normal",
              )}
            >
              {ids.length}
            </span>
          </span>
          {status !== "done" && total > 0 && (
            <span className="text-xs font-normal text-muted-foreground tabular-nums">{fmtDuration(total)}</span>
          )}
        </button>
      </h2>
      {!expanded && activeId && (
        <div className="mx-3 mb-3 rounded-xl border border-dashed p-3 text-center text-xs text-muted-foreground md:hidden">
          Hierher ziehen
        </div>
      )}
      <SortableContext id={status} items={ids} strategy={verticalListSortingStrategy}>
        <div
          className={cn(
            "flex flex-col divide-y overflow-hidden rounded-2xl border bg-card shadow-xs",
            "md:min-h-32 md:flex-1 md:gap-2 md:divide-y-0 md:overflow-visible md:rounded-xl md:border-0 md:bg-transparent md:p-0.5 md:shadow-none",
            !expanded && "max-md:hidden",
          )}
        >
          {ids.map((id) => {
            const t = byId.get(id);
            if (!t) return null;
            return (
              <SortableTodo
                key={id}
                todo={t}
                category={catById.get(t.categoryId ?? "")}
                today={today}
                isActive={activeId === id}
                onOpen={() => onOpen(t)}
              />
            );
          })}
          {ids.length === 0 && (
            <div className="grid flex-1 place-items-center p-5 text-center text-xs text-muted-foreground md:rounded-xl md:border md:border-dashed md:p-6">
              {status === "today" ? "Für heute ist nichts geplant – hierher ziehen" : "Hierher ziehen"}
            </div>
          )}
        </div>
      </SortableContext>
    </section>
  );
}

function SortableTodo({
  todo,
  category,
  today,
  isActive,
  onOpen,
}: {
  todo: Todo;
  category?: Category;
  today: string;
  isActive: boolean;
  onOpen: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, active } = useSortable({ id: todo.id });
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      data-testid="todo-card"
      data-todo-id={todo.id}
      {...attributes}
      {...listeners}
      className="touch-manipulation outline-none"
    >
      <Swipeable
        disabled={todo.status === "done"}
        suspended={!!active}
        onRight={(o) => completeWithUndo(todo, o)}
        onLeft={() => postponeWithUndo(todo)}
      >
        <TodoCard
          todo={todo}
          category={category}
          today={today}
          dragging={isActive}
          row
          onToggle={(done, o) => toggleDone(todo.id, done, o)}
          onOpen={onOpen}
        />
      </Swipeable>
    </div>
  );
}
