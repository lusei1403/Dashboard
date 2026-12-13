# Mein Dashboard

Ein persönliches Dashboard für **To-dos, Wochenplanung, Tagesplan und Gesundheitswerte**.
Es läuft im Browser auf Handy und PC und lässt sich wie eine App auf dem Homescreen installieren.

> **Stand: Schritt 2.** Deine Daten liegen in einer **Supabase-Datenbank** (kostenlos). Nach dem Anmelden
> siehst du auf Handy und PC **dieselben Daten**. Ohne Internet funktioniert die App weiter; Änderungen werden
> hochgeladen, sobald wieder Verbindung besteht.

---

## Was die App kann

Unten (Handy) bzw. links (PC) gibt es 4 Bereiche:

| Bereich | Wozu |
|---|---|
| **Heute** | Fortschritt des Tages mit Serie 🔥, nächster Termin mit Countdown, deine 3 wichtigsten To-dos, Gesundheit heute. Ab 17 Uhr: Karte „Tag abschließen“ |
| **To-dos** | Tafel mit 4 Spalten: Später · Diese Woche · Heute · Erledigt. Suche und Filter nach Kategorie |
| **Planen** | Umschalter oben: **Woche** (Mo–So mit Terminen), **Morgen** (Tagesplan 06–23 Uhr), **Rückblick** (deine Woche in Zahlen im Vergleich zur Vorwoche) |
| **Gesundheit** | Tageswerte in wenigen Sekunden eintragen und Verlauf als Diagramme (7/30/90 Tage) |

Oben rechts: 🔍 **Suche** und dein **Profil-Menü** (Einstellungen, Hell/Dunkel).

### Bedienung in Kürze

- **Verschieben per Drag & Drop**
  - **PC:** Karte mit der Maus anfassen und ziehen.
  - **Handy:** Karte **kurz gedrückt halten**, bis sie sich anhebt, dann ziehen. Normales Wischen scrollt wie gewohnt.
  - **Handy, To-do-Board:** Eine Karte auf einen der vier Spalten-Knöpfe oben ziehen (z. B. „Heute“).
  - **Handy, Woche:** Eine Karte auf einen Wochentag oben ziehen (Mo–So).
- **Wischen (Handy):** Karte nach **rechts** wischen = erledigt (mit Konfetti 🎉), nach **links** = auf morgen.
  Danach erscheint kurz **„Rückgängig“**.
- **Suche:** 🔍 oben rechts oder am PC **Strg+K** (Mac: **⌘K**). Findet To-dos, Termine und Seiten.
  Gibt es nichts, legt Enter ein neues To-do für heute an.
- **Wiederkehrende To-dos:** Im To-do bei **„Wiederholen“** täglich, werktags, wöchentlich oder monatlich wählen.
  Beim Erledigen erscheint automatisch das nächste.
- **Checkliste:** Im To-do unter **„Checkliste“** Unteraufgaben eintippen (Enter). Die Karte zeigt z. B. „1/3“.
- **Fokus-Timer:** ▶ neben einem To-do (Heute) oder **„Fokus starten“** im To-do. 25 Minuten laufen unten mit;
  Pause und Stopp jederzeit. Die Zeit wird beim To-do gespeichert.
- **Schnell hinzufügen:** Eine Zeile tippen und Enter drücken. Optionale Kürzel:
  - `#arbeit` → Kategorie
  - `!1` / `!2` / `!3` → Priorität hoch / mittel / niedrig
  - `30m`, `1h`, `1,5h` → geschätzte Dauer
  - `@heute`, `@morgen`, `@fr` → Tag einplanen
  - `*täglich`, `*werktags`, `*wöchentlich`, `*monatlich` → wiederholen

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

## Anmelden und Synchronisieren

- Beim ersten Öffnen fragt die App nach **E-Mail und Passwort**. Das ist der Benutzer, den du in Supabase angelegt hast.
- Nach der **allerersten** Anmeldung fragt die App, womit du starten willst:
  - **Daten von diesem Gerät übernehmen**: Wähle das auf dem Gerät, auf dem deine bisherigen Einträge sind.
  - **Leer starten** oder **Mit Beispieldaten starten**.
- Auf jedem weiteren Gerät meldest du dich einfach an. Die Daten sind dann schon da.
- Die App gleicht automatisch ab: beim Öffnen, wenn das Internet zurückkommt, und jede Minute.
  Unter **Einstellungen → Konto** siehst du den Stand und kannst **Jetzt synchronisieren** tippen.
- **Ohne Internet** erscheint oben ein kleines Wolken-Symbol mit der Zahl der wartenden Änderungen.
- **Abmelden** (Einstellungen → Konto) löscht die Kopie auf diesem Gerät. In der Datenbank bleibt alles erhalten.
- **„Datenbank-Update fehlt“?** Dann wurde ein neues Update noch nicht eingespielt: Supabase öffnen → **SQL Editor** →
  Inhalt von `supabase/migration-002.sql` einfügen → **Run**. Deine Änderungen warten so lange sicher auf dem Gerät.
