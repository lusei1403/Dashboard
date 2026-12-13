import Link from "next/link";
import { ChevronRight, Plus } from "lucide-react";
import { Card } from "@/components/ui/card";
import type { HealthEntry } from "@/lib/data";
import { METRICS, metricValue } from "@/lib/health";

const KEYS = ["sleepMin", "steps", "restingHr", "energy"] as const;

/** Gesundheit kompakt: vier Werte von heute in einer Zeile. */
export function HealthStrip({ entries, today }: { entries: HealthEntry[]; today: string }) {
  const entry = entries.find((e) => e.date === today);
  return (
    <Card data-testid="health-strip" className="gap-3 px-5 py-4">
      <div className="flex items-center justify-between">
        <span className="font-semibold">Gesundheit heute</span>
        <Link href="/gesundheit" className="flex items-center text-xs font-medium text-primary">
          {entry ? "Verlauf" : (
            <>
              <Plus className="mr-0.5 size-3.5" /> Eintragen
            </>
          )}
          {entry && <ChevronRight className="size-3.5" />}
        </Link>
      </div>
      <div className="grid grid-cols-4 gap-2">
        {KEYS.map((k) => {
          const m = METRICS.find((x) => x.key === k)!;
          const v = entry ? metricValue(entry, k) : undefined;
          return (
            <div key={k} data-testid="health-metric" className="min-w-0">
              <div className="truncate text-[11px] font-medium text-muted-foreground">{m.label}</div>
              <div className="truncate text-sm font-semibold tabular-nums" style={{ color: v != null ? m.color : undefined }}>
                {v != null ? m.format(v) : "–"}
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
