import Link from "next/link";
import { Settings } from "lucide-react";
import { cn } from "@/lib/utils";
import { SyncIndicator } from "./sync-indicator";
import { ThemeToggle } from "./theme-toggle";

export function PageHeader({
  title,
  subtitle,
  actions,
  className,
}: {
  title: string;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("flex items-start justify-between gap-3 px-4 pt-5 pb-4 md:px-8 md:pt-8", className)}>
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <SyncIndicator />
        {actions}
        <div className="flex items-center md:hidden">
          <ThemeToggle />
          <Link
            href="/einstellungen"
            aria-label="Einstellungen"
            className="grid size-10 place-items-center rounded-lg text-muted-foreground hover:bg-accent"
          >
            <Settings className="size-[18px]" />
          </Link>
        </div>
      </div>
    </header>
  );
}
