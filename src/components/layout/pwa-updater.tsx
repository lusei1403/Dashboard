"use client";

import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Nur nach Tippen auf „Neu laden“ neu laden – nicht beim allerersten Installieren. */
let reloadRequested = false;

/**
 * Registriert den Service Worker und zeigt „Neue Version – neu laden“,
 * sobald ein neues Deployment bereitsteht.
 */
export function PwaUpdater() {
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;

    let reg: ServiceWorkerRegistration | undefined;
    let reloading = false;

    const track = (r: ServiceWorkerRegistration) => {
      if (r.waiting && navigator.serviceWorker.controller) setWaiting(r.waiting);
      r.addEventListener("updatefound", () => {
        const sw = r.installing;
        sw?.addEventListener("statechange", () => {
          if (sw.state === "installed" && navigator.serviceWorker.controller) setWaiting(sw);
        });
      });
    };

    navigator.serviceWorker
      .register("/sw.js", { scope: "/", updateViaCache: "none" })
      .then((r) => {
        reg = r;
        track(r);
      })
      .catch((e) => console.warn("Service Worker nicht registriert", e));

    const onControllerChange = () => {
      if (reloading || !reloadRequested) return;
      reloading = true;
      window.location.reload();
    };
    navigator.serviceWorker.addEventListener("controllerchange", onControllerChange);

    // Beim Zurückkehren in die App und alle 30 Minuten nach Updates schauen
    const check = () => {
      if (document.visibilityState === "visible") reg?.update().catch(() => {});
    };
    document.addEventListener("visibilitychange", check);
    const id = window.setInterval(check, 30 * 60_000);

    return () => {
      navigator.serviceWorker.removeEventListener("controllerchange", onControllerChange);
      document.removeEventListener("visibilitychange", check);
      window.clearInterval(id);
    };
  }, []);

  if (!waiting) return null;

  return (
    <div
      role="status"
      className="fixed inset-x-3 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-50 mx-auto flex max-w-md items-center gap-3 rounded-xl border bg-popover p-3 pl-4 shadow-lg md:bottom-6 animate-in slide-in-from-bottom-4 fade-in"
    >
      <RefreshCw className="size-5 shrink-0 text-primary" />
      <p className="flex-1 text-sm font-medium">Neue Version verfügbar</p>
      <Button
        size="sm"
        onClick={() => {
          reloadRequested = true;
          waiting.postMessage({ type: "SKIP_WAITING" });
        }}
      >
        Neu laden
      </Button>
    </div>
  );
}
