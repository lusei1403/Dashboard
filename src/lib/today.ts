/** Kennzahlen für die Startseite „Heute“ (reine Funktionen). */
import { timeToMin, type DayStr } from "@/lib/date";
import type { CalendarEvent, Todo } from "@/lib/data/types";
import { viennaDay } from "@/lib/stats";

export interface NextEvent {
  event: CalendarEvent;
  state: "running" | "upcoming";
  /** Minuten bis Beginn (upcoming) bzw. bis Ende (running) */
  minutes: number;
}

/** Laufender oder nächster Termin heute. */
export function nextEventInfo(events: CalendarEvent[], today: DayStr, nowMin: number): NextEvent | undefined {
  const list = events.filter((e) => e.date === today && !e.allDay).sort((a, b) => timeToMin(a.start) - timeToMin(b.start));
  const running = list.find((e) => timeToMin(e.start) <= nowMin && nowMin < timeToMin(e.end));
  if (running) return { event: running, state: "running", minutes: timeToMin(running.end) - nowMin };
  const next = list.find((e) => timeToMin(e.start) > nowMin);
  return next && { event: next, state: "upcoming", minutes: timeToMin(next.start) - nowMin };
}

export function countdownLabel(min: number): string {
  if (min <= 0) return "jetzt";
  if (min < 60) return `in ${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `in ${h} h ${m} min` : `in ${h} h`;
}

/** Erledigt heute / (offen für heute + erledigt heute). */
export function todayProgress(todos: Todo[], today: DayStr): { done: number; total: number } {
  const done = todos.filter((t) => t.status === "done" && t.completedAt && viennaDay(t.completedAt) === today).length;
  const open = todos.filter((t) => t.status === "today").length;
  return { done, total: done + open };
}
