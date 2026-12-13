"use client";

import Link from "next/link";
import { useMemo } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { QuickAdd } from "@/components/todo/quick-add";
import { TodoCard } from "@/components/todo/todo-card";
import { useNowMinutes } from "@/hooks/use-now";
import { useToday } from "@/hooks/use-today";
import { fmtDay } from "@/lib/date";
import { byImportance, useCategoryMap, useEvents, useHealth, useTodos } from "@/lib/data";
import { streakDays } from "@/lib/stats";
import { todayProgress } from "@/lib/today";
import { EveningCard } from "./evening-card";
import { HealthStrip } from "./health-strip";
import { NextEvent } from "./next-event";
import { ProgressRing } from "./progress-ring";
import { completeWithUndo, postponeWithUndo, toggleDone } from "@/components/todo/complete";
import { Swipeable } from "@/components/todo/swipeable";
import { startFocus } from "@/lib/focus";

function greeting(min: number) {
  if (min < 11 * 60) return "Guten Morgen";
  if (min < 17 * 60) return "Hallo";
  return "Guten Abend";
}

export function Dashboard() {
  const today = useToday();
  const now = useNowMinutes();
  const todos = useTodos();
  const events = useEvents();
  const health = useHealth();
  const catById = useCategoryMap();

  const openToday = useMemo(() => (todos ?? []).filter((t) => t.status === "today").sort(byImportance), [todos]);
  const progress = useMemo(() => todayProgress(todos ?? [], today), [todos, today]);
  const streak = useMemo(() => streakDays(todos ?? [], today), [todos, today]);
  const top3 = openToday.slice(0, 3);
  const evening = now >= 17 * 60;

  return (
    <div className="mx-auto max-w-6xl pb-8">
      <PageHeader title={greeting(now)} subtitle={fmtDay(today, "EEEE, d. MMMM yyyy")} />

      <div className="grid gap-4 px-4 md:grid-cols-2 md:px-8">
        <div className="flex flex-col gap-4">
          {todos ? <ProgressRing done={progress.done} total={progress.total} streak={streak} /> : <Skeleton className="h-28" />}
          {events ? <NextEvent events={events} today={today} now={now} /> : <Skeleton className="h-24" />}
          {evening && todos && <EveningCard open={openToday.length} />}
        </div>

        <Card data-testid="top-todos">
          <CardHeader>
            <CardTitle>Top 3 für heute</CardTitle>
            {openToday.length > 3 && (
              <Link href="/todos" className="text-xs font-medium text-primary">
                alle {openToday.length}
              </Link>
            )}
          </CardHeader>
          <CardContent className="space-y-2">
            {!todos ? (
              <Skeleton className="h-24" />
            ) : top3.length === 0 ? (
              <p className="py-4 text-center text-sm text-muted-foreground">Für heute ist alles erledigt. 🎉</p>
            ) : (
              top3.map((t) => (
                <Swipeable key={t.id} onRight={(o) => completeWithUndo(t, o)} onLeft={() => postponeWithUndo(t)}>
                  <TodoCard
                    todo={t}
                    category={catById.get(t.categoryId ?? "")}
                    today={today}
                    onToggle={(d, o) => toggleDone(t.id, d, o)}
                    onFocus={() => void startFocus(t.id)}
                  />
                </Swipeable>
              ))
            )}
            <QuickAdd defaultStatus="today" placeholder="Für heute hinzufügen …" className="pt-2" />
          </CardContent>
        </Card>

        <div className="md:col-span-2">
          {health ? <HealthStrip entries={health} today={today} /> : <Skeleton className="h-24" />}
        </div>
      </div>
    </div>
  );
}
