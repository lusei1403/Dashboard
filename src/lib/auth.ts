/**
 * Anmeldung (Supabase Auth) und Umschalten der Datenquelle.
 * Ohne Supabase-Konfiguration läuft die App im lokalen Modus weiter.
 */
import { clearCalendarCache } from "@/lib/calendar";
import { AUTH_STORAGE_KEY, getSupabase, isCloudConfigured } from "@/lib/supabase/client";
import { currentSource, setSource } from "@/lib/data/active-source";
import { createCloudSource, setOnline, type CloudSource } from "@/lib/data/cloud-source";
import { resetCache, revalidateAll } from "@/lib/data/cache";
import { DEFAULT_CATEGORIES, DB_VERSION } from "@/lib/data/seed";
import { importAllData, resetToSampleData } from "@/lib/data/api";
import type { Database } from "@/lib/data/types";

export type AuthStatus = "local" | "loading" | "signed-out" | "setup" | "ready";

export interface AuthState {
  status: AuthStatus;
  email?: string;
  userId?: string;
}

let state: AuthState = { status: isCloudConfigured ? "loading" : "local" };
const listeners = new Set<() => void>();
const SERVER_STATE: AuthState = { status: "loading" };

function set(next: AuthState) {
  state = next;
  listeners.forEach((l) => l());
}

export const authStore = {
  get: () => state,
  getServer: () => SERVER_STATE,
  subscribe: (l: () => void) => {
    listeners.add(l);
    return () => listeners.delete(l);
  },
};

function cloud(): CloudSource | null {
  const s = currentSource() as CloudSource | null;
  return s && "sync" in s ? s : null;
}

/** Holt neue Daten von Supabase und aktualisiert die Anzeige, falls sich etwas geändert hat. */
export async function syncNow(): Promise<void> {
  const s = cloud();
  if (!s) return;
  const changed = await s.sync();
  if (changed) revalidateAll();
}

function readStoredUser(): { id: string; email?: string } | null {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    const user = raw ? JSON.parse(raw)?.user : null;
    return user?.id ? { id: user.id, email: user.email } : null;
  } catch {
    return null;
  }
}

async function activate(user: { id: string; email?: string }) {
  const sb = getSupabase();
  if (!sb) return;
  if (state.userId === user.id && state.status !== "signed-out") {
    if (user.email && user.email !== state.email) set({ ...state, email: user.email });
    return;
  }
  const source = createCloudSource(sb, user.id, revalidateAll);
  setSource(source);
  resetCache();
  set({ status: "loading", userId: user.id, email: user.email });
  const empty = await source.isEmpty();
  if (state.userId !== user.id) return;
  set({ status: empty ? "setup" : "ready", userId: user.id, email: user.email });
  void syncNow();
}

function deactivate() {
  setSource(null);
  set({ status: "signed-out" });
}

let started = false;

/** Einmal beim Start aufrufen. */
export function initAuth() {
  if (started || typeof window === "undefined") return;
  started = true;
  const sb = getSupabase();
  if (!sb) return;

  // Sofort mit dem gespeicherten Konto starten (funktioniert auch offline)
  const stored = readStoredUser();
  if (stored) void activate(stored);

  sb.auth.getSession().then(({ data, error }) => {
    if (data.session) void activate({ id: data.session.user.id, email: data.session.user.email });
    else if (!error || !stored) deactivate();
  });

  sb.auth.onAuthStateChange((event, session) => {
    if (event === "SIGNED_OUT") deactivate();
    else if (session) void activate({ id: session.user.id, email: session.user.email });
  });

  // Automatisch abgleichen: beim Zurückkehren in die App, wenn wieder online, und jede Minute
  const maybeSync = () => {
    if (document.visibilityState === "visible" && state.status === "ready") void syncNow();
  };
  document.addEventListener("visibilitychange", maybeSync);
  window.addEventListener("online", () => {
    setOnline(true);
    maybeSync();
  });
  window.addEventListener("offline", () => setOnline(false));
  if (navigator.onLine === false) setOnline(false);
  window.setInterval(maybeSync, 60_000);
}

export async function signIn(email: string, password: string): Promise<string | null> {
  const sb = getSupabase();
  if (!sb) return "Die App ist nicht mit Supabase verbunden.";
  try {
    const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
    if (!error) return null;
    if (/invalid login credentials/i.test(error.message)) return "E-Mail oder Passwort ist falsch.";
    if (/email not confirmed/i.test(error.message)) return "Die E-Mail-Adresse ist noch nicht bestätigt.";
    if (error.status === 429) return "Zu viele Versuche – bitte kurz warten.";
    return error.message;
  } catch {
    return "Keine Verbindung – bitte Internet prüfen.";
  }
}

export async function signOut() {
  const sb = getSupabase();
  cloud()?.forget();
  clearCalendarCache();
  deactivate();
  resetCache();
  await sb?.auth.signOut({ scope: "local" });
}

// ---------- Ersteinrichtung ----------

const LOCAL_DB_KEY = "dashboard.db.v1";

/** Liegen auf diesem Gerät noch Daten aus der Zeit vor dem Konto? */
export function localDeviceData(): Database | null {
  try {
    const raw = localStorage.getItem(LOCAL_DB_KEY);
    return raw ? (JSON.parse(raw) as Database) : null;
  } catch {
    return null;
  }
}

export async function finishSetup(choice: "device" | "sample" | "empty") {
  if (choice === "device") {
    const db = localDeviceData();
    if (db) {
      await importAllData(db);
      // Die Daten liegen jetzt im Konto → alte, ungeschützte Kopie vom Gerät entfernen
      localStorage.removeItem(LOCAL_DB_KEY);
    }
  } else if (choice === "sample") {
    await resetToSampleData();
  } else {
    await importAllData({ version: DB_VERSION, categories: DEFAULT_CATEGORIES, todos: [], events: [], health: [] });
  }
  set({ ...state, status: "ready" });
  revalidateAll();
}
