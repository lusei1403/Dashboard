"use client";

import { useEffect, useSyncExternalStore } from "react";
import { authStore, initAuth } from "@/lib/auth";
import { LoginScreen } from "./login-screen";
import { SetupScreen } from "./setup-screen";

/** Zeigt die Anmeldung bzw. Ersteinrichtung, sonst die App. */
export function AuthGate({ children }: { children: React.ReactNode }) {
  const auth = useSyncExternalStore(authStore.subscribe, authStore.get, authStore.getServer);
  useEffect(() => initAuth(), []);

  if (auth.status === "signed-out") return <LoginScreen />;
  if (auth.status === "setup") return <SetupScreen email={auth.email} />;
  return children;
}

export function useAuth() {
  return useSyncExternalStore(authStore.subscribe, authStore.get, authStore.getServer);
}
