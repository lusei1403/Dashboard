/**
 * Abonnierte Kalender im Browser: Links speichern, Termine über /api/kalender holen,
 * zwischenspeichern (offline sichtbar) und alle 30 Minuten auffrischen.
 * Cloud-Modus: Links liegen im eigenen Supabase-Konto (user_metadata) → auf allen Geräten gleich.
 */
import { useSyncExternalStore } from "react";
import { getSupabase } from "@/lib/supabase/client";
import type { CalendarEvent } from "@/lib/data/types";

export type CalendarResult = { ok: true; count: number } | { ok: false; error: string };
export interface CalendarState {
  fetchedAt?: number;
  events: CalendarEvent[];
  results: CalendarResult[];
  loading?: boolean;
  /** Fehler des letzten Abrufs insgesamt (z. B. offline) */
  error?: string;
}

const CACHE_KEY = "dashboard.cal.v1";
const LINKS_KEY = "dashboard.cal.links.v1";
export const CALENDAR_STALE_MS = 30 * 60_000;

const EMPTY: CalendarState = { events: [], results: [] };
let state: CalendarState = EMPTY;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof localStorage === "undefined") return;
  loaded = true;
  try {
    const v = JSON.parse(localStorage.getItem(CACHE_KEY) ?? "null");
    if (v && Array.isArray(v.events) && Array.isArray(v.results)) state = { fetchedAt: v.fetchedAt, events: v.events, results: v.results };
  } catch {
    /* kaputter Zwischenspeicher → leer */
  }
}

function set(next: Partial<CalendarState>, persist = true) {
  state = { ...state, ...next };
  if (persist) {
    const { fetchedAt, events, results } = state;
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify({ fetchedAt, events, results }));
    } catch {
      /* Speicher voll – egal, nächstes Mal neu laden */
    }
  }
  listeners.forEach((l) => l());
}

export function getCalendarState(): CalendarState {
  load();
  return state;
}

export function useCalendar(): CalendarState {
  return useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    getCalendarState,
    () => EMPTY,
  );
}

const NO_EVENTS: CalendarEvent[] = [];
export function useExternalEvents(): CalendarEvent[] {
  const s = useCalendar();
  return s.events.length ? s.events : NO_EVENTS;
}

// ---------- Links ----------

export async function getCalendarLinks(): Promise<string[]> {
  const sb = getSupabase();
  if (sb) {
    // frisch vom Konto (auch auf anderen Geräten geänderte Links), offline aus der gespeicherten Sitzung
    const fresh = await sb.auth.getUser().catch(() => null);
    const user = fresh?.data.user ?? (await sb.auth.getSession()).data.session?.user;
    const v = user?.user_metadata?.calendar_urls;
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  }
  try {
    const v = JSON.parse(localStorage.getItem(LINKS_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export async function saveCalendarLinks(urls: string[]): Promise<string | null> {
  const sb = getSupabase();
  if (sb) {
    const { error } = await sb.auth.updateUser({ data: { calendar_urls: urls } });
    if (error) return "Speichern fehlgeschlagen – bist du online?";
  } else {
    localStorage.setItem(LINKS_KEY, JSON.stringify(urls));
  }
  await refreshCalendar();
  return null;
}

// ---------- Abruf ----------

let running: Promise<void> | null = null;

export function refreshCalendar(): Promise<void> {
  if (running) return running;
  running = (async () => {
    load();
    const links = await getCalendarLinks();
    if (!links.length) {
      set({ events: [], results: [], fetchedAt: Date.now(), error: undefined, loading: false });
      return;
    }
    const sb = getSupabase();
    const token = sb ? (await sb.auth.getSession()).data.session?.access_token : undefined;
    if (sb && !token) return; // nicht angemeldet
    set({ loading: true }, false);
    try {
      const res = await fetch("/api/kalender", {
        method: "POST",
        headers: { "content-type": "application/json", ...(token && { authorization: `Bearer ${token}` }) },
        body: JSON.stringify({ urls: links }),
        cache: "no-store",
      });
      if (!res.ok) throw new Error(res.status === 401 ? "Bitte neu anmelden" : "Kalender gerade nicht erreichbar");
      const body = (await res.json()) as { events: CalendarEvent[]; results: CalendarResult[] };
      set({ events: body.events, results: body.results, fetchedAt: Date.now(), error: undefined, loading: false });
    } catch (e) {
      const offline = typeof navigator !== "undefined" && !navigator.onLine;
      set({ loading: false, error: offline ? "Offline – zeige letzten Stand" : (e as Error).message || "Kalender gerade nicht erreichbar" }, false);
    }
  })().finally(() => {
    running = null;
  });
  return running;
}

/** Beim Start, alle 30 Minuten und beim Zurückkehren in die App auffrischen, wenn veraltet. */
export function startCalendarAutoRefresh(): () => void {
  const maybe = () => {
    if (document.visibilityState !== "visible") return;
    const s = getCalendarState();
    if (!s.fetchedAt || Date.now() - s.fetchedAt > CALENDAR_STALE_MS) void refreshCalendar();
  };
  maybe();
  const id = window.setInterval(maybe, 60_000);
  document.addEventListener("visibilitychange", maybe);
  window.addEventListener("online", maybe);
  return () => {
    window.clearInterval(id);
    document.removeEventListener("visibilitychange", maybe);
    window.removeEventListener("online", maybe);
  };
}

/** Beim Abmelden: Termine dieses Kontos vom Gerät entfernen. */
export function clearCalendarCache() {
  try {
    localStorage.removeItem(CACHE_KEY);
  } catch {
    /* egal */
  }
  set({ ...EMPTY, fetchedAt: undefined, error: undefined }, false);
}

/** Eigene Termine und Kalender-Termine zusammen, sortiert: Tag, ganztägig zuerst, dann Uhrzeit. */
export function mergeEvents(own: CalendarEvent[], ext: CalendarEvent[]): CalendarEvent[] {
  if (!ext.length) return own;
  const key = (x: CalendarEvent) => `${x.date}${x.allDay ? "0" : "1"}${x.start}`;
  return [...own, ...ext].sort((a, b) => key(a).localeCompare(key(b)));
}
