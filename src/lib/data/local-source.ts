/**
 * Datenquelle „localStorage“: Alles liegt als JSON im Browser dieses Geräts.
 */
import { todayStr } from "@/lib/date";
import { createSampleDatabase, DB_VERSION } from "./seed";
import type { DataSource } from "./source";
import type { Database } from "./types";

const KEY = "dashboard.db.v1";

/** undefined (Kopie entfernt) statt null, damit Felder sauber gelöscht werden */
function clean<T extends object>(o: T): T {
  const out = { ...o } as Record<string, unknown>;
  for (const k of Object.keys(out)) if (out[k] === undefined) delete out[k];
  return out as T;
}

let memory: Database | null = null;

function read(): Database {
  if (memory) return memory;
  let db: Database | null = null;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) db = JSON.parse(raw) as Database;
  } catch {
    db = null;
  }
  if (!db || db.version !== DB_VERSION) {
    db = createSampleDatabase(todayStr());
    write(db);
  }
  memory = db;
  return db;
}

function write(db: Database) {
  memory = db;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(db));
  } catch (e) {
    console.error("Speichern fehlgeschlagen", e);
  }
}

function update(fn: (db: Database) => Database) {
  write(fn(read()));
}

// Änderungen aus anderen Tabs übernehmen
if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (e.key === KEY) memory = null;
  });
}

export const localSource: DataSource = {
  async listCategories() {
    return read().categories;
  },
  async upsertCategory(c) {
    update((db) => {
      const exists = db.categories.some((x) => x.id === c.id);
      return {
        ...db,
        categories: exists ? db.categories.map((x) => (x.id === c.id ? c : x)) : [...db.categories, c],
      };
    });
  },
  async removeCategory(id) {
    update((db) => ({
      ...db,
      categories: db.categories.filter((c) => c.id !== id),
      todos: db.todos.map((t) => (t.categoryId === id ? clean({ ...t, categoryId: undefined }) : t)),
    }));
  },

  async listTodos() {
    return read().todos;
  },
  async insertTodo(t) {
    update((db) => ({ ...db, todos: [...db.todos, clean(t)] }));
  },
  async patchTodos(patches) {
    const map = new Map(patches.map((p) => [p.id, p.patch]));
    update((db) => ({
      ...db,
      todos: db.todos.map((t) => (map.has(t.id) ? clean({ ...t, ...map.get(t.id) }) : t)),
    }));
  },
  async removeTodo(id) {
    update((db) => ({ ...db, todos: db.todos.filter((t) => t.id !== id) }));
  },

  async listEvents() {
    return read().events;
  },
  async insertEvent(e) {
    update((db) => ({ ...db, events: [...db.events, clean(e)] }));
  },
  async patchEvent(id, patch) {
    update((db) => ({
      ...db,
      events: db.events.map((e) => (e.id === id ? clean({ ...e, ...patch }) : e)),
    }));
  },
  async removeEvent(id) {
    update((db) => ({ ...db, events: db.events.filter((e) => e.id !== id) }));
  },

  async listHealth() {
    return read().health;
  },
  async upsertHealth(entry) {
    update((db) => {
      const rest = db.health.filter((h) => h.date !== entry.date);
      return { ...db, health: [...rest, clean(entry)].sort((a, b) => (a.date < b.date ? -1 : 1)) };
    });
  },
  async removeHealth(date) {
    update((db) => ({ ...db, health: db.health.filter((h) => h.date !== date) }));
  },

  async exportAll() {
    return read();
  },
  async replaceAll(db) {
    write({ ...db, version: DB_VERSION });
  },
};
