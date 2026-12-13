/** Wiederkehrende To-dos: wann ist das nächste Mal? */
import { addMonths, getDay } from "date-fns";
import { addDaysStr, toDate, toDayStr, type DayStr } from "@/lib/date";
import type { Recurrence } from "@/lib/data/types";

export const RECURRENCE_LABEL: Record<Recurrence, string> = {
  none: "Keine",
  daily: "Täglich",
  weekdays: "Werktags",
  weekly: "Wöchentlich",
  monthly: "Monatlich",
};

export function nextOccurrence(from: DayStr, rule: Exclude<Recurrence, "none">): DayStr {
  switch (rule) {
    case "daily":
      return addDaysStr(from, 1);
    case "weekly":
      return addDaysStr(from, 7);
    case "monthly":
      // date-fns bleibt am Monatsende (31.01. → 28./29.02.)
      return toDayStr(addMonths(toDate(from), 1));
    case "weekdays": {
      let d = addDaysStr(from, 1);
      while ([0, 6].includes(getDay(toDate(d)))) d = addDaysStr(d, 1);
      return d;
    }
  }
}
