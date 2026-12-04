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
import { format, parseISO } from "date-fns";
import { cn } from "@/lib/utils";

export interface DemandVsSupplyChartData {
  date: string;
  demand: number;
  supplied: number;
}

export interface DemandVsSupplyChartProps {
  data: DemandVsSupplyChartData[];
  title?: string;
  height?: number;
  className?: string;
}

export default function DemandVsSupplyChart({
  data,
  title = "Demand vs Supply",
  height = 300,
  className,
}: DemandVsSupplyChartProps) {
  if (!data || data.length === 0) {
    return (
      <div className={cn("flex items-center justify-center rounded-lg border border-border bg-card text-muted-foreground text-sm", className)} style={{ height }}>
        No demand/supply data available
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
            dataKey="demand"
            fill="var(--chart-4)"
            radius={[2, 2, 0, 0]}
            name="Demand (L)"
          />
          <Bar
            dataKey="supplied"
            fill="var(--chart-3)"
            radius={[2, 2, 0, 0]}
            name="Supplied (L)"
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
