// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createCloudSource, syncStatusStore } from "@/lib/data/cloud-source";
import type { Todo } from "@/lib/data/types";

/** Supabase-Ersatz: kennt die neuen Spalten noch nicht (Update 002 fehlt). */
function oldSchemaClient() {
  const calls: unknown[] = [];
  const q = {
    upsert: async (rows: Record<string, unknown>[]) => {
      calls.push(rows);
      const bad = rows.some((r) => "recurrence" in r || "subtasks" in r || "focus_min" in r);
      return bad
        ? { error: { code: "PGRST204", message: "Could not find the 'recurrence' column of 'todos' in the schema cache" }, status: 400 }
        : { error: null, status: 201 };
    },
  };
  return { calls, client: { from: () => q } as unknown as SupabaseClient };
}

const todo: Todo = { id: "t1", title: "A", priority: 2, durationMin: 30, status: "backlog", order: 0, createdAt: "2027-01-01T00:00:00.000Z" };

describe("Datenbank-Update fehlt", () => {
  it("altes To-do ohne neue Felder wird normal hochgeladen", async () => {
    const { client } = oldSchemaClient();
    const s = createCloudSource(client, "u1");
    await s.insertTodo(todo);
    await new Promise((r) => setTimeout(r, 10));
    expect(syncStatusStore.get().pending).toBe(0);
    expect(syncStatusStore.get().error).toBeUndefined();
  });
  it("neues Feld: Änderung bleibt in der Warteschlange, Hinweis erscheint", async () => {
    const { client } = oldSchemaClient();
    const s = createCloudSource(client, "u2");
    await s.insertTodo({ ...todo, id: "t2", recurrence: "weekly" });
    await new Promise((r) => setTimeout(r, 10));
    expect(syncStatusStore.get().pending).toBe(1);
    expect(syncStatusStore.get().error).toBe("Datenbank-Update fehlt");
  });
});
