"use client";

import { cn } from "@/lib/utils";

/** Kleine Segment-Auswahl (z. B. 7 / 30 / 90 Tage). */
export function Segmented<T extends string | number>({
  value,
  onChange,
  options,
  className,
  size = "default",
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: React.ReactNode }[];
  className?: string;
  size?: "default" | "sm";
}) {
  return (
    <div
      role="radiogroup"
      className={cn("inline-flex rounded-lg bg-muted p-1", className)}
    >
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          onClick={() => onChange(o.value)}
          className={cn(
            "flex-1 rounded-md px-3 font-medium whitespace-nowrap text-muted-foreground transition-colors",
            size === "sm" ? "h-7 text-xs" : "h-9 text-sm",
            o.value === value && "bg-background text-foreground shadow-xs",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
