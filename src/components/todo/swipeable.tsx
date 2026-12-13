"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { CalendarClock, Check } from "lucide-react";
import { cn } from "@/lib/utils";

/** Ab so viel Weg gilt das Wischen (bzw. ein Viertel der Kartenbreite, wenn das weniger ist). */
const THRESHOLD = 80;
/** Ab so viel Bewegung wird entschieden: waagrecht = Wischen, senkrecht = Scrollen. */
const SLOP = 8;
/** Schneller Schwung: reicht schon ab 40 px, wenn der Finger schnell war (px pro ms). */
const FLICK_MIN = 40;
const FLICK_SPEED = 0.5;

type Gesture = { x: number; y: number; id: number; lock?: "h" | "v"; lastX: number; lastT: number; v: number };

/**
 * Wischen am Handy: nach rechts = onRight (erledigt), nach links = onLeft (morgen).
 * Läuft über Touch-Ereignisse; sobald waagrecht erkannt, wird das Scrollen des
 * Browsers für diese Geste unterdrückt (sonst bricht iOS sie ab).
 * `suspended` (z. B. während Langdruck-Ziehen) schaltet das Wischen sofort ab.
 */
export function Swipeable({
  children,
  onRight,
  onLeft,
  disabled,
  suspended,
}: {
  children: React.ReactNode;
  onRight?: (origin: { x: number; y: number }) => void;
  onLeft?: () => void;
  disabled?: boolean;
  suspended?: boolean;
}) {
  const [dx, setDx] = useState(0);
  const [animating, setAnimating] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const latest = useRef({ onRight, onLeft, suspended, dx: 0 });
  useLayoutEffect(() => {
    latest.current.onRight = onRight;
    latest.current.onLeft = onLeft;
    latest.current.suspended = suspended;
  });

  useEffect(() => {
    const el = ref.current;
    if (!el || disabled) return;
    let g: Gesture | null = null;
    const move = (to: number) => {
      latest.current.dx = to;
      setDx(to);
    };
    const reset = () => {
      g = null;
      setAnimating(true);
      move(0);
    };

    const onStart = (e: TouchEvent) => {
      if (e.touches.length !== 1 || latest.current.suspended) {
        if (g) reset();
        return;
      }
      const t = e.touches[0];
      g = { x: t.clientX, y: t.clientY, id: t.identifier, lastX: t.clientX, lastT: e.timeStamp, v: 0 };
      setAnimating(false);
    };

    const onMove = (e: TouchEvent) => {
      if (!g) return;
      if (latest.current.suspended) return reset(); // Langdruck-Ziehen hat übernommen
      const t = Array.from(e.touches).find((x) => x.identifier === g!.id);
      if (!t || g.lock === "v") return;
      const mx = t.clientX - g.x;
      const my = t.clientY - g.y;
      if (!g.lock) {
        if (Math.hypot(mx, my) < SLOP) return;
        g.lock = Math.abs(mx) > Math.abs(my) ? "h" : "v";
        if (g.lock === "v") return;
      }
      if (e.cancelable) e.preventDefault(); // Browser soll nicht scrollen/abbrechen
      const dt = e.timeStamp - g.lastT;
      if (dt > 0) g.v = 0.6 * g.v + 0.4 * ((t.clientX - g.lastX) / dt);
      g.lastX = t.clientX;
      g.lastT = e.timeStamp;
      const { onRight: r, onLeft: l } = latest.current;
      move((mx > 0 && r) || (mx < 0 && l) ? mx : mx / 4);
    };

    const onEnd = () => {
      if (!g) return;
      const s = g;
      const d = latest.current.dx;
      if (s.lock === "h" && !latest.current.suspended) {
        const limit = Math.min(THRESHOLD, el.offsetWidth / 4 || THRESHOLD);
        const flick = Math.abs(d) >= FLICK_MIN && Math.abs(s.v) >= FLICK_SPEED && Math.sign(s.v) === Math.sign(d);
        const { onRight: r, onLeft: l } = latest.current;
        if (d > 0 && r && (d > limit || flick)) {
          const b = el.getBoundingClientRect();
          r({ x: b.left + 24, y: b.top + b.height / 2 });
        } else if (d < 0 && l && (-d > limit || flick)) l();
      }
      reset();
    };

    el.addEventListener("touchstart", onStart, { passive: true });
    el.addEventListener("touchmove", onMove, { passive: false });
    el.addEventListener("touchend", onEnd);
    el.addEventListener("touchcancel", reset);
    return () => {
      el.removeEventListener("touchstart", onStart);
      el.removeEventListener("touchmove", onMove);
      el.removeEventListener("touchend", onEnd);
      el.removeEventListener("touchcancel", reset);
    };
  }, [disabled]);

  if (disabled) return <>{children}</>;

  return (
    <div ref={ref} className="relative touch-pan-y">
      {dx !== 0 && (
        <div
          aria-hidden
          className={cn(
            "absolute inset-0 flex items-center rounded-xl px-5 text-sm font-medium text-white",
            dx > 0 ? "justify-start bg-success" : "justify-end bg-primary",
          )}
        >
          {dx > 0 ? (
            <span className="flex items-center gap-1.5">
              <Check className="size-4" /> Erledigt
            </span>
          ) : (
            <span className="flex items-center gap-1.5">
              Morgen <CalendarClock className="size-4" />
            </span>
          )}
        </div>
      )}
      <div
        className={cn("relative", animating && "transition-transform duration-200")}
        style={{ transform: dx ? `translateX(${dx}px)` : undefined }}
      >
        {children}
      </div>
    </div>
  );
}
