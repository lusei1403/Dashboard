import { describe, expect, it } from "vitest";
import { rowToTodo, todoToRow } from "@/lib/data/mappers";
import type { Todo } from "@/lib/data/types";

const base: Todo = { id: "t1", title: "A", priority: 2, durationMin: 30, status: "backlog", order: 1, createdAt: "2027-01-01T00:00:00.000Z" };

describe("todoToRow – neue Felder nur wenn gesetzt", () => {
  it("ohne neue Felder: keine neuen Spalten (läuft auch ohne Datenbank-Update)", () => {
    const row = todoToRow(base, "u");
    expect(Object.keys(row)).not.toContain("recurrence");
    expect(Object.keys(row)).not.toContain("subtasks");
    expect(Object.keys(row)).not.toContain("focus_min");
  });
  it("Zurücksetzen mit 'none', [] und 0 wird gesendet", () => {
    const row = todoToRow({ ...base, recurrence: "none", subtasks: [], focusMin: 0 }, "u");
    expect(row).toMatchObject({ recurrence: "none", subtasks: [], focus_min: 0 });
  });
  it("Werte werden übertragen", () => {
    const sub = [{ id: "s1", title: "Teil", done: true }];
    expect(todoToRow({ ...base, recurrence: "weekly", subtasks: sub, focusMin: 25 }, "u"))
      .toMatchObject({ recurrence: "weekly", subtasks: sub, focus_min: 25 });
  });
});

describe("rowToTodo", () => {
  const row = { ...todoToRow(base, "u") };
  it("null → nicht gesetzt", () => {
    const t = rowToTodo({ ...row, recurrence: null, subtasks: null, focus_min: null });
    expect([t.recurrence, t.subtasks, t.focusMin]).toEqual([undefined, undefined, undefined]);
  });
  it("Werte werden gelesen", () => {
    const t = rowToTodo({ ...row, recurrence: "daily", subtasks: [{ id: "s", title: "x", done: false }], focus_min: 10 });
    expect([t.recurrence, t.subtasks?.length, t.focusMin]).toEqual(["daily", 1, 10]);
  });
  it("Spalten fehlen ganz (altes Schema) → nicht gesetzt", () => {
    const t = rowToTodo(row);
    expect([t.recurrence, t.subtasks, t.focusMin]).toEqual([undefined, undefined, undefined]);
  });
});
