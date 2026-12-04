import React from "react";
import { Info } from "lucide-react";
import { cn } from "@/lib/utils";

export interface LimitationNoticeProps {
  children?: React.ReactNode;
  className?: string;
}

const DEFAULT_MESSAGE = (
  <>
    <strong>Planning estimates only.</strong> Results are not certified
    engineering designs and should not replace professional assessment. The
    source rainfall CSV has not been independently verified against an official
    meteorological record. All efficiency coefficients and tank-sizing values are
    editable planning assumptions.
  </>
);

export default function LimitationNotice({
  children,
  className,
}: LimitationNoticeProps) {
  return (
    <div
      className={cn(
        "flex gap-2.5 rounded-lg border border-secondary/30 bg-secondary/5 px-4 py-3 text-sm text-muted-foreground",
        className
      )}
      role="note"
      aria-label="Limitation notice"
    >
      <Info className="size-4 flex-shrink-0 mt-0.5 text-secondary-foreground" />
      <p className="leading-relaxed">{children ?? DEFAULT_MESSAGE}</p>
    </div>
  );
}
