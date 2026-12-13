"use client";

import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Minus } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useHealth, useTodos } from "@/lib/data";
import { addDaysStr, fmtDay, fmtDuration, fmtSleep, weekStartStr } from "@/lib/date";
import { weekSummary } from "@/lib/stats";
import { useToday } from "@/hooks/use-today";
import { cn } from "@/lib/utils";

function Delta({ now, prev, unit }: { now?: number; prev?: number; unit: (n: number) => string }) {
  if (now === undefined || prev === undefined) return <span className="text-xs text-muted-foreground">Vorwoche: –</span>;
  const d = now - prev;
  const Icon = d > 0 ? ArrowUp : d < 0 ? ArrowDown : Minus;
  return (
    <span className="inline-flex items-center gap-0.5 text-xs text-muted-foreground">
      <Icon className={cn("size-3", d > 0 && "text-emerald-600 dark:text-emerald-400")} />
      {d === 0 ? "wie Vorwoche" : `${d > 0 ? "+" : "−"}${unit(Math.abs(d))} vs. Vorwoche`}
    </span>
  );
}

function Stat({
  testId,
  label,
  value,
  now,
  prev,
  unit,
}: {
  testId: string;
  label: string;
  value: string;
  now?: number;
  prev?: number;
  unit: (n: number) => string;
}) {
  return (
    <Card className="gap-1 py-4" data-testid={testId}>
      <CardContent className="space-y-1">
        <div className="text-xs font-medium text-muted-foreground">{label}</div>
        <div className="text-2xl font-semibold tracking-tight tabular-nums">{value}</div>
        <Delta now={now} prev={prev} unit={unit} />
      </CardContent>
    </Card>
  );
}

const steps = (n: number) => Math.round(n).toLocaleString("de-AT");

/** Wochenrückblick: Kennzahlen dieser (oder einer gewählten) Woche im Vergleich zur Vorwoche. */
export function WeekReview() {
  const today = useToday();
  const todos = useTodos();
  const health = useHealth();
  const current = weekStartStr(today);
  const [start, setStart] = useState(current);

  const { cur, prev } = useMemo(() => {
    const t = todos ?? [];
    const h = health ?? [];
    return { cur: weekSummary(t, h, start), prev: weekSummary(t, h, addDaysStr(start, -7)) };
  }, [todos, health, start]);

  const label = `${fmtDay(start, "d. MMM")} – ${fmtDay(addDaysStr(start, 6), "d. MMM yyyy")}`;

  return (
    <div className="mx-auto max-w-4xl space-y-4 px-4 pb-8 md:px-8">
      <div className="flex items-center gap-1.5">
        <Button variant="outline" size="icon-sm" onClick={() => setStart(addDaysStr(start, -7))} aria-label="Vorherige Woche">
          <ChevronLeft />
        </Button>
        <div className="min-w-0 flex-1 text-center text-sm font-medium">{label}</div>
        {start !== current && (
          <Button variant="ghost" size="sm" onClick={() => setStart(current)}>
            Diese Woche
          </Button>
        )}
        <Button
          variant="outline"
          size="icon-sm"
          onClick={() => setStart(addDaysStr(start, 7))}
          disabled={start >= current}
          aria-label="Nächste Woche"
        >
          <ChevronRight />
        </Button>
      </div>

      {!todos || !health ? (
        <Skeleton className="h-64" />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat testId="week-done" label="Erledigt" value={String(cur.done)} now={cur.done} prev={prev.done} unit={String} />
            <Stat
              testId="week-focus"
              label="Fokuszeit"
              value={cur.focusMin ? fmtDuration(cur.focusMin) : "–"}
              now={cur.focusMin}
              prev={prev.focusMin}
              unit={fmtDuration}
            />
            <Stat
              testId="week-sleep"
              label="Ø Schlaf"
              value={cur.avgSleepMin !== undefined ? fmtSleep(cur.avgSleepMin) : "–"}
              now={cur.avgSleepMin}
              prev={prev.avgSleepMin}
              unit={fmtSleep}
            />
            <Stat
              testId="week-steps"
              label="Ø Schritte"
              value={cur.avgSteps !== undefined ? steps(cur.avgSteps) : "–"}
              now={cur.avgSteps}
              prev={prev.avgSteps}
              unit={steps}
            />
          </div>

          <Card className="gap-2 pb-3" data-testid="week-chart">
            <CardHeader className="items-baseline">
              <CardTitle className="text-sm font-medium text-muted-foreground">Erledigt pro Tag</CardTitle>
              {cur.bestDay && (
                <div className="text-xs text-muted-foreground">
                  Bester Tag: <b className="text-foreground">{fmtDay(cur.bestDay, "EEEE")}</b>
                </div>
              )}
            </CardHeader>
            <CardContent className="h-48 px-2">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={cur.perDay} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
                  <CartesianGrid vertical={false} stroke="var(--border)" />
                  <XAxis
                    dataKey="day"
                    tickLine={false}
                    axisLine={false}
                    interval={0}
                    tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                    tickFormatter={(d: string) => fmtDay(d, "EEEEEE")}
                  />
                  <YAxis
                    width={28}
                    tickLine={false}
                    axisLine={false}
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                  />
                  <Tooltip
                    cursor={{ fill: "var(--muted)" }}
                    content={({ active, payload }) => {
                      const p = payload?.[0]?.payload as { day: string; done: number } | undefined;
                      if (!active || !p) return null;
                      return (
                        <div className="rounded-lg border bg-popover px-2.5 py-1.5 text-xs shadow-md">
                          <div className="text-muted-foreground">{fmtDay(p.day, "EEE, d. MMM")}</div>
                          <div className="font-semibold">{p.done} erledigt</div>
                        </div>
                      );
                    }}
                  />
                  <Bar dataKey="done" fill="var(--primary)" radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
          {cur.done === 0 && (
            <p className="text-center text-sm text-muted-foreground">In dieser Woche wurde noch nichts erledigt.</p>
          )}
        </>
      )}
    </div>
  );
}
