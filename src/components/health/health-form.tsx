"use client";

import { useMemo, useState } from "react";
import { Check } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { addDaysStr, relativeDayLabel } from "@/lib/date";
import { saveHealthEntry, WORKOUT_TYPES, type HealthEntry, type WorkoutType } from "@/lib/data";
import { cn } from "@/lib/utils";

const ENERGY_LABELS = ["", "Sehr müde", "Müde", "Okay", "Gut", "Top"];
const WORKOUT_MINUTES = [15, 30, 45, 60, 90];

type Draft = {
  sleepH: string;
  sleepM: string;
  steps: string;
  restingHr: string;
  weightKg: string;
  workoutType: WorkoutType | "";
  workoutMin: string;
  energy: number;
};

function toDraft(e?: HealthEntry): Draft {
  return {
    sleepH: e?.sleepMin != null ? String(Math.floor(e.sleepMin / 60)) : "",
    sleepM: e?.sleepMin != null ? String(e.sleepMin % 60) : "",
    steps: e?.steps != null ? String(e.steps) : "",
    restingHr: e?.restingHr != null ? String(e.restingHr) : "",
    weightKg: e?.weightKg != null ? String(e.weightKg).replace(".", ",") : "",
    workoutType: e?.workoutType ?? "",
    workoutMin: e?.workoutMin != null ? String(e.workoutMin) : "",
    energy: e?.energy ?? 0,
  };
}

const num = (s: string) => {
  const n = parseFloat(s.replace(",", "."));
  return Number.isFinite(n) ? n : undefined;
};

/**
 * Schnelleingabe für einen Tag. Wird per key={date} neu aufgebaut,
 * wenn ein anderer Tag gewählt wird.
 */
