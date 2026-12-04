'use client';

import React, { useState, useCallback } from 'react';
import Link from 'next/link';
import {
  Calculator,
  Droplets,
  CloudRain,
  Calendar,
  TrendingDown,
  Zap,
  BookOpen,
  AlertTriangle,
  Upload,
  RefreshCw,
  FlaskConical,
} from 'lucide-react';
import { toast } from 'sonner';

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
import HarvestLineChart from '@/components/charts/HarvestLineChart';
import RainfallBarChart from '@/components/charts/RainfallBarChart';

// UI primitives
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Separator } from '@/components/ui/separator';

// Hooks and utilities
import { useDatasets } from '@/lib/hooks/useDatasets';
import { apiGet, apiPost } from '@/lib/api/client';
import {
  formatMm,
  formatNumber,
  formatDate,
  formatPct,
} from '@/lib/format';
import { DEFAULT_EFFICIENCY_BY_MATERIAL, ROOF_MATERIALS } from '@/lib/constants';
import type { DailyHarvest, MonthlyHarvest, RoofMaterial } from '@/lib/types';

// ----------------------------------------------------------------
// Local types
// ----------------------------------------------------------------

interface CalculateResponse {
  daily: DailyHarvest[];
  monthly?: MonthlyHarvest[];
  totalLitres: number;
  efficiencyLossLitres: number;
  totalRainfallMm: number;
  dayCount: number;
  isFullYear?: boolean;
  annualLitres?: number | null;
}

interface SiteProfile {
  buildingName?: string;
  roofArea?: number;
  roofMaterial?: RoofMaterial;
  efficiency?: number;
  initialStorage?: number;
}

// ----------------------------------------------------------------
// Validation helpers
// ----------------------------------------------------------------

function validateInputs(
  roofArea: string,
  efficiency: string,
): { roofAreaErr: string | null; efficiencyErr: string | null } {
  const area = parseFloat(roofArea);
  const eff = parseFloat(efficiency);

  const roofAreaErr =
    roofArea.trim() === ''
      ? 'Roof area is required.'
      : isNaN(area) || area <= 0
      ? 'Roof area must be a positive number.'
      : null;

  const efficiencyErr =
    efficiency.trim() === ''
      ? 'Efficiency is required.'
      : isNaN(eff) || eff < 0 || eff > 1
      ? 'Efficiency must be between 0 and 1.'
      : null;

  return { roofAreaErr, efficiencyErr };
}

// ----------------------------------------------------------------
// Sub-components
// ----------------------------------------------------------------

function TheoreticaVsUsableCallout() {
  return (
    <div
      className="rounded-xl border-2 border-primary/30 bg-primary/5 p-5"
      role="note"
      aria-label="Theoretical collection vs usable stored water"
    >
      <div className="flex gap-3">
        <AlertTriangle className="size-5 flex-shrink-0 text-primary mt-0.5" />
        <div className="space-y-2">
          <h3 className="font-semibold text-foreground text-sm">
            Theoretical Collection vs. Usable Stored Water — Important Distinction
          </h3>
          <p className="text-sm text-muted-foreground leading-relaxed">
            <strong className="text-foreground">These results show theoretical collection potential:</strong>{' '}
            the maximum volume that could run off your roof given the rainfall data and your
            efficiency factor. This assumes the water reaches a collection system with no overflow
            or sizing limit.
          </p>
          <p className="text-sm text-muted-foreground leading-relaxed">
            <strong className="text-foreground">Usable stored water is a different question.</strong>{' '}
            In practice, your tank capacity limits how much can actually be stored — excess rainfall
            overflows once the tank is full, and drawdown from daily demand reduces what remains for
            future days. A roof that could theoretically capture 50,000 L may only deliver 20,000 L
            of usable supply if the tank is small or demand is high.
          </p>
          <p className="text-sm text-muted-foreground">
            To model usable stored water with tank sizing and daily demand, use the{' '}
            <Link
              href="/tank-simulator"
              className="text-primary underline underline-offset-4 hover:text-primary/80 font-medium"
            >
              Tank Simulator
            </Link>
            .
          </p>
        </div>
      </div>
    </div>
  );
}

