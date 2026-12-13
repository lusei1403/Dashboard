"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { CalendarClock, FileText, Plus, Search, SquareCheck } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { TodoDialog } from "@/components/todo/todo-dialog";
import { parseQuickAdd } from "@/components/todo/quick-add";
import { createTodo, useCategoryList, useEvents, useTodos, type Todo } from "@/lib/data";
import { fmtDay } from "@/lib/date";
import { cn } from "@/lib/utils";

// --- kleiner globaler Schalter, damit Knöpfe überall die Suche öffnen können
let isOpen = false;
const listeners = new Set<() => void>();
function setOpen(v: boolean) {
  isOpen = v;
  listeners.forEach((l) => l());
}
export function openSearch() {
  setOpen(true);
}
function useOpen() {
  return useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => isOpen,
    () => false,
  );
}

/** Wochenansicht auf einen Tag springen lassen (auch wenn sie schon offen ist). */
export const WEEK_GOTO_EVENT = "dashboard:week-goto";
let weekGoto: string | null = null;
/** Einmal abholen: Tag, zu dem die Wochenansicht beim Öffnen springen soll. */
export function takeWeekGoto(): string | null {
  const d = weekGoto;
  weekGoto = null;
  return d;
}

const PAGES = [
  { label: "Heute", href: "/", words: "start dashboard übersicht" },
  { label: "To-dos", href: "/todos", words: "aufgaben liste tafel" },
  { label: "Woche", href: "/woche", words: "planen kalender termine" },
  { label: "Morgen", href: "/morgen", words: "planen vorbereiten" },
  { label: "Rückblick", href: "/rueckblick", words: "statistik woche zahlen" },
  { label: "Abendrückblick", href: "/review", words: "abend tagesabschluss" },
  { label: "Gesundheit", href: "/gesundheit", words: "schlaf schritte puls" },
  { label: "Einstellungen", href: "/einstellungen", words: "konto kategorien export" },
];

/** Klein, ohne Akzente: „Wäsche“ findet man auch mit „wasche“. */
const norm = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

type Item =
  | { kind: "page"; id: string; label: string; href: string }
  | { kind: "todo"; id: string; label: string; todo: Todo }
  | { kind: "event"; id: string; label: string; date: string; sub: string }
  | { kind: "create"; id: string; label: string };

