import React from "react";
import { CheckCircle2, AlertCircle, Clock } from "lucide-react";
import { cn } from "@/lib/utils";
import type { VerificationStatus } from "@/lib/types";

export interface DataSourceBadgeProps {
  source?: string;
  verificationStatus?: VerificationStatus;
  dateRange?: string;
  className?: string;
}

const STATUS_CONFIG: Record<
  VerificationStatus,
  {
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    className: string;
  }
> = {
  verified: {
    label: "Verified",
    icon: CheckCircle2,
    className: "bg-accent/10 text-accent border-accent/20",
  },
  provisional: {
    label: "Provisional",
    icon: Clock,
    className: "bg-secondary/10 text-secondary-foreground border-secondary/20",
  },
  unverified: {
    label: "Unverified",
    icon: AlertCircle,
    className: "bg-chart-4/10 text-chart-4 border-chart-4/20",
  },
};

export default function DataSourceBadge({
  source,
  verificationStatus = "unverified",
  dateRange,
  className,
}: DataSourceBadgeProps) {
  const config = STATUS_CONFIG[verificationStatus];
  const Icon = config.icon;

  return (
    <div
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium",
        config.className,
        className
      )}
    >
      <Icon className="size-3 flex-shrink-0" />
      {source && <span>{source}</span>}
      <span>{config.label}</span>
      {dateRange && (
        <>
          <span className="opacity-50">·</span>
          <span>{dateRange}</span>
        </>
      )}
    </div>
  );
}
