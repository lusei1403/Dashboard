"use client";

import { useState } from "react";
import { Play, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Segmented } from "@/components/ui/segmented";
import { Textarea } from "@/components/ui/textarea";
import {
  createTodo,
  deleteTodo,
  STATUS_LABEL,
  TODO_STATUSES,
  updateTodo,
  useCategoryList,
  moveTodo,
  toggleSubtask,
  type Priority,
  type Recurrence,
  type Subtask,
  type Todo,
  type TodoStatus,
} from "@/lib/data";
import { cn } from "@/lib/utils";
import { startFocus } from "@/lib/focus";
import { RECURRENCE_LABEL } from "@/lib/recurrence";
import { CategoryDot } from "./category-dot";
import { SubtaskList } from "./subtask-list";

const DURATIONS = [10, 15, 30, 45, 60, 90, 120];

type Draft = {
  title: string;
  note: string;
  priority: Priority;
  durationMin: number;
  dueDate: string;
  categoryId: string;
  status: TodoStatus;
  plannedDate: string;
  recurrence: Recurrence;
  subtasks: Subtask[];
};

function toDraft(t?: Partial<Todo>): Draft {
  return {
    title: t?.title ?? "",
    note: t?.note ?? "",
    priority: t?.priority ?? 2,
    durationMin: t?.durationMin ?? 30,
    dueDate: t?.dueDate ?? "",
    categoryId: t?.categoryId ?? "",
    status: t?.status ?? "backlog",
    plannedDate: t?.plannedDate ?? "",
    recurrence: t?.recurrence ?? "none",
    subtasks: t?.subtasks ?? [],
  };
}

/**
 * Dialog zum Anlegen und Bearbeiten eines To-dos mit allen Feldern.
 * Wird mit key={todo?.id} neu aufgebaut, daher kein Effekt nötig.
 */
export function TodoDialog({
  open,
  onOpenChange,
  todo,
  defaults,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  todo?: Todo;
  defaults?: Partial<Todo>;
}) {
  const categories = useCategoryList();
  const [d, setD] = useState<Draft>(() => toDraft(todo ?? defaults));
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((p) => ({ ...p, [k]: v }));

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!d.title.trim()) return;
    const fields = {
      title: d.title.trim(),
      note: d.note.trim() || undefined,
      priority: d.priority,
      durationMin: d.durationMin,
      dueDate: d.dueDate || undefined,
      categoryId: d.categoryId || undefined,
      recurrence: d.recurrence === "none" && !todo?.recurrence ? undefined : d.recurrence,
      subtasks: d.subtasks.length || todo?.subtasks?.length ? d.subtasks : undefined,
    };
    if (todo) {
      const plannedChanged = (todo.plannedDate ?? "") !== d.plannedDate;
      await updateTodo(todo.id, {
        ...fields,
        ...(plannedChanged
          ? { plannedDate: d.plannedDate || undefined, scheduledTime: undefined }
          : {}),
      });
      if (d.status !== todo.status && !plannedChanged) await moveTodo(todo.id, d.status, []);
      toast.success("Gespeichert", { duration: 1500 });
    } else {
      await createTodo({ ...fields, status: d.status, plannedDate: d.plannedDate || undefined });
      toast.success(`„${fields.title}“ angelegt`, { duration: 1500 });
    }
    onOpenChange(false);
  }

  async function remove() {
    if (!todo) return;
    await deleteTodo(todo.id);
    toast(`„${todo.title}“ gelöscht`, { duration: 2000 });
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{todo ? "To-do bearbeiten" : "Neues To-do"}</DialogTitle>
          <DialogDescription className="sr-only">Titel, Notiz, Priorität, Dauer, Fälligkeit, Kategorie, Wiederholung und Checkliste</DialogDescription>
        </DialogHeader>
        <form onSubmit={save} className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="todo-title">Titel</Label>
            <Input id="todo-title" value={d.title} onChange={(e) => set("title", e.target.value)} required autoFocus={!todo} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="todo-note">Notiz</Label>
            <Textarea id="todo-note" value={d.note} onChange={(e) => set("note", e.target.value)} rows={2} placeholder="Optional" />
          </div>
          <div className="grid gap-2">
            <Label>Priorität</Label>
            <Segmented<Priority>
              value={d.priority}
              onChange={(v) => set("priority", v)}
              options={[
                { value: 1, label: "Hoch" },
                { value: 2, label: "Mittel" },
                { value: 3, label: "Niedrig" },
              ]}
            />
          </div>
          <div className="grid gap-2">
            <Label>Geschätzte Dauer</Label>
            <div className="flex flex-wrap gap-1.5">
              {DURATIONS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => set("durationMin", m)}
                  className={cn(
                    "h-9 rounded-lg border px-3 text-sm font-medium transition-colors",
                    d.durationMin === m ? "border-primary bg-primary text-primary-foreground" : "hover:bg-accent",
                  )}
                >
                  {m < 60 ? `${m} min` : `${m / 60} h`.replace(".5", ",5")}
                </button>
              ))}
              <Input
                type="number"
                inputMode="numeric"
                min={5}
                step={5}
                value={d.durationMin}
                onChange={(e) => set("durationMin", Math.max(5, Number(e.target.value) || 5))}
                className="h-9 w-20 md:h-9"
                aria-label="Dauer in Minuten"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-2">
              <Label htmlFor="todo-due">Fällig am</Label>
              <Input id="todo-due" type="date" value={d.dueDate} onChange={(e) => set("dueDate", e.target.value)} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="todo-planned">Geplant für</Label>
              <Input id="todo-planned" type="date" value={d.plannedDate} onChange={(e) => set("plannedDate", e.target.value)} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-2">
              <Label htmlFor="todo-cat" className="gap-1.5">
                Kategorie
                {d.categoryId && <CategoryDot color={categories.find((c) => c.id === d.categoryId)?.color} />}
              </Label>
              <NativeSelect id="todo-cat" value={d.categoryId} onChange={(e) => set("categoryId", e.target.value)}>
                <option value="">Keine</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="todo-status">Spalte</Label>
              <NativeSelect
                id="todo-status"
                value={d.status}
                onChange={(e) => set("status", e.target.value as TodoStatus)}
              >
                {TODO_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {STATUS_LABEL[s]}
                  </option>
                ))}
              </NativeSelect>
            </div>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="todo-repeat">Wiederholen</Label>
            <NativeSelect
              id="todo-repeat"
              value={d.recurrence}
              onChange={(e) => set("recurrence", e.target.value as Recurrence)}
            >
              {(Object.keys(RECURRENCE_LABEL) as Recurrence[]).map((r) => (
                <option key={r} value={r}>
                  {RECURRENCE_LABEL[r]}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div className="grid gap-2">
            <Label>Checkliste</Label>
            <SubtaskList
              value={d.subtasks}
              onChange={(v) => set("subtasks", v)}
              onToggle={todo ? (id) => void toggleSubtask(todo.id, id) : undefined}
            />
          </div>
          <DialogFooter className="mt-1">
            {todo && (
              <Button type="button" variant="ghost" className="text-destructive sm:mr-auto" onClick={remove}>
                <Trash2 /> Löschen
              </Button>
            )}
            {todo && todo.status !== "done" && (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  void startFocus(todo.id);
                  onOpenChange(false);
                }}
              >
                <Play /> Fokus starten
              </Button>
            )}
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Abbrechen
            </Button>
            <Button type="submit" disabled={!d.title.trim()}>
              {todo ? "Speichern" : "Anlegen"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
