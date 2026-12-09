/**
 * Realistische Beispieldaten – immer relativ zum heutigen Tag,
 * damit die App sofort „lebendig“ aussieht.
 */
import { addDaysStr, fmtDay, weekStartStr, type DayStr } from "@/lib/date";
import { normalizeTodo } from "./rules";
import type { CalendarEvent, Category, Database, HealthEntry, Todo, WorkoutType } from "./types";

export const DB_VERSION = 1;

export const DEFAULT_CATEGORIES: Category[] = [
  { id: "cat-arbeit", name: "Arbeit", color: "#3b82f6" },
  { id: "cat-privat", name: "Privat", color: "#22c55e" },
  { id: "cat-gesundheit", name: "Gesundheit", color: "#ef4444" },
  { id: "cat-haushalt", name: "Haushalt", color: "#f97316" },
  { id: "cat-lernen", name: "Lernen", color: "#a855f7" },
];

/** Kleiner deterministischer Zufallsgenerator (gleiche Daten bei jedem Reset). */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function newId(prefix = "id"): string {
  const rand =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

export function createSampleDatabase(today: DayStr): Database {
  const d = (n: number) => addDaysStr(today, n);
  const now = new Date().toISOString();
  const weekStart = weekStartStr(today);
  const dayInWeek = (i: number) => addDaysStr(weekStart, i);
  // ein Tag dieser Woche nach heute (falls es einen gibt), sonst übermorgen
  const laterThisWeek = dayInWeek(6) > d(1) ? (dayInWeek(4) > d(1) ? dayInWeek(4) : dayInWeek(6)) : d(2);

  let order = 0;
  const todo = (t: Omit<Todo, "id" | "order" | "createdAt">): Todo => ({
    id: newId("todo"),
    order: order++,
    createdAt: now,
    ...t,
  });

  const todos: Todo[] = [
    // Heute
    todo({ title: "Quartalsbericht fertigstellen", note: "Zahlen aus Q3 einarbeiten, Grafiken prüfen", priority: 1, durationMin: 90, dueDate: d(0), categoryId: "cat-arbeit", status: "today", plannedDate: d(0) }),
    todo({ title: "Zahnarzttermin vereinbaren", priority: 2, durationMin: 10, categoryId: "cat-gesundheit", status: "today", plannedDate: d(0) }),
    todo({ title: "Wäsche aufhängen", priority: 3, durationMin: 15, categoryId: "cat-haushalt", status: "today", plannedDate: d(0) }),
    todo({ title: "Feedback an Lisa schicken", note: "Zum Konzept für den Kundenworkshop", priority: 1, durationMin: 30, categoryId: "cat-arbeit", status: "today", plannedDate: d(0) }),
    todo({ title: "30 Minuten Spanisch üben", priority: 2, durationMin: 30, categoryId: "cat-lernen", status: "today", plannedDate: d(0) }),
    // Morgen geplant
    todo({ title: "Präsentation für Montag vorbereiten", priority: 1, durationMin: 120, dueDate: d(3), categoryId: "cat-arbeit", status: "week", plannedDate: d(1) }),
    todo({ title: "Einkaufen: Wochenvorrat", note: "Obst, Gemüse, Haferflocken, Kaffee", priority: 2, durationMin: 45, categoryId: "cat-haushalt", status: "week", plannedDate: d(1) }),
    todo({ title: "Laufrunde im Prater", priority: 2, durationMin: 45, categoryId: "cat-gesundheit", status: "week", plannedDate: d(1) }),
    // Diese Woche
    todo({ title: "Steuerunterlagen sortieren", priority: 2, durationMin: 60, dueDate: d(6), categoryId: "cat-privat", status: "week", plannedDate: laterThisWeek }),
    todo({ title: "Geburtstagsgeschenk für Mama besorgen", priority: 1, durationMin: 40, dueDate: d(5), categoryId: "cat-privat", status: "week" }),
    todo({ title: "Kapitel 4 im Online-Kurs", priority: 3, durationMin: 60, categoryId: "cat-lernen", status: "week" }),
    // Backlog
    todo({ title: "Fahrrad zum Service bringen", priority: 3, durationMin: 30, categoryId: "cat-privat", status: "backlog" }),
    todo({ title: "Keller ausmisten", priority: 3, durationMin: 120, categoryId: "cat-haushalt", status: "backlog" }),
    todo({ title: "Urlaub im Sommer planen", note: "Kroatien oder Gardasee?", priority: 2, durationMin: 60, categoryId: "cat-privat", status: "backlog" }),
    todo({ title: "Buch „Atomic Habits“ fertig lesen", priority: 3, durationMin: 90, categoryId: "cat-lernen", status: "backlog" }),
    todo({ title: "Versicherungen vergleichen", priority: 2, durationMin: 60, dueDate: d(14), categoryId: "cat-privat", status: "backlog" }),
    // Erledigt
    todo({ title: "Wochenplanung gemacht", priority: 2, durationMin: 20, categoryId: "cat-arbeit", status: "done", completedAt: now }),
    todo({ title: "Rechnung Stromanbieter bezahlt", priority: 1, durationMin: 10, categoryId: "cat-privat", status: "done", completedAt: now }),
  ].map((t) => normalizeTodo(t, today));

  const ev = (date: DayStr, start: string, end: string, title: string, location?: string): CalendarEvent => ({
    id: newId("ev"),
    title,
    date,
    start,
    end,
    location,
  });

  const events: CalendarEvent[] = [
    ev(d(0), "09:00", "09:30", "Team-Daily", "Teams"),
    ev(d(0), "12:30", "13:30", "Mittagessen mit Jonas", "Café Prückel"),
    ev(d(0), "16:00", "17:00", "Kundentermin Projekt Nord", "Büro, Raum 3"),
    ev(d(1), "09:00", "09:30", "Team-Daily", "Teams"),
    ev(d(1), "10:00", "11:30", "Workshop Produktplanung", "Büro"),
    ev(d(1), "14:00", "15:00", "1:1 mit Teamleitung"),
    ev(d(1), "19:00", "21:00", "Abendessen bei Anna & Paul"),
    ev(d(2), "09:00", "09:30", "Team-Daily", "Teams"),
    ev(d(2), "18:00", "19:00", "Yoga-Kurs", "Studio Mariahilf"),
    ev(d(3), "08:15", "08:45", "Physiotherapie"),
    ev(d(4), "11:00", "12:00", "Review Sprint", "Teams"),
    ev(d(5), "10:00", "12:00", "Flohmarkt Naschmarkt"),
    ev(d(-1), "17:30", "18:30", "Elternabend"),
    ev(d(-2), "09:00", "10:00", "Planungsmeeting"),
  ];

  // 120 Tage Gesundheitsdaten mit leichten Trends
  const r = rng(42);
  const health: HealthEntry[] = [];
  const workouts: WorkoutType[] = ["Laufen", "Krafttraining", "Radfahren", "Yoga", "Spazieren", "Schwimmen"];
  for (let i = 119; i >= 0; i--) {
    const date = d(-i);
    const weekend = ["Sa", "So"].includes(fmtDay(date, "EEEEEE"));
    const sleep = Math.round((weekend ? 465 : 420) + (r() - 0.5) * 80);
    const steps = Math.round((weekend ? 9500 : 7200) + (r() - 0.4) * 5000);
    const hr = Math.round(58 + (i / 119) * 3 + (r() - 0.5) * 5);
    const weight = Math.round((74.5 + (i / 119) * 2.2 + (r() - 0.5) * 0.8) * 10) / 10;
    const trained = r() < 0.5;
    const energyRaw = 3 + (sleep - 420) / 60 + (r() - 0.5) * 1.6;
    const entry: HealthEntry = {
      date,
      sleepMin: sleep,
      steps: Math.max(1200, steps),
      restingHr: hr,
      weightKg: r() < 0.85 ? weight : undefined,
      energy: Math.min(5, Math.max(1, Math.round(energyRaw))) as HealthEntry["energy"],
    };
    if (trained) {
      entry.workoutType = workouts[Math.floor(r() * workouts.length)];
      entry.workoutMin = [20, 30, 45, 60, 75][Math.floor(r() * 5)];
    }
    // Heute ist noch nicht eingetragen – so sieht man die Schnelleingabe
    if (i > 0) health.push(entry);
  }

  return { version: DB_VERSION, categories: DEFAULT_CATEGORIES, todos, events, health };
}
