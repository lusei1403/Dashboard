/** Kennzahlen für Serie und Wochenrückblick (reine Funktionen). */
import { TZDate } from "@date-fns/tz";
import { format } from "date-fns";
import { addDaysStr, TZ, weekDays, type DayStr } from "@/lib/date";
import type { HealthEntry, Todo } from "@/lib/data/types";
import { average } from "@/lib/health";

/** Kalendertag (Wiener Zeit) eines ISO-Zeitpunkts. */
export function viennaDay(iso: string): DayStr {
  return format(new TZDate(iso, TZ), "yyyy-MM-dd");
}

function doneDays(todos: Todo[]): Map<DayStr, number> {
  const m = new Map<DayStr, number>();
  for (const t of todos) {
    if (t.status !== "done" || !t.completedAt) continue;
    const d = viennaDay(t.completedAt);
    m.set(d, (m.get(d) ?? 0) + 1);
  }
  return m;
}

/** Aufeinanderfolgende Tage mit mindestens einem erledigten To-do – bis heute oder gestern. */
export function streakDays(todos: Todo[], today: DayStr): number {
  const days = doneDays(todos);
  let day = days.has(today) ? today : addDaysStr(today, -1);
  let n = 0;
  while (days.has(day)) {
    n++;
    day = addDaysStr(day, -1);
  }
  return n;
}

export interface WeekSummary {
  done: number;
  focusMin: number;
  avgSleepMin?: number;
  avgSteps?: number;
  bestDay?: DayStr;
  perDay: { day: DayStr; done: number }[];
}

export function weekSummary(todos: Todo[], health: HealthEntry[], weekStart: DayStr): WeekSummary {
  const days = weekDays(weekStart);
  const inWeek = new Set(days);
  const counts = doneDays(todos);
  const perDay = days.map((day) => ({ day, done: counts.get(day) ?? 0 }));
  const weekTodos = todos.filter((t) => t.status === "done" && t.completedAt && inWeek.has(viennaDay(t.completedAt)));
  const weekHealth = health.filter((h) => inWeek.has(h.date));
  const best = perDay.reduce<{ day: DayStr; done: number } | undefined>((b, d) => (d.done > (b?.done ?? 0) ? d : b), undefined);
  const avg = (v: (number | undefined)[]) => {
    const a = average(v);
    return a === undefined ? undefined : Math.round(a);
  };
  return {
    done: weekTodos.length,
    focusMin: weekTodos.reduce((s, t) => s + (t.focusMin ?? 0), 0),
    avgSleepMin: avg(weekHealth.map((h) => h.sleepMin)),
    avgSteps: avg(weekHealth.map((h) => h.steps)),
    bestDay: best?.day,
    perDay,
  };
}
