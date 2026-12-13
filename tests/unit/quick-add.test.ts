import { describe, expect, it } from "vitest";
import { parseQuickAdd } from "@/components/todo/quick-add";

describe("Schnell-Eingabe: Wiederholung", () => {
  const p = (s: string) => parseQuickAdd(s, [], "backlog");
  it("*wöchentlich", () => expect(p("Pflanzen gießen *wöchentlich")).toMatchObject({ title: "Pflanzen gießen", recurrence: "weekly" }));
  it("*täglich", () => expect(p("*täglich Vitamine")).toMatchObject({ title: "Vitamine", recurrence: "daily" }));
  it("*werktags", () => expect(p("Mails *werktags").recurrence).toBe("weekdays"));
  it("*monatlich", () => expect(p("Miete *monatlich").recurrence).toBe("monthly"));
  it("ohne Umlaute geschrieben", () => {
    expect(p("x *taeglich").recurrence).toBe("daily");
    expect(p("x *woechentlich").recurrence).toBe("weekly");
  });
  it("unbekanntes *wort bleibt im Titel", () => {
    const r = p("5 *sterne Hotel");
    expect(r.title).toBe("5 *sterne Hotel");
    expect(r.recurrence).toBeUndefined();
  });
});
