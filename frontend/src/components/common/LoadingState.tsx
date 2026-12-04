import React from "react";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";

export interface LoadingStateProps {
  label?: string;
  rows?: number;
  className?: string;
}

export default function LoadingState({
  label = "Loading...",
  rows = 4,
  className,
}: LoadingStateProps) {
  return (
    <div className={cn("py-6 px-2 space-y-3", className)} aria-label={label}>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-3">
          <Skeleton
            className="h-10 w-10 rounded-lg flex-shrink-0"
            style={{ opacity: 1 - i * 0.15 }}
          />
          <div className="flex-1 space-y-2">
            <Skeleton
              className="h-3 rounded"
              style={{ width: `${80 - i * 8}%`, opacity: 1 - i * 0.15 }}
            />
            <Skeleton
              className="h-3 rounded"
              style={{ width: `${60 - i * 8}%`, opacity: 0.7 - i * 0.1 }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}
