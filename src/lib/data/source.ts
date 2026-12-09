/**
 * Schnittstelle zur Datenquelle. Heute: localStorage im Browser.
 * Später (Schritt 2): eine Supabase-Implementierung derselben Schnittstelle –
 * die Oberfläche bleibt dabei unverändert.
 */
import type { CalendarEvent, Category, Database, HealthEntry, ID, Todo } from "./types";

export interface DataSource {
  listCategories(): Promise<Category[]>;
  upsertCategory(c: Category): Promise<void>;
  removeCategory(id: ID): Promise<void>;

  listTodos(): Promise<Todo[]>;
  insertTodo(t: Todo): Promise<void>;
  /** Mehrere To-dos auf einmal ändern (z. B. Reihenfolge nach Drag & Drop). */
  patchTodos(patches: { id: ID; patch: Partial<Todo> }[]): Promise<void>;
  removeTodo(id: ID): Promise<void>;

  listEvents(): Promise<CalendarEvent[]>;
  insertEvent(e: CalendarEvent): Promise<void>;
  patchEvent(id: ID, patch: Partial<CalendarEvent>): Promise<void>;
  removeEvent(id: ID): Promise<void>;

  listHealth(): Promise<HealthEntry[]>;
  upsertHealth(e: HealthEntry): Promise<void>;
  removeHealth(date: string): Promise<void>;

  exportAll(): Promise<Database>;
  replaceAll(db: Database): Promise<void>;
}