export function HealthForm({
  date,
  today,
  entry,
  previous,
  onDateChange,
}: {
  date: string;
  today: string;
  entry?: HealthEntry;
  /** letzter Eintrag vor diesem Tag – als Platzhalter */
  previous?: HealthEntry;
  onDateChange: (d: string) => void;
}) {
  const [d, setD] = useState<Draft>(() => toDraft(entry));
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((p) => ({ ...p, [k]: v }));
  const ph = useMemo(() => toDraft(previous), [previous]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const h = num(d.sleepH);
    const m = num(d.sleepM);
    const sleepMin = h != null || m != null ? Math.round((h ?? 0) * 60 + (m ?? 0)) : undefined;
    const workoutMin = num(d.workoutMin);
    const next: HealthEntry = {
      date,
      sleepMin,
      steps: num(d.steps) != null ? Math.round(num(d.steps)!) : undefined,
      restingHr: num(d.restingHr) != null ? Math.round(num(d.restingHr)!) : undefined,
      weightKg: num(d.weightKg) != null ? Math.round(num(d.weightKg)! * 10) / 10 : undefined,
      workoutType: d.workoutType || (workoutMin ? "Sonstiges" : undefined),
      workoutMin: d.workoutType || workoutMin ? workoutMin : undefined,
      energy: d.energy ? (d.energy as HealthEntry["energy"]) : undefined,
    };
    await saveHealthEntry(next);
    toast.success(`Gespeichert für ${relativeDayLabel(date, today)}`, { duration: 1800 });
  }

  const dayChips = [today, addDaysStr(today, -1), addDaysStr(today, -2)];

  return (
    <Card className="gap-3">
      <CardHeader className="flex-col items-stretch gap-3 sm:flex-row sm:items-center">
        <CardTitle>Tageswerte eintragen</CardTitle>
        <div className="flex items-center gap-1.5">
          {dayChips.map((day, i) => (
            <button
              key={day}
              type="button"
              onClick={() => onDateChange(day)}
              className={cn(
                "h-8 shrink-0 rounded-lg border px-2.5 text-xs font-medium",
                i === 2 && "max-sm:hidden",
                day === date ? "border-primary bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent",
              )}
            >
              {relativeDayLabel(day, today)}
            </button>
          ))}
          <Input
            type="date"
            value={date}
            max={today}
            onChange={(e) => e.target.value && onDateChange(e.target.value)}
            className="h-8 min-w-0 flex-1 text-xs sm:w-36 sm:flex-none md:h-8"
            aria-label="Datum wählen"
          />
        </div>
      </CardHeader>
      <CardContent>
        <form onSubmit={save} className="grid gap-4" data-testid="health-form">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="col-span-2 grid gap-1.5 sm:col-span-1">
              <Label>Schlaf</Label>
              <div className="flex items-center gap-1.5">
                <Input
                  inputMode="numeric"
                  aria-label="Schlaf Stunden"
                  placeholder={ph.sleepH || "7"}
                  value={d.sleepH}
                  onChange={(e) => set("sleepH", e.target.value)}
                  className="text-center"
                  enterKeyHint="next"
                />
                <span className="text-sm text-muted-foreground">h</span>
                <Input
                  inputMode="numeric"
                  aria-label="Schlaf Minuten"
                  placeholder={ph.sleepM || "30"}
                  value={d.sleepM}
                  onChange={(e) => set("sleepM", e.target.value)}
                  className="text-center"
                  enterKeyHint="next"
                />
                <span className="text-sm text-muted-foreground">min</span>
              </div>
            </div>
            <Field label="Schritte" value={d.steps} onChange={(v) => set("steps", v)} placeholder={ph.steps || "8000"} mode="numeric" />
            <Field label="Ruhepuls" suffix="bpm" value={d.restingHr} onChange={(v) => set("restingHr", v)} placeholder={ph.restingHr || "60"} mode="numeric" />
            <Field label="Gewicht" suffix="kg" value={d.weightKg} onChange={(v) => set("weightKg", v)} placeholder={ph.weightKg || "75,0"} mode="decimal" />
          </div>

          <div className="grid gap-1.5">
            <Label>Training</Label>
            <div className="flex flex-wrap gap-1.5">
              {WORKOUT_TYPES.map((w) => (
                <Chip key={w} active={d.workoutType === w} onClick={() => set("workoutType", d.workoutType === w ? "" : w)}>
                  {w}
                </Chip>
              ))}
            </div>
            {d.workoutType && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                {WORKOUT_MINUTES.map((m) => (
                  <Chip key={m} active={d.workoutMin === String(m)} onClick={() => set("workoutMin", String(m))}>
                    {m} min
                  </Chip>
                ))}
                <Input
                  inputMode="numeric"
                  aria-label="Trainingsdauer in Minuten"
                  placeholder="min"
                  value={d.workoutMin}
                  onChange={(e) => set("workoutMin", e.target.value)}
                  className="h-9 w-20 md:h-9"
                />
              </div>
            )}
          </div>

          <div className="grid gap-1.5">
            <Label>
              Energielevel
              {d.energy > 0 && <span className="font-normal text-muted-foreground">· {ENERGY_LABELS[d.energy]}</span>}
            </Label>
            <div className="grid grid-cols-5 gap-1.5" role="radiogroup" aria-label="Energielevel">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  role="radio"
                  aria-checked={d.energy === n}
                  aria-label={`${n} – ${ENERGY_LABELS[n]}`}
                  onClick={() => set("energy", d.energy === n ? 0 : n)}
                  className={cn(
                    "h-11 rounded-lg border text-base font-semibold tabular-nums transition-colors",
                    d.energy === n ? "border-chart-5 bg-chart-5 text-black" : "hover:bg-accent",
                    d.energy > 0 && n < d.energy && "border-chart-5/40 bg-chart-5/20",
                  )}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          <Button type="submit" size="lg" className="w-full sm:w-auto sm:justify-self-end">
            <Check /> {entry ? "Aktualisieren" : "Speichern"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  suffix,
  mode,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  suffix?: string;
  mode: "numeric" | "decimal";
}) {
  return (
    <div className="grid gap-1.5">
      <Label>{label}</Label>
      <div className="relative">
        <Input
          inputMode={mode}
          aria-label={label}
          value={value}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
          enterKeyHint="next"
          className={cn(suffix && "pr-11")}
        />
        {suffix && (
          <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted-foreground">{suffix}</span>
        )}
      </div>
    </div>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "h-9 rounded-lg border px-3 text-sm font-medium transition-colors",
        active ? "border-primary bg-primary text-primary-foreground" : "hover:bg-accent",
      )}
    >
      {children}
    </button>
  );
}
