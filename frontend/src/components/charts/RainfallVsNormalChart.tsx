"use client";

import {
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import { format, parseISO } from "date-fns";
import { cn } from "@/lib/utils";

export interface RainfallVsNormalChartData {
  date: string;
  rainfallMm: number;
  normalMm: number | null;
}

export interface RainfallVsNormalChartProps {
  data: RainfallVsNormalChartData[];
  title?: string;
  height?: number;
  className?: string;
}

export default function RainfallVsNormalChart({
  data,
  title = "Actual vs Normal Rainfall",
  height = 300,
  className,
}: RainfallVsNormalChartProps) {
  if (!data || data.length === 0) {
    return (
      <div className={cn("flex items-center justify-center rounded-lg border border-border bg-card text-muted-foreground text-sm", className)} style={{ height }}>
        No comparison data available
      </div>
    );
  }

  return (
    <div className={cn("rounded-lg border border-border bg-card p-4", className)}>
      {title && (
        <p className="text-sm font-medium text-foreground mb-3">{title}</p>
      )}
      <ResponsiveContainer width="100%" height={height}>
        <ComposedChart data={data} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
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
            labelFormatter={(label) => {
              try {
                return format(parseISO(String(label)), "dd MMM yyyy");
              } catch {
                return String(label ?? "");
              }
            }}
          />
          <Legend wrapperStyle={{ fontSize: 11 }} />
          <Bar
            dataKey="rainfallMm"
            fill="var(--chart-1)"
            radius={[2, 2, 0, 0]}
            name="Actual (mm)"
          />
          <Line
            type="monotone"
            dataKey="normalMm"
            stroke="var(--chart-4)"
            strokeWidth={2}
            strokeDasharray="5 3"
            dot={false}
            connectNulls={false}
            name="Normal (mm)"
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
