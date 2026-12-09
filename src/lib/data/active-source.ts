/**
 * Welche Datenquelle gerade aktiv ist:
 *  - ohne Supabase-Konfiguration: localStorage (nur dieses Gerät)
 *  - mit Supabase: die Cloud-Quelle des angemeldeten Kontos
 * Solange niemand angemeldet ist, warten Datenzugriffe einfach.
 */
import { isCloudConfigured } from "@/lib/supabase/client";
import { localSource } from "./local-source";
import type { DataSource } from "./source";

let active: DataSource | null = isCloudConfigured ? null : localSource;
let waiters: ((s: DataSource) => void)[] = [];

export function getSource(): Promise<DataSource> {
  if (active) return Promise.resolve(active);
  return new Promise((resolve) => waiters.push(resolve));
}

export function currentSource(): DataSource | null {
  return active;
}

export function setSource(s: DataSource | null) {
  active = s;
  if (s) {
    const w = waiters;
    waiters = [];
    w.forEach((resolve) => resolve(s));
  }
}
