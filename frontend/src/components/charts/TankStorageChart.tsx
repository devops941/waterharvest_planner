"use client";

import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import { format, parseISO } from "date-fns";
import { cn } from "@/lib/utils";

export interface TankStorageChartData {
  date: string;
  finalStorage: number;
  overflowLitres?: number;
}

export interface TankStorageChartProps {
  data: TankStorageChartData[];
  title?: string;
  height?: number;
  className?: string;
}

export default function TankStorageChart({
  data,
  title = "Tank Storage",
  height = 300,
  className,
}: TankStorageChartProps) {
  if (!data || data.length === 0) {
    return (
      <div className={cn("flex items-center justify-center rounded-lg border border-border bg-card text-muted-foreground text-sm", className)} style={{ height }}>
        No tank storage data available
      </div>
    );
  }

  const hasOverflow = data.some((d) => (d.overflowLitres ?? 0) > 0);

  return (
    <div className={cn("rounded-lg border border-border bg-card p-4", className)}>
      {title && (
        <p className="text-sm font-medium text-foreground mb-3">{title}</p>
      )}
      <ResponsiveContainer width="100%" height={height}>
        <AreaChart data={data} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="storageGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="var(--chart-1)" stopOpacity={0.3} />
              <stop offset="95%" stopColor="var(--chart-1)" stopOpacity={0.02} />
            </linearGradient>
            <linearGradient id="overflowGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="var(--chart-4)" stopOpacity={0.3} />
              <stop offset="95%" stopColor="var(--chart-4)" stopOpacity={0.02} />
            </linearGradient>
          </defs>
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
          {hasOverflow && <Legend wrapperStyle={{ fontSize: 11 }} />}
          <Area
            type="monotone"
            dataKey="finalStorage"
            stroke="var(--chart-1)"
            strokeWidth={2}
            fill="url(#storageGradient)"
            name="Storage (L)"
          />
          {hasOverflow && (
            <Area
              type="monotone"
              dataKey="overflowLitres"
              stroke="var(--chart-4)"
              strokeWidth={2}
              fill="url(#overflowGradient)"
              name="Overflow (L)"
            />
          )}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
