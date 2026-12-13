"use client";

import { MapPin } from "lucide-react";
import type { CalendarEvent } from "@/lib/data";
import { cn } from "@/lib/utils";

/** Kleines „iPhone“-Schild für Termine aus dem abonnierten Kalender. */
export function IcalTag({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "ml-1.5 inline-block rounded-md bg-ical/15 px-1.5 align-[1px] text-[10px] leading-4 font-semibold text-ical",
        className,
      )}
    >
      iPhone
    </span>
  );
}

/**
 * Ein Termin. Am Handy als Agenda-Zeile (Uhrzeit links, farbiger Balken),
 * am PC als Kärtchen. Blau = eigener Termin, lila = iPhone-Kalender.
 * Ganztägige Termine sind überall ein farbiger Streifen.
 */
export function EventChip({
  event,
  onClick,
  className,
  past,
}: {
  event: CalendarEvent;
  onClick?: () => void;
  className?: string;
  past?: boolean;
}) {
  const ext = !!event.external;
  if (event.allDay) {
    return (
      <button
        type="button"
        onClick={onClick}
        data-testid="event-chip"
        className={cn(
          "w-full truncate rounded-lg px-2.5 py-1.5 text-left text-[13px] font-semibold transition-colors",
          ext ? "bg-ical/12 text-ical hover:bg-ical/20" : "bg-event/12 text-event hover:bg-event/20",
          past && "opacity-55",
          className,
        )}
      >
        {event.title} · <span className="font-medium">ganztägig</span>
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={onClick}
      data-testid="event-chip"
      className={cn(
        "flex w-full items-start gap-2.5 rounded-lg py-1 pr-2 text-left transition-colors hover:bg-accent/60",
        "md:block md:border-l-[3px] md:px-2.5 md:py-1.5",
        ext ? "md:border-ical md:bg-ical/10 md:hover:bg-ical/15" : "md:border-event md:bg-event/10 md:hover:bg-event/15",
        past && "opacity-55",
        className,
      )}
    >
      <span className="w-11 shrink-0 pt-px text-right text-[13px] text-muted-foreground tabular-nums md:hidden">
        {event.start}
      </span>
      <span aria-hidden className={cn("w-1 shrink-0 self-stretch rounded-full md:hidden", ext ? "bg-ical" : "bg-event")} />
      <span className="block min-w-0 flex-1">
        <span className={cn("hidden text-[11px] font-medium tabular-nums md:block", ext ? "text-ical" : "text-event")}>
          {event.start}–{event.end}
        </span>
        <span lang="de" className="block text-sm leading-snug font-semibold hyphens-auto [overflow-wrap:anywhere] md:font-medium">
          {event.title}
          {ext && <IcalTag />}
        </span>
        <span className="block truncate text-xs text-muted-foreground md:hidden">
          bis {event.end}
          {event.location && ` · ${event.location}`}
        </span>
        {event.location && (
          <span className="mt-0.5 hidden items-center gap-1 truncate text-xs text-muted-foreground md:flex">
            <MapPin className="size-3 shrink-0" />
            <span className="truncate">{event.location}</span>
          </span>
        )}
      </span>
    </button>
  );
}
