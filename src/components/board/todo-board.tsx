"use client";

import { useMemo, useRef, useState } from "react";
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
import { Plus } from "lucide-react";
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
const isTab = (id: UniqueIdentifier) => String(id).startsWith("tab:");

/** Bevorzugt Spalten-Tabs (Handy), dann Karten, dann Spalten unter dem Finger/Zeiger. */
const collision: CollisionDetection = (args) => {
  const hits = pointerWithin(args);
  if (hits.length) {
    const tab = hits.find((h) => isTab(h.id));
    if (tab) return [tab];
    const item = hits.find((h) => !isColumn(h.id) && h.id !== args.active.id);
    return [item ?? hits[0]];
  }
  return closestCorners(args).filter((h) => !isTab(h.id));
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
  const [visibleCol, setVisibleCol] = useState<TodoStatus>("backlog");
  const [filter, setFilter] = useState<TodoFilter>(EMPTY_FILTER);
  const scroller = useRef<HTMLDivElement>(null);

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
    if (isTab(id)) return String(id).slice(4) as TodoStatus;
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
      if (isTab(over.id)) index = 0;
      else if (!isColumn(over.id)) {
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
    if (!isColumn(over.id) && !isTab(over.id) && containerOf(over.id, cols) === target) {
      const oldIndex = list.indexOf(id);
      const newIndex = list.indexOf(String(over.id));
      if (oldIndex !== newIndex && newIndex >= 0) list = arrayMove(list, oldIndex, newIndex);
    }
    const original = byId.get(id);
    const unchanged = original?.status === target && base[target].join() === list.join();
    if (!unchanged) void moveTodo(id, target, list);
    setDrag(null);
  }

  function scrollToColumn(s: TodoStatus) {
    const el = scroller.current?.querySelector<HTMLElement>(`[data-column="${s}"]`);
    el?.scrollIntoView({ behavior: "smooth", inline: "start", block: "nearest" });
  }

  function onScroll() {
    const el = scroller.current;
    if (!el) return;
    const w = el.firstElementChild?.getBoundingClientRect().width ?? el.clientWidth;
    const i = Math.round(el.scrollLeft / Math.max(1, w));
    setVisibleCol(TODO_STATUSES[Math.min(3, Math.max(0, i))]);
  }

  const active = activeId ? byId.get(activeId) : undefined;
  const openCount = (todos ?? []).filter((t) => t.status !== "done").length;

  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader
        title="To-dos"
        subtitle={todos ? `${openCount} offen` : " "}
        actions={
          <Button size="sm" onClick={() => setCreating(true)} className="hidden md:inline-flex">
            <Plus /> Neues To-do
          </Button>
        }
      />
      <div className="flex flex-col gap-3 px-4 md:px-8">
        <QuickAdd defaultStatus="backlog" placeholder="Neues To-do … (Enter)" />
        <TodoFilters value={filter} onChange={setFilter} categories={categories} />
        {isFiltering(filter) && (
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
        {/* Spalten-Tabs (Handy) – auch Ablageziele */}
        <div className="sticky top-[env(safe-area-inset-top)] z-20 mt-3 bg-background/90 px-4 py-2 backdrop-blur md:hidden">
          <div className="grid grid-cols-4 gap-1.5">
            {TODO_STATUSES.map((s) => (
              <ColumnTab
                key={s}
                status={s}
                count={columns[s].length}
                active={visibleCol === s}
                dragging={!!activeId}
                onClick={() => scrollToColumn(s)}
              />
            ))}
          </div>
        </div>

        {!todos ? (
          <div className="grid gap-4 p-4 md:grid-cols-4 md:px-8">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-64" />
            ))}
          </div>
        ) : (
          <div
            ref={scroller}
            onScroll={onScroll}
            className="no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-smooth px-4 pt-2 pb-6 md:mt-5 md:grid md:snap-none md:grid-cols-4 md:gap-4 md:overflow-visible md:px-8"
          >
            {TODO_STATUSES.map((s) => (
              <Column
                key={s}
                status={s}
                ids={columns[s]}
                byId={byId}
                catById={catById}
                today={today}
                activeId={activeId}
                onOpen={setEditing}
              />
            ))}
          </div>
        )}

        <DragOverlay dropAnimation={{ duration: 180, easing: "cubic-bezier(0.2, 0, 0, 1)" }}>
          {active ? (
            <TodoCard todo={active} category={catById.get(active.categoryId ?? "")} today={today} overlay onToggle={() => {}} />
          ) : null}
        </DragOverlay>
      </DndContext>


      {editing && (
        <TodoDialog key={editing.id} open onOpenChange={(o) => !o && setEditing(null)} todo={editing} />
      )}
      {creating && <TodoDialog key="new" open onOpenChange={setCreating} />}
    </div>
  );
}

function ColumnTab({
  status,
  count,
  active,
  dragging,
  onClick,
}: {
  status: TodoStatus;
  count: number;
  active: boolean;
  dragging: boolean;
  onClick: () => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `tab:${status}` });
  return (
    <button
      ref={setNodeRef}
      type="button"
      onClick={onClick}
      data-testid={`tab-${status}`}
      className={cn(
        "flex h-11 flex-col items-center justify-center rounded-lg border text-[11px] leading-tight font-medium text-muted-foreground transition-all",
        active && "border-primary/40 bg-primary/10 text-foreground",
        dragging && "border-dashed",
        isOver && "scale-105 border-primary bg-primary text-primary-foreground",
      )}
    >
      <span className="truncate">{STATUS_LABEL[status]}</span>
      <span className="tabular-nums opacity-70">{count}</span>
    </button>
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
}: {
  status: TodoStatus;
  ids: string[];
  byId: Map<string, Todo>;
  catById: Map<string, Category>;
  today: string;
  activeId: string | null;
  onOpen: (t: Todo) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  const total = ids.reduce((sum, id) => sum + (byId.get(id)?.durationMin ?? 0), 0);
  return (
    <section
      data-column={status}
      data-testid={`column-${status}`}
      className="flex w-[86%] shrink-0 snap-start scroll-ml-4 flex-col rounded-2xl bg-muted/60 p-2 md:w-auto"
    >
      <header className="flex items-center justify-between px-2 pt-1 pb-2">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <span
            className={cn(
              "size-2 rounded-full",
              status === "backlog" && "bg-muted-foreground/50",
              status === "week" && "bg-chart-1",
              status === "today" && "bg-warning",
              status === "done" && "bg-success",
            )}
          />
          {STATUS_LABEL[status]}
          <span className="font-normal text-muted-foreground tabular-nums">{ids.length}</span>
        </h2>
        {status !== "done" && total > 0 && (
          <span className="text-xs text-muted-foreground tabular-nums">{fmtDuration(total)}</span>
        )}
      </header>
      <SortableContext id={status} items={ids} strategy={verticalListSortingStrategy}>
        <div
          ref={setNodeRef}
          className={cn(
            "flex min-h-32 flex-1 flex-col gap-2 rounded-xl p-0.5 transition-colors",
            isOver && "bg-primary/5",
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
            <div className="grid flex-1 place-items-center rounded-xl border border-dashed p-6 text-center text-xs text-muted-foreground">
              Hierher ziehen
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
          onToggle={(done, o) => toggleDone(todo.id, done, o)}
          onOpen={onOpen}
        />
      </Swipeable>
    </div>
  );
}
