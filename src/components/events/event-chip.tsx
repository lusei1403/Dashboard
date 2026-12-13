"use client";

import { CalendarSync, MapPin } from "lucide-react";
import type { CalendarEvent } from "@/lib/data";
import { cn } from "@/lib/utils";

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
  return (
    <button
      type="button"
      onClick={onClick}
      data-testid="event-chip"
      className={cn(
        "w-full rounded-lg border-l-[3px] border-chart-1 bg-chart-1/10 px-2.5 py-1.5 text-left transition-colors hover:bg-chart-1/15",
        past && "opacity-55",
        className,
      )}
    >
      <div className="flex items-center gap-1 text-[11px] font-medium text-chart-1 tabular-nums">
        {event.allDay ? "ganztägig" : `${event.start}–${event.end}`}
        {event.external && <CalendarSync className="size-3 opacity-70" aria-label="aus dem iPhone-Kalender" />}
      </div>
      <div lang="de" className="text-sm leading-snug font-medium hyphens-auto [overflow-wrap:anywhere]">
        {event.title}
      </div>
      {event.location && (
        <div className="mt-0.5 flex items-center gap-1 truncate text-xs text-muted-foreground">
          <MapPin className="size-3 shrink-0" />
          <span className="truncate">{event.location}</span>
        </div>
      )}
    </button>
  );
}
