"use client";

import { useRef } from "react";
import { AlarmClock, CalendarDays, Clock, Flag, ListChecks, Play, Repeat, StickyNote, Timer } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { fmtDuration, relativeDayLabel } from "@/lib/date";
import type { Category, Todo } from "@/lib/data";
import { RECURRENCE_LABEL } from "@/lib/recurrence";
import { cn } from "@/lib/utils";

const chip = "inline-flex items-center gap-1 rounded-md bg-muted px-1.5 py-0.5 leading-4";

export function TodoMeta({
  todo,
  today,
  showPlanned = true,
}: {
  todo: Todo;
  today: string;
  showPlanned?: boolean;
}) {
  const done = todo.status === "done";
  const overdue = todo.dueDate && todo.dueDate < today && !done;
  const dueSoon = todo.dueDate && !overdue && !done && todo.dueDate <= today;
  return (
    <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
      {todo.priority === 1 && (
        <span data-testid="meta-chip" className={cn(chip, "bg-destructive/10 font-medium text-destructive")} title="Hohe Priorität">
          <Flag className="size-3" fill="currentColor" />
          Hoch
        </span>
      )}
      {todo.dueDate && (
        <span
          data-testid="meta-chip"
          className={cn(
            chip,
            overdue && "bg-destructive/10 font-medium text-destructive",
            dueSoon && "bg-amber-400/20 font-medium text-amber-800 dark:text-amber-200",
          )}
        >
          <AlarmClock className="size-3" />
          fällig {relativeDayLabel(todo.dueDate, today)}
        </span>
      )}
      {showPlanned && todo.plannedDate && todo.status !== "today" && !done && (
        <span data-testid="meta-chip" className={chip}>
          <CalendarDays className="size-3" />
          {relativeDayLabel(todo.plannedDate, today)}
          {todo.scheduledTime && `, ${todo.scheduledTime}`}
        </span>
      )}
      {todo.status === "today" && todo.scheduledTime && (
        <span data-testid="meta-chip" className={chip}>
          <CalendarDays className="size-3" />
          {todo.scheduledTime}
        </span>
      )}
      <span data-testid="meta-chip" className={cn(chip, "tabular-nums")}>
        <Clock className="size-3" />
        {fmtDuration(todo.durationMin)}
      </span>
      {todo.recurrence && todo.recurrence !== "none" && (
        <span data-testid="meta-chip" className={chip} role="img" aria-label="Wiederholt sich" title={`Wiederholt sich: ${RECURRENCE_LABEL[todo.recurrence]}`}>
          <Repeat className="size-3" />
          <span aria-hidden>{RECURRENCE_LABEL[todo.recurrence]}</span>
        </span>
      )}
      {todo.subtasks && todo.subtasks.length > 0 && (
        <span data-testid="meta-chip" className={cn(chip, "tabular-nums")} title="Unteraufgaben erledigt">
          <ListChecks className="size-3" />
          {todo.subtasks.filter((s) => s.done).length}/{todo.subtasks.length}
        </span>
      )}
      {!!todo.focusMin && todo.focusMin > 0 && (
        <span data-testid="meta-chip" className={chip} title="Fokuszeit">
          <Timer className="size-3" />
          {fmtDuration(todo.focusMin)}
        </span>
      )}
      {todo.priority === 3 && (
        <span data-testid="meta-chip" className={chip} title="Niedrige Priorität">
          <Flag className="size-3" />
          Niedrig
        </span>
      )}
      {todo.note && <StickyNote className="size-3" aria-label="Hat Notiz" />}
    </div>
  );
}

export function TodoCard({
  todo,
  category,
  today,
  onToggle,
  onOpen,
  onFocus,
  dragging,
  overlay,
  className,
  compact,
  row,
}: {
  todo: Todo;
  category?: Category;
  today: string;
  onToggle?: (done: boolean, origin?: { x: number; y: number }) => void;
  onOpen?: () => void;
  /** Zeigt einen Knopf „Fokus starten“ (nur für offene To-dos). */
  onFocus?: () => void;
  dragging?: boolean;
  overlay?: boolean;
  className?: string;
  compact?: boolean;
  /** Am Handy als schlichte Listenzeile (Kategorie als Punkt rechts), am PC als Karte. */
  row?: boolean;
}) {
  const done = todo.status === "done";
  const boxRef = useRef<HTMLButtonElement>(null);
  const origin = () => {
    const r = boxRef.current?.getBoundingClientRect();
    return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : undefined;
  };
  return (
    <div
      className={cn(
        "group relative flex items-start overflow-hidden rounded-xl border bg-card py-3 text-left shadow-xs transition-shadow select-none [-webkit-touch-callout:none]",
        compact ? "gap-2 pr-2 pl-3" : "gap-3 pr-3 pl-4",
        dragging && "opacity-40",
        overlay && "rotate-1 cursor-grabbing shadow-xl ring-2 ring-primary/40",
        row && !overlay && "max-md:rounded-none max-md:border-0 max-md:shadow-none",
        className,
      )}
    >
      <span
        aria-hidden
        className={cn("absolute inset-y-0 left-0 w-1", row && !overlay && "max-md:hidden")}
        style={{ backgroundColor: category?.color ?? "transparent" }}
      />
      {onToggle && (
        <Checkbox
          ref={boxRef}
          checked={done}
          onCheckedChange={(v) => onToggle(v === true, origin())}
          onPointerDown={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          aria-label={done ? "Als offen markieren" : "Als erledigt markieren"}
          className="mt-0.5"
        />
      )}
      <button
        type="button"
        onClick={onOpen}
        className="min-w-0 flex-1 cursor-pointer text-left outline-none"
        tabIndex={onOpen ? 0 : -1}
      >
        <div className={cn("text-sm leading-snug font-medium [overflow-wrap:anywhere] hyphens-auto", done && "text-muted-foreground line-through")} lang="de">
          {todo.title}
        </div>
        {!compact && (
          <div className="mt-1.5">
            <TodoMeta todo={todo} today={today} />
          </div>
        )}
      </button>
      {row && category && (
        <span
          aria-hidden
          title={category.name}
          className="mt-1.5 size-2 shrink-0 rounded-full md:hidden"
          style={{ backgroundColor: category.color }}
        />
      )}
      {onFocus && !done && (
        <button
          type="button"
          onClick={onFocus}
          onPointerDown={(e) => e.stopPropagation()}
          aria-label="Fokus starten"
          title="Fokus starten (25 min)"
          className="-my-1 grid size-9 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-accent hover:text-primary"
        >
          <Play className="size-4" />
        </button>
      )}
    </div>
  );
}
