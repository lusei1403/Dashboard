"use client";

import { toast } from "sonner";
import { fireConfetti } from "@/lib/confetti";
import { moveTodosToTomorrow, restoreTodos, setTodoDone, type Todo } from "@/lib/data";

/** Erledigt/offen umschalten – mit Konfetti beim Erledigen. */
export function toggleDone(id: string, done: boolean, origin?: { x: number; y: number }) {
  if (done) fireConfetti(origin);
  void setTodoDone(id, done);
}

/** Erledigen mit „Rückgängig“-Hinweis (z. B. nach dem Wischen). */
export function completeWithUndo(todo: Todo, origin?: { x: number; y: number }) {
  toggleDone(todo.id, true, origin);
  toast.success(`„${todo.title}“ erledigt`, {
    action: { label: "Rückgängig", onClick: () => void setTodoDone(todo.id, false) },
  });
}

/** Auf morgen verschieben mit „Rückgängig“-Hinweis. */
export function postponeWithUndo(todo: Todo) {
  void moveTodosToTomorrow([todo.id]);
  toast(`„${todo.title}“ auf morgen verschoben`, {
    action: { label: "Rückgängig", onClick: () => void restoreTodos([todo]) },
  });
}
