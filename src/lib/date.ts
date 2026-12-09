import { TZDate } from "@date-fns/tz";
import {
  addDays,
  differenceInCalendarDays,
  eachDayOfInterval,
  format,
  isValid,
  parseISO,
  startOfWeek,
} from "date-fns";
import { de } from "date-fns/locale";

/** Feste Zeitzone der App. */
export const TZ = "Europe/Vienna";

/** Tage werden überall als "yyyy-MM-dd"-Text gespeichert (Wiener Kalendertag). */
export type DayStr = string;
/** Uhrzeiten als "HH:mm" (Wiener Ortszeit). */
export type TimeStr = string;

export const WEEK_OPTS = { weekStartsOn: 1 as const, locale: de };

/** Aktueller Zeitpunkt in Wien. */
export function nowVienna(): TZDate {
  return TZDate.tz(TZ);
}

export function todayStr(): DayStr {
  return format(nowVienna(), "yyyy-MM-dd");
}

export function tomorrowStr(): DayStr {
  return addDaysStr(todayStr(), 1);
}

/** Aktuelle Uhrzeit in Wien als Minuten seit Mitternacht. */
export function nowMinutes(): number {
  const n = nowVienna();
  return n.getHours() * 60 + n.getMinutes();
}

export function toDate(day: DayStr): Date {
  return parseISO(day);
}

export function toDayStr(d: Date): DayStr {
  return format(d, "yyyy-MM-dd");
}

export function addDaysStr(day: DayStr, n: number): DayStr {
  return toDayStr(addDays(parseISO(day), n));
}

export function weekStartStr(day: DayStr): DayStr {
  return toDayStr(startOfWeek(parseISO(day), WEEK_OPTS));
}

export function weekDays(day: DayStr): DayStr[] {
  const start = parseISO(weekStartStr(day));
  return eachDayOfInterval({ start, end: addDays(start, 6) }).map(toDayStr);
}

export function isSameWeek(a: DayStr, b: DayStr): boolean {
  return weekStartStr(a) === weekStartStr(b);
}

export function diffDays(a: DayStr, b: DayStr): number {
  return differenceInCalendarDays(parseISO(a), parseISO(b));
}

export function isValidDay(day: string | undefined | null): day is DayStr {
  return !!day && /^\d{4}-\d{2}-\d{2}$/.test(day) && isValid(parseISO(day));
}

/** Formatiert einen Tag auf Deutsch, z. B. fmtDay(d, "EEEE, d. MMMM"). */
export function fmtDay(day: DayStr, pattern: string): string {
  return format(parseISO(day), pattern, { locale: de });
}

/** "Heute", "Morgen", "Gestern" oder z. B. "Fr, 12. Dez." */
export function relativeDayLabel(day: DayStr, today: DayStr = todayStr()): string {
  const d = diffDays(day, today);
  if (d === 0) return "Heute";
  if (d === 1) return "Morgen";
  if (d === -1) return "Gestern";
  return fmtDay(day, "EEE, d. MMM");
}

export function timeToMin(t: TimeStr): number {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

export function minToTime(min: number): TimeStr {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function fmtDuration(min: number): string {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

export function fmtSleep(min: number): string {
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return `${h}:${String(m).padStart(2, "0")} h`;
}
