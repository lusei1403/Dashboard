"use client";

import { useEffect, useMemo, useSyncExternalStore } from "react";
import { getCached, revalidate, subscribe, type QueryKey } from "./cache";
import "./api"; // registriert die Lade-Funktionen
import type { CalendarEvent, Category, HealthEntry, Todo } from "./types";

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
export const useEvents = () => useQuery<CalendarEvent[]>("events");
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
