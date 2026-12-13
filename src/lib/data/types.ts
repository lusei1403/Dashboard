import type { DayStr, TimeStr } from "@/lib/date";

export type ID = string;

export interface Category {
  id: ID;
  name: string;
  /** Farbe als Hex-Wert, z. B. "#3b82f6" */
  color: string;
}

/** Spalten des Kanban-Boards. */
export type TodoStatus = "backlog" | "week" | "today" | "done";

export const TODO_STATUSES: TodoStatus[] = ["backlog", "week", "today", "done"];

export const STATUS_LABEL: Record<TodoStatus, string> = {
  backlog: "Später",
  week: "Diese Woche",
  today: "Heute",
  done: "Erledigt",
};

/** 1 = hoch, 2 = mittel, 3 = niedrig */
export type Priority = 1 | 2 | 3;

export const PRIORITY_LABEL: Record<Priority, string> = {
  1: "Hoch",
  2: "Mittel",
  3: "Niedrig",
};

/** Wiederholung eines To-dos. "none" = ausdrücklich keine (zum Zurücksetzen). */
export type Recurrence = "none" | "daily" | "weekdays" | "weekly" | "monthly";

export interface Subtask {
  id: ID;
  title: string;
  done: boolean;
}

export interface Todo {
  id: ID;
  title: string;
  note?: string;
  priority: Priority;
  /** Geschätzte Dauer in Minuten */
  durationMin: number;
  dueDate?: DayStr;
  categoryId?: ID;
  status: TodoStatus;
  /** Tag, an dem das To-do erledigt werden soll (Wochenansicht) */
  plannedDate?: DayStr;
  /** Uhrzeit im Tagesplan (nur zusammen mit plannedDate) */
  scheduledTime?: TimeStr;
  /** Sortierung innerhalb einer Spalte */
  order: number;
  createdAt: string;
  completedAt?: string;
  recurrence?: Recurrence;
  subtasks?: Subtask[];
  /** Mit dem Fokus-Timer gearbeitete Minuten */
  focusMin?: number;
  /** Nur lokal: ID des beim Erledigen erzeugten Folge-Exemplars (für Rückgängig) */
  nextId?: ID;
}

export type TodoInput = Partial<Omit<Todo, "id" | "createdAt" | "order">> & { title: string };

export interface CalendarEvent {
  id: ID;
  title: string;
  date: DayStr;
  start: TimeStr;
  end: TimeStr;
  location?: string;
  note?: string;
  /** Aus dem abonnierten iPhone-Kalender – nur lesbar */
  external?: true;
  /** Ganztägiger Termin (start 00:00, end 23:59) */
  allDay?: true;
}

export type EventInput = Omit<CalendarEvent, "id">;

export const WORKOUT_TYPES = [
  "Laufen",
  "Radfahren",
  "Krafttraining",
  "Schwimmen",
  "Yoga",
  "Spazieren",
  "Sonstiges",
] as const;

export type WorkoutType = (typeof WORKOUT_TYPES)[number];

export interface HealthEntry {
  date: DayStr;
  /** Schlafdauer in Minuten */
  sleepMin?: number;
  steps?: number;
  /** Ruhepuls in Schlägen pro Minute */
  restingHr?: number;
  weightKg?: number;
  workoutType?: WorkoutType;
  workoutMin?: number;
  /** 1 (sehr müde) bis 5 (voller Energie) */
  energy?: 1 | 2 | 3 | 4 | 5;
}

/** Alle Daten der App (z. B. für Export/Import). */
export interface Database {
  version: number;
  categories: Category[];
  todos: Todo[];
  events: CalendarEvent[];
  health: HealthEntry[];
}
