# Übersichtlicher & neue Funktionen – Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 4-Reiter-Navigation, neue Startseite „Heute“, aufgeräumte To-dos, plus Wischen, wiederkehrende To-dos, Unteraufgaben, Fokus-Timer, Konfetti/Serie, Wochenrückblick, Schnellsuche.

**Architecture:** Schrittweise im bestehenden Next.js-Code. Reine Logik (Wiederholung, Serie, Rückblick-Zahlen) in `src/lib/` mit Unit-Tests (Vitest); Oberfläche als neue, kleine Komponenten; Datenmodell um drei optionale Felder erweitert, die der Mapper nur sendet, wenn sie gesetzt sind.

**Tech Stack:** Next.js 16, React 19, TypeScript, Tailwind 4, Radix (über `radix-ui`), dnd-kit, Recharts, date-fns + @date-fns/tz, Supabase; neu nur Vitest (devDependency).

**Spec:** `docs/superpowers/specs/2026-12-13-ux-redesign-design.md`

## Global Constraints
- Oberfläche Deutsch, Zeitzone Europe/Vienna, Wochenstart Montag (vorhandene `src/lib/date.ts` nutzen).
- Keine Kosten, keine neuen externen Hosts/Dienste; CSP in `next.config.ts` bleibt unverändert streng.
- Keine neuen Laufzeit-Abhängigkeiten (Konfetti, Palette, Wischen selbst gebaut).
- Neue Todo-Felder: `recurrence?: "none" | "daily" | "weekdays" | "weekly" | "monthly"`, `subtasks?: Subtask[]` (`{ id: string; title: string; done: boolean }`), `focusMin?: number`. Zurücksetzen nur über explizite Werte (`"none"`, `[]`, `0`), nie über `undefined`.
- `todoToRow` schreibt `recurrence`/`subtasks`/`focus_min` nur, wenn der Wert `!== undefined` ist.
- Konfetti respektiert `prefers-reduced-motion`.
- Bestehende URLs `/woche`, `/morgen`, `/review`, `/einstellungen` bleiben erreichbar.

## Review Focus
1. Datenbank-Update noch nicht ausgeführt → alte Funktionen schreiben weiter fehlerfrei; neue Felder lösen den Hinweis „Bitte Datenbank-Update ausführen“ aus statt stiller Datenverluste (Task 2 Test).
2. Wiederkehrendes To-do am Monatsende (31.01. monatlich → 28./29.02.) und werktags am Freitag (→ Montag) (Task 1 Test).
3. Wischen kollidiert nicht mit Langdruck-Ziehen und nicht mit senkrechtem Scrollen (Task 5 E2E: senkrechtes Scrollen verschiebt nichts).
4. Fokus-Timer überlebt Neuladen und zählt nicht doppelt, wenn zwei Tabs offen sind (Task 7 Test: Startzeitpunkt statt Tick-Zählung).
5. Erledigt rückgängig machen bei wiederkehrendem To-do erzeugt kein zweites Folge-Exemplar (Task 2 Test).

---

### Task 1: Datenmodell + reine Logik
**Files:** Modify `src/lib/data/types.ts`, `src/lib/data/mappers.ts`, `supabase/schema.sql`, `package.json`; Create `supabase/migration-002.sql`, `src/lib/recurrence.ts`, `src/lib/stats.ts`, `vitest.config.ts`, `tests/unit/recurrence.test.ts`, `tests/unit/stats.test.ts`, `tests/unit/mappers.test.ts`.
**Produces:**
- `nextOccurrence(from: DayStr, rule: Exclude<Recurrence,"none">): DayStr`
- `RECURRENCE_LABEL: Record<Recurrence, string>` (Keine, Täglich, Werktags, Wöchentlich, Monatlich)
- `streakDays(todos: Todo[], today: DayStr): number` (aufeinanderfolgende Tage bis heute oder gestern mit ≥1 `completedAt`, Tag in Wien-Zeit)
- `weekSummary(todos: Todo[], health: HealthEntry[], weekStart: DayStr): { done: number; focusMin: number; avgSleepMin?: number; avgSteps?: number; bestDay?: DayStr; perDay: { day: DayStr; done: number }[] }`
- `STATUS_LABEL.backlog = "Später"`
- [ ] Vitest installieren, `"test": "vitest run"`; Alias `@` → `src`.
- [ ] Tests schreiben: `nextOccurrence("2027-01-29","weekdays") === "2027-02-01"` (Fr→Mo), `("2027-01-31","monthly") === "2027-02-28"`, `("2028-01-31","monthly") === "2028-02-29"`, `daily +1`, `weekly +7`; `streakDays`: heute+gestern+vorgestern erledigt → 3; nur gestern → 1; Lücke vorgestern → zählt ab gestern; nichts → 0; `weekSummary` zählt nur Erledigte der Woche, Schnitt ohne leere Tage; Mapper: Todo ohne neue Felder → Row hat keine Keys `recurrence/subtasks/focus_min`; mit `recurrence:"none"` → Key vorhanden; `rowToTodo` liest `null` → `undefined`.
- [ ] Laufen lassen → FAIL. Implementieren. `npm test` → PASS.
- [ ] `migration-002.sql`: `alter table public.todos add column if not exists recurrence text check (recurrence in ('none','daily','weekdays','weekly','monthly')), add column if not exists subtasks jsonb, add column if not exists focus_min integer check (focus_min >= 0);` + gleiche Spalten in `schema.sql`.
- [ ] Commit.

