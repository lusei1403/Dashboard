import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { normalizeCalendarUrl, parseIcs } from "@/lib/ics";

const ics = readFileSync("tests/fixtures/icloud.ics", "utf8");
const ev = parseIcs(ics, "2027-01-01", "2027-01-31");
const pick = (title: string) => ev.filter((e) => e.title === title).map((e) => `${e.date} ${e.start}-${e.end}`);

describe("Kalender-Datei lesen", () => {
  it("einzelner Termin mit Ort, Wiener Zeit, als externer Termin", () => {
    const z = ev.find((e) => e.title === "Zahnarzt")!;
    expect(z).toMatchObject({ date: "2027-01-05", start: "09:00", end: "10:00", location: "Praxis Dr. Huber, Wien", external: true });
    expect(z.id).toMatch(/^ical:/);
  });
  it("wöchentliche Wiederholung ohne ausgelassenen Tag, mit verschobenem Einzeltermin", () => {
    expect(pick("Team-Meeting")).toEqual(["2027-01-04 08:30-09:00", "2027-01-25 08:30-09:00"]);
    expect(pick("Team-Meeting (verschoben)")).toEqual(["2027-01-18 10:00-10:30"]);
  });
  it("ganztägig und mehrtägig", () => {
    expect(ev.filter((e) => e.title === "Feiertag").map((e) => [e.date, e.allDay])).toEqual([["2027-01-06", true]]);
    expect(ev.filter((e) => e.title === "Skiurlaub").map((e) => e.date)).toEqual(["2027-01-08", "2027-01-09", "2027-01-10"]);
  });
  it("über Mitternacht wird auf zwei Tage geteilt", () => {
    expect(pick("Nachtzug")).toEqual(["2027-01-12 22:00-23:59", "2027-01-13 00:00-02:00"]);
  });
  it("UTC-Zeit wird nach Wien umgerechnet, ohne Zeitzone gilt Wiener Zeit", () => {
    expect(pick("Call mit New York")).toEqual(["2027-01-15 13:00-14:00"]);
    expect(pick("(Ohne Titel)")).toEqual(["2027-01-16 18:00-19:00"]);
  });
  it("abgesagte und Termine außerhalb des Zeitraums fehlen, sortiert nach Zeit", () => {
    expect(ev.some((e) => e.title === "Abgesagt" || e.title === "Zu alt")).toBe(false);
    const keys = ev.map((e) => e.date + e.start);
    expect([...keys].sort()).toEqual(keys);
    expect(new Set(ev.map((e) => e.id)).size).toBe(ev.length);
  });
  it("kaputte Datei → Fehler", () => {
    expect(() => parseIcs("hallo", "2027-01-01", "2027-01-31")).toThrow();
  });
});

describe("Kalender-Link prüfen", () => {
  const ok = (s: string) => normalizeCalendarUrl(s)?.toString();
  it("iCloud-Link (webcal) wird zu https", () => {
    expect(ok("  webcal://p52-caldav.icloud.com/published/2/MTIzNDU2 ")).toBe("https://p52-caldav.icloud.com/published/2/MTIzNDU2");
    expect(ok("https://p7-caldav.icloud.com/published/2/abc")).toBe("https://p7-caldav.icloud.com/published/2/abc");
    expect(ok("https://calendar.google.com/calendar/ical/x/basic.ics")).toBeTruthy();
  });
  it.each([
    "http://p52-caldav.icloud.com/published/2/abc",
    "https://evil.com/x.ics",
    "https://p52-caldav.icloud.com.evil.com/x",
    "https://user:pw@p52-caldav.icloud.com/x",
    "https://p52-caldav.icloud.com:8443/x",
    "https://caldav.icloud.com/x",
    "javascript:alert(1)",
    "https://localhost/x",
    "https://127.0.0.1/x",
    "",
    "kein link",
  ])("abgelehnt: %s", (s) => expect(normalizeCalendarUrl(s)).toBeNull());
});
