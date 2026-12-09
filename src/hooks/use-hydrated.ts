"use client";

import { useSyncExternalStore } from "react";

const noop = () => () => {};

/** true, sobald die App im Browser läuft (Daten liegen nur dort). */
export function useHydrated(): boolean {
  return useSyncExternalStore(noop, () => true, () => false);
}
