// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { setSource } from "@/lib/data/active-source";
import { revalidate } from "@/lib/data/cache";
import { elapsedMs, pauseFocus, readFocus, resumeFocus, startFocus, stopFocus } from "@/lib/focus";
import type { Todo } from "@/lib/data/types";
import { memSource } from "./mem-source";

const todo: Todo = {
  id: "t1", title: "Bericht", priority: 2, durationMin: 30, status: "today",
  order: 0, createdAt: "2027-01-01T00:00:00.000Z", focusMin: 5,
};
let mem: ReturnType<typeof memSource>;
const T0 = 1_800_000_000_000;

beforeEach(async () => {
  localStorage.clear();
  mem = memSource([todo]);
  setSource(mem);
  await revalidate("todos");
});

describe("Fokus-Timer", () => {
  it("startet mit 25 min Ziel und merkt sich den Zustand im Browser", async () => {
    await startFocus("t1", undefined, T0);
    expect(readFocus()).toEqual({ todoId: "t1", startedAt: T0, pausedMs: 0, targetMin: 25 });
    expect(JSON.parse(localStorage.getItem("dashboard.focus.v1")!).todoId).toBe("t1");
  });

  it("Pause zählt nicht mit", async () => {
    await startFocus("t1", 25, T0);
    pauseFocus(T0 + 60_000);
    expect(elapsedMs(readFocus()!, T0 + 10 * 60_000)).toBe(60_000);
    resumeFocus(T0 + 10 * 60_000);
    expect(elapsedMs(readFocus()!, T0 + 12 * 60_000)).toBe(3 * 60_000);
  });

  it("Stopp bucht volle Minuten genau einmal", async () => {
    await startFocus("t1", 25, T0);
    expect(await stopFocus(T0 + 7 * 60_000 + 50_000)).toBe(7);
    expect(await stopFocus(T0 + 9 * 60_000)).toBe(0);
    expect(mem.db.todos[0].focusMin).toBe(12);
    expect(readFocus()).toBeNull();
  });

  it("ab 30 Sekunden wird mindestens 1 Minute gebucht, darunter nichts", async () => {
    await startFocus("t1", 25, T0);
    expect(await stopFocus(T0 + 29_000)).toBe(0);
    await startFocus("t1", 25, T0);
    expect(await stopFocus(T0 + 31_000)).toBe(1);
    expect(mem.db.todos[0].focusMin).toBe(6);
  });

  it("neuer Start bucht den laufenden Fokus vorher", async () => {
    await startFocus("t1", 25, T0);
    await startFocus("t1", 50, T0 + 3 * 60_000);
    expect(mem.db.todos[0].focusMin).toBe(8);
    expect(readFocus()?.targetMin).toBe(50);
  });

  it("kaputter Speicherinhalt wird ignoriert", () => {
    localStorage.setItem("dashboard.focus.v1", "{kaputt");
    expect(readFocus()).toBeNull();
    localStorage.setItem("dashboard.focus.v1", JSON.stringify({ todoId: 5 }));
    expect(readFocus()).toBeNull();
  });
});