### Task 2: API für neue Felder
**Files:** Modify `src/lib/data/api.ts`, `src/lib/data/cloud-source.ts`; Test `tests/unit/api-recurrence.test.ts` (gegen `localSource` mit jsdom-localStorage oder Fake-Source über `setSource`).
**Consumes:** Task 1. **Produces:**
- `setTodoDone(id, done)` erzeugt bei `recurrence` ≠ none/undefined und `done=true` ein Folge-To-do (`plannedDate = nextOccurrence(plannedDate ?? today)`, Unteraufgaben `done:false`, `focusMin:0`, gleiche Felder sonst) und merkt die Folge-ID im Original (`nextId?: string`, nur lokal im Objekt, nicht in DB → Mapper ignoriert). `done=false` löscht ein noch offenes, unverändertes Folge-Exemplar wieder.
- `toggleSubtask(todoId, subId): Promise<void>`, `addFocusMinutes(todoId, min: number): Promise<void>`
- Cloud: Fehlermeldung mit `column` + `does not exist`/`PGRST204` → `syncStatusStore.error = "Datenbank-Update fehlt"`; Op bleibt in der Warteschlange (nicht verwerfen).
- [ ] Tests: Erledigen erzeugt genau 1 Folge-To-do mit richtigem Datum; Rückgängig entfernt es; erneutes Erledigen erzeugt wieder genau 1; `addFocusMinutes(…, 25)` zweimal → 50.
- [ ] FAIL → implementieren → PASS. Einstellungen/Konto zeigt bei diesem Fehler den Hinweis mit Anleitung. Commit.

### Task 3: Navigation + Profil-Menü + Planen-Umschalter
**Files:** Modify `nav-items.ts`, `app-shell.tsx`, `page-header.tsx`, `week/week-view.tsx`, `plan/day-plan.tsx`; Create `layout/profile-menu.tsx`, `layout/plan-tabs.tsx`, `src/app/rueckblick/page.tsx` (Platzhalter bis Task 8).
- NAV_ITEMS: Heute `/` · To-dos `/todos` · Planen `/woche` (aktiv auch für `/morgen`, `/rueckblick`, `/review`) · Gesundheit `/gesundheit`. Handy-Leiste `grid-cols-4`.
- ProfileMenu (Dropdown, Initial der E-Mail oder Personen-Symbol): Einstellungen, Hell/Dunkel/Automatisch, Suche (Task 9). Ersetzt Mond+Zahnrad im Handy-Header. PC-Seitenleiste: 4 Einträge, unten Einstellungen + Theme wie bisher.
- PlanTabs: Segmente „Woche · Morgen · Rückblick“ (Links), oben auf den drei Seiten.
- [ ] E2E anpassen (`tests/e2e.cjs`: Navigation über 4 Reiter; Abend-Review über `/review`). Build + e2e → PASS. Commit.

### Task 4: Startseite „Heute“
**Files:** Modify `dashboard/dashboard.tsx`; Create `dashboard/progress-ring.tsx`, `dashboard/next-event.tsx`, `dashboard/health-strip.tsx`, `dashboard/evening-card.tsx`.
- Reihenfolge Handy: Gruß (Morgen/Tag/Abend) + Datum · Fortschrittsring (erledigt heute / (heute offen + heute erledigt)) mit Serie „🔥 n Tage“ · nächster Termin mit Countdown (aktualisiert minütlich, „läuft gerade“ während Termin, nichts wenn keiner mehr) · Top 3 + Eingabe · Abendkarte ab 17:00 „Tag abschließen“ → `/review` · Gesundheitszeile (Schlaf, Schritte, Ruhepuls, Energie heute oder „—“ + „Eintragen“) → `/gesundheit`.
- PC: zwei Spalten (links Ring+Termine, rechts Top 3), Gesundheitszeile darunter.
- [ ] E2E „Start“ anpassen (Top 3, Gesundheitszeile statt 6 Karten, Abendkarte bei 18:00 via `page.clock`). PASS. Commit.

