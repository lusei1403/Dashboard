import { Flame } from "lucide-react";
import { Card } from "@/components/ui/card";

/** Fortschritt des Tages als Ring, dazu die Serie. */
export function ProgressRing({ done, total, streak }: { done: number; total: number; streak: number }) {
  const pct = total ? done / total : 0;
  const r = 30;
  const c = 2 * Math.PI * r;
  const all = total > 0 && done === total;
  return (
    <Card data-testid="progress-ring" className="flex-row items-center gap-4 px-5 py-4">
      <div className="relative size-[76px] shrink-0">
        <svg viewBox="0 0 76 76" className="size-full -rotate-90" aria-hidden>
          <circle cx="38" cy="38" r={r} fill="none" strokeWidth="8" className="stroke-muted" />
          <circle
            cx="38"
            cy="38"
            r={r}
            fill="none"
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={c * (1 - pct)}
            className={all ? "stroke-success transition-[stroke-dashoffset] duration-700" : "stroke-primary transition-[stroke-dashoffset] duration-700"}
          />
        </svg>
        <div className="absolute inset-0 grid place-items-center text-lg font-semibold tabular-nums">
          {total ? `${Math.round(pct * 100)}%` : "–"}
        </div>
      </div>
      <div className="min-w-0">
        <div className="text-base font-semibold">
          {done} von {total} erledigt
        </div>
        <div className="text-sm text-muted-foreground">
          {total === 0 ? "Noch nichts für heute geplant." : all ? "Alles geschafft – stark! 🎉" : `Noch ${total - done} für heute.`}
        </div>
        {streak > 0 && (
          <div data-testid="streak" className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-warning/15 px-2 py-0.5 text-xs font-medium">
            <Flame className="size-3.5 text-warning" /> {streak} {streak === 1 ? "Tag" : "Tage"} in Folge
          </div>
        )}
      </div>
    </Card>
  );
}
