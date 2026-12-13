# Kalender-Abo (iPhone/iCloud) – Design

**Warum:** Echte Termine sollen ohne Doppel-Eintippen in Heute, Woche, Morgen und Suche erscheinen.
**Nutzer:** iPhone/iCloud. Kostenlos (Vercel Hobby, Supabase Free), CSP bleibt streng, keine neuen externen Hosts im Browser.

## Ansätze
1. **Abo-Link über eigene Serverfunktion (gewählt):** privater iCloud-Link einmal einfügen; `/api/kalender` holt und liest die ICS-Datei, liefert Termine als JSON. Aktualisiert sich selbst.
2. Einmaliger Datei-Import: einfach, aber nie aktuell – verworfen.
3. Direkt im Browser abrufen: braucht iCloud im CSP und scheitert an CORS – verworfen.

## Verhalten
- Einstellungen → Karte „Kalender“: Anleitung iPhone (Kalender-App → Kalender → ⓘ → „Öffentlicher Kalender“ → „Link teilen“ → Kopieren), Feld + „Hinzufügen“, Liste (maskiert) mit Entfernen, „Jetzt aktualisieren“, Stand („Aktualisiert 14:05 · 23 Termine“), Fehlermeldungen auf Deutsch. Bis 5 Links.
- Links: Cloud-Modus in Supabase `user_metadata.calendar_urls` (geräteübergreifend, kein SQL); lokaler Modus in localStorage.
- Abruf beim App-Start, wenn älter als 30 min, alle 30 min solange sichtbar, beim Zurückkehren; Ergebnis im Browser zwischengespeichert (offline sichtbar).
- Zeitraum: 7 Tage zurück bis 90 Tage voraus, Wiener Zeit. Wiederholungen (RRULE, EXDATE, geänderte Einzeltermine), ganztägige und mehrtägige Termine.
- Externe Termine sind **nur lesbar**: Dialog zeigt Infos + „Im iPhone-Kalender ändern“. Kleines Kalender-Symbol am Termin.
- Ganztägig: in Woche als „ganztägig“, im Tagesplan oben als Leiste (nicht in der Zeitleiste), zählt nicht als „nächster Termin“.

## Sicherheit
- Route nimmt nur `https`/`webcal`-Links zu erlaubten Kalender-Hosts (`p<n>-caldav.icloud.com`, `calendar.google.com`, `outlook.office365.com`, `outlook.live.com`), ohne Port/Zugangsdaten; Weiterleitungen (max. 3) werden erneut geprüft. 10 s Zeitlimit, max. 5 MB, max. 2000 Termine.
- Mit Supabase: nur mit gültiger Anmeldung (Bearer-Token, serverseitig geprüft). Antwort `no-store`. Links landen nie in Logs.
- Hinweis an Nutzer: „Öffentlicher Kalender“ heißt: wer den (unratbaren) Link kennt, kann lesen.

## Nicht-Ziele
Termine aus der App in den iPhone-Kalender schreiben; Google/Outlook-Anleitung (technisch erlaubt, aber nicht beschrieben); Apple Health.
