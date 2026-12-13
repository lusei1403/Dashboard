import Link from "next/link";
import { CalendarDays, MapPin } from "lucide-react";
import { Card } from "@/components/ui/card";
import type { CalendarEvent } from "@/lib/data";
import { countdownLabel, nextEventInfo } from "@/lib/today";
import { cn } from "@/lib/utils";

/** Laufender oder nächster Termin heute mit Countdown. */
export function NextEvent({ events, today, now }: { events: CalendarEvent[]; today: string; now: number }) {
  const info = nextEventInfo(events, today, now);
  const rest = events.filter((e) => e.date === today && e.id !== info?.event.id && e.start > (info?.event.start ?? "99")).length;
  if (!info) {
    return (
      <Card className="flex-row items-center gap-3 px-5 py-4 text-sm text-muted-foreground">
        <CalendarDays className="size-5" /> Heute keine weiteren Termine.
      </Card>
    );
  }
  const { event: e, state, minutes } = info;
  return (
    <Link href="/woche">
      <Card data-testid="next-event" className={cn("gap-1 px-5 py-4 transition-colors hover:bg-accent/40", state === "running" && "border-primary/40 bg-primary/5")}>
        <div className="flex items-center justify-between gap-2 text-xs font-medium">
          <span className="text-muted-foreground">{state === "running" ? "Läuft gerade" : "Nächster Termin"}</span>
          <span className="rounded-full bg-primary/10 px-2 py-0.5 text-primary tabular-nums">
            {state === "running" ? `noch ${minutes} min` : countdownLabel(minutes)}
          </span>
        </div>
        <div className="truncate text-base font-semibold">{e.title}</div>
        <div className="flex items-center gap-1 text-sm text-muted-foreground tabular-nums">
          {e.start}–{e.end}
          {e.location && (
            <>
              <MapPin className="ml-1.5 size-3.5" /> <span className="truncate">{e.location}</span>
            </>
          )}
        </div>
        {rest > 0 && <div className="pt-1 text-xs text-muted-foreground">+ {rest} weitere heute</div>}
      </Card>
    </Link>
  );
}
