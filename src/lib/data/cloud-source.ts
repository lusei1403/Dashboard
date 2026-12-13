/**
 * Datenquelle „Supabase“ mit Offline-Unterstützung:
 *  - Ein Abbild aller Daten liegt zusätzlich im Browser → sofortiger Start, auch offline.
 *  - Änderungen werden sofort lokal angewendet und in eine Warteschlange gelegt,
 *    die zu Supabase hochgeladen wird, sobald eine Verbindung besteht.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  categoryToRow,
  clean,
  eventToRow,
  healthToRow,
  rowToCategory,
  rowToEvent,
  rowToHealth,
  rowToTodo,
  todoToRow,
  type Row,
  type Table,
} from "./mappers";
import { DB_VERSION } from "./seed";
import type { DataSource } from "./source";
import type { CalendarEvent, Category, Database, HealthEntry, Todo } from "./types";

type Item = Category | Todo | CalendarEvent | HealthEntry;
export type Op =
  | { kind: "upsert"; table: Table; items: Item[] }
  | { kind: "delete"; table: Table; key: string }
  | { kind: "deleteAll"; table: Table };

const KEY_FIELD: Record<Table, "id" | "date"> = {
  categories: "id",
  todos: "id",
  events: "id",
  health_entries: "date",
};
const DB_FIELD: Record<Table, keyof Omit<Database, "version">> = {
  categories: "categories",
  todos: "todos",
  events: "events",
  health_entries: "health",
};

export const emptyDb = (): Database => ({ version: DB_VERSION, categories: [], todos: [], events: [], health: [] });

function itemKey(table: Table, item: Item): string {
  return String((item as unknown as Record<string, unknown>)[KEY_FIELD[table]]);
}

/** Wendet eine Änderung auf ein Datenabbild an (rein, ohne Netz). */
export function applyOp(db: Database, op: Op): Database {
  const field = DB_FIELD[op.table];
  const list = db[field] as Item[];
  let next: Item[];
  if (op.kind === "deleteAll") next = [];
  else if (op.kind === "delete") next = list.filter((x) => itemKey(op.table, x) !== op.key);
  else {
    const map = new Map(list.map((x) => [itemKey(op.table, x), x]));
    for (const item of op.items) map.set(itemKey(op.table, item), clean(item));
    next = [...map.values()];
  }
  if (op.table === "health_entries") (next as HealthEntry[]).sort((a, b) => (a.date < b.date ? -1 : 1));
  return { ...db, [field]: next };
}

function toRow(table: Table, item: Item, userId: string): Row {
  switch (table) {
    case "categories":
      return categoryToRow(item as Category, userId);
    case "todos":
      return todoToRow(item as Todo, userId);
    case "events":
      return eventToRow(item as CalendarEvent, userId);
    case "health_entries":
      return healthToRow(item as HealthEntry, userId);
  }
}

// ---------- Sync-Status für die Oberfläche ----------

export interface SyncStatus {
  pending: number;
  syncing: boolean;
  online: boolean;
  lastSyncAt?: number;
  error?: string;
}

let status: SyncStatus = { pending: 0, syncing: false, online: true };
const statusListeners = new Set<() => void>();

function setStatus(patch: Partial<SyncStatus>) {
  status = { ...status, ...patch };
  statusListeners.forEach((l) => l());
}
/** Vom Browser gemeldet: Internet weg / wieder da. */
export function setOnline(online: boolean) {
  if (status.online !== online) setStatus({ online });
}

const browserOffline = () => typeof navigator !== "undefined" && navigator.onLine === false;

export const syncStatusStore = {
  get: () => status,
  subscribe: (l: () => void) => {
    statusListeners.add(l);
    return () => statusListeners.delete(l);
  },
};

/** Fehlertext, wenn supabase/migration-002.sql noch nicht ausgeführt wurde. */
export const MISSING_UPDATE = "Datenbank-Update fehlt";

// ---------- Cloud-Datenquelle ----------

export interface CloudSource extends DataSource {
  userId: string;
  /** Warteschlange hochladen und aktuelle Daten holen. true = Daten haben sich geändert. */
  sync(): Promise<boolean>;
  /** Wurde für dieses Konto schon einmal etwas angelegt? */
  isEmpty(): Promise<boolean>;
  /** Lokales Abbild und Warteschlange dieses Geräts löschen (beim Abmelden). */
  forget(): void;
}

