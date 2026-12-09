import { fmtSleep } from "@/lib/date";
import type { HealthEntry } from "@/lib/data";

export type MetricKey = "sleepMin" | "steps" | "restingHr" | "weightKg" | "energy" | "workoutMin";

export interface Metric {
  key: MetricKey;
  label: string;
  unit: string;
  color: string;
  /** Wert für die Anzeige */
  format: (v: number) => string;
  /** Wert für die Diagramm-Achse */
  chartValue: (v: number) => number;
  /** Ist ein höherer Wert besser? (für Trendfarben) */
  higherIsBetter?: boolean;
  bars?: boolean;
  decimals?: number;
}

const nf0 = new Intl.NumberFormat("de-AT", { maximumFractionDigits: 0 });
const nf1 = new Intl.NumberFormat("de-AT", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export const METRICS: Metric[] = [
  {
    key: "sleepMin",
    label: "Schlaf",
    unit: "h",
    color: "var(--chart-4)",
    format: (v) => fmtSleep(v),
    chartValue: (v) => Math.round((v / 60) * 10) / 10,
    higherIsBetter: true,
    decimals: 1,
  },
  {
    key: "steps",
    label: "Schritte",
    unit: "",
    color: "var(--chart-2)",
    format: (v) => nf0.format(v),
    chartValue: (v) => v,
    higherIsBetter: true,
  },
  {
    key: "restingHr",
    label: "Ruhepuls",
    unit: "bpm",
    color: "var(--chart-3)",
    format: (v) => `${nf0.format(v)} bpm`,
    chartValue: (v) => v,
    higherIsBetter: false,
  },
  {
    key: "weightKg",
    label: "Gewicht",
    unit: "kg",
    color: "var(--chart-1)",
    format: (v) => `${nf1.format(v)} kg`,
    chartValue: (v) => v,
    decimals: 1,
  },
  {
    key: "energy",
    label: "Energie",
    unit: "/5",
    color: "var(--chart-5)",
    format: (v) => `${nf1.format(v).replace(",0", "")} / 5`,
    chartValue: (v) => v,
    higherIsBetter: true,
    decimals: 1,
  },
  {
    key: "workoutMin",
    label: "Training",
    unit: "min",
    color: "var(--chart-2)",
    format: (v) => `${nf0.format(v)} min`,
    chartValue: (v) => v,
    higherIsBetter: true,
    bars: true,
  },
];

export function metricValue(e: HealthEntry | undefined, key: MetricKey): number | undefined {
  if (!e) return undefined;
  if (key === "workoutMin") return e.workoutMin ?? 0;
  return e[key];
}

export function average(values: (number | undefined)[]): number | undefined {
  const v = values.filter((x): x is number => typeof x === "number");
  if (!v.length) return undefined;
  return v.reduce((a, b) => a + b, 0) / v.length;
}
