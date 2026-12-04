'use client';

// ============================================================
// /rainfall/analysis — Rainfall Analysis Page
// WaterHarvest Planner · Next.js 16 App Router · React 19
// ============================================================

import { useEffect, useState, useMemo, useCallback } from 'react';
import Link from 'next/link';
import {
  CloudRain,
  DropletIcon,
  CalendarDays,
  TrendingUp,
  TrendingDown,
  ArrowUpDown,
  Search,
} from 'lucide-react';

// Common components
import PageHeader from '@/components/common/PageHeader';
import StatCard from '@/components/common/StatCard';
import EmptyState from '@/components/common/EmptyState';
import ErrorState from '@/components/common/ErrorState';
import LoadingState from '@/components/common/LoadingState';
import DataSourceBadge from '@/components/common/DataSourceBadge';
import DatasetSelector from '@/components/common/DatasetSelector';
import LimitationNotice from '@/components/common/LimitationNotice';

// Charts
import { RainfallBarChart, RainfallVsNormalChart } from '@/components/charts';

// UI
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableCaption,
} from '@/components/ui/table';

// Hook + API
import { useDatasets } from '@/lib/hooks/useDatasets';
import { apiGet } from '@/lib/api/client';

// Format helpers
import { formatMm, formatNumber, formatPct, formatDate } from '@/lib/format';

// Types
import type { RainfallRecord, RainfallAggregate } from '@/lib/types';

// ----------------------------------------------------------------
// API response shape for the summary endpoint
// ----------------------------------------------------------------
interface SummaryResponse {
  aggregate: RainfallAggregate;
  startDate: string;
  endDate: string;
  recordCount: number;
}

// ----------------------------------------------------------------
// Sort direction helper
// ----------------------------------------------------------------
type SortDir = 'asc' | 'desc';

// ----------------------------------------------------------------
// Utility: format deviation with sign
// ----------------------------------------------------------------
function formatDeviation(actual: number, normal: number | null): string {
  if (normal === null) return '—';
  const diff = actual - normal;
  const sign = diff >= 0 ? '+' : '';
  return `${sign}${diff.toLocaleString('en-IN', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })} mm`;
}

function formatDeviationPct(actual: number, normal: number | null): string {
  if (normal === null || normal === 0) return '';
  const pct = ((actual - normal) / normal) * 100;
  const sign = pct >= 0 ? '+' : '';
  return `${sign}${formatPct(pct)}`;
}