### Task 5: To-dos aufräumen + Wischen + Konfetti
**Files:** Modify `board/todo-board.tsx`, `todo/todo-card.tsx`; Create `todo/swipeable.tsx`, `todo/todo-filters.tsx`, `src/lib/confetti.ts`.
- FAB entfernen. Unter der Eingabe: Suchfeld (Titel/Notiz, Groß/klein egal) + Kategorie-Chips (Mehrfachauswahl); Filter gilt für alle Spalten, Zähler zeigen gefilterte Zahl.
- `Swipeable` (nur Touch, `pointerType === "touch"`): horizontale Bewegung > 80 px und |dx| > 1,5·|dy| → rechts `setTodoDone(true)` (grüner Hintergrund ✓), links `moveTodosToTomorrow([id])` (blau, „Morgen“); Toast mit „Rückgängig“ (`restoreTodos`). Karte `touch-action: pan-y`. Startet kein Wischen, wenn dnd-kit schon zieht.
- `fireConfetti(origin?: {x:number;y:number})`: Canvas-Overlay, ~60 Partikel, 900 ms, danach entfernen; no-op bei reduced motion. Aufruf bei jedem Erledigen (Checkbox, Wischen, Review).
- Gilt auch für Top 3 auf „Heute“.
- [ ] E2E: Wischen rechts → erledigt + Rückgängig; Wischen links → morgen; senkrechtes Scrollen über Karten verschiebt nichts; Langdruck-Ziehen funktioniert weiter (bestehende Touch-Tests). Suche „Keller“ → 1 Karte. PASS. Commit.

### Task 6: Dialog: Wiederholung + Unteraufgaben
**Files:** Modify `todo/todo-dialog.tsx`, `todo/todo-card.tsx`, `todo/quick-add.tsx`; Create `todo/subtask-list.tsx`.
- Dialog: Auswahl „Wiederholen“ (RECURRENCE_LABEL); Checkliste (hinzufügen per Enter, abhaken, löschen, Reihenfolge = Eingabe).
- Karte: Symbol 🔁 bei Wiederholung; „2/5“ bei Unteraufgaben; Fokuszeit wenn > 0.
- Quick-Add: `*täglich`, `*werktags`, `*wöchentlich`, `*monatlich` setzt Wiederholung.
- [ ] E2E: wöchentliches To-do erledigen → neues mit Datum +7 erscheint; Unteraufgabe abhaken → Karte zeigt 1/2. PASS. Commit.

### Task 7: Fokus-Timer
**Files:** Create `src/lib/focus.ts`, `focus/focus-pill.tsx`, `tests/unit/focus.test.ts`; Modify `app-shell.tsx`, `todo/todo-dialog.tsx`, `todo/todo-card.tsx` (Menü/Knopf „Fokus starten“).
**Produces:** `focusStore` (localStorage `dashboard.focus.v1`: `{ todoId, startedAt: number, pausedMs: number, pausedAt?: number, targetMin: number } | null`), `startFocus(todoId, targetMin=25)`, `pauseFocus()`, `resumeFocus()`, `stopFocus(): Promise<number>` (bucht `floor(elapsed/60000)` via `addFocusMinutes`, mind. 1 wenn ≥ 30 s), `elapsedMs(state, now)`.
- Pill unten (über der Handy-Leiste): Titel, verbleibende Zeit mm:ss, Pause/Stopp; bei 0 Vibration (falls vorhanden), Ton nein, Hinweis „Geschafft – Pause?“; läuft über weiter als „+mm:ss“.
- [ ] Unit-Tests: elapsed mit Pause; stop bucht Minuten genau einmal (zweiter Aufruf → 0). E2E: starten, Neuladen, Pill noch da. PASS. Commit.

### Task 8: Wochenrückblick
**Files:** Create `review/week-review.tsx`; Modify `src/app/rueckblick/page.tsx`.
- Woche wählbar (← →, Standard aktuelle). Karten: Erledigt (vs. Vorwoche ±), Fokuszeit, Ø Schlaf, Ø Schritte (je mit Pfeil ↑↓ vs. Vorwoche), Balken erledigt pro Tag (Recharts), „Bester Tag“.
- [ ] E2E: Seite zeigt Zahl erledigter To-dos = Anzahl aus Beispieldaten. PASS. Commit.

### Task 9: Schnellsuche
**Files:** Create `search/command-palette.tsx`; Modify `app-shell.tsx`, `profile-menu.tsx`, `page-header.tsx` (Such-Symbol am Handy).
- Strg/⌘+K öffnet; Eingabe filtert: Seiten, offene To-dos (öffnet Dialog), Termine (springt zur Woche des Termins), Aktion „Neues To-do: <Text>“ (Enter legt in „Heute“ an). Pfeiltasten + Enter, Esc schließt.
- [ ] E2E: Strg+K, „Steuer“ → To-do-Treffer, Enter öffnet Dialog; „Neues To-do: Test X“ legt an. PASS. Commit.

### Task 10: Abschluss
- [ ] Beide E2E-Reihen + `npm test` + lint + tsc grün; Handy-Screenshots aller Seiten (hell/dunkel) prüfen.
- [ ] Sicherheits-Check: Geheimnis-Muster in Code + Historie, `npm audit`, gefährliche Muster, CSP-Header, Schema-RLS.
- [ ] README (neue Funktionen, Quick-Add-Kürzel, Datenbank-Update).
- [ ] Nutzer führt `migration-002.sql` aus → danach push → Vercel READY prüfen.
