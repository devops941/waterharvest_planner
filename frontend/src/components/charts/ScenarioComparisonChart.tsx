"use client";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import { cn } from "@/lib/utils";

export interface ScenarioComparisonChartData {
  tankCapacity: number;
  demandMetPct: number;
  totalOverflowLitres: number;
}

export interface ScenarioComparisonChartProps {
  data: ScenarioComparisonChartData[];
  title?: string;
  height?: number;
  className?: string;
}

export default function ScenarioComparisonChart({
  data,
  title = "Scenario Comparison by Tank Capacity",
  height = 300,
  className,
}: ScenarioComparisonChartProps) {
  if (!data || data.length === 0) {
    return (
      <div className={cn("flex items-center justify-center rounded-lg border border-border bg-card text-muted-foreground text-sm", className)} style={{ height }}>
        No scenario data available
      </div>
    );
  }

  // Normalise overflow to thousands of litres for readability
  const chartData = data.map((d) => ({
    ...d,
    capacityLabel: `${(d.tankCapacity / 1000).toLocaleString()}kL`,
    overflowKL: Math.round(d.totalOverflowLitres / 1000),
  }));

  return (
    <div className={cn("rounded-lg border border-border bg-card p-4", className)}>
      {title && (
        <p className="text-sm font-medium text-foreground mb-3">{title}</p>
      )}
      <ResponsiveContainer width="100%" height={height}>
        <BarChart data={chartData} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
          <XAxis
            dataKey="capacityLabel"
            tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
            tickLine={false}
            axisLine={{ stroke: "var(--border)" }}
          />
          <YAxis
            yAxisId="left"
            tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
            tickLine={false}
            axisLine={false}
            unit="%"
            domain={[0, 100]}
          />
          <YAxis
            yAxisId="right"
            orientation="right"
            tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
            tickLine={false}
            axisLine={false}
            unit=" kL"
          />
          <Tooltip
            contentStyle={{
              background: "var(--popover)",
              border: "1px solid var(--border)",
              borderRadius: "var(--radius)",
              fontSize: 12,
              color: "var(--popover-foreground)",
            }}
          />
          <Legend wrapperStyle={{ fontSize: 11 }} />
          <Bar
            yAxisId="left"
            dataKey="demandMetPct"
            fill="var(--chart-3)"
            radius={[2, 2, 0, 0]}
            name="Demand Met (%)"
          />
          <Bar
            yAxisId="right"
            dataKey="overflowKL"
            fill="var(--chart-4)"
            radius={[2, 2, 0, 0]}
            name="Overflow (kL)"
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
