"use client";

import { useRef } from "react";
import { AlarmClock, CalendarDays, Clock, Flag, ListChecks, Play, Repeat, StickyNote, Timer } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { fmtDuration, relativeDayLabel } from "@/lib/date";
import type { Category, Todo } from "@/lib/data";
import { RECURRENCE_LABEL } from "@/lib/recurrence";
import { cn } from "@/lib/utils";

export function PriorityFlag({ priority, className }: { priority: Todo["priority"]; className?: string }) {
  if (priority === 2) return null;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5",
        priority === 1 ? "text-destructive" : "text-muted-foreground",
        className,
      )}
      title={priority === 1 ? "Hohe Priorität" : "Niedrige Priorität"}
    >
      <Flag className="size-3" fill={priority === 1 ? "currentColor" : "none"} />
      {priority === 1 ? "Hoch" : "Niedrig"}
    </span>
  );
}

export function TodoMeta({
  todo,
  today,
  showPlanned = true,
}: {
  todo: Todo;
  today: string;
  showPlanned?: boolean;
}) {
  const overdue = todo.dueDate && todo.dueDate < today && todo.status !== "done";
  return (
    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted-foreground">
      <PriorityFlag priority={todo.priority} />
      <span className="inline-flex items-center gap-1">
        <Clock className="size-3" />
        {fmtDuration(todo.durationMin)}
      </span>
      {todo.dueDate && (
        <span className={cn("inline-flex items-center gap-1", overdue && "font-medium text-destructive")}>
          <AlarmClock className="size-3" />
          fällig {relativeDayLabel(todo.dueDate, today)}
        </span>
      )}
      {showPlanned && todo.plannedDate && todo.status !== "today" && todo.status !== "done" && (
        <span className="inline-flex items-center gap-1">
          <CalendarDays className="size-3" />
          {relativeDayLabel(todo.plannedDate, today)}
          {todo.scheduledTime && `, ${todo.scheduledTime}`}
        </span>
      )}
      {todo.status === "today" && todo.scheduledTime && (
        <span className="inline-flex items-center gap-1">
          <CalendarDays className="size-3" />
          {todo.scheduledTime}
        </span>
      )}
      {todo.subtasks && todo.subtasks.length > 0 && (
        <span className="inline-flex items-center gap-1 tabular-nums" title="Unteraufgaben erledigt">
          <ListChecks className="size-3" />
          {todo.subtasks.filter((s) => s.done).length}/{todo.subtasks.length}
        </span>
      )}
      {!!todo.focusMin && todo.focusMin > 0 && (
        <span className="inline-flex items-center gap-1" title="Fokuszeit">
          <Timer className="size-3" />
          {fmtDuration(todo.focusMin)}
        </span>
      )}
      {todo.recurrence && todo.recurrence !== "none" && (
        <span role="img" aria-label="Wiederholt sich" title={`Wiederholt sich: ${RECURRENCE_LABEL[todo.recurrence]}`}>
          <Repeat className="size-3" />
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
        className,
      )}
    >
      <span
        aria-hidden
        className="absolute inset-y-0 left-0 w-1"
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