function FormulaExplanationCard() {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <BookOpen className="size-4 text-primary" />
          <CardTitle>Formula Explanation</CardTitle>
        </div>
        <CardDescription>
          How daily harvested water is calculated from rainfall data
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Core formula */}
        <div className="rounded-lg bg-muted/50 p-4 font-mono text-sm">
          <p className="font-medium text-foreground mb-1">Core Formula:</p>
          <p className="text-muted-foreground">
            Harvested Water (litres) = Roof Area (m²) × Daily Rainfall (mm) × Collection
            Efficiency
          </p>
        </div>

        {/* Worked example */}
        <div className="rounded-lg border border-primary/20 bg-primary/5 p-4">
          <p className="text-xs font-semibold text-primary uppercase tracking-wide mb-2">
            Worked Example
          </p>
          <p className="font-mono text-sm text-foreground">
            150 m² × 34.5 mm × 0.80 = <strong>4,140 litres</strong>
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            A 150 m² roof with 80% efficiency during a 34.5 mm rainfall event.
          </p>
        </div>

        {/* Aggregation explanation */}
        <div className="space-y-2 text-sm text-muted-foreground leading-relaxed">
          <p>
            <strong className="text-foreground">Monthly totals</strong> are the sum of all
            daily harvested values within that calendar month.
          </p>
          <p>
            <strong className="text-foreground">Annual totals</strong> require a full
            calendar year of data (Jan–Dec) to be meaningful. The current dataset covers{' '}
            <strong className="text-foreground">November 2026 only</strong> — annual figures
            are therefore not shown, as they would be misleading extrapolations from a
            single month of observations.
          </p>
        </div>

        {/* Note on 1 mm = 1 L/m² */}
        <Separator />
        <p className="text-xs text-muted-foreground">
          <strong>Physical basis:</strong> 1 mm of rainfall over 1 m² of roof equals exactly
          1 litre of potential run-off. The collection efficiency (0–1) accounts for
          evaporation, splashing, first-flush loss, and pipe/gutter losses specific to your
          roof material and installation.
        </p>
      </CardContent>
    </Card>
  );
}

// ----------------------------------------------------------------
// Main page
// ----------------------------------------------------------------

