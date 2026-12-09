"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function ThemeToggle({ className, withLabel = false }: { className?: string; withLabel?: boolean }) {
  const { resolvedTheme, setTheme } = useTheme();
  const dark = resolvedTheme === "dark";
  return (
    <Button
      variant="ghost"
      size={withLabel ? "default" : "icon"}
      className={cn("text-muted-foreground", className)}
      onClick={() => setTheme(dark ? "light" : "dark")}
      aria-label="Hell/Dunkel umschalten"
    >
      <Sun className="hidden dark:block" />
      <Moon className="dark:hidden" />
      {withLabel && (
        <>
          <span className="hidden dark:inline">Hell</span>
          <span className="dark:hidden">Dunkel</span>
        </>
      )}
    </Button>
  );
}
