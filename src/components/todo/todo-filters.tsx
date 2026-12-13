"use client";

import { Search, X } from "lucide-react";
import type { Category, Todo } from "@/lib/data";
import { cn } from "@/lib/utils";

export interface TodoFilter {
  q: string;
  cats: string[];
}

export const EMPTY_FILTER: TodoFilter = { q: "", cats: [] };

export function isFiltering(f: TodoFilter) {
  return f.q.trim() !== "" || f.cats.length > 0;
}

/** Passt ein To-do zur Suche (Titel/Notiz, Groß/klein egal) und zu den gewählten Kategorien? */
export function matchesFilter(t: Todo, f: TodoFilter): boolean {
  const q = f.q.trim().toLocaleLowerCase("de");
  if (q && !`${t.title} ${t.note ?? ""}`.toLocaleLowerCase("de").includes(q)) return false;
  if (f.cats.length && !f.cats.includes(t.categoryId ?? "")) return false;
  return true;
}

/** Suchfeld und Kategorie-Chips über dem Board. */
export function TodoFilters({
  value,
  onChange,
  categories,
}: {
  value: TodoFilter;
  onChange: (f: TodoFilter) => void;
  categories: Category[];
}) {
  const toggle = (id: string) =>
    onChange({ ...value, cats: value.cats.includes(id) ? value.cats.filter((c) => c !== id) : [...value.cats, id] });
  return (
    <div className="flex flex-col gap-2 md:flex-row md:items-center">
      <label className="relative flex items-center md:w-64">
        <Search className="pointer-events-none absolute left-3 size-4 text-muted-foreground" />
        <input
          type="search"
          value={value.q}
          onChange={(e) => onChange({ ...value, q: e.target.value })}
          placeholder="Suchen …"
          aria-label="To-dos durchsuchen"
          className="h-9 w-full rounded-lg border bg-card pr-8 pl-9 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-search-cancel-button]:hidden"
        />
        {value.q && (
          <button type="button" aria-label="Suche leeren" onClick={() => onChange({ ...value, q: "" })} className="absolute right-2 text-muted-foreground">
            <X className="size-4" />
          </button>
        )}
      </label>
      <div className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4 md:mx-0 md:px-0">
        {categories.map((c) => {
          const on = value.cats.includes(c.id);
          return (
            <button
              key={c.id}
              type="button"
              aria-pressed={on}
              onClick={() => toggle(c.id)}
              className={cn(
                "flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors",
                on ? "border-transparent bg-foreground text-background" : "bg-card text-muted-foreground hover:bg-accent",
              )}
            >
              <span className="size-2 rounded-full" style={{ backgroundColor: c.color }} />
              {c.name}
            </button>
          );
        })}
      </div>
    </div>
  );
}
