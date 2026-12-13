"use client";

import Link from "next/link";
import { Monitor, Moon, Settings, Sun, UserRound } from "lucide-react";
import { useTheme } from "next-themes";
import { useAuth } from "@/components/auth/auth-gate";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

/** Kleines Menü oben rechts: Einstellungen und Hell/Dunkel. */
export function ProfileMenu({ className, children }: { className?: string; children?: React.ReactNode }) {
  const auth = useAuth();
  const { setTheme } = useTheme();
  const initial = auth.email?.trim()[0]?.toUpperCase();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="Profil-Menü"
        className={cn(
          "grid size-9 place-items-center rounded-full bg-primary/10 text-sm font-semibold text-primary outline-none hover:bg-primary/15 focus-visible:ring-2 focus-visible:ring-ring",
          className,
        )}
      >
        {initial ?? <UserRound className="size-[18px]" />}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        {auth.email && <DropdownMenuLabel className="truncate font-normal text-muted-foreground">{auth.email}</DropdownMenuLabel>}
        {children}
        <DropdownMenuItem asChild>
          <Link href="/einstellungen">
            <Settings /> Einstellungen
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => setTheme("light")}>
          <Sun /> Hell
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => setTheme("dark")}>
          <Moon /> Dunkel
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => setTheme("system")}>
          <Monitor /> Automatisch
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
