"use client";

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { format, parseISO } from "date-fns";
import { cn } from "@/lib/utils";

export interface HarvestLineChartData {
  date: string;
  litres: number;
}

export interface HarvestLineChartProps {
  data: HarvestLineChartData[];
  title?: string;
  height?: number;
  className?: string;
}

export default function HarvestLineChart({
  data,
  title = "Daily Harvested Water",
  height = 300,
  className,
}: HarvestLineChartProps) {
  if (!data || data.length === 0) {
    return (
      <div className={cn("flex items-center justify-center rounded-lg border border-border bg-card text-muted-foreground text-sm", className)} style={{ height }}>
        No harvest data available
      </div>
    );
  }

  return (
    <div className={cn("rounded-lg border border-border bg-card p-4", className)}>
      {title && (
        <p className="text-sm font-medium text-foreground mb-3">{title}</p>
      )}
      <ResponsiveContainer width="100%" height={height}>
        <LineChart data={data} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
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
            unit=" L"
          />
          <Tooltip
            contentStyle={{
              background: "var(--popover)",
              border: "1px solid var(--border)",
              borderRadius: "var(--radius)",
              fontSize: 12,
              color: "var(--popover-foreground)",
            }}
            formatter={(v) => [`${Number(v ?? 0).toLocaleString()} L`, "Harvested"]}
            labelFormatter={(label) => {
              try {
                return format(parseISO(String(label)), "dd MMM yyyy");
              } catch {
                return String(label ?? "");
              }
            }}
          />
          <Line
            type="monotone"
            dataKey="litres"
            stroke="var(--chart-2)"
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 4, fill: "var(--chart-2)" }}
            name="Harvested (L)"
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
