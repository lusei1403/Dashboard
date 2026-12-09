/**
 * Reine Regeln (ohne Speicherzugriff), die bestimmen, in welcher Kanban-Spalte
 * ein To-do landet. Werden von jeder Datenquelle gleich verwendet.
 */
import { addDaysStr, isSameWeek, type DayStr } from "@/lib/date";
import type { Todo, TodoStatus } from "./types";

/** Spalte, die sich aus dem geplanten Tag ergibt. */
export function statusForPlannedDate(
  planned: DayStr | undefined,
  current: TodoStatus,
  today: DayStr,
): TodoStatus {
  if (current === "done") return "done";
  if (!planned) return current === "today" ? "week" : current;
  if (planned <= today) return "today";
  if (isSameWeek(planned, today) || planned === addDaysStr(today, 1)) return "week";
  return "backlog";
}

/**
 * Hält Spalten und Datumsangaben konsistent, z. B. wenn ein neuer Tag beginnt:
 * Für heute (oder früher) geplante, offene To-dos wandern in „Heute“.
 */
export function normalizeTodo(todo: Todo, today: DayStr): Todo {
  if (todo.status === "done") return todo;
  let t = todo;
  if (t.plannedDate && t.plannedDate < today) {
    // Überfällig geplant -> auf heute nachziehen, Uhrzeit verfällt
    t = { ...t, plannedDate: today, scheduledTime: undefined };
  }
  if (t.status === "today" && !t.plannedDate) {
    t = { ...t, plannedDate: today };
  }
  const status = statusForPlannedDate(t.plannedDate, t.status, today);
  return status === t.status ? t : { ...t, status };
}

/** Änderungen, die beim Verschieben in eine Kanban-Spalte gelten. */
export function patchForStatus(todo: Todo, status: TodoStatus, today: DayStr): Partial<Todo> {
  switch (status) {
    case "backlog":
      return { status, plannedDate: undefined, scheduledTime: undefined, completedAt: undefined };
    case "week": {
      const keep = todo.plannedDate && todo.plannedDate > today && statusForPlannedDate(todo.plannedDate, "week", today) === "week";
      return {
        status,
        plannedDate: keep ? todo.plannedDate : undefined,
        scheduledTime: keep ? todo.scheduledTime : undefined,
        completedAt: undefined,
      };
    }
    case "today":
      return {
        status,
        plannedDate: today,
        scheduledTime: todo.plannedDate === today ? todo.scheduledTime : undefined,
        completedAt: undefined,
      };
    case "done":
      return { status, completedAt: todo.completedAt ?? new Date().toISOString() };
  }
}

/** Sortierung für „wichtigste zuerst“: Priorität, dann Fälligkeit, dann manuelle Reihenfolge. */
export function byImportance(a: Todo, b: Todo): number {
  if (a.priority !== b.priority) return a.priority - b.priority;
  const ad = a.dueDate ?? "9999";
  const bd = b.dueDate ?? "9999";
  if (ad !== bd) return ad < bd ? -1 : 1;
  return a.order - b.order;
}

export function byOrder(a: Todo, b: Todo): number {
  return a.order - b.order;
}
