"use client";

import { useMemo, useState } from "react";
import { CornerDownLeft, Plus } from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { addDaysStr, fmtDay, fmtDuration, relativeDayLabel, todayStr, weekDays } from "@/lib/date";
import { createTodo, PRIORITY_LABEL, useCategoryList, type Category, type TodoInput, type TodoStatus, STATUS_LABEL } from "@/lib/data";
import { RECURRENCE_LABEL } from "@/lib/recurrence";
import { cn } from "@/lib/utils";
import { CategoryDot } from "./category-dot";

const DAY_WORDS: Record<string, number> = { mo: 0, di: 1, mi: 2, do: 3, fr: 4, sa: 5, so: 6 };

const REPEAT_WORDS: Record<string, NonNullable<TodoInput["recurrence"]>> = {
  täglich: "daily",
  taeglich: "daily",
  werktags: "weekdays",
  wöchentlich: "weekly",
  woechentlich: "weekly",
  monatlich: "monthly",
};

/**
 * Liest eine Zeile wie „Bericht schreiben #arbeit !1 45m @morgen“.
 *  #kategorie · !1/!2/!3 (Priorität) · 30m / 1h / 1,5h (Dauer) · @heute / @morgen / @fr (Tag)
 *  *täglich / *werktags / *wöchentlich / *monatlich (Wiederholung)
 */
export function parseQuickAdd(line: string, categories: Category[], defaultStatus: TodoStatus) {
  const today = todayStr();
  const input: TodoInput = { title: "", status: defaultStatus };
  const words: string[] = [];
  for (const raw of line.trim().split(/\s+/)) {
    const w = raw.toLowerCase();
    let m: RegExpMatchArray | null;
    if (w.length > 1 && w.startsWith("#")) {
      const name = w.slice(1);
      const cat = categories.find((c) => c.name.toLowerCase().startsWith(name));
      if (cat) {
        input.categoryId = cat.id;
        continue;
      }
    }
    if ((m = w.match(/^!(1|2|3|hoch|mittel|niedrig)$/))) {
      const map: Record<string, 1 | 2 | 3> = { "1": 1, "2": 2, "3": 3, hoch: 1, mittel: 2, niedrig: 3 };
      input.priority = map[m[1]];
      continue;
    }
    if (w.startsWith("*") && REPEAT_WORDS[w.slice(1)]) {
      input.recurrence = REPEAT_WORDS[w.slice(1)];
      continue;
    }
    if (w === "!") {
      input.priority = 1;
      continue;
    }
    if ((m = w.match(/^(\d+(?:[.,]\d+)?)(m|min|h|std)$/))) {
      const n = parseFloat(m[1].replace(",", "."));
      input.durationMin = Math.max(5, Math.round(m[2].startsWith("h") || m[2] === "std" ? n * 60 : n));
      continue;
    }
    if ((m = w.match(/^@(heute|morgen|mo|di|mi|do|fr|sa|so)$/))) {
      if (m[1] === "heute") input.plannedDate = today;
      else if (m[1] === "morgen") input.plannedDate = addDaysStr(today, 1);
      else {
        let day = weekDays(today)[DAY_WORDS[m[1]]];
        if (day < today) day = addDaysStr(day, 7);
        input.plannedDate = day;
      }
      input.status = undefined;
      continue;
    }
    words.push(raw);
  }
  input.title = words.join(" ");
  return input;
}

export function QuickAdd({
  defaultStatus = "backlog",
  placeholder = "Neues To-do … (Enter)",
  className,
  autoFocus,
}: {
  defaultStatus?: TodoStatus;
  placeholder?: string;
  className?: string;
  autoFocus?: boolean;
}) {
  const categories = useCategoryList();
  const [value, setValue] = useState("");
  const [focused, setFocused] = useState(false);
  const parsed = useMemo(() => parseQuickAdd(value, categories, defaultStatus), [value, categories, defaultStatus]);
  const cat = categories.find((c) => c.id === parsed.categoryId);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!parsed.title) return;
    const t = await createTodo(parsed);
    setValue("");
    toast.success(`„${t.title}“ hinzugefügt`, {
      description: t.plannedDate ? `Geplant: ${relativeDayLabel(t.plannedDate)}` : STATUS_LABEL[t.status],
      duration: 2000,
    });
  }

  const hasTokens = parsed.categoryId || parsed.priority || parsed.durationMin || parsed.plannedDate || parsed.recurrence;

  return (
    <form onSubmit={submit} className={cn("space-y-2", className)}>
      <div className="relative">
        <Plus className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholder={placeholder}
          aria-label="Neues To-do"
          enterKeyHint="done"
          autoFocus={autoFocus}
          className="h-12 bg-card pr-12 pl-9 md:h-11"
        />
        <Button
          type="submit"
          size="icon-sm"
          variant={value.trim() ? "default" : "ghost"}
          className="absolute top-1/2 right-2 -translate-y-1/2"
          aria-label="Hinzufügen"
          disabled={!parsed.title}
        >
          <CornerDownLeft />
        </Button>
      </div>
      {(focused || value) && (
        <div className="flex min-h-5 flex-wrap items-center gap-2 px-1 text-xs text-muted-foreground">
          {hasTokens ? (
            <>
              {cat && (
                <span className="inline-flex items-center gap-1 rounded-md bg-muted px-1.5 py-0.5">
                  <CategoryDot color={cat.color} className="size-2" />
                  {cat.name}
                </span>
              )}
              {parsed.priority && (
                <span className="rounded-md bg-muted px-1.5 py-0.5">Priorität {PRIORITY_LABEL[parsed.priority]}</span>
              )}
              {parsed.durationMin && (
                <span className="rounded-md bg-muted px-1.5 py-0.5">{fmtDuration(parsed.durationMin)}</span>
              )}
              {parsed.recurrence && (
                <span className="rounded-md bg-muted px-1.5 py-0.5">🔁 {RECURRENCE_LABEL[parsed.recurrence]}</span>
              )}
              {parsed.plannedDate && (
                <span className="rounded-md bg-muted px-1.5 py-0.5">{fmtDay(parsed.plannedDate, "EEEE, d. MMM")}</span>
              )}
            </>
          ) : (
            <span>
              Tipp: <b>#arbeit</b> Kategorie · <b>!1</b> Priorität · <b>45m</b> Dauer · <b>@morgen</b> Tag · <b>*täglich</b> Wiederholung
            </span>
          )}
        </div>
      )}
    </form>
  );
}
