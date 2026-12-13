import { describe, expect, it } from "vitest";
import { countdownLabel, nextEventInfo, todayProgress } from "@/lib/today";
import type { CalendarEvent, Todo } from "@/lib/data/types";

const ev = (id: string, date: string, start: string, end: string): CalendarEvent => ({ id, title: id, date, start, end });
const t = (status: Todo["status"], extra: Partial<Todo> = {}): Todo => ({
  id: Math.random().toString(36), title: "x", priority: 2, durationMin: 30, status, order: 0, createdAt: "2027-01-01T00:00:00.000Z", ...extra,
});

describe("nextEventInfo", () => {
  const today = "2027-01-10";
  const events = [ev("a", today, "09:00", "10:00"), ev("b", today, "14:00", "15:00"), ev("x", "2027-01-11", "08:00", "09:00")];
  it("vor dem ersten Termin: bevorstehend mit Minuten", () =>
    expect(nextEventInfo(events, today, 8 * 60 + 35)).toEqual({ event: events[0], state: "upcoming", minutes: 25 }));
  it("während eines Termins: läuft, Minuten bis Ende", () =>
    expect(nextEventInfo(events, today, 9 * 60 + 40)).toEqual({ event: events[0], state: "running", minutes: 20 }));
  it("zwischen Terminen: nächster", () => expect(nextEventInfo(events, today, 11 * 60)?.event.id).toBe("b"));
  it("nach dem letzten Termin: nichts (morgen zählt nicht)", () => expect(nextEventInfo(events, today, 16 * 60)).toBeUndefined());
});

describe("countdownLabel", () => {
  it("unter einer Stunde", () => expect(countdownLabel(25)).toBe("in 25 min"));
  it("genau jetzt", () => expect(countdownLabel(0)).toBe("jetzt"));
  it("Stunden und Minuten", () => expect(countdownLabel(135)).toBe("in 2 h 15 min"));
  it("volle Stunden", () => expect(countdownLabel(120)).toBe("in 2 h"));
});

describe("todayProgress", () => {
  const today = "2027-01-10";
  it("zählt offene Heute-To-dos und heute erledigte", () => {
    const todos = [
      t("today"), t("today"),
      t("done", { completedAt: "2027-01-10T09:00:00.000Z" }),
      t("done", { completedAt: "2027-01-09T09:00:00.000Z" }), // gestern
      t("week"),
    ];
    expect(todayProgress(todos, today)).toEqual({ done: 1, total: 3 });
  });
  it("nichts geplant → 0 von 0", () => expect(todayProgress([], today)).toEqual({ done: 0, total: 0 }));
});

describe("nächster Termin mit Kalender-Abo", () => {
  it("ganztägige Termine zählen nicht als „läuft gerade“", () => {
    const evs = [
      { id: "a", title: "Feiertag", date: "2027-01-06", start: "00:00", end: "23:59", allDay: true as const, external: true as const },
      { id: "b", title: "Kino", date: "2027-01-06", start: "20:00", end: "22:00" },
    ];
    expect(nextEventInfo(evs, "2027-01-06", 600)?.event.title).toBe("Kino");
  });
});
