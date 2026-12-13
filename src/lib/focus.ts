import { useSyncExternalStore } from "react";
import { addFocusMinutes } from "@/lib/data/api";

/**
 * Fokus-Timer: ein laufender Fokus pro Gerät, im Browser gespeichert,
 * damit er Neuladen und Seitenwechsel übersteht. Beim Stopp werden die
 * Minuten einmalig auf das To-do gebucht.
 */
export type FocusState = {
  todoId: string;
  startedAt: number;
  pausedMs: number;
  pausedAt?: number;
  targetMin: number;
};

const KEY = "dashboard.focus.v1";
const listeners = new Set<() => void>();
let cacheRaw: string | null | undefined;
let cacheVal: FocusState | null = null;

function valid(v: unknown): v is FocusState {
  const s = v as FocusState;
  return (
    !!s &&
    typeof s.todoId === "string" &&
    Number.isFinite(s.startedAt) &&
    Number.isFinite(s.pausedMs) &&
    Number.isFinite(s.targetMin) &&
    (s.pausedAt === undefined || Number.isFinite(s.pausedAt))
  );
}

export function readFocus(): FocusState | null {
  if (typeof localStorage === "undefined") return null;
  const raw = localStorage.getItem(KEY);
  if (raw === cacheRaw) return cacheVal;
  cacheRaw = raw;
  try {
    const v = raw ? JSON.parse(raw) : null;
    cacheVal = valid(v) ? v : null;
  } catch {
    cacheVal = null;
  }
  return cacheVal;
}

function write(s: FocusState | null) {
  if (s) localStorage.setItem(KEY, JSON.stringify(s));
  else localStorage.removeItem(KEY);
  listeners.forEach((l) => l());
}

export function elapsedMs(s: FocusState, now = Date.now()): number {
  return Math.max(0, (s.pausedAt ?? now) - s.startedAt - s.pausedMs);
}

export async function startFocus(todoId: string, targetMin = 25, now = Date.now()): Promise<void> {
  await stopFocus(now);
  write({ todoId, startedAt: now, pausedMs: 0, targetMin });
}

export function pauseFocus(now = Date.now()) {
  const s = readFocus();
  if (s && s.pausedAt === undefined) write({ ...s, pausedAt: now });
}

export function resumeFocus(now = Date.now()) {
  const s = readFocus();
  if (s && s.pausedAt !== undefined) {
    const { pausedAt, ...rest } = s;
    write({ ...rest, pausedMs: s.pausedMs + Math.max(0, now - pausedAt) });
  }
}

/** Beendet den Fokus und bucht die Minuten. Gibt die gebuchten Minuten zurück. */
export async function stopFocus(now = Date.now()): Promise<number> {
  const s = readFocus();
  if (!s) return 0;
  write(null); // zuerst löschen: ein zweiter Aufruf bucht nichts mehr
  const ms = elapsedMs(s, now);
  let min = Math.floor(ms / 60_000);
  if (min === 0 && ms >= 30_000) min = 1;
  if (min > 0) await addFocusMinutes(s.todoId, min);
  return min;
}

function subscribe(l: () => void) {
  listeners.add(l);
  const onStorage = (e: StorageEvent) => e.key === KEY && l();
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(l);
    window.removeEventListener("storage", onStorage);
  };
}

export function useFocus(): FocusState | null {
  return useSyncExternalStore(subscribe, readFocus, () => null);
}
