"use client";

import { useState } from "react";
import { Loader2, Smartphone, Sparkles, SquareDashed } from "lucide-react";
import { finishSetup, localDeviceData } from "@/lib/auth";
import { cn } from "@/lib/utils";
import { AuthLayout } from "./auth-layout";

/** Erster Login: Woher sollen die Daten im Konto kommen? */
export function SetupScreen({ email }: { email?: string }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [device] = useState(() => localDeviceData());
  const counts = device
    ? `${device.todos?.length ?? 0} To-dos, ${device.events?.length ?? 0} Termine, ${device.health?.length ?? 0} Gesundheitseinträge`
    : null;

  async function choose(choice: "device" | "sample" | "empty") {
    setBusy(choice);
    await finishSetup(choice);
  }

  const options = [
    ...(device
      ? [
          {
            key: "device" as const,
            icon: Smartphone,
            title: "Daten von diesem Gerät übernehmen",
            text: `Alles, was du bisher auf diesem Gerät eingetragen hast (${counts}).`,
          },
        ]
      : []),
    { key: "empty" as const, icon: SquareDashed, title: "Leer starten", text: "Nur die Kategorien, sonst nichts." },
    { key: "sample" as const, icon: Sparkles, title: "Mit Beispieldaten starten", text: "Zum Ausprobieren – später unter Einstellungen löschbar." },
  ];

  return (
    <AuthLayout>
      <div className="mb-4 text-center">
        <p className="font-medium">Willkommen{email ? `, ${email}` : ""}!</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Dein Konto ist noch leer. Womit möchtest du starten? Das passiert nur einmal – danach sehen alle deine Geräte dieselben Daten.
        </p>
      </div>
      <div className="grid gap-2" data-testid="setup-options">
        {options.map((o) => (
          <button
            key={o.key}
            type="button"
            disabled={!!busy}
            onClick={() => void choose(o.key)}
            className={cn(
              "flex items-start gap-3 rounded-xl border bg-card p-4 text-left shadow-xs transition-colors hover:bg-accent disabled:opacity-60",
              o.key === "device" && "border-primary/50",
            )}
          >
            {busy === o.key ? (
              <Loader2 className="mt-0.5 size-5 shrink-0 animate-spin text-primary" />
            ) : (
              <o.icon className="mt-0.5 size-5 shrink-0 text-primary" />
            )}
            <span>
              <span className="block font-medium">{o.title}</span>
              <span className="block text-sm text-muted-foreground">{o.text}</span>
            </span>
          </button>
        ))}
      </div>
    </AuthLayout>
  );
}
