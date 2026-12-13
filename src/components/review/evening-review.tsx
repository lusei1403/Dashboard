"use client";

import Link from "next/link";
import { useMemo } from "react";
import { ArrowRight, CalendarClock, CheckCircle2, Clock, MoveRight } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { TodoCard } from "@/components/todo/todo-card";
import { useToday } from "@/hooks/use-today";
import { fmtDay, fmtDuration } from "@/lib/date";
import { byImportance, moveTodosToTomorrow, restoreTodos, useCategoryMap, useTodos, type Todo } from "@/lib/data";
import { toggleDone } from "@/components/todo/complete";

export function EveningReview() {
  const today = useToday();
  const todos = useTodos();
  const catById = useCategoryMap();

  const open = useMemo(() => (todos ?? []).filter((t) => t.status === "today").sort(byImportance), [todos]);
  const done = useMemo(
    () =>
      (todos ?? []).filter(
        (t) => t.status === "done" && (t.plannedDate === today || t.completedAt?.slice(0, 10) === today),
      ),
    [todos, today],
  );
  const openMin = open.reduce((s, t) => s + t.durationMin, 0);
  const total = open.length + done.length;
  const pct = total ? Math.round((done.length / total) * 100) : 0;

  async function moveToTomorrow(list: Todo[]) {
    if (!list.length) return;
    const snapshot = list.map((t) => ({ ...t }));
    await moveTodosToTomorrow(list.map((t) => t.id));
    toast.success(list.length === 1 ? `„${list[0].title}“ auf morgen verschoben` : `${list.length} To-dos auf morgen verschoben`, {
      action: { label: "Rückgängig", onClick: () => void restoreTodos(snapshot) },
      duration: 5000,
    });
  }

  return (
    <div className="mx-auto max-w-3xl pb-8">
      <PageHeader title="Abend-Review" subtitle={fmtDay(today, "EEEE, d. MMMM")} />
      <div className="space-y-4 px-4 md:px-8">
        <Card className="gap-3">
          <CardContent className="space-y-3">
            <div className="flex items-end justify-between gap-4">
              <div>
                <div className="text-3xl font-semibold tracking-tight tabular-nums">
                  {done.length}
                  <span className="text-lg font-normal text-muted-foreground"> / {total}</span>
                </div>
                <div className="text-sm text-muted-foreground">heute erledigt</div>
              </div>
              <div className="text-right text-sm text-muted-foreground">
                <div className="font-medium text-foreground">{open.length} offen</div>
                {openMin > 0 && <div>{fmtDuration(openMin)}</div>}
              </div>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-success transition-all" style={{ width: `${pct}%` }} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-wrap">
            <CardTitle>Noch offen von heute</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {!todos ? (
              <Skeleton className="h-32" />
            ) : open.length === 0 ? (
              <div className="flex flex-col items-center gap-2 py-8 text-center">
                <CheckCircle2 className="size-10 text-success" />
                <p className="font-medium">Alles erledigt – schönen Abend!</p>
              </div>
            ) : (
              <>
                <Button size="lg" className="mb-2 w-full" onClick={() => void moveToTomorrow(open)} data-testid="move-all">
                  <MoveRight /> Alle {open.length} auf morgen verschieben
                </Button>
                {open.map((t) => (
                  <div key={t.id} className="flex items-center gap-2" data-testid="review-item">
                    <TodoCard
                      todo={t}
                      category={catById.get(t.categoryId ?? "")}
                      today={today}
                      onToggle={(d, o) => toggleDone(t.id, d, o)}
                      className="flex-1"
                    />
                    <Button
                      variant="outline"
                      className="h-auto self-stretch px-3"
                      onClick={() => void moveToTomorrow([t])}
                      aria-label={`„${t.title}“ auf morgen verschieben`}
                    >
                      <span className="flex flex-col items-center gap-0.5 text-xs">
                        <ArrowRight className="size-4" />
                        Morgen
                      </span>
                    </Button>
                  </div>
                ))}
              </>
            )}
          </CardContent>
        </Card>

        {done.length > 0 && (
          <Card className="gap-2">
            <CardHeader>
              <CardTitle>Heute geschafft</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-1">
                {done.map((t) => (
                  <li key={t.id} className="flex items-center gap-2 text-sm text-muted-foreground">
                    <CheckCircle2 className="size-4 shrink-0 text-success" />
                    <span className="flex-1 line-through">{t.title}</span>
                    <span className="flex items-center gap-1 text-xs">
                      <Clock className="size-3" />
                      {fmtDuration(t.durationMin)}
                    </span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        )}

        <Link href="/morgen">
          <Card className="flex-row items-center gap-3 px-4 py-4 transition-colors hover:bg-accent">
            <CalendarClock className="size-5 text-primary" />
            <div className="flex-1">
              <div className="font-medium">Weiter: Tagesplan für morgen</div>
              <div className="text-xs text-muted-foreground">To-dos in freie Zeitfenster ziehen</div>
            </div>
            <ArrowRight className="size-4 text-muted-foreground" />
          </Card>
        </Link>
      </div>
    </div>
  );
}
