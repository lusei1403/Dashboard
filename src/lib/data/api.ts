/**
 * Öffentliche Datenfunktionen der App. Die Oberfläche benutzt NUR diese
 * Funktionen (und die Hooks in hooks.ts) – nie direkt localStorage.
 */
import { addDaysStr, diffDays, todayStr, tomorrowStr, type DayStr, type TimeStr } from "@/lib/date";
import { getCached, registerFetcher, revalidate, revalidateAll, updateCached } from "./cache";
import { getSource } from "./active-source";
import { normalizeTodo, patchForStatus, statusForPlannedDate } from "./rules";
import { nextOccurrence } from "@/lib/recurrence";
import { createSampleDatabase, DB_VERSION, newId } from "./seed";
import type {
  CalendarEvent,
  Category,
  Database,
  EventInput,
  HealthEntry,
  ID,
  Todo,
  TodoInput,
  TodoStatus,
} from "./types";

/** Aktive Datenquelle: lokal (ohne Konto) oder Supabase (angemeldet) – siehe active-source.ts */
const src = getSource;

// ---------- Lesen ----------

export async function getCategories(): Promise<Category[]> {
  return (await src()).listCategories();
}

/** Liefert alle To-dos; bringt dabei Spalten mit dem heutigen Datum in Einklang. */
export async function getTodos(): Promise<Todo[]> {
  const today = todayStr();
  const todos = await (await src()).listTodos();
  const patches: { id: ID; patch: Partial<Todo> }[] = [];
  const normalized = todos.map((t) => {
    const n = normalizeTodo(t, today);
    if (n !== t) patches.push({ id: t.id, patch: n });
    return n;
  });
  if (patches.length) await (await src()).patchTodos(patches);
  return normalized;
}

export async function getEvents(): Promise<CalendarEvent[]> {
  const events = await (await src()).listEvents();
  return [...events].sort((a, b) => (a.date + a.start < b.date + b.start ? -1 : 1));
}

export async function getHealthEntries(): Promise<HealthEntry[]> {
  return (await src()).listHealth();
}

registerFetcher("categories", getCategories);
registerFetcher("todos", getTodos);
registerFetcher("events", getEvents);
registerFetcher("health", getHealthEntries);

// ---------- Hilfen ----------

function cachedTodos(): Todo[] {
  return getCached<Todo[]>("todos") ?? [];
}

async function applyTodoPatches(patches: { id: ID; patch: Partial<Todo> }[]) {
  if (!patches.length) return;
  const map = new Map(patches.map((p) => [p.id, p.patch]));
  updateCached<Todo[]>("todos", (prev) => prev.map((t) => (map.has(t.id) ? { ...t, ...map.get(t.id) } : t)));
  await (await src()).patchTodos(patches);
  await revalidate("todos");
}

function nextOrder(status: TodoStatus, atTop = false): number {
  const list = cachedTodos().filter((t) => t.status === status);
  if (!list.length) return 0;
  return atTop ? Math.min(...list.map((t) => t.order)) - 1 : Math.max(...list.map((t) => t.order)) + 1;
}

// ---------- Kategorien ----------

export async function saveCategory(c: Omit<Category, "id"> & { id?: ID }): Promise<Category> {
  const cat: Category = { ...c, id: c.id ?? newId("cat") };
  updateCached<Category[]>("categories", (prev) =>
    prev.some((x) => x.id === cat.id) ? prev.map((x) => (x.id === cat.id ? cat : x)) : [...prev, cat],
  );
  await (await src()).upsertCategory(cat);
  await revalidate("categories");
  return cat;
}

export async function deleteCategory(id: ID): Promise<void> {
  await (await src()).removeCategory(id);
  await Promise.all([revalidate("categories"), revalidate("todos")]);
}

// ---------- To-dos ----------

export async function createTodo(input: TodoInput): Promise<Todo> {
  const today = todayStr();
  const base: Todo = {
    id: newId("todo"),
    title: input.title.trim(),
    note: input.note,
    priority: input.priority ?? 2,
    durationMin: input.durationMin ?? 30,
    dueDate: input.dueDate,
    categoryId: input.categoryId,
    status: input.status ?? "backlog",
    plannedDate: input.plannedDate,
    scheduledTime: input.scheduledTime,
    recurrence: input.recurrence,
    subtasks: input.subtasks,
    order: 0,
    createdAt: new Date().toISOString(),
  };
  if (base.status === "today" && !base.plannedDate) base.plannedDate = today;
  const todo = normalizeTodo(base, today);
  todo.order = nextOrder(todo.status, true);
  updateCached<Todo[]>("todos", (prev) => [...prev, todo]);
  await (await src()).insertTodo(todo);
  await revalidate("todos");
  return todo;
}