export function createCloudSource(
  sb: SupabaseClient,
  userId: string,
  /** Wird aufgerufen, wenn ein nachgeholter Abgleich neue Daten gebracht hat. */
  onChange?: () => void,
): CloudSource {
  const SNAP_KEY = `dashboard.cloud.v1.${userId}`;
  const OUTBOX_KEY = `dashboard.outbox.v1.${userId}`;

  const load = <T,>(key: string): T | null => {
    try {
      const raw = localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : null;
    } catch {
      return null;
    }
  };
  const save = (key: string, value: unknown) => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      console.error("Speichern im Browser fehlgeschlagen", e);
    }
  };

  let snapshot: Database | null = load<Database>(SNAP_KEY);
  let outbox: Op[] = load<Op[]>(OUTBOX_KEY) ?? [];
  let flushing: Promise<void> | null = null;
  let syncing: Promise<boolean> | null = null;
  let syncAgain = false;
  let networkFailed = false;
  let forgotten = false;
  setStatus({ pending: outbox.length, error: undefined });

  const persist = () => {
    if (forgotten) return;
    if (snapshot) save(SNAP_KEY, snapshot);
    save(OUTBOX_KEY, outbox);
    setStatus({ pending: outbox.length });
  };

  function isTransient(statusCode: number) {
    return statusCode === 0 || statusCode === 401 || statusCode === 408 || statusCode === 429 || statusCode >= 500;
  }

  /** Spalte fehlt in der Datenbank (Update 002 noch nicht ausgeführt)? */
  function isMissingColumn(r: { code?: string; message?: string }) {
    return r.code === "PGRST204" || r.code === "42703" || /column .* (does not exist|of .* in the schema cache)/i.test(r.message ?? "");
  }

  async function send(op: Op): Promise<{ ok: boolean; status: number; message?: string; code?: string }> {
    const q = sb.from(op.table);
    if (op.kind === "upsert") {
      if (!op.items.length) return { ok: true, status: 200 };
      const rows = op.items.map((i) => toRow(op.table, i, userId));
      const onConflict = op.table === "health_entries" ? "user_id,date" : "user_id,id";
      const { error, status: s } = await q.upsert(rows, { onConflict });
      return { ok: !error, status: s, message: error?.message, code: error?.code };
    }
    if (op.kind === "delete") {
      const { error, status: s } = await q.delete().eq("user_id", userId).eq(KEY_FIELD[op.table], op.key);
      return { ok: !error, status: s, message: error?.message };
    }
    const { error, status: s } = await q.delete().eq("user_id", userId);
    return { ok: !error, status: s, message: error?.message };
  }

  /** Lädt die Warteschlange der Reihe nach hoch. */
  function flush(): Promise<void> {
    if (flushing) return flushing;
    flushing = (async () => {
      networkFailed = false;
      while (outbox.length && !forgotten) {
        let res: { ok: boolean; status: number; message?: string; code?: string };
        try {
          res = await send(outbox[0]);
        } catch (e) {
          res = { ok: false, status: 0, message: String(e) };
        }
        if (!res.ok && isTransient(res.status)) {
          if (res.status === 0) networkFailed = true;
          setStatus({ online: res.status !== 0 ? status.online : false });
          break; // später erneut versuchen
        }
        if (!res.ok && isMissingColumn(res)) {
          // Nicht verwerfen: nach dem Datenbank-Update wird es hochgeladen
          setStatus({ error: MISSING_UPDATE });
          break;
        }
        if (!res.ok) {
          console.error("Änderung von Supabase abgelehnt", res.message, outbox[0]);
          setStatus({ error: res.message });
        }
        outbox = outbox.slice(1);
        persist();
        if (res.ok) setStatus({ online: true, ...(status.error === MISSING_UPDATE && { error: undefined }) });
      }
    })().finally(() => {
      flushing = null;
    });
    return flushing;
  }

  async function fetchAll(table: Table): Promise<Row[]> {
    const rows: Row[] = [];
    const page = 1000;
    for (let from = 0; ; from += page) {
      const { data, error } = await sb
        .from(table)
        .select("*")
        .eq("user_id", userId)
        .range(from, from + page - 1);
      if (error) throw new Error(error.message);
      rows.push(...(data as Row[]));
      if (!data || data.length < page) break;
    }
    return rows;
  }

  function sync(): Promise<boolean> {
    if (syncing) {
      // läuft schon (evtl. noch mit altem Netzstatus) → danach gleich nochmal
      syncAgain = true;
      return syncing;
    }
    setStatus({ syncing: true });
    syncing = (async () => {
      await flush();
      if (networkFailed || browserOffline()) {
        // offline: nicht minutenlang auf Antworten warten, lokales Abbild reicht
        setStatus({ online: false });
        if (!snapshot) snapshot = emptyDb();
        return false;
      }
      try {
        const [c, t, e, h] = await Promise.all(
          (["categories", "todos", "events", "health_entries"] as Table[]).map(fetchAll),
        );
        let remote: Database = {
          version: DB_VERSION,
          categories: c.map(rowToCategory),
          todos: t.map(rowToTodo),
          events: e.map(rowToEvent),
          health: h.map(rowToHealth).sort((a, b) => (a.date < b.date ? -1 : 1)),
        };
        // noch nicht hochgeladene Änderungen dieses Geräts obendrauf
        for (const op of outbox) remote = applyOp(remote, op);
        const changed = JSON.stringify(remote) !== JSON.stringify(snapshot);
        snapshot = remote;
        persist();
        setStatus({ online: true, lastSyncAt: Date.now() });
        return changed;
      } catch (err) {
        console.warn("Synchronisieren nicht möglich", err);
        setStatus({ online: typeof navigator !== "undefined" ? navigator.onLine && status.online : false });
        if (!snapshot) {
          snapshot = emptyDb();
        }
        return false;
      }
    })().finally(() => {
      syncing = null;
      setStatus({ syncing: false });
      if (syncAgain && !forgotten) {
        syncAgain = false;
        void sync().then((changed) => changed && onChange?.());
      }
    });
    return syncing;
  }

  async function db(): Promise<Database> {
    if (!snapshot) await sync();
    return snapshot ?? emptyDb();
  }

  /** Lokal anwenden, in die Warteschlange legen, Hochladen anstoßen. */
  function commit(...ops: Op[]) {
    let next = snapshot ?? emptyDb();
    for (const op of ops) next = applyOp(next, op);
    snapshot = next;
    outbox = [...outbox, ...ops];
    persist();
    void flush();
  }

  return {
    userId,
    sync,
    async isEmpty() {
      const d = await db();
      return !d.categories.length && !d.todos.length && !d.events.length && !d.health.length;
    },
    forget() {
      forgotten = true;
      localStorage.removeItem(SNAP_KEY);
      localStorage.removeItem(OUTBOX_KEY);
      setStatus({ pending: 0, error: undefined });
    },

    async listCategories() {
      return (await db()).categories;
    },
    async upsertCategory(c) {
      commit({ kind: "upsert", table: "categories", items: [c] });
    },
    async removeCategory(id) {
      const d = await db();
      const affected = d.todos.filter((t) => t.categoryId === id).map((t) => ({ ...t, categoryId: undefined }));
      commit({ kind: "upsert", table: "todos", items: affected }, { kind: "delete", table: "categories", key: id });
    },

    async listTodos() {
      return (await db()).todos;
    },
    async insertTodo(t) {
      commit({ kind: "upsert", table: "todos", items: [t] });
    },
    async patchTodos(patches) {
      const d = await db();
      const byId = new Map(d.todos.map((t) => [t.id, t]));
      const items = patches
        .filter((p) => byId.has(p.id))
        .map((p) => ({ ...byId.get(p.id)!, ...p.patch }) as Todo);
      commit({ kind: "upsert", table: "todos", items });
    },
    async removeTodo(id) {
      commit({ kind: "delete", table: "todos", key: id });
    },

    async listEvents() {
      return (await db()).events;
    },
    async insertEvent(e) {
      commit({ kind: "upsert", table: "events", items: [e] });
    },
    async patchEvent(id, patch) {
      const d = await db();
      const ev = d.events.find((e) => e.id === id);
      if (ev) commit({ kind: "upsert", table: "events", items: [{ ...ev, ...patch }] });
    },
    async removeEvent(id) {
      commit({ kind: "delete", table: "events", key: id });
    },

    async listHealth() {
      return (await db()).health;
    },
    async upsertHealth(entry) {
      commit({ kind: "upsert", table: "health_entries", items: [entry] });
    },
    async removeHealth(date) {
      commit({ kind: "delete", table: "health_entries", key: date });
    },

    async exportAll() {
      return db();
    },
    async replaceAll(next) {
      await db();
      commit(
        { kind: "deleteAll", table: "todos" },
        { kind: "deleteAll", table: "events" },
        { kind: "deleteAll", table: "health_entries" },
        { kind: "deleteAll", table: "categories" },
        { kind: "upsert", table: "categories", items: next.categories ?? [] },
        { kind: "upsert", table: "todos", items: next.todos ?? [] },
        { kind: "upsert", table: "events", items: next.events ?? [] },
        { kind: "upsert", table: "health_entries", items: next.health ?? [] },
      );
    },
  };
}
