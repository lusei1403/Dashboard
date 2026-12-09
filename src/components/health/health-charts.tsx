"use client";

import { useMemo } from "react";
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { addDaysStr, fmtDay } from "@/lib/date";
import type { HealthEntry } from "@/lib/data";
import { average, METRICS, metricValue, type Metric } from "@/lib/health";

export function HealthCharts({ entries, today, days }: { entries: HealthEntry[]; today: string; days: number }) {
  const byDate = useMemo(() => new Map(entries.map((e) => [e.date, e])), [entries]);
  const range = useMemo(() => Array.from({ length: days }, (_, i) => addDaysStr(today, i - days + 1)), [today, days]);

  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {METRICS.map((m) => (
        <MetricChart key={m.key} metric={m} range={range} byDate={byDate} days={days} />
      ))}
    </div>
  );
}

function MetricChart({
  metric,
  range,
  byDate,
  days,
}: {
  metric: Metric;
  range: string[];
  byDate: Map<string, HealthEntry>;
  days: number;
}) {
  const data = range.map((d) => {
    const e = byDate.get(d);
    const raw = e ? metricValue(e, metric.key) : undefined;
    return { date: d, value: raw != null ? metric.chartValue(raw) : null, raw };
  });
  const avg = average(data.map((d) => d.raw));
  const values = data.map((d) => d.value).filter((v): v is number => v != null);
  const min = values.length ? Math.min(...values) : 0;
  const max = values.length ? Math.max(...values) : 0;
  const pad = (max - min) * 0.15 || 1;
  const tickEvery = days <= 7 ? 1 : days <= 30 ? 7 : 21;

  const Chart = metric.bars ? BarChart : LineChart;

  return (
    <Card className="gap-2 pb-3" data-testid={`chart-${metric.key}`}>
      <CardHeader className="items-baseline">
        <CardTitle className="text-sm font-medium text-muted-foreground">{metric.label}</CardTitle>
        <div className="text-right">
          <div className="text-lg font-semibold tabular-nums">{avg != null ? metric.format(avg) : "–"}</div>
          <div className="text-[11px] text-muted-foreground">Ø {days} Tage</div>
        </div>
      </CardHeader>
      <CardContent className="h-40 px-2">
        <ResponsiveContainer width="100%" height="100%">
          <Chart data={data} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis
              dataKey="date"
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
              interval={0}
              tickFormatter={(d: string, i: number) =>
                (range.length - 1 - i) % tickEvery === 0 ? fmtDay(d, days <= 7 ? "EEEEEE" : "d.M.") : ""
              }
              minTickGap={0}
            />
            <YAxis
              width={40}
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
              domain={
                metric.bars
                  ? [0, "auto"]
                  : metric.key === "energy"
                    ? [1, 5]
                    : [Math.floor((min - pad) * 10) / 10, Math.ceil((max + pad) * 10) / 10]
              }
              tickCount={4}
              allowDecimals={!!metric.decimals}
              tickFormatter={(v: number) =>
                metric.key === "steps" && v >= 1000
                  ? `${Math.round(v / 1000)}k`
                  : String(Number(v.toFixed(metric.decimals ?? 0))).replace(".", ",")
              }
            />
            <Tooltip
              cursor={{ stroke: "var(--border)", fill: "var(--muted)" }}
              content={({ active, payload }) => {
                const p = payload?.[0]?.payload as { date: string; raw?: number } | undefined;
                if (!active || !p) return null;
                return (
                  <div className="rounded-lg border bg-popover px-2.5 py-1.5 text-xs shadow-md">
                    <div className="text-muted-foreground">{fmtDay(p.date, "EEE, d. MMM")}</div>
                    <div className="font-semibold">{p.raw != null ? metric.format(p.raw) : "kein Eintrag"}</div>
                  </div>
                );
              }}
            />
            {metric.bars ? (
              <Bar dataKey="value" fill={metric.color} radius={[3, 3, 0, 0]} maxBarSize={18} isAnimationActive={false} />
            ) : (
              <Line
                type="monotone"
                dataKey="value"
                stroke={metric.color}
                strokeWidth={2}
                dot={days <= 7 ? { r: 3, fill: metric.color, strokeWidth: 0 } : false}
                activeDot={{ r: 4 }}
                connectNulls
                isAnimationActive={false}
              />
            )}
          </Chart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}
