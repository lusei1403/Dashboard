"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play, Square, Timer } from "lucide-react";
import { toast } from "sonner";
import { useTodos } from "@/lib/data";
import { elapsedMs, pauseFocus, resumeFocus, stopFocus, useFocus } from "@/lib/focus";
import { cn } from "@/lib/utils";

function mmss(ms: number) {
  const s = Math.floor(ms / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

/** Schwebende Leiste mit dem laufenden Fokus – unten über der Handy-Navigation. */
export function FocusPill() {
  const focus = useFocus();
  const todos = useTodos();
  const [now, setNow] = useState(0); // erster Tick setzt die echte Zeit
  const notified = useRef<number | null>(null);
  const running = !!focus && focus.pausedAt === undefined;

  useEffect(() => {
    if (!running) return;
    const tick = () => setNow(Date.now());
    const first = window.setTimeout(tick, 0);
    const id = window.setInterval(tick, 1000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(id);
    };
  }, [running, focus?.startedAt]);

  const left = focus ? focus.targetMin * 60_000 - elapsedMs(focus, running ? now : undefined) : 0;

  useEffect(() => {
    if (!focus || left > 0) return;
    if (notified.current === focus.startedAt) return;
    // Beim Laden einer schon abgelaufenen Sitzung nicht noch einmal melden.
    const wasLive = notified.current !== null || left > -2000;
    notified.current = focus.startedAt;
    if (!wasLive) return;
    navigator.vibrate?.([200, 100, 200]);
    toast.success("Geschafft – Pause?", { description: "Die Zeit läuft weiter, bis du beendest.", duration: 6000 });
  }, [focus, left]);

  if (!focus) return null;
  const title = todos?.find((t) => t.id === focus.todoId)?.title ?? "Fokus";
  const paused = focus.pausedAt !== undefined;

  async function stop() {
    const min = await stopFocus();
    toast(min > 0 ? `${min} min Fokus gebucht` : "Fokus beendet", { duration: 2000 });
  }

  return (
    <>
      <div aria-hidden className="h-16 md:h-20" />
      <div
        data-testid="focus-pill"
        role="status"
        className="fixed inset-x-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-40 mx-auto flex max-w-md items-center gap-2 rounded-2xl border bg-card/95 py-2 pr-2 pl-3 shadow-lg backdrop-blur-lg md:right-6 md:bottom-6 md:left-auto md:w-96"
      >
        <Timer className={cn("size-4 shrink-0", left <= 0 ? "text-emerald-500" : "text-primary")} />
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-medium">{title}</div>
          <div className={cn("text-xs tabular-nums text-muted-foreground", left <= 0 && "text-emerald-600 dark:text-emerald-400")}>
            {left > 0 ? mmss(left) : `+${mmss(-left)}`}
            {paused && " · pausiert"}
          </div>
        </div>
        <button
          type="button"
          onClick={() => (paused ? resumeFocus() : pauseFocus())}
          aria-label={paused ? "Weiter" : "Pause"}
          className="grid size-10 place-items-center rounded-xl hover:bg-accent"
        >
          {paused ? <Play className="size-4" /> : <Pause className="size-4" />}
        </button>
        <button
          type="button"
          onClick={stop}
          aria-label="Fokus beenden"
          className="grid size-10 place-items-center rounded-xl text-destructive hover:bg-destructive/10"
        >
          <Square className="size-4" fill="currentColor" />
        </button>
      </div>
    </>
  );
}
