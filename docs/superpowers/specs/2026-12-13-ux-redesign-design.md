# Übersichtlicher & neue Funktionen – Design

Stand 13.12.2026 · vom Nutzer mit „passt“ freigegeben (alle vorgeschlagenen Funktionen).

## Warum
Die App funktioniert (Schritt 1+2), wirkt aber am Handy überladen: 6 Reiter, lange Startseite,
doppelte Wege zum Hinzufügen, Fachbegriffe („Backlog“). Ziel: auf einen Blick sehen, was heute
zählt, mit möglichst wenig Tippen erledigen – plus ein paar Funktionen, die Spaß machen.

## Ziele
1. **Navigation mit 4 Reitern:** Heute · To-dos · Planen · Gesundheit.
   - „Planen“ = Umschalter oben: Woche · Morgen · Rückblick (bestehende Seiten /woche, /morgen bleiben als Adressen).
   - Abend-Review ist kein Reiter mehr: ab 17 Uhr Karte „Tag abschließen“ auf „Heute“ (Seite /review bleibt).
   - Einstellungen + Hell/Dunkel über ein Profil-Menü oben rechts (ersetzt Mond + Zahnrad). PC-Seitenleiste gleich gegliedert.
2. **Heute:** Fortschrittsring (erledigt / für heute geplant), nächster Termin mit Countdown, Top 3,
   Gesundheit als eine kompakte Zeile (Schlaf, Schritte, Ruhepuls, Energie) mit Link zum Verlauf, Serie, Abendkarte.
3. **To-dos:** Spalten heißen Später · Diese Woche · Heute · Erledigt. Nur das Eingabefeld zum Hinzufügen
   (blauer Plus-Knopf entfällt). Suche + Kategorie-Filter.
4. **Wischen (Handy):** rechts = erledigt, links = auf morgen; mit Rückgängig-Hinweis. Langes Drücken = Ziehen wie bisher.
5. **Wiederkehrende To-dos:** täglich, werktags, wöchentlich, monatlich. Beim Erledigen entsteht das nächste
   Exemplar mit passendem geplantem Tag.
6. **Unteraufgaben:** Checkliste im To-do-Dialog; Karte zeigt „2/5“.
7. **Fokus-Timer:** auf einem To-do starten (25 min Standard), schwebende Anzeige auf allen Seiten,
   Pause/Stopp; gearbeitete Minuten werden am To-do gesammelt („Fokus: 1 h 10 min“).
8. **Erfolgsmomente:** kleines Konfetti beim Erledigen (aus bei „Bewegung reduzieren“), Serie auf „Heute“.
9. **Wochenrückblick:** erledigte To-dos, Fokuszeit, Schlaf-/Schritt-Schnitt vs. Vorwoche, beste Tage.
10. **Schnellsuche (Strg/⌘ + K, am Handy über Suche-Symbol):** To-dos, Termine, Seiten, „Neues To-do“.

## Nicht-Ziele
Kalender-Abo (ICS) und Apple Health – eigene spätere Schritte. Keine neuen kostenpflichtigen Dienste,
keine KI. Kein komplett neues Farbschema – Stil bleibt, wird ruhiger.

## Anti-Ziele
- Nichts darf Daten verlieren (auch wenn das Datenbank-Update noch nicht ausgeführt wurde).
- Ziehen per Touch darf nicht schlechter werden.
- Keine Sicherheitsrückschritte (CSP bleibt, keine neuen externen Hosts).

## Ansätze
- **A (gewählt): Schrittweise im bestehenden Code.** Navigation/Startseite/To-dos umbauen, neue Funktionen
  als eigene Bausteine, Datenmodell um 3 optionale Felder erweitern. Bestehende Tests bleiben Sicherheitsnetz.
- B: Startseite und Navigation komplett neu schreiben – mehr Risiko, kein Mehrwert für den Nutzer.
- C: Fertige UI-Bibliotheken (Konfetti, Kommandopalette, Swipe) dazunehmen – unnötige Abhängigkeiten;
  alles ist mit wenig eigenem Code machbar.

## Daten
Neue optionale Felder an `Todo`: `recurrence?: "daily" | "weekdays" | "weekly" | "monthly"`,
`subtasks?: {id, title, done}[]`, `focusMin?: number`.
Supabase: `supabase/migration-002.sql` (`add column if not exists recurrence text, subtasks jsonb, focus_min integer`),
`schema.sql` ergänzt. Der Mapper schickt die Felder nur, wenn sie gesetzt sind → ohne Update läuft alles
Bisherige weiter; nutzt man eine neue Funktion vor dem Update, erscheint ein verständlicher Hinweis.
Reihenfolge beim Ausrollen: Nutzer führt das Update aus, dann wird veröffentlicht.

## Meine Entscheidungen (vom Nutzer nicht festgelegt)
- Serie = aufeinanderfolgende Tage (bis heute oder gestern) mit mindestens einem erledigten To-do.
- Abendkarte ab 17:00; Fortschrittsring zählt To-dos mit Status „Heute“ + heute erledigte.
- Fokus-Timer läuft pro Gerät (localStorage), nur die gesammelten Minuten werden synchronisiert.
- Wiederkehrend: nächstes Exemplar ab dem geplanten Tag (sonst ab heute) gerechnet, Unteraufgaben zurückgesetzt.
- Rückblick als dritter Umschalter unter „Planen“ (Seite /rueckblick).

## Prüfung am Ende
Build, Lint, Typen, beide E2E-Testreihen (angepasst + neue Fälle), Handy-Screenshots, Sicherheits-Check
(Geheimnisse in Code/Historie, npm audit, gefährliche Muster, CSP-Header, RLS/Schema).
