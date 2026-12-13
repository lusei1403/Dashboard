"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { CloudOff, RefreshCw } from "lucide-react";
import { MISSING_UPDATE, syncStatusStore, type SyncStatus } from "@/lib/data/cloud-source";
import { isCloudConfigured } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

const SERVER: SyncStatus = { pending: 0, syncing: false, online: true };

/** Kleiner Hinweis, wenn offline oder Änderungen noch nicht hochgeladen sind. */
export function SyncIndicator({ className }: { className?: string }) {
  const s = useSyncExternalStore(syncStatusStore.subscribe, syncStatusStore.get, () => SERVER);
  if (!isCloudConfigured || (s.online && s.pending === 0)) return null;
  const label = s.error === MISSING_UPDATE
    ? "Datenbank-Update fehlt – siehe Einstellungen"
    : !s.online
    ? s.pending
      ? `Offline – ${s.pending} Änderung${s.pending === 1 ? "" : "en"} warten`
      : "Offline"
    : `${s.pending} Änderung${s.pending === 1 ? "" : "en"} werden hochgeladen`;
  return (
    <Link
      href="/einstellungen"
      title={label}
      data-testid="sync-indicator"
      className={cn(
        "flex h-8 items-center gap-1.5 rounded-full bg-muted px-2.5 text-xs font-medium text-muted-foreground",
        className,
      )}
    >
      {s.online ? <RefreshCw className="size-3.5 animate-spin" /> : <CloudOff className="size-3.5" />}
      <span className="max-sm:hidden">{label}</span>
      {s.pending > 0 && <span className="tabular-nums sm:hidden">{s.pending}</span>}
    </Link>
  );
}
