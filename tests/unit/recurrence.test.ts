import { describe, expect, it } from "vitest";
import { nextOccurrence, RECURRENCE_LABEL } from "@/lib/recurrence";

describe("nextOccurrence", () => {
  it("täglich: nächster Tag", () => expect(nextOccurrence("2027-01-31", "daily")).toBe("2027-02-01"));
  it("werktags: Freitag → Montag", () => expect(nextOccurrence("2027-01-29", "weekdays")).toBe("2027-02-01"));
  it("werktags: Samstag → Montag", () => expect(nextOccurrence("2027-01-30", "weekdays")).toBe("2027-02-01"));
  it("werktags: Dienstag → Mittwoch", () => expect(nextOccurrence("2027-01-26", "weekdays")).toBe("2027-01-27"));
  it("wöchentlich: +7 Tage", () => expect(nextOccurrence("2027-12-28", "weekly")).toBe("2028-01-04"));
  it("monatlich: Monatsende 31.01. → 28.02.", () => expect(nextOccurrence("2027-01-31", "monthly")).toBe("2027-02-28"));
  it("monatlich: Schaltjahr 31.01. → 29.02.", () => expect(nextOccurrence("2028-01-31", "monthly")).toBe("2028-02-29"));
  it("monatlich: 15.12. → 15.01. nächstes Jahr", () => expect(nextOccurrence("2027-12-15", "monthly")).toBe("2028-01-15"));
  it("Beschriftungen auf Deutsch", () =>
    expect(RECURRENCE_LABEL).toEqual({ none: "Keine", daily: "Täglich", weekdays: "Werktags", weekly: "Wöchentlich", monthly: "Monatlich" }));
});
