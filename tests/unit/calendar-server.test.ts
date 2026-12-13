import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { loadCalendars } from "@/lib/calendar-server";

const ics = readFileSync("tests/fixtures/icloud.ics", "utf8");
const ICLOUD = "webcal://p52-caldav.icloud.com/published/2/geheim";

type Call = string;
function fakeFetch(routes: Record<string, () => Response>) {
  const calls: Call[] = [];
  const f = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const u = String(input);
    calls.push(u);
    expect(init?.redirect).toBe("manual");
    const r = routes[u];
    return r ? r() : new Response("nope", { status: 404 });
  }) as typeof fetch;
  return { f, calls };
}

describe("Kalender auf dem Server laden", () => {
  it("lädt den iCloud-Link und liefert Termine im Zeitraum", async () => {
    const { f } = fakeFetch({ "https://p52-caldav.icloud.com/published/2/geheim": () => new Response(ics) });
    const r = await loadCalendars([ICLOUD], f, "2027-01-10");
    expect(r.results).toEqual([{ ok: true, count: expect.any(Number) }]);
    expect(r.events.some((e) => e.title === "Nachtzug")).toBe(true);
    expect(r.events.every((e) => e.id.startsWith("ical0:"))).toBe(true);
  });
  it("folgt Weiterleitungen zu einem anderen iCloud-Server", async () => {
    const { f, calls } = fakeFetch({
      "https://p52-caldav.icloud.com/published/2/geheim": () =>
        new Response(null, { status: 301, headers: { location: "https://p61-caldav.icloud.com/published/2/geheim" } }),
      "https://p61-caldav.icloud.com/published/2/geheim": () => new Response(ics),
    });
    const r = await loadCalendars([ICLOUD], f, "2027-01-10");
    expect(r.results[0].ok).toBe(true);
    expect(calls).toHaveLength(2);
  });
  it("Weiterleitung auf fremden Server wird nicht befolgt", async () => {
    const { f, calls } = fakeFetch({
      "https://p52-caldav.icloud.com/published/2/geheim": () =>
        new Response(null, { status: 302, headers: { location: "http://169.254.169.254/latest" } }),
    });
    const r = await loadCalendars([ICLOUD], f, "2027-01-10");
    expect(r.results[0]).toEqual({ ok: false, error: "Kalender nicht erreichbar" });
    expect(calls).toHaveLength(1);
  });
  it("ungültiger Link wird gar nicht abgerufen", async () => {
    const { f, calls } = fakeFetch({});
    const r = await loadCalendars(["https://evil.com/a.ics"], f, "2027-01-10");
    expect(r.results[0]).toEqual({ ok: false, error: "Link ungültig" });
    expect(calls).toHaveLength(0);
  });
  it("zu große oder kaputte Datei → verständlicher Fehler", async () => {
    const big = "BEGIN:VCALENDAR\n" + "X".repeat(5_300_000);
    const { f } = fakeFetch({ "https://p52-caldav.icloud.com/published/2/geheim": () => new Response(big) });
    expect((await loadCalendars([ICLOUD], f, "2027-01-10")).results[0]).toEqual({ ok: false, error: "Kalender zu groß" });
    const { f: f2 } = fakeFetch({ "https://p52-caldav.icloud.com/published/2/geheim": () => new Response("<html>") });
    expect((await loadCalendars([ICLOUD], f2, "2027-01-10")).results[0]).toEqual({ ok: false, error: "Kein Kalender gefunden" });
  });
  it("höchstens 5 Links; ein Fehler stoppt die anderen nicht", async () => {
    const { f, calls } = fakeFetch({ "https://p52-caldav.icloud.com/published/2/geheim": () => new Response(ics) });
    const r = await loadCalendars(["kaputt", ICLOUD, ICLOUD, ICLOUD, ICLOUD, ICLOUD, ICLOUD], f, "2027-01-10");
    expect(r.results).toHaveLength(5);
    expect(r.results[0].ok).toBe(false);
    expect(r.results[1].ok).toBe(true);
    expect(calls.length).toBe(4);
  });
});
