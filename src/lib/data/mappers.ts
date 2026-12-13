/**
 * Umwandlung zwischen App-Objekten (camelCase) und Datenbank-Zeilen (snake_case).
 */
import type { CalendarEvent, Category, HealthEntry, Todo } from "./types";

export type Table = "categories" | "todos" | "events" | "health_entries";
export type Row = Record<string, unknown>;

const val = <T,>(v: T | undefined | null) => (v === undefined ? null : v);
const opt = <T,>(v: T | null | undefined): T | undefined => (v === null || v === undefined ? undefined : v);

export function categoryToRow(c: Category, userId: string): Row {
  return { user_id: userId, id: c.id, name: c.name, color: c.color };
}
export function rowToCategory(r: Row): Category {
  return { id: String(r.id), name: String(r.name), color: String(r.color) };
}

export function todoToRow(t: Todo, userId: string): Row {
  return {
    user_id: userId,
    id: t.id,
    title: t.title,
    note: val(t.note),
    priority: t.priority,
    duration_min: t.durationMin,
    due_date: val(t.dueDate),
    category_id: val(t.categoryId),
    status: t.status,
    planned_date: val(t.plannedDate),
    scheduled_time: val(t.scheduledTime),
    sort_order: t.order,
    created_at: t.createdAt,
    completed_at: val(t.completedAt),
    // Neue Spalten (Datenbank-Update 002) nur senden, wenn gesetzt
    ...(t.recurrence !== undefined && { recurrence: t.recurrence }),
    ...(t.subtasks !== undefined && { subtasks: t.subtasks }),
    ...(t.focusMin !== undefined && { focus_min: t.focusMin }),
  };
}
export function rowToTodo(r: Row): Todo {
  return {
    id: String(r.id),
    title: String(r.title),
    note: opt(r.note as string | null),
    priority: Number(r.priority) as Todo["priority"],
    durationMin: Number(r.duration_min),
    dueDate: opt(r.due_date as string | null),
    categoryId: opt(r.category_id as string | null),
    status: r.status as Todo["status"],
    plannedDate: opt(r.planned_date as string | null),
    scheduledTime: opt(r.scheduled_time as string | null),
    order: Number(r.sort_order),
    createdAt: String(r.created_at),
    completedAt: opt(r.completed_at as string | null),
    recurrence: opt(r.recurrence as Todo["recurrence"] | null),
    subtasks: opt(r.subtasks as Todo["subtasks"] | null),
    focusMin: r.focus_min === null || r.focus_min === undefined ? undefined : Number(r.focus_min),
  };
}

export function eventToRow(e: CalendarEvent, userId: string): Row {
  return {
    user_id: userId,
    id: e.id,
    title: e.title,
    date: e.date,
    start_time: e.start,
    end_time: e.end,
    location: val(e.location),
    note: val(e.note),
  };
}
export function rowToEvent(r: Row): CalendarEvent {
  return {
    id: String(r.id),
    title: String(r.title),
    date: String(r.date),
    start: String(r.start_time),
    end: String(r.end_time),
    location: opt(r.location as string | null),
    note: opt(r.note as string | null),
  };
}

const num = (v: unknown) => (v === null || v === undefined ? undefined : Number(v));

export function healthToRow(h: HealthEntry, userId: string): Row {
  return {
    user_id: userId,
    date: h.date,
    sleep_min: val(h.sleepMin),
    steps: val(h.steps),
    resting_hr: val(h.restingHr),
    weight_kg: val(h.weightKg),
    workout_type: val(h.workoutType),
    workout_min: val(h.workoutMin),
    energy: val(h.energy),
  };
}
export function rowToHealth(r: Row): HealthEntry {
  return {
    date: String(r.date),
    sleepMin: num(r.sleep_min),
    steps: num(r.steps),
    restingHr: num(r.resting_hr),
    weightKg: num(r.weight_kg),
    workoutType: opt(r.workout_type as HealthEntry["workoutType"] | null),
    workoutMin: num(r.workout_min),
    energy: num(r.energy) as HealthEntry["energy"],
  };
}

/** Entfernt undefined-Felder (sauberes JSON). */
export function clean<T extends object>(o: T): T {
  const out = { ...o } as Record<string, unknown>;
  for (const k of Object.keys(out)) if (out[k] === undefined) delete out[k];
  return out as T;
}
