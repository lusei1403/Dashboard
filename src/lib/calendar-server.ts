/** Kalender-Links abrufen und lesen – läuft nur auf dem Server (Route /api/kalender). */
import { addDaysStr, type DayStr } from "@/lib/date";
import type { CalendarEvent } from "@/lib/data/types";
import { normalizeCalendarUrl, parseIcs } from "@/lib/ics";

export const MAX_CALENDARS = 5;
const MAX_BYTES = 5 * 1024 * 1024;
const TIMEOUT_MS = 10_000;
const MAX_REDIRECTS = 3;

export type CalendarResult = { ok: true; count: number } | { ok: false; error: string };

class CalError extends Error {}

/** Holt eine Kalender-Datei. Jede Weiterleitung muss wieder zu einem erlaubten Kalender-Server führen. */
async function fetchIcs(start: URL, fetchImpl: typeof fetch): Promise<string> {
  let url = start;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    let res: Response;
    try {
      res = await fetchImpl(url.toString(), {
        redirect: "manual",
        signal: AbortSignal.timeout(TIMEOUT_MS),
        headers: { accept: "text/calendar, text/plain;q=0.5" },
        cache: "no-store",
      });
    } catch {
      throw new CalError("Kalender nicht erreichbar");
    }
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get("location");
      const next = loc ? normalizeCalendarUrl(new URL(loc, url).toString()) : null;
      if (!next) throw new CalError("Kalender nicht erreichbar");
      url = next;
      continue;
    }
    if (!res.ok || !res.body) throw new CalError(res.status === 404 ? "Kalender nicht gefunden – ist er noch öffentlich?" : "Kalender nicht erreichbar");
    const reader = res.body.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BYTES) {
        await reader.cancel();
        throw new CalError("Kalender zu groß");
      }
      chunks.push(value);
    }
    return new TextDecoder().decode(Buffer.concat(chunks));
  }
  throw new CalError("Kalender nicht erreichbar");
}

/** Lädt bis zu 5 Kalender; Zeitraum 7 Tage zurück bis 90 Tage voraus. */
export async function loadCalendars(
  urls: unknown[],
  fetchImpl: typeof fetch,
  today: DayStr,
): Promise<{ events: CalendarEvent[]; results: CalendarResult[] }> {
  const from = addDaysStr(today, -7);
  const to = addDaysStr(today, 90);
  const list = urls.slice(0, MAX_CALENDARS);
  const done = await Promise.all(
    list.map(async (raw, i): Promise<{ r: CalendarResult; ev: CalendarEvent[] }> => {
      const url = typeof raw === "string" ? normalizeCalendarUrl(raw) : null;
      if (!url) return { r: { ok: false, error: "Link ungültig" }, ev: [] };
      try {
        const text = await fetchIcs(url, fetchImpl);
        if (!/BEGIN:VCALENDAR/i.test(text.slice(0, 2000))) throw new CalError("Kein Kalender gefunden");
        let ev: CalendarEvent[];
        try {
          ev = parseIcs(text, from, to);
        } catch {
          throw new CalError("Kein Kalender gefunden");
        }
        ev = ev.map((e) => ({ ...e, id: e.id.replace(/^ical:/, `ical${i}:`) }));
        return { r: { ok: true, count: ev.length }, ev };
      } catch (e) {
        return { r: { ok: false, error: e instanceof CalError ? e.message : "Kalender nicht lesbar" }, ev: [] };
      }
    }),
  );
  const events = done
    .flatMap((d) => d.ev)
    .sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
  return { events, results: done.map((d) => d.r) };
}
