import type { DataSource } from "@/lib/data/source";
import type { Database, Todo } from "@/lib/data/types";

/** Datenquelle im Speicher – nur für Tests. */
export function memSource(todos: Todo[] = []): DataSource & { db: Database } {
  const db: Database = { version: 1, categories: [], todos: [...todos], events: [], health: [] };
  return {
    db,
    listCategories: async () => db.categories,
    upsertCategory: async () => {},
    removeCategory: async () => {},
    listTodos: async () => db.todos.map((t) => ({ ...t })),
    insertTodo: async (t) => void db.todos.push({ ...t }),
    patchTodos: async (ps) => {
      for (const p of ps) db.todos = db.todos.map((t) => (t.id === p.id ? { ...t, ...p.patch } : t));
    },
    removeTodo: async (id) => void (db.todos = db.todos.filter((t) => t.id !== id)),
    listEvents: async () => db.events,
    insertEvent: async () => {},
    patchEvent: async () => {},
    removeEvent: async () => {},
    listHealth: async () => db.health,
    upsertHealth: async () => {},
    removeHealth: async () => {},
    exportAll: async () => db,
    replaceAll: async () => {},
  };
}
