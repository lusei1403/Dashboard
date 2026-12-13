import { describe, expect, it } from "vitest";
import { streakDays, weekSummary } from "@/lib/stats";
import type { HealthEntry, Todo } from "@/lib/data/types";

// Mittag Wiener Zeit → eindeutig dieser Tag
const done = (day: string, extra: Partial<Todo> = {}): Todo => ({
  id: Math.random().toString(36), title: "x", priority: 2, durationMin: 30, status: "done",
  order: 0, createdAt: `${day}T08:00:00.000Z`, completedAt: `${day}T11:00:00.000Z`, ...extra,
});
const open = (): Todo => ({ ...done("2027-01-10"), status: "today", completedAt: undefined });

describe("streakDays", () => {
  const today = "2027-01-10";
  it("heute, gestern, vorgestern → 3", () =>
    expect(streakDays([done("2027-01-10"), done("2027-01-09"), done("2027-01-08"), done("2027-01-08")], today)).toBe(3));
  it("nur gestern → 1 (heute zählt noch nicht als Unterbrechung)", () => expect(streakDays([done("2027-01-09")], today)).toBe(1));
  it("Lücke vorgestern → zählt ab gestern rückwärts bis zur Lücke", () =>
    expect(streakDays([done("2027-01-10"), done("2027-01-09"), done("2027-01-07")], today)).toBe(2));
  it("letztes Erledigen vor 2 Tagen → 0", () => expect(streakDays([done("2027-01-08")], today)).toBe(0));
  it("nichts erledigt → 0", () => expect(streakDays([open()], today)).toBe(0));
  it("23:30 Wiener Zeit zählt für denselben Tag", () =>
    expect(streakDays([done("2027-01-10", { completedAt: "2027-01-09T22:30:00.000Z" })], today)).toBe(1));
});

describe("weekSummary", () => {
  const week = "2027-01-04"; // Montag
  const todos = [
    done("2027-01-04", { focusMin: 25 }), done("2027-01-06"), done("2027-01-06", { focusMin: 50 }),
    done("2027-01-11"), done("2027-01-03"), open(),
  ];
  const h = (date: string, sleepMin?: number, steps?: number): HealthEntry => ({ date, sleepMin, steps });
  const health = [h("2027-01-04", 420, 8000), h("2027-01-05", 480), h("2027-01-10", undefined, 10000), h("2027-01-11", 600, 20000)];
  const s = weekSummary(todos, health, week);
  it("zählt nur Erledigte dieser Woche", () => expect(s.done).toBe(3));
  it("summiert Fokusminuten der Woche", () => expect(s.focusMin).toBe(75));
  it("Schlaf-Schnitt ohne leere Tage", () => expect(s.avgSleepMin).toBe(450));
  it("Schritte-Schnitt ohne leere Tage", () => expect(s.avgSteps).toBe(9000));
  it("bester Tag = meiste Erledigte", () => expect(s.bestDay).toBe("2027-01-06"));
  it("7 Tage pro Tag", () => {
    expect(s.perDay).toHaveLength(7);
    expect(s.perDay[2]).toEqual({ day: "2027-01-06", done: 2 });
  });
  it("leere Woche: keine Schnitte, kein bester Tag", () => {
    const e = weekSummary([], [], "2030-01-07");
    expect([e.done, e.focusMin, e.avgSleepMin, e.avgSteps, e.bestDay]).toEqual([0, 0, undefined, undefined, undefined]);
  });
});
