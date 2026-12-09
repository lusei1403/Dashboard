"use client";

import Link from "next/link";
import { useMemo } from "react";
import { Area, AreaChart, Bar, BarChart, ResponsiveContainer, YAxis } from "recharts";
import { ArrowRight, CalendarClock, CalendarDays, MapPin, MoonStar, Plus } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { QuickAdd } from "@/components/todo/quick-add";
import { TodoCard } from "@/components/todo/todo-card";
import { useToday } from "@/hooks/use-today";
import { addDaysStr, fmtDay, nowMinutes, timeToMin } from "@/lib/date";
import { byImportance, setTodoDone, useCategoryMap, useEvents, useHealth, useTodos, type HealthEntry } from "@/lib/data";
import { average, METRICS, metricValue, type Metric } from "@/lib/health";
import { cn } from "@/lib/utils";

function greeting(min: number) {
  if (min < 11 * 60) return "Guten Morgen";
  if (min < 18 * 60) return "Hallo";
  return "Guten Abend";
}

export function Dashboard() {
  const today = useToday();
  const todos = useTodos();
  const events = useEvents();
  const health = useHealth();
  const catById = useCategoryMap();
  const now = nowMinutes();

  const todayEvents = useMemo(() => (events ?? []).filter((e) => e.date === today), [events, today]);
  const openToday = useMemo(
    () => (todos ?? []).filter((t) => t.status === "today").sort(byImportance),
    [todos],
  );
  const doneToday = useMemo(
    () => (todos ?? []).filter((t) => t.status === "done" && t.plannedDate === today).length,
    [todos, today],
  );
  const top3 = openToday.slice(0, 3);

  return (
    <div className="mx-auto max-w-6xl pb-8">
      <PageHeader title={greeting(now)} subtitle={fmtDay(today, "EEEE, d. MMMM yyyy")} />

      <div className="grid gap-4 px-4 md:grid-cols-2 md:px-8">
        {/* Termine heute */}
        <Card data-testid="today-events">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CalendarDays className="size-4 text-muted-foreground" /> Termine heute
            </CardTitle>
            <Link href="/woche" className="text-xs font-medium text-primary">
              Woche
            </Link>
          </CardHeader>
          <CardContent>
            {!events ? (
              <Skeleton className="h-24" />
            ) : todayEvents.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">Heute keine Termine.</p>
            ) : (
              <ol className="relative space-y-1">
                {todayEvents.map((e) => {
                  const running = timeToMin(e.start) <= now && now < timeToMin(e.end);
                  const past = timeToMin(e.end) <= now;
                  return (
                    <li
                      key={e.id}
                      className={cn(
                        "flex gap-3 rounded-lg px-2 py-2",
                        running && "bg-primary/10",
                        past && "opacity-50",
                      )}
                    >
                      <div className="w-12 shrink-0 text-sm font-semibold tabular-nums">{e.start}</div>
                      <div className="min-w-0">
                        <div className="text-sm font-medium">
                          {e.title}
                          {running && <span className="ml-2 text-xs font-semibold text-primary">jetzt</span>}
                        </div>
                        <div className="flex items-center gap-1 text-xs text-muted-foreground">
                          bis {e.end}
                          {e.location && (
                            <>
                              <MapPin className="ml-1.5 size-3" /> {e.location}
                            </>
                          )}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </CardContent>
        </Card>

        {/* Top 3 */}
        <Card data-testid="top-todos">
          <CardHeader>
            <CardTitle>Top 3 für heute</CardTitle>
            <span className="text-xs text-muted-foreground tabular-nums">
              {doneToday} erledigt · {openToday.length} offen
            </span>
          </CardHeader>
          <CardContent className="space-y-2">
            {!todos ? (
              <Skeleton className="h-24" />
            ) : top3.length === 0 ? (
              <p className="py-4 text-center text-sm text-muted-foreground">Für heute ist alles erledigt. 🎉</p>
            ) : (
              top3.map((t) => (
                <TodoCard
                  key={t.id}
                  todo={t}
                  category={catById.get(t.categoryId ?? "")}
                  today={today}
                  onToggle={(d) => void setTodoDone(t.id, d)}
                />
              ))
            )}
            {openToday.length > 3 && (
              <Link href="/todos" className="block px-1 pt-1 text-xs font-medium text-primary">
                + {openToday.length - 3} weitere für heute
              </Link>
            )}
            <QuickAdd defaultStatus="today" placeholder="Für heute hinzufügen …" className="pt-2" />
          </CardContent>
        </Card>
      </div>

      {/* Schnellzugriff */}
      <div className="mt-4 grid grid-cols-2 gap-3 px-4 md:px-8">
        <Link href="/morgen" className="group">
          <Card className="flex-row items-center gap-3 px-4 py-3 transition-colors group-hover:bg-accent">
            <CalendarClock className="size-5 text-primary" />
            <div className="min-w-0 flex-1">
              <div className="text-sm font-medium">Morgen planen</div>
              <div className="truncate text-xs text-muted-foreground">{fmtDay(addDaysStr(today, 1), "EEEE")}</div>
            </div>
            <ArrowRight className="size-4 text-muted-foreground" />
          </Card>
        </Link>
        <Link href="/review" className="group">
          <Card
            className={cn(
              "flex-row items-center gap-3 px-4 py-3 transition-colors group-hover:bg-accent",
              now >= 17 * 60 && openToday.length > 0 && "border-primary/40 bg-primary/5",
            )}
          >
            <MoonStar className="size-5 text-primary" />
            <div className="min-w-0 flex-1">
              <div className="text-sm font-medium">Abend-Review</div>
              <div className="truncate text-xs text-muted-foreground">{openToday.length} offen</div>
            </div>
            <ArrowRight className="size-4 text-muted-foreground" />
          </Card>
        </Link>
      </div>

      {/* Gesundheit */}
      <section className="mt-6 px-4 md:px-8" data-testid="health-cards">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Gesundheit · letzte 7 Tage</h2>
          <Link href="/gesundheit" className="text-xs font-medium text-primary">
            Verlauf
          </Link>
        </div>
        {health && !health.some((h) => h.date === today) && (
          <Link href="/gesundheit" className="mb-3 block">
            <div className="flex items-center gap-3 rounded-xl border border-dashed border-primary/40 bg-primary/5 px-4 py-3 text-sm">
              <Plus className="size-4 text-primary" />
              <span className="flex-1">Heutige Werte noch nicht eingetragen</span>
              <Button size="sm" variant="secondary" asChild>
                <span>Eintragen</span>
              </Button>
            </div>
          </Link>
        )}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          {health
            ? METRICS.map((m) => <HealthTile key={m.key} metric={m} entries={health} today={today} />)
            : METRICS.map((m) => <Skeleton key={m.key} className="h-32" />)}
        </div>
      </section>
    </div>
  );
}

function HealthTile({ metric, entries, today }: { metric: Metric; entries: HealthEntry[]; today: string }) {
  const byDate = new Map(entries.map((e) => [e.date, e]));
  // Ist heute noch nichts eingetragen, zeigen wir die 7 Tage bis gestern
  const end = byDate.has(today) ? today : addDaysStr(today, -1);
  const range = Array.from({ length: 7 }, (_, i) => addDaysStr(end, i - 6));
  const data = range.map((d) => {
    const raw = metricValue(byDate.get(d), metric.key);
    return { date: d, value: raw != null && byDate.has(d) ? metric.chartValue(raw) : null, raw: byDate.has(d) ? raw : undefined };
  });
  const latest = [...data].reverse().find((d) => d.raw != null);
  const avg = average(data.map((d) => d.raw));
  const Chart = metric.bars ? BarChart : AreaChart;
  const gradientId = `grad-${metric.key}`;

  return (
    <Link href="/gesundheit">
      <Card className="h-full gap-1 overflow-hidden pt-3.5 pb-0 transition-colors hover:bg-accent/40">
        <div className="px-4">
          <div className="text-xs font-medium text-muted-foreground">{metric.label}</div>
          <div className="mt-0.5 text-xl font-semibold tracking-tight tabular-nums">
            {latest?.raw != null ? metric.format(latest.raw) : "–"}
          </div>
          <div className="text-[11px] text-muted-foreground">
            {avg != null ? `Ø ${metric.format(avg)}` : "keine Daten"}
          </div>
        </div>
        <div className="h-12">
          <ResponsiveContainer width="100%" height="100%">
            <Chart data={data} margin={{ top: 4, right: 0, bottom: 0, left: 0 }}>
              <YAxis hide domain={metric.bars ? [0, "auto"] : ["dataMin - 1", "dataMax + 1"]} />
              {metric.bars ? (
                <Bar dataKey="value" fill={metric.color} radius={[2, 2, 0, 0]} isAnimationActive={false} />
              ) : (
                <>
                  <defs>
                    <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={metric.color} stopOpacity={0.35} />
                      <stop offset="100%" stopColor={metric.color} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <Area
                    type="monotone"
                    dataKey="value"
                    stroke={metric.color}
                    strokeWidth={2}
                    fill={`url(#${gradientId})`}
                    connectNulls
                    isAnimationActive={false}
                  />
                </>
              )}
            </Chart>
          </ResponsiveContainer>
        </div>
      </Card>
    </Link>
  );
}
