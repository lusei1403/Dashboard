import {
  CalendarClock,
  CalendarDays,
  HeartPulse,
  LayoutDashboard,
  ListTodo,
  MoonStar,
  Settings,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  short: string;
  icon: LucideIcon;
}

export const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Übersicht", short: "Start", icon: LayoutDashboard },
  { href: "/todos", label: "To-dos", short: "To-dos", icon: ListTodo },
  { href: "/woche", label: "Woche", short: "Woche", icon: CalendarDays },
  { href: "/morgen", label: "Tagesplan morgen", short: "Morgen", icon: CalendarClock },
  { href: "/gesundheit", label: "Gesundheit", short: "Gesundheit", icon: HeartPulse },
  { href: "/review", label: "Abend-Review", short: "Review", icon: MoonStar },
];

export const SETTINGS_ITEM: NavItem = {
  href: "/einstellungen",
  label: "Einstellungen",
  short: "Einstellungen",
  icon: Settings,
};