/** Felder ändern (Titel, Notiz, Priorität, Dauer, Fälligkeit, Kategorie …). */
export async function updateTodo(id: ID, patch: Partial<Todo>): Promise<void> {
  const current = cachedTodos().find((t) => t.id === id);
  const merged = current ? normalizeTodo({ ...current, ...patch }, todayStr()) : undefined;
  await applyTodoPatches([{ id, patch: merged ?? patch }]);
}

export async function deleteTodo(id: ID): Promise<void> {
  updateCached<Todo[]>("todos", (prev) => prev.filter((t) => t.id !== id));
  await (await src()).removeTodo(id);
  await revalidate("todos");
}

export async function setTodoDone(id: ID, done: boolean): Promise<void> {
  const t = cachedTodos().find((x) => x.id === id);
  if (!t) return;
  const today = todayStr();
  if (done) {
    const next = t.recurrence && t.recurrence !== "none" ? followUp(t, today) : undefined;
    if (next) {
      updateCached<Todo[]>("todos", (prev) => [...prev, next]);
      await (await src()).insertTodo(next);
    }
    await applyTodoPatches([
      { id, patch: { ...patchForStatus(t, "done", today), order: nextOrder("done", true), nextId: next?.id } },
    ]);
  } else {
    // Rückgängig: das beim Erledigen erzeugte Folge-Exemplar wieder entfernen (falls noch offen)
    const next = t.nextId ? cachedTodos().find((x) => x.id === t.nextId && x.status !== "done") : undefined;
    if (next) await deleteTodo(next.id);
    const back = statusForPlannedDate(t.plannedDate, "week", today);
    await applyTodoPatches([
      {
        id,
        patch: { ...patchForStatus(t, back, today), status: back, completedAt: undefined, order: nextOrder(back, true), nextId: undefined },
      },
    ]);
  }
}

/** Nächstes Exemplar eines wiederkehrenden To-dos. */
function followUp(t: Todo, today: DayStr): Todo {
  const rule = t.recurrence as Exclude<NonNullable<Todo["recurrence"]>, "none">;
  const from = t.plannedDate ?? today;
  const plannedDate = nextOccurrence(from, rule);
  const next: Todo = {
    ...t,
    id: newId("todo"),
    status: "backlog",
    plannedDate,
    // Fälligkeit um denselben Abstand verschieben, sonst wäre die Kopie sofort überfällig
    dueDate: t.dueDate ? addDaysStr(t.dueDate, diffDays(plannedDate, from)) : undefined,
    scheduledTime: t.scheduledTime,
    completedAt: undefined,
    nextId: undefined,
    focusMin: 0,
    subtasks: t.subtasks?.map((sub) => ({ ...sub, id: newId("sub"), done: false })),
    createdAt: new Date().toISOString(),
  };
  const n = normalizeTodo(next, today);
  n.order = nextOrder(n.status, false);
  return n;
}

/** Unteraufgabe abhaken / wieder öffnen. */
export async function toggleSubtask(todoId: ID, subId: ID): Promise<void> {
  const t = cachedTodos().find((x) => x.id === todoId);
  if (!t?.subtasks) return;
  const subtasks = t.subtasks.map((sub) => (sub.id === subId ? { ...sub, done: !sub.done } : sub));
  await applyTodoPatches([{ id: todoId, patch: { subtasks } }]);
}

/** Mit dem Fokus-Timer gearbeitete Minuten gutschreiben. */
export async function addFocusMinutes(todoId: ID, min: number): Promise<void> {
  const t = cachedTodos().find((x) => x.id === todoId);
  if (!t || !(min > 0)) return;
  await applyTodoPatches([{ id: todoId, patch: { focusMin: (t.focusMin ?? 0) + Math.round(min) } }]);
}

/**
 * Kanban: To-do in eine Spalte verschieben und die Reihenfolge der
 * Zielspalte festlegen (orderedIds = komplette neue Reihenfolge der Zielspalte).
 */
export async function moveTodo(id: ID, status: TodoStatus, orderedIds: ID[]): Promise<void> {
  const t = cachedTodos().find((x) => x.id === id);
  if (!t) return;
  const today = todayStr();
  const patches: { id: ID; patch: Partial<Todo> }[] = [];
  const statusPatch = t.status === status ? {} : patchForStatus(t, status, today);
  orderedIds.forEach((oid, index) => {
    patches.push({ id: oid, patch: oid === id ? { ...statusPatch, order: index } : { order: index } });
  });
  if (!orderedIds.includes(id)) patches.push({ id, patch: { ...statusPatch, order: nextOrder(status) } });
  await applyTodoPatches(patches);
}

