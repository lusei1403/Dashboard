"use client";

import { useRef, useState } from "react";
import { CalendarClock, Check } from "lucide-react";
import { cn } from "@/lib/utils";

const THRESHOLD = 80;
/** Bis hierhin darf der Finger ruhen, sonst ist es Ziehen (Langdruck) statt Wischen */
const HOLD_MS = 170;

/**
 * Wischen am Handy: nach rechts = onRight (erledigt), nach links = onLeft (morgen).
 * Nur Touch; senkrechtes Scrollen und Langdruck-Ziehen bleiben unberührt.
 */
export function Swipeable({
  children,
  onRight,
  onLeft,
  disabled,
}: {
  children: React.ReactNode;
  onRight?: (origin: { x: number; y: number }) => void;
  onLeft?: () => void;
  disabled?: boolean;
}) {
  const [dx, setDx] = useState(0);
  const [animating, setAnimating] = useState(false);
  const g = useRef<{ x: number; y: number; t: number; id: number; lock?: "h" | "v" } | null>(null);

  if (disabled) return <>{children}</>;

  const reset = () => {
    g.current = null;
    setAnimating(true);
    setDx(0);
  };

  return (
    <div
      className="relative touch-pan-y"
      onPointerDown={(e) => {
        if (e.pointerType !== "touch") return;
        g.current = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId };
        setAnimating(false);
      }}
      onPointerMove={(e) => {
        const s = g.current;
        if (!s || e.pointerId !== s.id || s.lock === "v") return;
        const mx = e.clientX - s.x;
        const my = e.clientY - s.y;
        if (!s.lock) {
          if (Math.abs(mx) > 10 && Math.abs(mx) > 1.5 * Math.abs(my) && performance.now() - s.t < HOLD_MS) {
            s.lock = "h";
            (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
          } else if (Math.abs(my) > 10 || performance.now() - s.t >= HOLD_MS) {
            s.lock = "v";
            return;
          } else return;
        }
        const allowed = (mx > 0 && onRight) || (mx < 0 && onLeft) ? mx : mx / 4;
        setDx(allowed);
      }}
      onPointerUp={(e) => {
        const s = g.current;
        if (s?.lock === "h") {
          if (dx > THRESHOLD && onRight) {
            const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
            onRight({ x: r.left + 24, y: r.top + r.height / 2 });
          } else if (dx < -THRESHOLD && onLeft) onLeft();
        }
        reset();
      }}
      onPointerCancel={reset}
    >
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
