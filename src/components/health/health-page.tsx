"use client";

import { useMemo, useState } from "react";
import { Pencil } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Segmented } from "@/components/ui/segmented";
import { Skeleton } from "@/components/ui/skeleton";
import { useToday } from "@/hooks/use-today";
import { fmtSleep, relativeDayLabel } from "@/lib/date";
import { useHealth } from "@/lib/data";
import { HealthCharts } from "./health-charts";
import { HealthForm } from "./health-form";

export function HealthPage() {
  const today = useToday();
  const entries = useHealth();
  const [date, setDate] = useState(today);
  const [days, setDays] = useState<7 | 30 | 90>(7);

  const entry = useMemo(() => entries?.find((e) => e.date === date), [entries, date]);
  const previous = useMemo(
    () => [...(entries ?? [])].reverse().find((e) => e.date < date),
    [entries, date],
  );
  const recent = useMemo(() => [...(entries ?? [])].reverse().slice(0, 7), [entries]);

  function editDay(d: string) {
    setDate(d);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <div className="mx-auto max-w-6xl pb-8">
      <PageHeader title="Gesundheit" subtitle="Tageswerte eintragen und Verlauf ansehen" />
      <div className="space-y-6 px-4 md:px-8">
        {entries ? (
          <HealthForm
            key={`${date}-${entry ? "e" : "n"}`}
            date={date}
            today={today}
            entry={entry}
            previous={previous}
            onDateChange={setDate}
          />
        ) : (
          <Skeleton className="h-80" />
        )}

        <section className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold">Verlauf</h2>
            <Segmented<7 | 30 | 90>
              value={days}
              onChange={setDays}
              options={[
                { value: 7, label: "7 Tage" },
                { value: 30, label: "30 Tage" },
                { value: 90, label: "90 Tage" },
              ]}
            />
          </div>
          {entries ? <HealthCharts entries={entries} today={today} days={days} /> : <Skeleton className="h-60" />}
        </section>

        {recent.length > 0 && (
          <Card className="gap-2">
            <CardHeader>
              <CardTitle>Letzte Einträge</CardTitle>
            </CardHeader>
            <CardContent className="px-2">
              <ul className="divide-y">
                {recent.map((e) => (
                  <li key={e.date}>
                    <button
                      type="button"
                      onClick={() => editDay(e.date)}
                      className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm hover:bg-accent"
                    >
                      <span className="w-24 shrink-0 font-medium">{relativeDayLabel(e.date, today)}</span>
                      <span className="flex min-w-0 flex-1 flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                        {e.sleepMin != null && <span>Schlaf {fmtSleep(e.sleepMin)}</span>}
                        {e.steps != null && <span>{e.steps.toLocaleString("de-AT")} Schritte</span>}
                        {e.restingHr != null && <span>{e.restingHr} bpm</span>}
                        {e.weightKg != null && <span>{e.weightKg.toLocaleString("de-AT")} kg</span>}
                        {e.workoutType && (
                          <span>
                            {e.workoutType} {e.workoutMin ? `${e.workoutMin} min` : ""}
                          </span>
                        )}
                        {e.energy != null && <span>Energie {e.energy}/5</span>}
                      </span>
                      <Pencil className="size-4 shrink-0 text-muted-foreground" />
                    </button>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
