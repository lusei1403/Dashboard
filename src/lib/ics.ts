/**
 * Kalender-Dateien (ICS, z. B. iCloud-„Öffentlicher Kalender“) lesen – nur auf dem Server.
 * Liefert Termine in Wiener Zeit für einen Zeitraum, Wiederholungen aufgelöst.
 */
import ICAL from "ical.js";
import { TZDate } from "@date-fns/tz";
import { addDaysStr, minToTime, TZ, type DayStr } from "@/lib/date";
import type { CalendarEvent } from "@/lib/data/types";
export { normalizeCalendarUrl } from "@/lib/calendar-url";

const MAX_EVENTS = 2000;
const MAX_STEPS = 1500;

type Point = { day: DayStr; min: number };

/** ICAL-Zeit → Tag + Minuten in Wien. Zeiten ohne (bekannte) Zeitzone gelten als Wiener Zeit. */
function toVienna(t: ICAL.Time): Point {
  const pad = (n: number) => String(n).padStart(2, "0");
  const wall = (): Point => ({ day: `${t.year}-${pad(t.month)}-${pad(t.day)}`, min: t.isDate ? 0 : t.hour * 60 + t.minute });
  if (t.isDate) return wall();
  const zone = t.zone;
  const floating = !zone || zone === ICAL.Timezone.localTimezone || zone.tzid === "floating";
  if (floating) return wall();
  const d = new TZDate(t.toJSDate().getTime(), TZ);
  return { day: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, min: d.getHours() * 60 + d.getMinutes() };
}

function prop(c: ICAL.Component, name: string): string | undefined {
  const v = c.getFirstPropertyValue(name);
  return typeof v === "string" && v.trim() ? v.trim() : undefined;
}

export function parseIcs(text: string, fromDay: DayStr, toDay: DayStr): CalendarEvent[] {
  const root = new ICAL.Component(ICAL.parse(text));
  if (root.name !== "vcalendar") throw new Error("Keine Kalender-Datei");
  for (const tz of root.getAllSubcomponents("vtimezone")) {
    const id = tz.getFirstPropertyValue("tzid");
    if (typeof id === "string" && !ICAL.TimezoneService.has(id)) ICAL.TimezoneService.register(tz);
  }

  const vevents = root.getAllSubcomponents("vevent");
  const masters = new Map<string, ICAL.Event>();
  const orphans: ICAL.Event[] = [];
  for (const c of vevents) if (!c.hasProperty("recurrence-id")) masters.set(prop(c, "uid") ?? `noid-${masters.size}`, new ICAL.Event(c));
  for (const c of vevents) {
    if (!c.hasProperty("recurrence-id")) continue;
    const m = masters.get(prop(c, "uid") ?? "");
    const ex = new ICAL.Event(c);
    if (m) m.relateException(ex);
    else orphans.push(ex);
  }

  const out: CalendarEvent[] = [];
  const emit = (uid: string, item: ICAL.Event, start: ICAL.Time, end: ICAL.Time | null) => {
    if (prop(item.component, "status")?.toUpperCase() === "CANCELLED") return;
    const base = {
      title: item.summary?.trim() || "(Ohne Titel)",
      location: prop(item.component, "location"),
      note: prop(item.component, "description")?.slice(0, 500),
      external: true as const,
    };
    const key = `ical:${uid}:${start.toString()}`;
    const add = (day: DayStr, s: number, e: number, allDay?: boolean) => {
      if (day < fromDay || day > toDay || out.length >= MAX_EVENTS) return;
      out.push({ ...base, id: `${key}:${day}`, date: day, start: minToTime(s), end: minToTime(e), ...(allDay && { allDay: true }) });
    };
    const a = toVienna(start);
    if (start.isDate) {
      const last = end ? addDaysStr(toVienna(end).day, -1) : a.day;
      for (let d = a.day, i = 0; d <= (last < a.day ? a.day : last) && i < 400; d = addDaysStr(d, 1), i++) add(d, 0, 1439, true);
      return;
    }
    const b = end ? toVienna(end) : { day: a.day, min: Math.min(a.min + 60, 1439) };
    if (b.day <= a.day) return add(a.day, a.min, Math.max(a.min, Math.min(b.min, 1439)));
    add(a.day, a.min, 1439);
    let d = addDaysStr(a.day, 1);
    for (let i = 0; d < b.day && i < 400; d = addDaysStr(d, 1), i++) add(d, 0, 1439, true);
    if (b.min > 0) add(b.day, 0, b.min);
  };

  // Ab ein paar Tagen vor dem Zeitraum durchgehen (mehrtägige Termine, die hineinragen)
  const windowStart = ICAL.Time.fromDateString(addDaysStr(fromDay, -14));
  const windowEnd = toDay;

  for (const [uid, ev] of masters) {
    if (!ev.isRecurring()) {
      emit(uid, ev, ev.startDate, ev.endDate);
      continue;
    }
    const it = ev.iterator();
    let next: ICAL.Time | null;
    for (let i = 0; i < MAX_STEPS * 20 && (next = it.next()); i++) {
      if (next.compare(windowStart) < 0) continue;
      if (toVienna(next).day > windowEnd) break;
      const occ = ev.getOccurrenceDetails(next);
      emit(uid, occ.item, occ.startDate, occ.endDate);
    }
  }
  for (const ex of orphans) emit(ex.uid ?? "x", ex, ex.startDate, ex.endDate);

  return out.sort((x, y) => (x.date + x.start).localeCompare(y.date + y.start) || x.title.localeCompare(y.title));
}
