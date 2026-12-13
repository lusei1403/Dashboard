"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import type { Subtask } from "@/lib/data";
import { newId } from "@/lib/data/seed";
import { cn } from "@/lib/utils";

/**
 * Checkliste im To-do-Dialog: Enter fügt hinzu, Haken setzt erledigt, X löscht.
 * onToggle wird zusätzlich gerufen, damit bestehende To-dos sofort speichern.
 */
export function SubtaskList({
  value,
  onChange,
  onToggle,
}: {
  value: Subtask[];
  onChange: (next: Subtask[]) => void;
  onToggle?: (id: string) => void;
}) {
  const [text, setText] = useState("");

  function add() {
    const title = text.trim();
    if (!title) return;
    onChange([...value, { id: newId("sub"), title, done: false }]);
    setText("");
  }

  return (
    <div className="grid gap-1.5">
      {value.map((s) => (
        <div key={s.id} className="flex items-center gap-2 rounded-lg px-1 py-0.5 hover:bg-accent/50">
          <Checkbox
            id={`sub-${s.id}`}
            checked={s.done}
            onCheckedChange={() => {
              onChange(value.map((x) => (x.id === s.id ? { ...x, done: !x.done } : x)));
              onToggle?.(s.id);
            }}
          />
          <label
            htmlFor={`sub-${s.id}`}
            className={cn("min-w-0 flex-1 text-sm [overflow-wrap:anywhere]", s.done && "text-muted-foreground line-through")}
          >
            {s.title}
          </label>
          <button
            type="button"
            onClick={() => onChange(value.filter((x) => x.id !== s.id))}
            aria-label={`Löschen: ${s.title}`}
            className="grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <X className="size-3.5" />
          </button>
        </div>
      ))}
      <Input
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.nativeEvent.isComposing) {
            e.preventDefault();
            add();
          }
        }}
        onBlur={add}
        placeholder="Unteraufgabe hinzufügen …"
        aria-label="Unteraufgabe hinzufügen"
        enterKeyHint="enter"
        maxLength={200}
      />
    </div>
  );
}
