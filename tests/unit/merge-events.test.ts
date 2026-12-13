import { describe, expect, it } from "vitest";
import { mergeEvents } from "@/lib/calendar";
import type { CalendarEvent } from "@/lib/data/types";

const e = (id: string, date: string, start: string, allDay?: true): CalendarEvent => ({ id, title: id, date, start, end: "23:59", ...(allDay && { allDay }) });

describe("eigene und Kalender-Termine mischen", () => {
  it("nach Tag, ganztägig zuerst, dann Uhrzeit", () => {
    const own = [e("daily", "2027-01-05", "09:00"), e("kunde", "2027-01-05", "16:00"), e("vortag", "2027-01-04", "18:00")];
    const ext = [e("arzt", "2027-01-05", "07:00"), e("geburtstag", "2027-01-05", "00:00", true)];
    expect(mergeEvents(own, ext).map((x) => x.id)).toEqual(["vortag", "geburtstag", "arzt", "daily", "kunde"]);
  });
  it("ohne Kalender-Termine bleibt die Liste unverändert (gleiches Objekt)", () => {
    const own = [e("a", "2027-01-05", "09:00")];
    expect(mergeEvents(own, [])).toBe(own);
  });
});
