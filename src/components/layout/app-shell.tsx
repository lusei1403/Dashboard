"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { startCalendarAutoRefresh } from "@/lib/calendar";
import { FocusPill } from "@/components/focus/focus-pill";
import { CommandPalette, SearchButton } from "@/components/search/command-palette";
import { cn } from "@/lib/utils";
import { isActive, NAV_ITEMS, SETTINGS_ITEM, type NavItem } from "./nav-items";
import { ThemeToggle } from "./theme-toggle";

function SidebarLink({ item, active }: { item: NavItem; active: boolean }) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground",
        active && "bg-accent text-accent-foreground",
      )}
    >
      <Icon className="size-[18px]" />
      {item.label}
    </Link>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  useEffect(() => startCalendarAutoRefresh(), []);

  return (
    <div className="flex min-h-dvh">
      {/* Seitenleiste (PC) */}
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r bg-card/50 px-3 py-5 md:flex">
        <div className="mb-6 flex items-center gap-2.5 px-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icon.svg" alt="" className="size-7 rounded-lg" />
          <span className="font-semibold tracking-tight">Mein Dashboard</span>
        </div>
        <SearchButton withLabel className="mb-3" />
        <nav aria-label="Seitennavigation" className="flex flex-1 flex-col gap-1">
          {NAV_ITEMS.map((item) => (
            <SidebarLink key={item.href} item={item} active={isActive(pathname, item)} />
          ))}
        </nav>
        <div className="flex flex-col gap-1">
          <SidebarLink item={SETTINGS_ITEM} active={isActive(pathname, SETTINGS_ITEM)} />
          <ThemeToggle className="justify-start px-3" withLabel />
        </div>
      </aside>

      <main className="min-w-0 flex-1 pt-safe pb-[calc(4.5rem+env(safe-area-inset-bottom))] md:pb-0">
        {children}
        <FocusPill />
      </main>
      <CommandPalette />

      {/* Untere Navigationsleiste (Handy) */}
      <nav
        aria-label="Hauptnavigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/85 pb-safe backdrop-blur-lg md:hidden"
      >
        <ul className="grid grid-cols-4">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isActive(pathname, item);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium text-muted-foreground transition-colors",
                    active && "text-primary",
                  )}
                >
                  <span
                    className={cn(
                      "grid h-7 w-12 place-items-center rounded-full transition-colors",
                      active && "bg-primary/12",
                    )}
                  >
                    <Icon className="size-5" />
                  </span>
                  {item.short}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
