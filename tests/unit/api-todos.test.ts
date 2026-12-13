import { beforeEach, describe, expect, it } from "vitest";
import { setSource } from "@/lib/data/active-source";
import { revalidate } from "@/lib/data/cache";
import { addFocusMinutes, setTodoDone, toggleSubtask } from "@/lib/data/api";
import { addDaysStr, todayStr } from "@/lib/date";
import { nextOccurrence } from "@/lib/recurrence";
import type { Todo } from "@/lib/data/types";
import { memSource } from "./mem-source";

const today = todayStr();
const weekly: Todo = {
  id: "w1", title: "Pflanzen gießen", priority: 2, durationMin: 10, status: "today", plannedDate: today,
  order: 0, createdAt: "2027-01-01T00:00:00.000Z", recurrence: "weekly",
  subtasks: [{ id: "s1", title: "Balkon", done: true }, { id: "s2", title: "Küche", done: false }], focusMin: 20,
};
let mem: ReturnType<typeof memSource>;

beforeEach(async () => {
  mem = memSource([weekly]);
  setSource(mem);
  await revalidate("todos");
});

const others = () => mem.db.todos.filter((t) => t.id !== "w1");

describe("wiederkehrende To-dos", () => {
  it("Erledigen erzeugt genau ein Folge-To-do eine Woche später", async () => {
    await setTodoDone("w1", true);
    expect(mem.db.todos.find((t) => t.id === "w1")?.status).toBe("done");
    expect(others()).toHaveLength(1);
    const n = others()[0];
    expect(n.title).toBe("Pflanzen gießen");
    expect(n.plannedDate).toBe(nextOccurrence(today, "weekly"));
    expect(n.recurrence).toBe("weekly");
    expect(n.status).not.toBe("done");
  });
  it("Folge-To-do: Unteraufgaben zurückgesetzt, Fokuszeit 0", async () => {
    await setTodoDone("w1", true);
    const n = others()[0];
    expect(n.subtasks?.map((s) => s.done)).toEqual([false, false]);
    expect(n.subtasks?.map((s) => s.id)).not.toContain("s1");
    expect(n.focusMin).toBe(0);
  });
  it("Fälligkeit wandert mit (bleibt nicht in der Vergangenheit)", async () => {
    mem = memSource([{ ...weekly, dueDate: addDaysStr(today, 1) }]);
    setSource(mem);
    await revalidate("todos");
    await setTodoDone("w1", true);
    expect(others()[0].dueDate).toBe(addDaysStr(today, 8));
  });
  it("zu spät erledigt → nächster Termin liegt in der Zukunft", async () => {
    mem = memSource([{ ...weekly, recurrence: "daily", plannedDate: addDaysStr(today, -3), status: "today" }]);
    setSource(mem);
    await revalidate("todos");
    await setTodoDone("w1", true);
    expect(others()[0].plannedDate).toBe(addDaysStr(today, 1));
  });
  it("Rückgängig entfernt das Folge-To-do wieder", async () => {
    await setTodoDone("w1", true);
    await setTodoDone("w1", false);
    expect(others()).toHaveLength(0);
    expect(mem.db.todos[0].status).not.toBe("done");
  });
  it("Erledigen, Rückgängig, Erledigen → wieder genau ein Folge-To-do", async () => {
    await setTodoDone("w1", true);
    await setTodoDone("w1", false);
    await setTodoDone("w1", true);
    expect(others()).toHaveLength(1);
  });
  it("Ohne Wiederholung entsteht nichts Neues", async () => {
    mem = memSource([{ ...weekly, recurrence: "none" }]);
    setSource(mem);
    await revalidate("todos");
    await setTodoDone("w1", true);
    expect(mem.db.todos).toHaveLength(1);
  });
});

describe("Unteraufgaben und Fokus", () => {
  it("toggleSubtask schaltet nur die eine Unteraufgabe um", async () => {
    await toggleSubtask("w1", "s2");
    expect(mem.db.todos[0].subtasks?.map((s) => s.done)).toEqual([true, true]);
  });
  it("addFocusMinutes summiert", async () => {
    await addFocusMinutes("w1", 25);
    await addFocusMinutes("w1", 25);
    expect(mem.db.todos[0].focusMin).toBe(70);
  });
  it("addFocusMinutes ignoriert 0 und negative Werte", async () => {
    await addFocusMinutes("w1", 0);
    await addFocusMinutes("w1", -5);
    expect(mem.db.todos[0].focusMin).toBe(20);
  });
});
