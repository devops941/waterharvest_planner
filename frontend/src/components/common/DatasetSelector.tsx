'use client';

import { Database } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { DatasetDto } from '@/lib/hooks/useDatasets';
import { formatDate } from '@/lib/format';

export interface DatasetSelectorProps {
  datasets: DatasetDto[];
  value: string | null;
  onChange: (id: string) => void;
  className?: string;
  label?: string;
}

export function DatasetSelector({
  datasets,
  value,
  onChange,
  className,
  label,
}: DatasetSelectorProps) {
  if (datasets.length === 0) {
    return (
      <div className={cn('text-sm text-muted-foreground', className)}>
        No datasets available — upload rainfall data first.
      </div>
    );
  }

  return (
    <div className={cn('flex items-center gap-2', className)}>
      {label ? (
        <span className="text-sm font-medium text-muted-foreground">{label}</span>
      ) : null}
      <div className="relative">
        <Database className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <select
          value={value ?? ''}
          onChange={(e) => onChange(e.target.value)}
          className="h-9 w-full min-w-[16rem] rounded-lg border border-input bg-card py-1 pr-8 pl-8 text-sm outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          aria-label={label ?? 'Select rainfall dataset'}
        >
          {datasets.map((d) => (
            <option key={d._id} value={d._id}>
              {d.district} · {formatDate(d.startDate)}–{formatDate(d.endDate)} ·{' '}
              {d.recordCount} days
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

export default DatasetSelector;
