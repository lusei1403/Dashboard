"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { PLAN_TABS } from "./nav-items";

/** Umschalter Woche · Morgen · Rückblick oben auf den Planen-Seiten. */
export function PlanTabs() {
  const pathname = usePathname();
  return (
    <nav aria-label="Planen" className="px-4 pt-4 md:px-8 md:pt-6">
      <div className="inline-flex w-full rounded-xl bg-muted p-1 sm:w-auto">
        {PLAN_TABS.map((t) => {
          const active = pathname === t.href;
          return (
            <Link
              key={t.href}
              href={t.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex h-9 flex-1 items-center justify-center rounded-lg px-4 text-sm font-medium text-muted-foreground transition-colors sm:flex-none",
                active && "bg-background text-foreground shadow-xs",
              )}
            >
              {t.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