export function CommandPalette() {
  const open = useOpen();
  const router = useRouter();
  const todos = useTodos();
  const events = useEvents();
  const categories = useCategoryList();
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const [editing, setEditing] = useState<Todo | null>(null);
  // To-do-Dialog erst öffnen, wenn die Suche ganz geschlossen ist (sonst fängt sie noch Esc ab)
  const pending = useRef<Todo | null>(null);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(!isOpen);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const items = useMemo<Item[]>(() => {
    const term = norm(q.trim());
    const pages = PAGES.filter((p) => !term || norm(`${p.label} ${p.words}`).includes(term)).map<Item>((p) => ({
      kind: "page",
      id: `page-${p.href}`,
      label: `Seite: ${p.label}`,
      href: p.href,
    }));
    if (!term) return pages;
    const ts = (todos ?? [])
      .filter((t) => t.status !== "done" && norm(`${t.title} ${t.note ?? ""}`).includes(term))
      .slice(0, 8)
      .map<Item>((t) => ({ kind: "todo", id: `todo-${t.id}`, label: t.title, todo: t }));
    const es = (events ?? [])
      .filter((e) => norm(`${e.title} ${e.location ?? ""}`).includes(term))
      .sort((a, b) => (b.date + b.start).localeCompare(a.date + a.start))
      .slice(0, 5)
      .map<Item>((e) => ({
        kind: "event",
        id: `event-${e.id}`,
        label: e.title,
        date: e.date,
        sub: `${fmtDay(e.date, "EEE, d. MMM")}, ${e.start}`,
      }));
    return [...ts, ...es, ...pages, { kind: "create", id: "create", label: `Neues To-do: ${q.trim()}` }];
  }, [q, todos, events]);

  const sel = Math.min(active, items.length - 1);

  function close() {
    setOpen(false);
    setQ("");
    setActive(0);
  }

  async function run(item: Item | undefined) {
    if (!item) return;
    close();
    if (item.kind === "page") router.push(item.href);
    else if (item.kind === "todo") pending.current = item.todo;
    else if (item.kind === "event") {
      weekGoto = item.date;
      router.push(`/woche?tag=${item.date}`);
      window.dispatchEvent(new CustomEvent(WEEK_GOTO_EVENT, { detail: item.date }));
    } else {
      const input = parseQuickAdd(q, categories, "today");
      if (!input.title) return;
      const t = await createTodo(input);
      toast.success(`„${t.title}“ hinzugefügt`, { duration: 2000 });
    }
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const n = items.length;
      setActive((sel + (e.key === "ArrowDown" ? 1 : n - 1)) % n);
    } else if (e.key === "Enter" && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void run(items[sel]);
    }
  }

  useEffect(() => {
    document.getElementById(`cmd-${items[sel]?.id}`)?.scrollIntoView({ block: "nearest" });
  }, [sel, items]);

  const Icon = { page: FileText, todo: SquareCheck, event: CalendarClock, create: Plus };

  return (
    <>
      <Dialog open={open} onOpenChange={(o) => (o ? setOpen(true) : close())}>
        <DialogContent
          showCloseButton={false}
          className="gap-0 p-0 sm:top-[15dvh] sm:max-w-xl sm:translate-y-0"
          onCloseAutoFocus={(e) => {
            if (!pending.current) return;
            e.preventDefault();
            setEditing(pending.current);
            pending.current = null;
          }}
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            (document.getElementById("cmd-input") as HTMLInputElement | null)?.focus();
          }}
        >
          <DialogTitle className="sr-only">Suchen</DialogTitle>
          <DialogDescription className="sr-only">
            To-dos, Termine und Seiten finden oder ein neues To-do anlegen. Pfeiltasten wählen, Enter öffnet.
          </DialogDescription>
          <div className="flex items-center gap-2 border-b px-4">
            <Search className="size-4 shrink-0 text-muted-foreground" />
            <input
              id="cmd-input"
              role="combobox"
              aria-label="Suchen"
              aria-expanded
              aria-controls="cmd-list"
              aria-activedescendant={items[sel] ? `cmd-${items[sel].id}` : undefined}
              aria-autocomplete="list"
              autoComplete="off"
              enterKeyHint="go"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setActive(0);
              }}
              onKeyDown={onKeyDown}
              placeholder="Suchen oder neues To-do …"
              className="h-14 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground"
              maxLength={200}
            />
            <kbd className="hidden rounded border px-1.5 py-0.5 text-[10px] text-muted-foreground sm:block">Esc</kbd>
          </div>
          <ul id="cmd-list" role="listbox" aria-label="Ergebnisse" className="max-h-[55dvh] overflow-y-auto p-2">
            {items.map((it, i) => {
              const I = Icon[it.kind];
              return (
                <li
                  key={it.id}
                  id={`cmd-${it.id}`}
                  role="option"
                  aria-selected={i === sel}
                  onMouseMove={() => i !== sel && setActive(i)}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => void run(it)}
                  className={cn(
                    "flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-sm",
                    i === sel && "bg-accent text-accent-foreground",
                    it.kind === "create" && "font-medium text-primary",
                  )}
                >
                  <I className="size-4 shrink-0 opacity-70" />
                  <span className="min-w-0 flex-1 truncate">{it.label}</span>
                  {it.kind === "event" && <span className="shrink-0 text-xs text-muted-foreground">{it.sub}</span>}
                </li>
              );
            })}
          </ul>
        </DialogContent>
      </Dialog>
      {editing && (
        <TodoDialog key={editing.id} open onOpenChange={(o) => !o && setEditing(null)} todo={editing} />
      )}
    </>
  );
}

/** Lupe zum Öffnen der Suche (Handy-Kopfzeile, PC-Seitenleiste). */
export function SearchButton({ className, withLabel }: { className?: string; withLabel?: boolean }) {
  return (
    <button
      type="button"
      onClick={openSearch}
      aria-label="Suchen"
      aria-keyshortcuts="Control+K Meta+K"
      className={cn(
        "flex items-center gap-3 rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground",
        withLabel ? "h-10 px-3 text-sm font-medium" : "size-9 justify-center",
        className,
      )}
    >
      <Search className="size-[18px]" />
      {withLabel && (
        <>
          <span className="flex-1 text-left">Suchen</span>
          <kbd className="rounded border px-1.5 py-0.5 text-[10px]">Strg K</kbd>
        </>
      )}
    </button>
  );
}
