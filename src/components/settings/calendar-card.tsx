"use client";

import { useEffect, useState } from "react";
import { CalendarSync, Plus, RefreshCw, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { getCalendarLinks, refreshCalendar, saveCalendarLinks, useCalendar } from "@/lib/calendar";
import { maskCalendarUrl, normalizeCalendarUrl } from "@/lib/calendar-url";
import { cn } from "@/lib/utils";

const MAX = 5;

/** Einstellungen → Kalender: iPhone-Kalender per privatem Link abonnieren. */
export function CalendarCard() {
  const cal = useCalendar();
  const [links, setLinks] = useState<string[] | null>(null);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    void getCalendarLinks().then((l) => alive && setLinks(l));
    return () => {
      alive = false;
    };
  }, []);

  async function store(next: string[]) {
    setBusy(true);
    const err = await saveCalendarLinks(next);
    setBusy(false);
    if (err) {
      setError(err);
      return false;
    }
    setLinks(next);
    return true;
  }

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const url = normalizeCalendarUrl(text);
    if (!url) {
      setError("Das ist kein iCloud-Kalender-Link. Er beginnt mit „webcal://p…-caldav.icloud.com/“.");
      return;
    }
    const all = links ?? [];
    if (all.some((l) => normalizeCalendarUrl(l)?.toString() === url.toString())) {
      setError("Dieser Kalender ist schon verbunden.");
      return;
    }
    if (await store([...all, url.toString()])) {
      setText("");
      toast.success("Kalender verbunden", { duration: 2000 });
    }
  }

  async function remove(i: number) {
    if (!links) return;
    if (await store(links.filter((_, j) => j !== i))) toast("Kalender entfernt", { duration: 2000 });
  }

  const stand = cal.fetchedAt
    ? `Aktualisiert ${new Intl.DateTimeFormat("de-AT", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Vienna" }).format(cal.fetchedAt)}`
    : "Noch nicht geladen";

  return (
    <Card data-testid="calendar-card">
      <CardHeader className="block space-y-1">
        <CardTitle className="flex items-center gap-2">
          <CalendarSync className="size-4" /> Kalender
        </CardTitle>
        <CardDescription>Termine aus deinem iPhone-Kalender automatisch anzeigen (nur zum Ansehen).</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {links && links.length > 0 && (
          <ul className="space-y-2">
            {links.map((l, i) => {
              const r = cal.results[i];
              return (
                <li key={l} className="flex items-center gap-3 rounded-lg border px-3 py-2">
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium">Kalender {i + 1}</div>
                    <div className="truncate text-xs text-muted-foreground">{maskCalendarUrl(l)}</div>
                    {r && (
                      <div className={cn("text-xs", r.ok ? "text-muted-foreground" : "text-destructive")}>
                        {r.ok ? `${r.count} ${r.count === 1 ? "Termin" : "Termine"}` : r.error}
                      </div>
                    )}
                  </div>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => remove(i)}
                    disabled={busy}
                    aria-label={`Kalender ${i + 1} entfernen`}
                  >
                    <X />
                  </Button>
                </li>
              );
            })}
          </ul>
        )}

        {links && links.length < MAX && (
          <>
            {links.length === 0 && (
              <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
                <li>
                  Auf dem iPhone die App <b className="text-foreground">Kalender</b> öffnen und unten auf{" "}
                  <b className="text-foreground">Kalender</b> tippen.
                </li>
                <li>
                  Beim gewünschten Kalender auf <b className="text-foreground">ⓘ</b> tippen.
                </li>
                <li>
                  <b className="text-foreground">Öffentlicher Kalender</b> einschalten, dann{" "}
                  <b className="text-foreground">Link teilen …</b> → <b className="text-foreground">Kopieren</b>.
                </li>
                <li>Den Link hier einfügen und auf „Hinzufügen“ tippen.</li>
              </ol>
            )}
            <form onSubmit={add} className="flex gap-2">
              <Input
                value={text}
                onChange={(e) => {
                  setText(e.target.value);
                  setError(null);
                }}
                placeholder="webcal://p…-caldav.icloud.com/…"
                aria-label="Kalender-Link"
                inputMode="url"
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                maxLength={2000}
              />
              <Button type="submit" disabled={busy || !text.trim()}>
                <Plus /> Hinzufügen
              </Button>
            </form>
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            {links.length === 0 && (
              <p className="text-xs text-muted-foreground">
                Funktioniert mit iCloud-Kalendern. Wer den Link kennt, kann den Kalender lesen – gib ihn sonst niemandem.
                Er wird nur in deinem Konto gespeichert.
              </p>
            )}
          </>
        )}

        {links && links.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>{cal.error ?? stand}</span>
            <Button variant="outline" size="sm" onClick={() => void refreshCalendar()} disabled={cal.loading}>
              <RefreshCw className={cn(cal.loading && "animate-spin")} /> Jetzt aktualisieren
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
