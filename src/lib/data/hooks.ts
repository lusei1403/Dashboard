"use client";

import { useEffect, useMemo, useSyncExternalStore } from "react";
import { getCached, revalidate, subscribe, type QueryKey } from "./cache";
import "./api"; // registriert die Lade-Funktionen
import type { CalendarEvent, Category, HealthEntry, Todo } from "./types";
import { mergeEvents, useExternalEvents } from "@/lib/calendar";

function useQuery<T>(key: QueryKey): T | undefined {
  const value = useSyncExternalStore(
    (cb) => subscribe(key, cb),
    () => getCached<T>(key),
    () => undefined,
  );
  useEffect(() => {
    void revalidate(key);
  }, [key]);
  return value;
}

export const useTodos = () => useQuery<Todo[]>("todos");
/** Eigene Termine plus Termine aus dem abonnierten iPhone-Kalender (nur lesbar). */
export function useEvents(): CalendarEvent[] | undefined {
  const own = useQuery<CalendarEvent[]>("events");
  const ext = useExternalEvents();
  return useMemo(() => own && mergeEvents(own, ext), [own, ext]);
}
export const useHealth = () => useQuery<HealthEntry[]>("health");
export const useCategories = () => useQuery<Category[]>("categories");

const NO_CATEGORIES: Category[] = [];

/** Kategorien als Liste (nie undefined). */
export function useCategoryList(): Category[] {
  return useCategories() ?? NO_CATEGORIES;
}

/** Kategorien nach ID, z. B. für Farben auf Karten. */
export function useCategoryMap(): Map<string, Category> {
  const list = useCategoryList();
  return useMemo(() => new Map(list.map((c) => [c.id, c])), [list]);
}
