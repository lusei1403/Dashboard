"use client";

import { useState } from "react";
import { CalendarSync, Clock, MapPin, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createEvent, deleteEvent, updateEvent, type CalendarEvent } from "@/lib/data";
import { fmtDay, minToTime, timeToMin } from "@/lib/date";

export function EventDialog({
  open,
  onOpenChange,
  event,
  defaultDate,
  defaultStart = "09:00",
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  event?: CalendarEvent;
  defaultDate: string;
  defaultStart?: string;
}) {
  const [title, setTitle] = useState(event?.title ?? "");
  const [date, setDate] = useState(event?.date ?? defaultDate);
  const [start, setStart] = useState(event?.start ?? defaultStart);
  const [end, setEnd] = useState(event?.end ?? minToTime(Math.min(timeToMin(defaultStart) + 60, 23 * 60 + 59)));
  const [location, setLocation] = useState(event?.location ?? "");
  const invalid = !title.trim() || !date || !start || !end || end <= start;

  function changeStart(v: string) {
    // Dauer beibehalten
    if (v && start && end) {
      const dur = timeToMin(end) - timeToMin(start);
      const newEnd = Math.min(timeToMin(v) + Math.max(dur, 15), 23 * 60 + 59);
      setEnd(minToTime(newEnd));
    }
    setStart(v);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (invalid) return;
    const data = { title: title.trim(), date, start, end, location: location.trim() || undefined };
    if (event) await updateEvent(event.id, data);
    else await createEvent(data);
    toast.success(event ? "Termin gespeichert" : "Termin angelegt", { duration: 1500 });
    onOpenChange(false);
  }

  async function remove() {
    if (!event) return;
    await deleteEvent(event.id);
    toast(`Termin „${event.title}“ gelöscht`, { duration: 2000 });
    onOpenChange(false);
  }

  if (event?.external) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="pr-8 [overflow-wrap:anywhere]">{event.title}</DialogTitle>
            <DialogDescription className="flex items-center gap-1.5">
              <CalendarSync className="size-3.5" /> Aus deinem iPhone-Kalender – nur zum Ansehen
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-2 text-sm">
            <div className="flex items-center gap-2">
              <Clock className="size-4 text-muted-foreground" />
              {fmtDay(event.date, "EEEE, d. MMMM")}
              {event.allDay ? ", ganztägig" : `, ${event.start}–${event.end}`}
            </div>
            {event.location && (
              <div className="flex items-center gap-2 [overflow-wrap:anywhere]">
                <MapPin className="size-4 shrink-0 text-muted-foreground" />
                {event.location}
              </div>
            )}
            {event.note && <p className="whitespace-pre-line text-muted-foreground [overflow-wrap:anywhere]">{event.note}</p>}
          </div>
          <p className="text-xs text-muted-foreground">Ändern oder löschen kannst du ihn in der Kalender-App auf deinem iPhone.</p>
          <DialogFooter>
            <Button type="button" onClick={() => onOpenChange(false)}>
              Schließen
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{event ? "Termin bearbeiten" : "Neuer Termin"}</DialogTitle>
          <DialogDescription className="sr-only">Titel, Datum, Uhrzeit und Ort des Termins</DialogDescription>
        </DialogHeader>
        <form onSubmit={save} className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="ev-title">Titel</Label>
            <Input id="ev-title" value={title} onChange={(e) => setTitle(e.target.value)} required autoFocus={!event} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="ev-date">Datum</Label>
            <Input id="ev-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-2">
              <Label htmlFor="ev-start">Von</Label>
              <Input id="ev-start" type="time" step={300} value={start} onChange={(e) => changeStart(e.target.value)} required />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="ev-end">Bis</Label>
              <Input
                id="ev-end"
                type="time"
                step={300}
                value={end}
                onChange={(e) => setEnd(e.target.value)}
                aria-invalid={end <= start}
                required
              />
            </div>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="ev-loc">Ort</Label>
            <Input id="ev-loc" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Optional" />
          </div>
          <DialogFooter className="mt-1">
            {event && (
              <Button type="button" variant="ghost" className="text-destructive sm:mr-auto" onClick={remove}>
                <Trash2 /> Löschen
              </Button>
            )}
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Abbrechen
            </Button>
            <Button type="submit" disabled={invalid}>
              {event ? "Speichern" : "Anlegen"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
