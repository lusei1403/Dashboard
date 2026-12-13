"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import { useTheme } from "next-themes";
import { CloudCheck, CloudOff, Download, LogOut, Plus, RefreshCw, RotateCcw, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/page-header";
import { CalendarCard } from "./calendar-card";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { todayStr } from "@/lib/date";
import { useAuth } from "@/components/auth/auth-gate";
import { signOut, syncNow } from "@/lib/auth";
import { MISSING_UPDATE, syncStatusStore, type SyncStatus } from "@/lib/data/cloud-source";
import {
  clearAllData,
  deleteCategory,
  exportAllData,
  importAllData,
  resetToSampleData,
  saveCategory,
  useCategories,
  type Category,
  type Database,
} from "@/lib/data";

export function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const categories = useCategories();
  const fileRef = useRef<HTMLInputElement>(null);
  const auth = useAuth();
  const cloud = auth.status === "ready";

  async function doExport() {
    const db = await exportAllData();
    const blob = new Blob([JSON.stringify(db, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `dashboard-backup-${todayStr()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function doImport(file: File) {
    try {
      const db = JSON.parse(await file.text()) as Database;
      await importAllData(db);
      toast.success("Daten importiert");
    } catch {
      toast.error("Die Datei konnte nicht gelesen werden");
    }
  }

  return (
    <div className="mx-auto max-w-3xl pb-8">
      <PageHeader title="Einstellungen" />
      <div className="space-y-4 px-4 md:px-8">
        {cloud && <AccountCard email={auth.email} />}
        <CalendarCard />

        <Card>
          <CardHeader>
            <CardTitle>Darstellung</CardTitle>
          </CardHeader>
          <CardContent>
            <Segmented
              value={theme ?? "system"}
              onChange={setTheme}
              className="w-full sm:w-auto"
              options={[
                { value: "light", label: "Hell" },
                { value: "dark", label: "Dunkel" },
                { value: "system", label: "Automatisch" },
              ]}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-col items-start">
            <CardTitle>Kategorien</CardTitle>
            <CardDescription>Name und Farbe ändern sich sofort überall.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {categories?.map((c) => <CategoryRow key={c.id} category={c} />)}
            <Button
              variant="outline"
              className="w-full"
              onClick={() => void saveCategory({ name: "Neue Kategorie", color: "#64748b" })}
            >
              <Plus /> Kategorie hinzufügen
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-col items-start">
            <CardTitle>Daten</CardTitle>
            <CardDescription>
              {cloud
                ? "Deine Daten liegen in deinem Konto und sind auf allen Geräten gleich. Eine Sicherung als Datei schadet trotzdem nie."
                : "Im Moment werden alle Daten nur in diesem Browser auf diesem Gerät gespeichert. Mit einer Sicherung kannst du sie auf ein anderes Gerät übertragen."}
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-2 sm:grid-cols-2">
            <Button variant="outline" onClick={() => void doExport()}>
              <Download /> Sicherung herunterladen
            </Button>
            <Button variant="outline" onClick={() => fileRef.current?.click()}>
              <Upload /> Sicherung einspielen
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void doImport(f);
                e.target.value = "";
              }}
            />
            <Button
              variant="outline"
              onClick={() => {
                if (confirm("Alle aktuellen Daten durch die Beispieldaten ersetzen?")) {
                  void resetToSampleData().then(() => toast.success("Beispieldaten geladen"));
                }
              }}
            >
              <RotateCcw /> Beispieldaten laden
            </Button>
            <Button
              variant="outline"
              className="text-destructive"
              onClick={() => {
                if (confirm("Wirklich alle To-dos, Termine und Gesundheitswerte löschen? Die Kategorien bleiben.")) {
                  void clearAllData().then(() => toast.success("Alles gelöscht – leerer Start"));
                }
              }}
            >
              <Trash2 /> Alles leeren
            </Button>
          </CardContent>
        </Card>

        <p className="text-center text-xs text-muted-foreground">Version {process.env.NEXT_PUBLIC_APP_VERSION}</p>
      </div>
    </div>
  );
}

function CategoryRow({ category }: { category: Category }) {
  const [name, setName] = useState(category.name);
  return (
    <div className="flex items-center gap-2">
      <label className="relative size-11 shrink-0 cursor-pointer overflow-hidden rounded-lg border">
        <span className="absolute inset-1.5 rounded-md" style={{ backgroundColor: category.color }} />
        <input
          type="color"
          value={category.color}
          onChange={(e) => void saveCategory({ ...category, color: e.target.value })}
          className="absolute inset-0 cursor-pointer opacity-0"
          aria-label={`Farbe von ${category.name}`}
        />
      </label>
      <Input
        value={name}
        onChange={(e) => setName(e.target.value)}
        onBlur={() => name.trim() && name !== category.name && void saveCategory({ ...category, name: name.trim() })}
        aria-label="Name der Kategorie"
      />
      <Button
        variant="ghost"
        size="icon"
        className="shrink-0 text-muted-foreground"
        aria-label={`${category.name} löschen`}
        onClick={() => {
          if (confirm(`Kategorie „${category.name}“ löschen? To-dos behalten ihren Inhalt, nur ohne Kategorie.`))
            void deleteCategory(category.id);
        }}
      >
        <Trash2 />
      </Button>
    </div>
  );
}

const SYNC_SERVER: SyncStatus = { pending: 0, syncing: false, online: true };

function AccountCard({ email }: { email?: string }) {
  const s = useSyncExternalStore(syncStatusStore.subscribe, syncStatusStore.get, () => SYNC_SERVER);
  const last = s.lastSyncAt
    ? new Intl.DateTimeFormat("de-AT", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Vienna" }).format(s.lastSyncAt)
    : null;
  return (
    <Card data-testid="account-card">
      <CardHeader className="flex-col items-start">
        <CardTitle>Konto</CardTitle>
        <CardDescription>Angemeldet als {email ?? "–"}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex items-center gap-2 text-sm">
          {s.online ? <CloudCheck className="size-4 text-success" /> : <CloudOff className="size-4 text-muted-foreground" />}
          <span>
            {!s.online
              ? "Offline – Änderungen werden später hochgeladen"
              : s.pending
                ? `${s.pending} Änderung(en) werden hochgeladen …`
                : `Alles synchronisiert${last ? ` (zuletzt ${last} Uhr)` : ""}`}
          </span>
        </div>
        {s.error === MISSING_UPDATE ? (
          <p role="alert" className="rounded-lg bg-warning/15 px-3 py-2 text-sm">
            <strong>Datenbank-Update fehlt.</strong> Bitte in Supabase im SQL-Editor die Datei{" "}
            <code>supabase/migration-002.sql</code> ausführen. Bis dahin warten neue Änderungen auf diesem Gerät.
          </p>
        ) : (
          s.error && <p className="text-xs text-destructive">Letzter Fehler: {s.error}</p>
        )}
        <div className="grid gap-2 sm:grid-cols-2">
          <Button variant="outline" onClick={() => void syncNow().then(() => toast.success("Synchronisiert"))} disabled={s.syncing}>
            <RefreshCw className={s.syncing ? "animate-spin" : undefined} /> Jetzt synchronisieren
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              const warn = s.pending
                ? `Es gibt ${s.pending} Änderung(en), die noch nicht hochgeladen sind. Beim Abmelden gehen sie verloren. Trotzdem abmelden?`
                : "Auf diesem Gerät abmelden?";
              if (confirm(warn)) void signOut();
            }}
          >
            <LogOut /> Abmelden
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