// ----------------------------------------------------------------
// Main page component
// ----------------------------------------------------------------
export default function RainfallAnalysisPage() {
  const { datasets, activeId, activeDataset, setActiveId, loading: datasetsLoading, error: datasetsError, refresh } = useDatasets();

  // Per-dataset data state
  const [records, setRecords] = useState<RainfallRecord[]>([]);
  const [summary, setSummary] = useState<SummaryResponse | null>(null);
  const [dataLoading, setDataLoading] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);

  // Records table state
  const [search, setSearch] = useState('');
  const [sortDir, setSortDir] = useState<SortDir>('asc');

  // Fetch records + summary in parallel whenever activeId changes
  const fetchData = useCallback(async (id: string) => {
    setDataLoading(true);
    setDataError(null);
    setRecords([]);
    setSummary(null);
    try {
      const [recs, summ] = await Promise.all([
        apiGet<RainfallRecord[]>(`/api/rainfall/records?datasetId=${id}`),
        apiGet<SummaryResponse>(`/api/rainfall/summary?datasetId=${id}`),
      ]);
      setRecords(Array.isArray(recs) ? recs : []);
      setSummary(summ ?? null);
    } catch (e) {
      setDataError(e instanceof Error ? e.message : 'Failed to load dataset data');
    } finally {
      setDataLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!activeId) return;
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      setSearch('');
      setSortDir('asc');
      void fetchData(activeId);
    });
    return () => {
      active = false;
    };
  }, [activeId, fetchData]);

  // ---- Chart data mappings ----------------------------------------
  const barChartData = useMemo(
    () =>
      records.map((r) => ({
        date: r.date,
        rainfallMm: r.dailyRainfallMm,
      })),
    [records]
  );

  const vsNormalChartData = useMemo(
    () =>
      records.map((r) => ({
        date: r.date,
        rainfallMm: r.dailyRainfallMm,
        normalMm: r.dailyNormalMm,
      })),
    [records]
  );

  // ---- Filtered + sorted records for the table --------------------
  const filteredRecords = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = q
      ? records.filter((r) => r.date.toLowerCase().includes(q))
      : records;

    return [...filtered].sort((a, b) => {
      const cmp = a.date.localeCompare(b.date);
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [records, search, sortDir]);

  const toggleSort = useCallback(() => {
    setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
  }, []);

  // ---- DataSource badge date range --------------------------------
  const dateRange =
    activeDataset
      ? `${formatDate(activeDataset.startDate)} – ${formatDate(activeDataset.endDate)}`
      : undefined;

  // ----------------------------------------------------------------
  // Header actions (always rendered — DatasetSelector + badge)
  // ----------------------------------------------------------------
  const headerActions = (
    <div className="flex flex-wrap items-center gap-2">
      <DatasetSelector
        datasets={datasets}
        value={activeId}
        onChange={setActiveId}
        label="Dataset"
      />
      {activeDataset && (
        <DataSourceBadge
          source={activeDataset.source}
          verificationStatus={activeDataset.verificationStatus}
          dateRange={dateRange}
        />
      )}
    </div>
  );

  // ----------------------------------------------------------------
  // Loading / error / empty states for dataset list
  // ----------------------------------------------------------------
  if (datasetsLoading) {
    return (
      <div>
        <PageHeader
          title="Rainfall Analysis"
          description="Explore recorded rainfall, compare against normal, and review daily observations."
          actions={headerActions}
        />
        <LoadingState label="Loading datasets…" rows={4} />
      </div>
    );
  }

  if (datasetsError) {
    return (
      <div>
        <PageHeader
          title="Rainfall Analysis"
          description="Explore recorded rainfall, compare against normal, and review daily observations."
        />
        <ErrorState
          title="Could not load datasets"
          message={datasetsError}
          onRetry={refresh}
        />
      </div>
    );
  }

  if (datasets.length === 0) {
    return (
      <div>
        <PageHeader
          title="Rainfall Analysis"
          description="Explore recorded rainfall, compare against normal, and review daily observations."
        />
        <EmptyState
          icon={<CloudRain className="size-12" />}
          title="No rainfall data yet"
          description="Upload a rainfall CSV to start analysing your dataset."
          action={
            <Button render={<Link href="/rainfall/upload" />}>
              Upload rainfall data
            </Button>
          }
        />
      </div>
    );
  }

  // ----------------------------------------------------------------
  // Main content — a dataset is available
  // ----------------------------------------------------------------
  const agg = summary?.aggregate ?? null;

  // Deviation stat (only when totalNormalMm is not null)
  const hasNormal = agg !== null && agg.totalNormalMm !== null;
  const deviationMm =
    hasNormal && agg ? agg.totalRainfallMm - (agg.totalNormalMm as number) : null;
  const deviationPositive = deviationMm !== null ? deviationMm >= 0 : undefined;

  return (
    <div className="space-y-7">
      {/* ---- Page header ----------------------------------------- */}
      <PageHeader
        title="Rainfall Analysis"
        description="Explore recorded rainfall, compare against normal, and review daily observations."
        actions={headerActions}
      />

      {/* ---- Dataset data loading/error states ------------------- */}
      {dataLoading && <LoadingState label="Loading rainfall data…" rows={5} />}

      {!dataLoading && dataError && (
        <ErrorState
          title="Could not load rainfall data"
          message={dataError}
          onRetry={activeId ? () => fetchData(activeId) : undefined}
        />
      )}

      {/* ---- Main data panels (only once data is loaded) --------- */}
      {!dataLoading && !dataError && agg && (
        <>
          {/* ---- KPI StatCards ----------------------------------- */}
          <section aria-label="Key statistics">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Total rainfall */}
              <StatCard
                title="Total Rainfall"
                value={formatMm(agg.totalRainfallMm)}
                icon={<CloudRain className="size-4" />}
                hint="Cumulative rainfall for the available period only"
                tone="blue"
              />

              {/* Mean daily */}
              <StatCard
                title="Mean Daily"
                value={formatMm(agg.meanDailyMm)}
                icon={<DropletIcon className="size-4" />}
                hint="Average daily rainfall across all recorded days"
                tone="teal"
              />

              {/* Max daily */}
              <StatCard
                title="Max Daily"
                value={formatMm(agg.maxDailyMm)}
                icon={<TrendingUp className="size-4" />}
                hint="Highest single-day rainfall in the dataset"
                tone="emerald"
              />

              {/* Rainy days */}
              <StatCard
                title="Rainy Days"
                value={formatNumber(agg.rainyDays)}
                unit={`of ${formatNumber(agg.dayCount)} days`}
                icon={<CalendarDays className="size-4" />}
                hint="Days where rainfall > 0 mm"
                tone="violet"
              />

              {/* Day count / coverage */}
              <StatCard
                title="Days Covered"
                value={formatNumber(agg.dayCount)}
                unit="days"
                icon={<CalendarDays className="size-4" />}
                hint={
                  summary
                    ? `${formatDate(summary.startDate)} – ${formatDate(summary.endDate)}`
                    : 'Period covered by this dataset'
                }
                tone="amber"
              />

              {/* Total normal — only when available */}
              {hasNormal && agg.totalNormalMm !== null && (
                <StatCard
                  title="Total Normal"
                  value={formatMm(agg.totalNormalMm)}
                  icon={<DropletIcon className="size-4" />}
                  hint="Climatological normal total for the same period"
                  tone="blue"
                />
              )}

              {/* Deviation vs normal — only when available */}
              {hasNormal && deviationMm !== null && agg.totalNormalMm !== null && (
                <StatCard
                  title="Deviation vs Normal"
                  value={formatDeviation(agg.totalRainfallMm, agg.totalNormalMm)}
                  icon={
                    deviationPositive ? (
                      <TrendingUp className="size-4" />
                    ) : (
                      <TrendingDown className="size-4" />
                    )
                  }
                  trend={{
                    value: formatDeviationPct(agg.totalRainfallMm, agg.totalNormalMm),
                    positive: deviationPositive,
                  }}
                  hint="Actual minus normal for the recorded period"
                  tone={deviationPositive ? 'emerald' : 'rose'}
                />
              )}
            </div>
          </section>

          {/* ---- Charts ------------------------------------------ */}
          <section aria-label="Rainfall charts" className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <RainfallBarChart
              data={barChartData}
              title="Daily Rainfall"
              height={300}
            />
            <RainfallVsNormalChart
              data={vsNormalChartData}
              title="Actual vs Normal Rainfall"
              height={300}
            />
          </section>

          {/* ---- Monthly aggregation table ----------------------- */}
          <section aria-label="Monthly summary">
            <Card>
              <CardHeader>
                <CardTitle>Monthly Summary</CardTitle>
              </CardHeader>
              <CardContent>
                {agg.byMonth.length === 0 ? (
                  <p className="text-sm text-muted-foreground py-4">
                    No monthly data available.
                  </p>
                ) : (
                  <>
                    <p className="text-xs text-muted-foreground mb-3">
                      Showing totals for each calendar month within the dataset period.
                      Single-month datasets will show one row — this is expected.
                    </p>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Month</TableHead>
                          <TableHead className="text-right">Total Rainfall</TableHead>
                          <TableHead className="text-right">Days</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {agg.byMonth.map((row) => (
                          <TableRow key={row.month}>
                            <TableCell className="font-medium">{row.month}</TableCell>
                            <TableCell className="text-right tabular-nums">
                              {formatMm(row.totalMm)}
                            </TableCell>
                            <TableCell className="text-right tabular-nums">
                              {formatNumber(row.dayCount)}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                      {agg.byMonth.length === 1 && (
                        <TableCaption>
                          This dataset covers a single month. Monthly breakdown shows one row.
                        </TableCaption>
                      )}
                    </Table>
                  </>
                )}
              </CardContent>
            </Card>
          </section>

          {/* ---- Daily records table ----------------------------- */}
          <section aria-label="Daily records">
            <Card>
              <CardHeader>
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <CardTitle>Daily Records</CardTitle>
                  <div className="flex items-center gap-2">
                    <div className="relative w-56">
                      <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        type="search"
                        placeholder="Filter by date…"
                        className="pl-8"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        aria-label="Filter records by date"
                      />
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={toggleSort}
                      aria-label={`Sort by date ${sortDir === 'asc' ? 'descending' : 'ascending'}`}
                    >
                      <ArrowUpDown className="size-4" />
                      {sortDir === 'asc' ? 'Oldest first' : 'Newest first'}
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {filteredRecords.length === 0 ? (
                  <p className="text-sm text-muted-foreground py-6 text-center">
                    {search ? `No records match "${search}".` : 'No daily records available.'}
                  </p>
                ) : (
                  <div className="max-h-[480px] overflow-y-auto rounded-lg border border-border">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Date</TableHead>
                          <TableHead className="text-right">Rainfall (mm)</TableHead>
                          <TableHead className="text-right">Normal (mm)</TableHead>
                          <TableHead className="text-right">Deviation</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredRecords.map((r) => {
                          const dev =
                            r.dailyNormalMm !== null
                              ? r.dailyRainfallMm - r.dailyNormalMm
                              : null;
                          const devPositive = dev !== null ? dev >= 0 : null;

                          return (
                            <TableRow key={r.date}>
                              <TableCell className="font-medium">
                                {formatDate(r.date)}
                              </TableCell>
                              <TableCell className="text-right tabular-nums">
                                {formatMm(r.dailyRainfallMm)}
                              </TableCell>
                              <TableCell className="text-right tabular-nums text-muted-foreground">
                                {r.dailyNormalMm !== null
                                  ? formatMm(r.dailyNormalMm)
                                  : '—'}
                              </TableCell>
                              <TableCell
                                className={[
                                  'text-right tabular-nums font-medium',
                                  devPositive === true
                                    ? 'text-accent'
                                    : devPositive === false
                                    ? 'text-destructive'
                                    : 'text-muted-foreground',
                                ].join(' ')}
                              >
                                {dev !== null
                                  ? `${dev >= 0 ? '+' : ''}${dev.toLocaleString('en-IN', {
                                      minimumFractionDigits: 1,
                                      maximumFractionDigits: 1,
                                    })} mm`
                                  : '—'}
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                      <TableCaption>
                        Showing {filteredRecords.length} of {records.length} records.
                        Normal values shown as &apos;—&apos; where not available in the dataset.
                      </TableCaption>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </section>

          {/* ---- Limitation notice ------------------------------- */}
          <LimitationNotice>
            <strong>Available period only.</strong> All figures reflect the uploaded
            dataset ({summary ? `${formatDate(summary.startDate)} – ${formatDate(summary.endDate)}` : 'recorded period'}) and must
            not be extrapolated to annual totals or other periods. Where the
            climatological normal is unavailable, &apos;—&apos; is shown and no value is
            assumed. Figures are planning estimates, not certified engineering data.
          </LimitationNotice>
        </>
      )}

      {/* ---- No dataset selected (datasets exist but none active) */}
      {!dataLoading && !dataError && !agg && activeId === null && datasets.length > 0 && (
        <EmptyState
          icon={<CloudRain className="size-12" />}
          title="Select a dataset"
          description="Choose a rainfall dataset above to view analysis."
        />
      )}
    </div>
  );
}
