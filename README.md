# Mein Dashboard

Ein persönliches Dashboard für **To-dos, Wochenplanung, Tagesplan und Gesundheitswerte**.
Es läuft im Browser auf Handy und PC und lässt sich wie eine App auf dem Homescreen installieren.

> **Stand: Schritt 1.** Alle Daten werden **nur im Browser des jeweiligen Geräts** gespeichert.
> Handy und PC haben also (noch) getrennte Daten. Das ändert sich in Schritt 2 (Datenbank + Login).

---

## Was die App kann

| Seite | Wozu |
|---|---|
| **Start** | Heutige Termine, deine 3 wichtigsten To-dos für heute, Gesundheitswerte der letzten 7 Tage |
| **To-dos** | Kanban-Board mit 4 Spalten: Backlog · Diese Woche · Heute · Erledigt |
| **Woche** | Montag bis Sonntag mit Terminen und eingeplanten To-dos |
| **Morgen** | Tagesplan 06:00–23:00 in 30-Minuten-Schritten |
| **Gesundheit** | Tageswerte in wenigen Sekunden eintragen und Verlauf als Diagramme (7/30/90 Tage) |
| **Review** | Abends: Unerledigtes mit einem Tipp auf morgen verschieben |
| **Einstellungen** (Zahnrad) | Hell/Dunkel, Kategorien (Name + Farbe), Sicherung, Beispieldaten |

### Bedienung in Kürze

- **Verschieben per Drag & Drop**
  - **PC:** Karte mit der Maus anfassen und ziehen.
  - **Handy:** Karte **kurz gedrückt halten**, bis sie sich anhebt, dann ziehen. Normales Wischen scrollt wie gewohnt.
  - **Handy, To-do-Board:** Eine Karte auf einen der vier Spalten-Knöpfe oben ziehen (z. B. „Heute“).
  - **Handy, Woche:** Eine Karte auf einen Wochentag oben ziehen (Mo–So).
- **Schnell hinzufügen:** Eine Zeile tippen und Enter drücken. Optionale Kürzel:
  - `#arbeit` → Kategorie
  - `!1` / `!2` / `!3` → Priorität hoch / mittel / niedrig
  - `30m`, `1h`, `1,5h` → geschätzte Dauer
  - `@heute`, `@morgen`, `@fr` → Tag einplanen

  Beispiel: `Steuer machen #privat !1 1h @fr`
- **Bearbeiten:** Auf den Titel eines To-dos oder Termins tippen.
- **Tagesplan:**
  - To-dos aus „Noch ohne Uhrzeit“ in die Zeitleiste ziehen.
  - Die **Länge** änderst du, indem du am **unteren Rand** eines Blocks ziehst.
  - Überschneidungen werden **rot** markiert.
  - Ein Tipp auf eine leere Stelle legt dort einen Termin an.

---

## Installieren auf dem iPhone

1. Die App-Adresse (z. B. `https://mein-dashboard-xyz.vercel.app`) in **Safari** öffnen.
2. Unten auf das **Teilen-Symbol** tippen (Quadrat mit Pfeil nach oben).
3. **„Zum Home-Bildschirm“** wählen und dann **„Hinzufügen“**.
4. Ab jetzt die App über das neue Icon „Dashboard“ öffnen.

**Am PC (Chrome oder Edge):** In der Adressleiste rechts auf das Installieren-Symbol klicken (Bildschirm mit Pfeil).

## Updates

Jede Änderung am Code, die auf GitHub (Zweig `main`) landet, veröffentlicht Vercel automatisch nach ein bis zwei Minuten.
Die installierte App zeigt dann unten den Hinweis **„Neue Version verfügbar – Neu laden“**. Ein Tipp darauf genügt.

## Datensicherung

Weil die Daten im Moment nur im Browser liegen, gilt:

- **Einstellungen → Sicherung herunterladen** speichert alles als Datei.
- **Sicherung einspielen** lädt eine solche Datei, z. B. auf einem anderen Gerät.
- Wenn du in Safari „Verlauf und Websitedaten löschen“ wählst, sind die Daten weg. Mach vorher eine Sicherung.

---

## Kosten

Keine. Die App verwendet nur:

- **GitHub Free** (privates Repository)
- **Vercel Hobby** (kostenloses Hosting mit `.vercel.app`-Adresse)

Es gibt keine Datenbank, keine bezahlten Dienste und keine Kreditkarte.

---

## Für Entwickler (technische Notizen)

- Next.js 16 (App Router), TypeScript, Tailwind CSS 4, shadcn/ui (Radix), dnd-kit, Recharts, date-fns (+ `@date-fns/tz`)
- Zeitzone fest `Europe/Vienna`, Wochenstart Montag, Oberfläche Deutsch
- **Datenschicht:** `src/lib/data/`
  - `api.ts`: die einzigen Funktionen, die die Oberfläche benutzt (`createTodo`, `moveTodo`, `scheduleTodo`, `saveHealthEntry` …)
  - `hooks.ts`: React-Hooks zum Lesen (`useTodos`, `useEvents`, `useHealth` …)
  - `source.ts`: Schnittstelle zur Datenquelle
  - `local-source.ts`: heutige Umsetzung mit localStorage. Für Supabase wird nur eine zweite Umsetzung von `DataSource` ergänzt und in `api.ts` eingesteckt.
  - `rules.ts`: Regeln, welche Kanban-Spalte zu welchem Datum passt
  - `seed.ts`: Beispieldaten (immer relativ zum heutigen Tag)
- **PWA:**
  - `src/app/manifest.ts`
  - Service Worker unter `src/app/sw.js/route.ts`, mit einer Versionsnummer pro Deployment (Commit-SHA)
  - Update-Hinweis in `src/components/layout/pwa-updater.tsx`

```bash
npm install
npm run dev     # http://localhost:3000
npm run build   # Produktions-Build
npm run lint
```
