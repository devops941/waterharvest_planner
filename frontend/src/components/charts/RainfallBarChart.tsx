"use client";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { format, parseISO } from "date-fns";
import { cn } from "@/lib/utils";

export interface RainfallBarChartData {
  date: string;
  rainfallMm: number;
}

export interface RainfallBarChartProps {
  data: RainfallBarChartData[];
  title?: string;
  height?: number;
  className?: string;
}

export default function RainfallBarChart({
  data,
  title = "Daily Rainfall",
  height = 300,
  className,
}: RainfallBarChartProps) {
  if (!data || data.length === 0) {
    return (
      <div className={cn("flex items-center justify-center rounded-lg border border-border bg-card text-muted-foreground text-sm", className)} style={{ height }}>
        No rainfall data available
      </div>
    );
  }

  return (
    <div className={cn("rounded-lg border border-border bg-card p-4", className)}>
      {title && (
        <p className="text-sm font-medium text-foreground mb-3">{title}</p>
      )}
      <ResponsiveContainer width="100%" height={height}>
        <BarChart data={data} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
          <XAxis
            dataKey="date"
            tickFormatter={(v: string) => {
              try {
                return format(parseISO(v), "dd MMM");
              } catch {
                return v;
              }
            }}
            tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
            tickLine={false}
            axisLine={{ stroke: "var(--border)" }}
          />
          <YAxis
            tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
            tickLine={false}
            axisLine={false}
            unit=" mm"
          />
          <Tooltip
            contentStyle={{
              background: "var(--popover)",
              border: "1px solid var(--border)",
              borderRadius: "var(--radius)",
              fontSize: 12,
              color: "var(--popover-foreground)",
            }}
            formatter={(v) => [`${v ?? 0} mm`, "Rainfall"]}
            labelFormatter={(label) => {
              try {
                return format(parseISO(String(label)), "dd MMM yyyy");
              } catch {
                return String(label ?? "");
              }
            }}
          />
          <Bar
            dataKey="rainfallMm"
            fill="var(--chart-1)"
            radius={[2, 2, 0, 0]}
            name="Rainfall (mm)"
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