- **Passwort vergessen?** Supabase öffnen → *Authentication → Users* → beim Benutzer auf **⋯ → Reset password**
  bzw. ein neues Passwort setzen.

## Kalender vom iPhone anzeigen

1. iPhone: App **Kalender** → unten **Kalender** → beim gewünschten Kalender **ⓘ**.
2. **Öffentlicher Kalender** einschalten → **Link teilen …** → **Kopieren**.
3. Dashboard: **Einstellungen → Kalender** → Link einfügen → **Hinzufügen**.

- Die Termine erscheinen unter Heute, Woche, Morgen und in der Suche (mit 🔄-Kalender-Symbol), nur zum Ansehen.
- Sie aktualisieren sich beim Öffnen und alle 30 Minuten (oder „Jetzt aktualisieren“). Bis zu 5 Kalender.
- Der Link wird nur in deinem Konto gespeichert. Wer ihn kennt, kann den Kalender lesen – gib ihn niemandem.
- Nicht mehr gewünscht? Link in den Einstellungen entfernen und am iPhone „Öffentlicher Kalender“ ausschalten.

## Datensicherung

- **Einstellungen → Sicherung herunterladen** speichert alles als Datei. Das ist ab und zu sinnvoll.
- **Sicherung einspielen** ersetzt alle Daten im Konto durch die Datei.

**Wichtig zu Supabase Free:** Ein kostenloses Projekt wird **pausiert, wenn es 7 Tage lang nicht benutzt** wurde.
Solange du die App regelmäßig öffnest, passiert das nicht. Falls doch: Supabase öffnen, das Projekt anklicken
und auf **„Restore project“** tippen. Das ist kostenlos, und die Daten bleiben erhalten.

---

## Kosten

Keine. Die App verwendet nur:

- **GitHub Free** (privates Repository)
- **Vercel Hobby** (kostenloses Hosting mit `.vercel.app`-Adresse)
- **Supabase Free** (Datenbank + Login; 500 MB Datenbank. Die App braucht davon nur einen winzigen Bruchteil)

Es gibt keine bezahlten Dienste und keine Kreditkarte.

---

## Für Entwickler (technische Notizen)

- Next.js 16 (App Router), TypeScript, Tailwind CSS 4, shadcn/ui (Radix), dnd-kit, Recharts, date-fns (+ `@date-fns/tz`)
- Zeitzone fest `Europe/Vienna`, Wochenstart Montag, Oberfläche Deutsch
- **Datenschicht:** `src/lib/data/`
  - `api.ts`: die einzigen Funktionen, die die Oberfläche benutzt (`createTodo`, `moveTodo`, `scheduleTodo`, `saveHealthEntry` …)
  - `hooks.ts`: React-Hooks zum Lesen (`useTodos`, `useEvents`, `useHealth` …)
  - `source.ts`: Schnittstelle zur Datenquelle
  - `local-source.ts`: Umsetzung mit localStorage (lokaler Modus, wenn Supabase nicht konfiguriert ist)
  - `cloud-source.ts`: Umsetzung mit Supabase. Ein Abbild aller Daten liegt im Browser (sofortiger Start, offline nutzbar);
    Änderungen gehen in eine Warteschlange (*Outbox*) und werden der Reihe nach hochgeladen.
  - `active-source.ts`: welche Quelle gerade aktiv ist; `mappers.ts`: Umrechnung App ↔ Tabellen
  - `rules.ts`: Regeln, welche Kanban-Spalte zu welchem Datum passt
  - `seed.ts`: Beispieldaten (immer relativ zum heutigen Tag)
- **Supabase:**
  - Tabellen, Zeilenschutz (RLS) und Rechte: `supabase/schema.sql` (einmal im SQL-Editor ausführen)
  - Umgebungsvariablen (in Vercel und für lokal in `.env.local`):
    `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Ohne sie läuft die App im lokalen Modus.
  - Anmeldung: `src/lib/auth.ts`, Oberfläche in `src/components/auth/`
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

**Tests** (brauchen Playwright mit Chromium):

```bash
# lokaler Modus
npm run build && PORT=3100 npm start &   node tests/e2e.cjs
# Cloud-Modus gegen einen nachgebauten Supabase-Server
node tests/mock-supabase.cjs &
NEXT_PUBLIC_SUPABASE_URL=http://localhost:54321 NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=test npm run build
PORT=3100 npm start &   node tests/cloud-e2e.cjs
# Unit-Tests und neue Funktionen (lokaler Build auf Port 3100)
npm test
node tests/e2e-ux.cjs        # oder z. B. ONLY=focus,suche node tests/e2e-ux.cjs
```