export default function CalculatorPage() {
  const { datasets, activeId, activeDataset, setActiveId, loading: datasetsLoading, error: datasetsError } =
    useDatasets();

  // Form state
  const [roofArea, setRoofArea] = useState<string>('');
  const [efficiency, setEfficiency] = useState<string>('0.80');
  const [selectedMaterial, setSelectedMaterial] = useState<RoofMaterial | ''>('');
  const [roofAreaErr, setRoofAreaErr] = useState<string | null>(null);
  const [efficiencyErr, setEfficiencyErr] = useState<string | null>(null);

  // Profile load state
  const [profileLoading, setProfileLoading] = useState(false);

  // Calculation state
  const [calculating, setCalculating] = useState(false);
  const [calcError, setCalcError] = useState<string | null>(null);
  const [results, setResults] = useState<CalculateResponse | null>(null);

  // Clear results when dataset changes
  const handleDatasetChange = useCallback(
    (id: string) => {
      setActiveId(id);
      setResults(null);
      setCalcError(null);
    },
    [setActiveId],
  );

  // ----------------------------------------------------------------
  // Load from saved site profile
  // ----------------------------------------------------------------
  const loadFromProfile = useCallback(async () => {
    if (typeof window === 'undefined') return;
    let siteId: string | null = null;
    try {
      siteId = window.localStorage.getItem('whp.activeSiteId');
    } catch {
      /* storage unavailable */
    }

    setProfileLoading(true);
    try {
      let profile: SiteProfile | null = null;
      if (siteId) {
        profile = await apiGet<SiteProfile>(`/api/site-profiles/${siteId}`).catch(() => null);
      }
      if (!profile) {
        const list = await apiGet<SiteProfile[]>('/api/site-profiles');
        profile = Array.isArray(list) && list.length > 0 ? list[0] : null;
      }
      if (!profile) {
        toast.info('No saved site profile found. Create one on the Site & Roof Profile page.');
        return;
      }
      if (profile.roofArea != null) setRoofArea(String(profile.roofArea));
      if (profile.efficiency != null) setEfficiency(String(profile.efficiency));
      if (profile.roofMaterial && ROOF_MATERIALS.includes(profile.roofMaterial)) {
        setSelectedMaterial(profile.roofMaterial);
      }
      toast.success(
        profile.buildingName
          ? `Prefilled from "${profile.buildingName}".`
          : 'Prefilled from saved site profile.',
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not load site profile.');
    } finally {
      setProfileLoading(false);
    }
  }, []);

  // ----------------------------------------------------------------
  // Roof material quick-pick
  // ----------------------------------------------------------------
  const handleMaterialSelect = (material: RoofMaterial) => {
    setSelectedMaterial(material);
    setEfficiency(String(DEFAULT_EFFICIENCY_BY_MATERIAL[material]));
    setEfficiencyErr(null);
  };

  // ----------------------------------------------------------------
  // Calculate
  // ----------------------------------------------------------------
  const handleCalculate = useCallback(async () => {
    const { roofAreaErr: aErr, efficiencyErr: eErr } = validateInputs(roofArea, efficiency);
    setRoofAreaErr(aErr);
    setEfficiencyErr(eErr);
    if (aErr || eErr) return;
    if (!activeId) {
      toast.error('Please select a rainfall dataset first.');
      return;
    }

    setCalculating(true);
    setCalcError(null);
    setResults(null);

    try {
      const data = await apiPost<CalculateResponse>('/api/calculate/harvest', {
        roofArea: parseFloat(roofArea),
        efficiency: parseFloat(efficiency),
        datasetId: activeId,
      });
      setResults(data);
      toast.success('Calculation complete.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Calculation failed.';
      setCalcError(msg);
      toast.error(msg);
    } finally {
      setCalculating(false);
    }
  }, [roofArea, efficiency, activeId]);

  // ----------------------------------------------------------------
  // Render: loading datasets
  // ----------------------------------------------------------------
  if (datasetsLoading) {
    return (
      <div>
        <PageHeader
          title="Rainwater Harvesting Calculator"
          description="Estimate theoretical roof catchment from your rainfall data."
        />
        <LoadingState label="Loading rainfall datasets..." rows={4} />
      </div>
    );
  }

  // ----------------------------------------------------------------
  // Render: dataset error
  // ----------------------------------------------------------------
  if (datasetsError) {
    return (
      <div>
        <PageHeader
          title="Rainwater Harvesting Calculator"
          description="Estimate theoretical roof catchment from your rainfall data."
        />
        <ErrorState
          title="Could not load datasets"
          message={datasetsError}
        />
      </div>
    );
  }

  // ----------------------------------------------------------------
  // Render: no datasets
  // ----------------------------------------------------------------
  if (datasets.length === 0) {
    return (
      <div>
        <PageHeader
          title="Rainwater Harvesting Calculator"
          description="Estimate theoretical roof catchment from your rainfall data."
        />
        <EmptyState
          icon={<CloudRain className="size-10" />}
          title="No rainfall datasets found"
          description="Upload a rainfall CSV to get started. The calculator needs at least one dataset to run."
          action={
            <Button render={<Link href="/rainfall/upload" />}>
              <Upload className="size-4" />
              Upload Rainfall Data
            </Button>
          }
        />
      </div>
    );
  }

  // ----------------------------------------------------------------
  // Derived display values for results
  // ----------------------------------------------------------------
  const avgDaily =
    results && results.dayCount > 0
      ? results.totalLitres / results.dayCount
      : null;

  const theoreticalAt100 =
    results ? results.totalLitres + results.efficiencyLossLitres : null;

  // ----------------------------------------------------------------
  // Header actions
  // ----------------------------------------------------------------
  const headerActions = (
    <div className="flex flex-wrap items-center gap-2">
      <DatasetSelector
        datasets={datasets}
        value={activeId}
        onChange={handleDatasetChange}
        label="Dataset:"
      />
      {activeDataset && (
        <DataSourceBadge
          source={activeDataset.source}
          verificationStatus={activeDataset.verificationStatus}
          dateRange={`${formatDate(activeDataset.startDate)}–${formatDate(activeDataset.endDate)}`}
        />
      )}
    </div>
  );

  // ----------------------------------------------------------------
  // Main render
  // ----------------------------------------------------------------
  return (
    <div className="space-y-7">
      <PageHeader
        title="Rainwater Harvesting Calculator"
        description="Estimate theoretical roof catchment potential from your rainfall data. See the distinction between theoretical collection and usable stored water below."
        actions={headerActions}
      />

      {/* ---- Inputs card ---- */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Calculator className="size-4 text-primary" />
            <CardTitle>Roof & Efficiency Inputs</CardTitle>
          </div>
          <CardDescription>
            Enter your roof area and collection efficiency. Use a material quick-pick or
            type a custom value.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Load from profile */}
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              size="sm"
              onClick={loadFromProfile}
              disabled={profileLoading}
            >
              {profileLoading ? (
                <RefreshCw className="size-3.5 animate-spin" />
              ) : (
                <FlaskConical className="size-3.5" />
              )}
              {profileLoading ? 'Loading…' : 'Load from saved site profile'}
            </Button>
            <span className="text-xs text-muted-foreground">
              Pre-fills roof area and efficiency from your active saved site profile.
            </span>
          </div>

          <Separator />

          {/* Roof material quick-pick */}
          <div className="space-y-2">
            <Label>Roof Material (editable assumption)</Label>
            <p className="text-xs text-muted-foreground">
              Selecting a material pre-fills the efficiency below with a planning default. You
              can still edit the value directly.
            </p>
            <div className="flex flex-wrap gap-2 mt-2">
              {ROOF_MATERIALS.map((material) => (
                <button
                  key={material}
                  type="button"
                  onClick={() => handleMaterialSelect(material)}
                  className={[
                    'rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors',
                    selectedMaterial === material
                      ? 'border-primary bg-primary/10 text-primary'
                      : 'border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground',
                  ].join(' ')}
                >
                  {material}
                  <span className="ml-1.5 text-xs opacity-70">
                    ({formatPct(DEFAULT_EFFICIENCY_BY_MATERIAL[material] * 100)})
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Numeric inputs */}
          <div className="grid gap-5 sm:grid-cols-2">
            {/* Roof Area */}
            <div className="space-y-1.5">
              <Label htmlFor="roofArea">
                Roof Area (m²){' '}
                <span className="text-destructive" aria-hidden>
                  *
                </span>
              </Label>
              <Input
                id="roofArea"
                type="number"
                min={0}
                step={0.1}
                placeholder="e.g. 150"
                value={roofArea}
                onChange={(e) => {
                  setRoofArea(e.target.value);
                  setRoofAreaErr(null);
                }}
                aria-invalid={roofAreaErr != null}
                aria-describedby={roofAreaErr ? 'roofArea-error' : undefined}
              />
              {roofAreaErr && (
                <p
                  id="roofArea-error"
                  className="text-xs text-destructive"
                  role="alert"
                >
                  {roofAreaErr}
                </p>
              )}
            </div>

            {/* Collection Efficiency */}
            <div className="space-y-1.5">
              <Label htmlFor="efficiency">
                Collection Efficiency (0–1){' '}
                <span className="text-destructive" aria-hidden>
                  *
                </span>
              </Label>
              <div className="relative">
                <Input
                  id="efficiency"
                  type="number"
                  min={0}
                  max={1}
                  step={0.01}
                  placeholder="e.g. 0.80"
                  value={efficiency}
                  onChange={(e) => {
                    setEfficiency(e.target.value);
                    setEfficiencyErr(null);
                    setSelectedMaterial('');
                  }}
                  aria-invalid={efficiencyErr != null}
                  aria-describedby={efficiencyErr ? 'efficiency-error' : 'efficiency-hint'}
                />
              </div>
              {efficiencyErr ? (
                <p
                  id="efficiency-error"
                  className="text-xs text-destructive"
                  role="alert"
                >
                  {efficiencyErr}
                </p>
              ) : (
                <p id="efficiency-hint" className="text-xs text-muted-foreground">
                  {efficiency && !isNaN(parseFloat(efficiency))
                    ? `= ${formatPct(parseFloat(efficiency) * 100)} run-off`
                    : 'Enter a value between 0.00 and 1.00'}
                </p>
              )}
            </div>
          </div>

          {/* Calculate button */}
          <div className="flex items-center gap-3 pt-1">
            <Button
              onClick={handleCalculate}
              disabled={calculating || !activeId}
              size="lg"
            >
              {calculating ? (
                <RefreshCw className="size-4 animate-spin" />
              ) : (
                <Calculator className="size-4" />
              )}
              {calculating ? 'Calculating…' : 'Calculate'}
            </Button>
            {!activeId && (
              <p className="text-xs text-muted-foreground">
                Select a dataset above to enable calculation.
              </p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* ---- Calculation error ---- */}
      {calcError && (
        <ErrorState
          title="Calculation failed"
          message={calcError}
          onRetry={handleCalculate}
        />
      )}

      {/* ---- Results ---- */}
      {results && (
        <div className="space-y-6">
          {/* Theoretical vs Usable callout — REQUIRED */}
          <TheoreticaVsUsableCallout />

          {/* Stat cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <StatCard
              title="Total Theoretical Collection"
              value={formatNumber(Math.round(results.totalLitres))}
              unit="L"
              icon={<Droplets className="size-4" />}
              hint="Max volume roof could capture at given efficiency"
              tone="teal"
            />
            <StatCard
              title="Total Rainfall"
              value={formatMm(results.totalRainfallMm)}
              icon={<CloudRain className="size-4" />}
              hint="Sum of all daily rainfall across dataset period"
              tone="blue"
            />
            <StatCard
              title="Days Covered"
              value={formatNumber(results.dayCount)}
              unit="days"
              icon={<Calendar className="size-4" />}
              hint="Number of daily records in selected dataset"
              tone="violet"
            />
            <StatCard
              title="Avg Daily Collection"
              value={
                avgDaily != null
                  ? formatNumber(Math.round(avgDaily))
                  : '—'
              }
              unit="L/day"
              icon={<Droplets className="size-4" />}
              hint="Total collection ÷ days covered"
              tone="emerald"
            />
            <StatCard
              title="Efficiency Losses"
              value={formatNumber(Math.round(results.efficiencyLossLitres))}
              unit="L"
              icon={<TrendingDown className="size-4" />}
              hint="Water lost to evaporation, splashing & pipe losses"
              trend={{ value: `at ${formatPct(parseFloat(efficiency) * 100)} efficiency`, positive: false }}
              tone="amber"
            />
            <StatCard
              title="At 100% Efficiency"
              value={
                theoreticalAt100 != null
                  ? formatNumber(Math.round(theoreticalAt100))
                  : '—'
              }
              unit="L"
              icon={<Zap className="size-4" />}
              hint="Total if no run-off losses occurred (theoretical max)"
              tone="blue"
            />
          </div>

          {/* Annual vs Monthly notice */}
          {results.isFullYear && results.annualLitres != null ? (
            <div className="rounded-lg border border-accent/30 bg-accent/5 px-4 py-3 text-sm">
              <strong>Annual Collection Estimate ({results.dayCount} days):</strong>{' '}
              {formatNumber(Math.round(results.annualLitres))} L based on a full-year dataset.
            </div>
          ) : (
            <div className="rounded-lg border border-secondary/30 bg-secondary/5 px-4 py-3 text-xs text-muted-foreground">
              <strong>Data coverage notice:</strong> This dataset covers{' '}
              <strong>{results.dayCount} day(s)</strong> (partial period only). Annual
              collection totals are intentionally omitted and must not be extrapolated from
              single-month records.
            </div>
          )}

          {/* Monthly breakdown */}
          {results.monthly && results.monthly.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Monthly Collection Summary</CardTitle>
                <CardDescription>
                  Harvested volume and efficiency losses aggregated by calendar month
                </CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Month</TableHead>
                      <TableHead className="text-right">Days</TableHead>
                      <TableHead className="text-right">Rainfall (mm)</TableHead>
                      <TableHead className="text-right">Harvested (L)</TableHead>
                      <TableHead className="text-right">Efficiency Loss (L)</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {results.monthly.map((m) => (
                      <TableRow key={m.month}>
                        <TableCell className="font-medium">{m.month}</TableCell>
                        <TableCell className="text-right tabular-nums">{m.dayCount}</TableCell>
                        <TableCell className="text-right tabular-nums">
                          {m.rainfallMm.toLocaleString('en-IN', {
                            minimumFractionDigits: 1,
                            maximumFractionDigits: 1,
                          })}
                        </TableCell>
                        <TableCell className="text-right tabular-nums font-medium">
                          {Math.round(m.litres).toLocaleString('en-IN')}
                        </TableCell>
                        <TableCell className="text-right tabular-nums text-muted-foreground">
                          {Math.round(m.efficiencyLossLitres).toLocaleString('en-IN')}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}

          {/* Charts */}
          <div className="grid gap-5 lg:grid-cols-2">
            <HarvestLineChart
              data={results.daily.map((d) => ({ date: d.date, litres: d.litres }))}
              title="Daily Harvested Water (L)"
            />
            <RainfallBarChart
              data={results.daily.map((d) => ({
                date: d.date,
                rainfallMm: d.rainfallMm,
              }))}
              title="Daily Rainfall (mm)"
            />
          </div>

          {/* Daily table */}
          <Card>
            <CardHeader>
              <CardTitle>Daily Breakdown</CardTitle>
              <CardDescription>
                {results.dayCount} records · scroll to view all
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <div className="max-h-72 overflow-y-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead className="text-right">Rainfall (mm)</TableHead>
                      <TableHead className="text-right">Harvested (L)</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {results.daily.map((row) => (
                      <TableRow key={row.date}>
                        <TableCell>{formatDate(row.date)}</TableCell>
                        <TableCell className="text-right tabular-nums">
                          {row.rainfallMm.toLocaleString('en-IN', {
                            minimumFractionDigits: 1,
                            maximumFractionDigits: 1,
                          })}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {Math.round(row.litres).toLocaleString('en-IN')}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* ---- Formula explanation (always visible) ---- */}
      <FormulaExplanationCard />

      {/* ---- Limitation notice (always at bottom) ---- */}
      <LimitationNotice />
    </div>
  );
}
