/**
 * Mini-Zwischenspeicher für Abfragen. Die Oberfläche liest über Hooks,
 * Änderungen aktualisieren den Speicher sofort (optimistisch) und laden dann neu.
 */
type Listener = () => void;

export type QueryKey = "categories" | "todos" | "events" | "health";

const cache = new Map<QueryKey, unknown>();
const listeners = new Map<QueryKey, Set<Listener>>();
const fetchers = new Map<QueryKey, () => Promise<unknown>>();
const inflight = new Map<QueryKey, Promise<void>>();

export function registerFetcher(key: QueryKey, fn: () => Promise<unknown>) {
  fetchers.set(key, fn);
}

export function getCached<T>(key: QueryKey): T | undefined {
  return cache.get(key) as T | undefined;
}

export function setCached<T>(key: QueryKey, value: T) {
  cache.set(key, value);
  listeners.get(key)?.forEach((l) => l());
}

export function updateCached<T>(key: QueryKey, fn: (prev: T) => T) {
  const prev = cache.get(key) as T | undefined;
  if (prev !== undefined) setCached(key, fn(prev));
}

export function subscribe(key: QueryKey, l: Listener): () => void {
  if (!listeners.has(key)) listeners.set(key, new Set());
  listeners.get(key)!.add(l);
  return () => listeners.get(key)!.delete(l);
}

/** Lädt die Daten (erneut) von der Datenquelle. */
export function revalidate(key: QueryKey): Promise<void> {
  const existing = inflight.get(key);
  if (existing) return existing;
  const fn = fetchers.get(key);
  if (!fn) return Promise.resolve();
  const p = fn()
    .then((v) => setCached(key, v))
    .catch((e) => console.error(`Laden von ${key} fehlgeschlagen`, e))
    .finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}

export function revalidateAll() {
  (["categories", "todos", "events", "health"] as QueryKey[]).forEach((k) => {
    if (cache.has(k) || listeners.get(k)?.size) void revalidate(k);
  });
}

/** Alles vergessen (z. B. beim Konto-Wechsel) – die Oberfläche zeigt kurz Platzhalter. */
export function resetCache() {
  const keys = [...cache.keys()];
  cache.clear();
  keys.forEach((k) => listeners.get(k)?.forEach((l) => l()));
  revalidateAll();
}
