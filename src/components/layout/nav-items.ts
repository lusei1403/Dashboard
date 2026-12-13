import { CalendarDays, HeartPulse, ListTodo, Settings, Sun, type LucideIcon } from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  short: string;
  icon: LucideIcon;
  /** Weitere Pfade, bei denen der Eintrag als aktiv gilt */
  also?: string[];
}

export const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Heute", short: "Heute", icon: Sun },
  { href: "/todos", label: "To-dos", short: "To-dos", icon: ListTodo },
  { href: "/woche", label: "Planen", short: "Planen", icon: CalendarDays, also: ["/morgen", "/rueckblick", "/review"] },
  { href: "/gesundheit", label: "Gesundheit", short: "Gesundheit", icon: HeartPulse },
];

export const SETTINGS_ITEM: NavItem = {
  href: "/einstellungen",
  label: "Einstellungen",
  short: "Einstellungen",
  icon: Settings,
};

/** Unterseiten von „Planen“ (Umschalter oben). */
export const PLAN_TABS = [
  { href: "/woche", label: "Woche" },
  { href: "/morgen", label: "Morgen" },
  { href: "/rueckblick", label: "Rückblick" },
] as const;

export function isActive(pathname: string, item: Pick<NavItem, "href" | "also">): boolean {
  const match = (href: string) => (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/"));
  return match(item.href) || (item.also ?? []).some(match);
}