/** Wochenansicht: To-do für einen Tag einplanen (null = ohne Tag). */
export async function planTodo(id: ID, date: DayStr | null): Promise<void> {
  const t = cachedTodos().find((x) => x.id === id);
  if (!t) return;
  const today = todayStr();
  if (date === null) {
    const status: TodoStatus = t.status === "done" ? "done" : t.status === "backlog" ? "backlog" : "week";
    await applyTodoPatches([{ id, patch: { plannedDate: undefined, scheduledTime: undefined, status } }]);
    return;
  }
  const keepTime = t.plannedDate === date;
  const status = statusForPlannedDate(date, t.status === "done" ? "done" : "week", today);
  await applyTodoPatches([
    { id, patch: { plannedDate: date, scheduledTime: keepTime ? t.scheduledTime : undefined, status } },
  ]);
}

/** Tagesplan: To-do zu einer Uhrzeit an einem Tag einplanen (time = null entfernt die Uhrzeit). */
export async function scheduleTodo(
  id: ID,
  date: DayStr,
  time: TimeStr | null,
  durationMin?: number,
): Promise<void> {
  const t = cachedTodos().find((x) => x.id === id);
  if (!t) return;
  const status = statusForPlannedDate(date, t.status === "done" ? "done" : "week", todayStr());
  await applyTodoPatches([
    {
      id,
      patch: {
        plannedDate: date,
        scheduledTime: time ?? undefined,
        status,
        ...(durationMin ? { durationMin } : {}),
      },
    },
  ]);
}

/** Abend-Review: offene To-dos auf morgen verschieben. */
export async function moveTodosToTomorrow(ids: ID[]): Promise<void> {
  const tomorrow = tomorrowStr();
  const today = todayStr();
  const status = statusForPlannedDate(tomorrow, "week", today);
  await applyTodoPatches(ids.map((id) => ({ id, patch: { plannedDate: tomorrow, scheduledTime: undefined, status } })));
}

/** Macht ein Verschieben rückgängig (für „Rückgängig“-Hinweise). */
export async function restoreTodos(snapshot: Todo[]): Promise<void> {
  await applyTodoPatches(
    snapshot.map((t) => ({
      id: t.id,
      patch: { status: t.status, plannedDate: t.plannedDate, scheduledTime: t.scheduledTime, order: t.order, completedAt: t.completedAt },
    })),
  );
}

// ---------- Termine ----------

export async function createEvent(input: EventInput): Promise<CalendarEvent> {
  const ev: CalendarEvent = { ...input, id: newId("ev") };
  updateCached<CalendarEvent[]>("events", (prev) => [...prev, ev]);
  await (await src()).insertEvent(ev);
  await revalidate("events");
  return ev;
}

export async function updateEvent(id: ID, patch: Partial<EventInput>): Promise<void> {
  updateCached<CalendarEvent[]>("events", (prev) => prev.map((e) => (e.id === id ? { ...e, ...patch } : e)));
  await (await src()).patchEvent(id, patch);
  await revalidate("events");
}

export async function deleteEvent(id: ID): Promise<void> {
  updateCached<CalendarEvent[]>("events", (prev) => prev.filter((e) => e.id !== id));
  await (await src()).removeEvent(id);
  await revalidate("events");
}

// ---------- Gesundheit ----------

export async function saveHealthEntry(entry: HealthEntry): Promise<void> {
  updateCached<HealthEntry[]>("health", (prev) =>
    [...prev.filter((h) => h.date !== entry.date), entry].sort((a, b) => (a.date < b.date ? -1 : 1)),
  );
  await (await src()).upsertHealth(entry);
  await revalidate("health");
}

export async function deleteHealthEntry(date: DayStr): Promise<void> {
  await (await src()).removeHealth(date);
  await revalidate("health");
}

// ---------- Verwaltung ----------

export async function exportAllData(): Promise<Database> {
  return (await src()).exportAll();
}

export async function importAllData(db: Database): Promise<void> {
  if (!db || !Array.isArray(db.todos) || !Array.isArray(db.events) || !Array.isArray(db.health)) {
    throw new Error("Ungültige Datei");
  }
  await (await src()).replaceAll({ ...db, version: DB_VERSION, categories: db.categories ?? [] });
  revalidateAll();
}

export async function resetToSampleData(): Promise<void> {
  await (await src()).replaceAll(createSampleDatabase(todayStr()));
  revalidateAll();
}

export async function clearAllData(): Promise<void> {
  const cats = await (await src()).listCategories();
  await (await src()).replaceAll({ version: DB_VERSION, categories: cats, todos: [], events: [], health: [] });
  revalidateAll();
}

export { addDaysStr };
