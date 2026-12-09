"use client";

import { useHydrated } from "@/hooks/use-hydrated";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * Alle Daten liegen im Browser – Seiteninhalt daher erst dort rendern.
 * Auf dem Server wird ein ruhiges Platzhalter-Layout ausgeliefert.
 */
export function ClientGate({ children }: { children: React.ReactNode }) {
  const hydrated = useHydrated();
  if (hydrated) return children;
  return (
    <div className="mx-auto max-w-6xl space-y-4 p-4 md:p-8" aria-busy="true">
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-4 w-32" />
      <div className="grid gap-4 md:grid-cols-2">
        <Skeleton className="h-48" />
        <Skeleton className="h-48" />
      </div>
    </div>
  );
}
