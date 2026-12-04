import React from "react";
import { cn } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";
import { TrendingUp, TrendingDown } from "lucide-react";

export type StatCardTone = "blue" | "teal" | "emerald" | "amber" | "violet" | "rose";

const TONE_STYLES: Record<
  StatCardTone,
  { border: string; icon: string; ring: string }
> = {
  blue: {
    border: "border-t-2 border-t-blue-500",
    icon: "bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-xs",
    ring: "hover:ring-blue-300/70",
  },
  teal: {
    border: "border-t-2 border-t-cyan-500",
    icon: "bg-gradient-to-br from-cyan-500 to-teal-600 text-white shadow-xs",
    ring: "hover:ring-cyan-300/70",
  },
  emerald: {
    border: "border-t-2 border-t-emerald-500",
    icon: "bg-gradient-to-br from-emerald-500 to-green-600 text-white shadow-xs",
    ring: "hover:ring-emerald-300/70",
  },
  amber: {
    border: "border-t-2 border-t-amber-500",
    icon: "bg-gradient-to-br from-amber-500 to-orange-500 text-white shadow-xs",
    ring: "hover:ring-amber-300/70",
  },
  violet: {
    border: "border-t-2 border-t-violet-500",
    icon: "bg-gradient-to-br from-violet-500 to-purple-600 text-white shadow-xs",
    ring: "hover:ring-violet-300/70",
  },
  rose: {
    border: "border-t-2 border-t-rose-500",
    icon: "bg-gradient-to-br from-rose-500 to-pink-600 text-white shadow-xs",
    ring: "hover:ring-rose-300/70",
  },
};

export interface StatCardProps {
  title: string;
  value: string | number;
  unit?: string;
  icon?: React.ReactNode;
  hint?: string;
  trend?: { value: string; positive?: boolean };
  tone?: StatCardTone;
  className?: string;
}

export default function StatCard({
  title,
  value,
  unit,
  icon,
  hint,
  trend,
  tone = "blue",
  className,
}: StatCardProps) {
  const styles = TONE_STYLES[tone];

  return (
    <Card
      className={cn(
        "relative transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md",
        styles.border,
        styles.ring,
        className
      )}
    >
      <CardContent>
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-2 truncate">
              {title}
            </p>
            <div className="flex items-baseline gap-1.5 flex-wrap">
              <span className="text-2xl font-bold text-foreground leading-none tabular-nums tracking-tight">
                {value}
              </span>
              {unit && (
                <span className="text-xs font-medium text-muted-foreground">
                  {unit}
                </span>
              )}
            </div>
            {hint && (
              <p className="text-xs text-muted-foreground mt-2 leading-relaxed line-clamp-2">
                {hint}
              </p>
            )}
            {trend && (
              <div
                className={cn(
                  "flex items-center gap-1 mt-2.5 text-xs font-medium",
                  trend.positive ? "text-emerald-600" : "text-rose-600"
                )}
              >
                {trend.positive ? (
                  <TrendingUp className="size-3.5 shrink-0" />
                ) : (
                  <TrendingDown className="size-3.5 shrink-0" />
                )}
                <span>{trend.value}</span>
              </div>
            )}
          </div>
          {icon && (
            <div
              className={cn(
                "flex-shrink-0 p-2.5 rounded-xl transition-transform duration-200 group-hover/card:scale-105",
                styles.icon
              )}
            >
              {icon}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
