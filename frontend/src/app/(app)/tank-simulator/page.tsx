'use client';

// ============================================================
// /tank-simulator — Tank Storage Simulator Page
// Runs a daily water-balance simulation against a rainfall dataset.
// ============================================================

import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import {
  CalendarDays,
  CloudRain,
  Download,
  Droplets,
  FlaskConical,
  Gauge,
  Hourglass,
  Info,
  Layers,
  Loader2,
  Play,
  Save,
  TrendingDown,
  TrendingUp,
  Waves,
} from 'lucide-react';

// --- UI primitives ---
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

// --- Common components ---
import PageHeader from '@/components/common/PageHeader';
import StatCard from '@/components/common/StatCard';
import EmptyState from '@/components/common/EmptyState';
import ErrorState from '@/components/common/ErrorState';
import LoadingState from '@/components/common/LoadingState';
import LimitationNotice from '@/components/common/LimitationNotice';
import DataSourceBadge from '@/components/common/DataSourceBadge';
import { DatasetSelector } from '@/components/common/DatasetSelector';

// --- Charts ---
import TankStorageChart from '@/components/charts/TankStorageChart';
import DemandVsSupplyChart from '@/components/charts/DemandVsSupplyChart';
import RainfallBarChart from '@/components/charts/RainfallBarChart';

// --- Hooks & utilities ---
import { useDatasets } from '@/lib/hooks/useDatasets';
import { apiDownloadBlob, apiGet, apiPost } from '@/lib/api/client';
import {
  formatDate,
  formatLitres,
  formatMm,
  formatNumber,
  formatPct,
} from '@/lib/format';
import {
  PRESET_TANK_CAPACITIES,
} from '@/lib/constants';
import type {
  DailySimResult,
  SimulationOutput,
  SimulationSummary,
} from '@/lib/types';

// ------------------------------------------------------------------ helpers

/** Checks if error message indicates DB unavailability */
function isDbError(msg: string): boolean {
  const lower = msg.toLowerCase();
  return (
    lower.includes('503') ||
    lower.includes('database not configured') ||
    lower.includes('mongodb') ||
    lower.includes('service unavailable')
  );
}

/** Returns color class based on demand-met percentage */
function demandMetColor(pct: number): string {
  if (pct >= 80) return 'text-accent';
  if (pct >= 50) return 'text-chart-5';
  return 'text-destructive';
}

// ------------------------------------------------------------------ types

interface FormValues {
  tankCapacity: string;
  initialStorage: string;
  dailyDemand: string;
  efficiency: string; // 0..1
  roofArea: string;
}

interface FormErrors {
  tankCapacity?: string;
  initialStorage?: string;
  dailyDemand?: string;
  efficiency?: string;
  roofArea?: string;
}

interface SiteProfile {
  _id: string;
  roofArea: number;
  efficiency: number;
  initialStorage: number;
  buildingName: string;
}

// ------------------------------------------------------------------ validation

function validateForm(values: FormValues): FormErrors {
  const errors: FormErrors = {};

  const capacity = parseFloat(values.tankCapacity);
  const initStorage = parseFloat(values.initialStorage);
  const demand = parseFloat(values.dailyDemand);
  const eff = parseFloat(values.efficiency);
  const area = parseFloat(values.roofArea);

  if (!values.tankCapacity || isNaN(capacity) || capacity <= 0) {
    errors.tankCapacity = 'Tank capacity must be greater than 0.';
  }
  if (values.initialStorage === '' || isNaN(initStorage) || initStorage < 0) {
    errors.initialStorage = 'Initial storage must be 0 or more.';
  } else if (!isNaN(capacity) && capacity > 0 && initStorage > capacity) {
    errors.initialStorage = 'Initial storage cannot exceed tank capacity.';
  }
  if (values.dailyDemand === '' || isNaN(demand) || demand < 0) {
    errors.dailyDemand = 'Daily demand must be 0 or more.';
  }
  if (!values.efficiency || isNaN(eff) || eff < 0 || eff > 1) {
    errors.efficiency = 'Efficiency must be between 0 and 1 (e.g. 0.85).';
  }
  if (values.roofArea === '' || isNaN(area) || area < 0) {
    errors.roofArea = 'Roof area must be 0 or more.';
  }

  return errors;
}

function isFormValid(errors: FormErrors): boolean {
  return Object.keys(errors).length === 0;
}

// ------------------------------------------------------------------ CSV export

function buildCsv(results: DailySimResult[], district: string): void {
  const header = [
    'Date',
    'Rainfall (mm)',
    'Inflow (L)',
    'Storage Before Inflow (L)',
    'Available Water (L)',
    'Overflow (L)',
    'Supplied (L)',
    'Unmet (L)',
    'Final Storage (L)',
  ].join(',');

  const rows = results.map((r) =>
    [
      r.date,
      r.rainfallMm.toFixed(2),
      r.inflowLitres.toFixed(2),
      r.storageBeforeInflow.toFixed(2),
      r.availableWater.toFixed(2),
      r.overflowLitres.toFixed(2),
      r.suppliedDemand.toFixed(2),
      r.unmetDemand.toFixed(2),
      r.finalStorage.toFixed(2),
    ].join(',')
  );

  const csv = [header, ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const filename = `tank-simulation-${district.replace(/\s+/g, '-').toLowerCase() || 'data'}.csv`;
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// ------------------------------------------------------------------ page

export default function TankSimulatorPage() {
  const uid = useId();

  // Dataset hook
  const {
    datasets,
    activeId,
    activeDataset,
    setActiveId,
    loading: datasetsLoading,
    error: datasetsError,
    refresh: refreshDatasets,
  } = useDatasets();

  // Form state
  const [values, setValues] = useState<FormValues>({
    tankCapacity: '5000',
    initialStorage: '0',
    dailyDemand: '100',
    efficiency: '0.85',
    roofArea: '50',
  });
  const [touched, setTouched] = useState<Partial<Record<keyof FormValues, boolean>>>({});
  const [saveScenario, setSaveScenario] = useState(false);

  // Derived validation
  const errors = validateForm(values);
  const valid = isFormValid(errors);

  // Site profile prefill
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileName, setProfileName] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);
  const profileLoadedRef = useRef(false);

  // Simulation state
  const [running, setRunning] = useState(false);
  const [simError, setSimError] = useState<string | null>(null);
  const [simDbWarning, setSimDbWarning] = useState<string | null>(null);
  const [output, setOutput] = useState<SimulationOutput | null>(null);

  // ---- site profile prefill ----

  const loadSiteProfile = useCallback(async () => {
    if (profileLoadedRef.current) return;
    let siteId: string | null = null;
    try {
      siteId = window.localStorage.getItem('whp.activeSiteId');
    } catch {
      /* ignore */
    }

    setProfileLoading(true);
    setProfileError(null);
    try {
      let profile: SiteProfile | null = null;
      if (siteId) {
        profile = await apiGet<SiteProfile>(`/api/site-profiles/${siteId}`).catch(() => null);
      }
      if (!profile) {
        const list = await apiGet<SiteProfile[]>('/api/site-profiles');
        profile = Array.isArray(list) && list.length > 0 ? list[0] : null;
      }
      if (!profile) return;
      setValues((prev) => ({
        ...prev,
        roofArea: String(profile.roofArea),
        efficiency: String(profile.efficiency),
        initialStorage: String(profile.initialStorage),
      }));
      setProfileName(profile.buildingName);
      profileLoadedRef.current = true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (!isDbError(msg)) {
        setProfileError(`Could not load site profile: ${msg}`);
      }
    } finally {
      setProfileLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSiteProfile();
  }, [loadSiteProfile]);

  // ---- field change ----

  function handleChange(field: keyof FormValues, raw: string) {
    setValues((prev) => ({ ...prev, [field]: raw }));
    setTouched((prev) => ({ ...prev, [field]: true }));
  }

  function handleBlur(field: keyof FormValues) {
    setTouched((prev) => ({ ...prev, [field]: true }));
  }

  function applyPreset(capacity: number) {
    setValues((prev) => ({
      ...prev,
      tankCapacity: String(capacity),
      // Clamp initialStorage to capacity if needed
      initialStorage: String(
        Math.min(parseFloat(prev.initialStorage) || 0, capacity)
      ),
    }));
    setTouched((prev) => ({ ...prev, tankCapacity: true }));
  }

  // ---- run simulation ----

  async function runSimulation() {
    if (!valid || !activeId) return;

    setRunning(true);
    setSimError(null);
    setSimDbWarning(null);
    setOutput(null);

    try {
      const body = {
        tankCapacity: parseFloat(values.tankCapacity),
        initialStorage: parseFloat(values.initialStorage),
        dailyDemand: parseFloat(values.dailyDemand),
        efficiency: parseFloat(values.efficiency),
        roofArea: parseFloat(values.roofArea),
        datasetId: activeId,
        save: saveScenario || undefined,
      };

      const result = await apiPost<SimulationOutput & { scenarioId?: string }>(
        '/api/simulate/tank',
        body
      );

      setOutput(result);

      if (result.scenarioId) {
        toast.success('Scenario saved successfully.');
      } else if (saveScenario) {
        // save was requested but scenarioId missing — save quietly failed
        setSimDbWarning(
          'Simulation ran successfully, but the scenario could not be saved because the database is unavailable.'
        );
      } else {
        toast.success('Simulation complete.');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (isDbError(msg)) {
        setSimError(
          'The simulation requires rainfall data from the database, which is currently unavailable.'
        );
      } else {
        setSimError(msg);
      }
    } finally {
      setRunning(false);
    }
  }

  // ---- derived chart data ----

  const storageChartData = output?.results.map((r) => ({
    date: r.date,
    finalStorage: r.finalStorage,
    overflowLitres: r.overflowLitres,
  })) ?? [];

  const demandChartData = output?.results.map((r) => ({
    date: r.date,
    demand: r.suppliedDemand + r.unmetDemand,
    supplied: r.suppliedDemand,
  })) ?? [];

  const rainfallChartData = output?.results.map((r) => ({
    date: r.date,
    rainfallMm: r.rainfallMm,
  })) ?? [];

  // ---- summary ----
  const summary: SimulationSummary | null = output?.summary ?? null;

  // ================================================================
  // RENDER
  // ================================================================

  if (datasetsLoading) {
    return (
      <div>
        <PageHeader
          title="Tank Storage Simulator"
          description="Simulate daily rainwater harvesting against your tank parameters."
        />
        <LoadingState label="Loading datasets…" rows={3} />
      </div>
    );
  }

  if (datasetsError) {
    return (
      <div>
        <PageHeader title="Tank Storage Simulator" />
        <ErrorState
          title="Could not load datasets"
          message={datasetsError}
          onRetry={() => void refreshDatasets()}
        />
      </div>
    );
  }

  if (datasets.length === 0) {
    return (
      <div>
        <PageHeader title="Tank Storage Simulator" />
        <EmptyState
          icon={<CloudRain className="size-10" />}
          title="No rainfall datasets found"
          description="Upload a rainfall CSV before running a simulation."
          action={
            <Button render={<Link href="/rainfall/upload" />} size="sm">
              Upload dataset
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-7">
      {/* ---- Page Header ---- */}
      <PageHeader
        title="Tank Storage Simulator"
        description="Run a daily water-balance simulation to estimate rainwater collection, storage, overflow, and demand coverage."
        actions={
          <div className="flex items-center gap-3 flex-wrap">
            <DatasetSelector
              datasets={datasets}
              value={activeId}
              onChange={setActiveId}
              label="Dataset"
            />
            {activeDataset && (
              <DataSourceBadge
                source={activeDataset.district}
                verificationStatus={activeDataset.verificationStatus}
                dateRange={`${formatDate(activeDataset.startDate)}–${formatDate(activeDataset.endDate)}`}
              />
            )}
          </div>
        }
      />

      {/* ---- Profile prefill notice ---- */}
      {profileLoading && (
        <div className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
          <Loader2 className="size-4 animate-spin" />
          Loading site profile…
        </div>
      )}
      {profileName && !profileLoading && (
        <div className="rounded-lg border border-primary/20 bg-primary/5 px-4 py-2.5 text-sm text-muted-foreground flex items-center gap-2">
          <Layers className="size-4 text-primary flex-shrink-0" />
          <span>
            Pre-filled from site profile <strong>{profileName}</strong>. You can edit values below.
          </span>
        </div>
      )}
      {profileError && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-2.5 text-sm text-destructive" role="alert">
          {profileError}
        </div>
      )}

      {/* ---- Inputs Card ---- */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FlaskConical className="size-4 text-primary" />
            Simulation Inputs
          </CardTitle>
          <CardDescription>
            Configure tank parameters. Quick-pick a common capacity or enter a custom value.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">

          {/* Preset capacity buttons */}
          <div>
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2">
              Quick-pick tank capacity
            </p>
            <div className="flex flex-wrap gap-2">
              {PRESET_TANK_CAPACITIES.map((cap) => {
                const active = values.tankCapacity === String(cap);
                return (
                  <Button
                    key={cap}
                    variant={active ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => applyPreset(cap)}
                    aria-pressed={active}
                  >
                    {formatNumber(cap)} L
                  </Button>
                );
              })}
            </div>
          </div>

          <Separator />

          {/* Input grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-5">

            {/* Tank Capacity */}
            <div className="space-y-1.5">
              <Label htmlFor={`${uid}-tankCapacity`}>
                Tank Capacity <span className="text-muted-foreground font-normal">(litres)</span>
              </Label>
              <Input
                id={`${uid}-tankCapacity`}
                type="number"
                min="1"
                step="100"
                value={values.tankCapacity}
                onChange={(e) => handleChange('tankCapacity', e.target.value)}
                onBlur={() => handleBlur('tankCapacity')}
                aria-invalid={!!(touched.tankCapacity && errors.tankCapacity)}
                placeholder="e.g. 5000"
              />
              {touched.tankCapacity && errors.tankCapacity && (
                <p className="text-xs text-destructive" role="alert">{errors.tankCapacity}</p>
              )}
            </div>

            {/* Initial Storage */}
            <div className="space-y-1.5">
              <Label htmlFor={`${uid}-initialStorage`}>
                Initial Storage <span className="text-muted-foreground font-normal">(litres)</span>
              </Label>
              <Input
                id={`${uid}-initialStorage`}
                type="number"
                min="0"
                step="50"
                value={values.initialStorage}
                onChange={(e) => handleChange('initialStorage', e.target.value)}
                onBlur={() => handleBlur('initialStorage')}
                aria-invalid={!!(touched.initialStorage && errors.initialStorage)}
                placeholder="e.g. 0"
              />
              {touched.initialStorage && errors.initialStorage && (
                <p className="text-xs text-destructive" role="alert">{errors.initialStorage}</p>
              )}
            </div>

            {/* Daily Demand */}
            <div className="space-y-1.5">
              <Label htmlFor={`${uid}-dailyDemand`}>
                Daily Demand <span className="text-muted-foreground font-normal">(litres/day)</span>
              </Label>
              <Input
                id={`${uid}-dailyDemand`}
                type="number"
                min="0"
                step="10"
                value={values.dailyDemand}
                onChange={(e) => handleChange('dailyDemand', e.target.value)}
                onBlur={() => handleBlur('dailyDemand')}
                aria-invalid={!!(touched.dailyDemand && errors.dailyDemand)}
                placeholder="e.g. 100"
              />
              {touched.dailyDemand && errors.dailyDemand && (
                <p className="text-xs text-destructive" role="alert">{errors.dailyDemand}</p>
              )}
            </div>

            {/* Collection Efficiency */}
            <div className="space-y-1.5">
              <Label htmlFor={`${uid}-efficiency`}>
                Collection Efficiency
                <span className="text-muted-foreground font-normal ml-1">
                  (0–1
                  {values.efficiency && !isNaN(parseFloat(values.efficiency))
                    ? ` = ${(parseFloat(values.efficiency) * 100).toFixed(0)}%`
                    : ''}
                  )
                </span>
              </Label>
              <Input
                id={`${uid}-efficiency`}
                type="number"
                min="0"
                max="1"
                step="0.01"
                value={values.efficiency}
                onChange={(e) => handleChange('efficiency', e.target.value)}
                onBlur={() => handleBlur('efficiency')}
                aria-invalid={!!(touched.efficiency && errors.efficiency)}
                placeholder="e.g. 0.85"
              />
              {touched.efficiency && errors.efficiency && (
                <p className="text-xs text-destructive" role="alert">{errors.efficiency}</p>
              )}
            </div>

            {/* Roof Area */}
            <div className="space-y-1.5">
              <Label htmlFor={`${uid}-roofArea`}>
                Roof Area <span className="text-muted-foreground font-normal">(m²)</span>
              </Label>
              <Input
                id={`${uid}-roofArea`}
                type="number"
                min="0"
                step="1"
                value={values.roofArea}
                onChange={(e) => handleChange('roofArea', e.target.value)}
                onBlur={() => handleBlur('roofArea')}
                aria-invalid={!!(touched.roofArea && errors.roofArea)}
                placeholder="e.g. 50"
              />
              {touched.roofArea && errors.roofArea && (
                <p className="text-xs text-destructive" role="alert">{errors.roofArea}</p>
              )}
            </div>
          </div>

          {/* Save checkbox + run button */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pt-2">
            <label className="flex items-center gap-2 text-sm text-muted-foreground cursor-pointer select-none">
              <input
                type="checkbox"
                checked={saveScenario}
                onChange={(e) => setSaveScenario(e.target.checked)}
                className="rounded border-input accent-primary"
              />
              <span className="flex items-center gap-1">
                <Save className="size-3.5" />
                Save this scenario
              </span>
              <span className="text-xs opacity-60">(saves to database)</span>
            </label>

            <Button
              onClick={() => void runSimulation()}
              disabled={!valid || !activeId || running}
              size="lg"
              className="gap-2"
            >
              {running ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Running…
                </>
              ) : (
                <>
                  <Play className="size-4" />
                  Run Simulation
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* ---- Simulation error ---- */}
      {simError && (
        <div
          className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
          role="alert"
          aria-live="assertive"
        >
          <strong>Simulation failed:</strong> {simError}
        </div>
      )}

      {/* ---- DB save warning (non-blocking) ---- */}
      {simDbWarning && (
        <div
          className="rounded-lg border border-secondary/40 bg-secondary/5 px-4 py-3 text-sm text-muted-foreground flex items-start gap-2"
          role="status"
          aria-live="polite"
        >
          <Info className="size-4 mt-0.5 flex-shrink-0 text-secondary-foreground" />
          {simDbWarning}
        </div>
      )}

      {/* ---- Results ---- */}
      {output && summary && (
        <>
          {/* Summary stat cards */}
          <div>
            <h2 className="text-sm font-semibold text-foreground uppercase tracking-wide mb-3">
              Summary Results
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {/* Demand Met % — prominent */}
              <StatCard
                title="Demand Met"
                value={formatPct(summary.demandMetPct)}
                icon={<Gauge className="size-4" />}
                hint={`${summary.days} day simulation`}
                trend={{
                  value: summary.demandMetPct >= 80 ? 'Good coverage' : summary.demandMetPct >= 50 ? 'Moderate coverage' : 'Low coverage',
                  positive: summary.demandMetPct >= 50,
                }}
                tone={summary.demandMetPct >= 80 ? 'emerald' : summary.demandMetPct >= 50 ? 'amber' : 'rose'}
                className={demandMetColor(summary.demandMetPct)}
              />

              {/* Usable Days Covered */}
              <StatCard
                title="Usable Days Covered"
                value={`${summary.daysFullyMet ?? 0} / ${summary.days}`}
                unit="days"
                icon={<CalendarDays className="size-4" />}
                hint={`${summary.daysWithSupply ?? 0} day(s) with water supplied from tank`}
                tone="teal"
              />

              {/* Remaining Storage Autonomy */}
              <StatCard
                title="Remaining Storage Autonomy"
                value={
                  summary.remainingAutonomyDays != null
                    ? `${summary.remainingAutonomyDays.toFixed(1)}`
                    : '—'
                }
                unit={summary.remainingAutonomyDays != null ? 'days' : undefined}
                icon={<Hourglass className="size-4" />}
                hint={
                  summary.remainingAutonomyDays != null
                    ? `Extra days ${formatLitres(summary.endStorageLitres)} end storage will last`
                    : 'Zero daily demand configured'
                }
                tone="violet"
              />

              {/* Total Inflow */}
              <StatCard
                title="Total Inflow Collected"
                value={formatLitres(summary.totalInflowLitres)}
                icon={<CloudRain className="size-4" />}
                hint={`From ${formatMm(summary.totalRainfallMm)} total rainfall`}
                tone="blue"
              />

              {/* Total Overflow */}
              <StatCard
                title="Total Overflow"
                value={formatLitres(summary.totalOverflowLitres)}
                icon={<Waves className="size-4" />}
                hint="Water lost when tank is full"
                tone="amber"
              />

              {/* Total Supplied */}
              <StatCard
                title="Total Supplied"
                value={formatLitres(summary.totalSuppliedLitres)}
                icon={<Droplets className="size-4" />}
                hint="Demand fulfilled from tank"
                tone="emerald"
              />

              {/* Total Demand */}
              <StatCard
                title="Total Demand"
                value={formatLitres(summary.totalDemandLitres)}
                icon={<TrendingUp className="size-4" />}
                hint={`${formatNumber(summary.days)} days × daily demand`}
                tone="blue"
              />

              {/* Total Unmet */}
              <StatCard
                title="Total Unmet Demand"
                value={formatLitres(summary.totalUnmetLitres)}
                icon={<TrendingDown className="size-4" />}
                hint="Demand not met from tank"
                trend={
                  summary.totalUnmetLitres > 0
                    ? { value: 'Supplemental supply needed', positive: false }
                    : { value: 'All demand met', positive: true }
                }
                tone={summary.totalUnmetLitres > 0 ? 'rose' : 'emerald'}
              />

              {/* End Storage */}
              <StatCard
                title="End Storage"
                value={formatLitres(summary.endStorageLitres)}
                icon={<FlaskConical className="size-4" />}
                hint="Water remaining at end of period"
                tone="teal"
              />
            </div>
          </div>

          <Separator />

          {/* Charts */}
          <div className="space-y-4">
            <h2 className="text-sm font-semibold text-foreground uppercase tracking-wide">
              Charts
            </h2>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <TankStorageChart
                data={storageChartData}
                title="Daily Tank Storage & Overflow"
                height={280}
              />
              <DemandVsSupplyChart
                data={demandChartData}
                title="Daily Demand vs Supplied"
                height={280}
              />
            </div>
            <RainfallBarChart
              data={rainfallChartData}
              title="Daily Rainfall (mm)"
              height={220}
            />
          </div>

          <Separator />

          {/* Daily Results Table */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div>
                  <CardTitle>Daily Results</CardTitle>
                  <CardDescription>
                    All {formatNumber(output.results.length)} simulated days — scroll horizontally to see all columns.
                  </CardDescription>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-2"
                  onClick={() => {
                    if (!activeId) {
                      buildCsv(output.results, activeDataset?.district ?? 'data');
                      return;
                    }
                    void apiDownloadBlob(
                      '/api/reports/export-csv',
                      {
                        reportName: `Tank Simulation - ${activeDataset?.district ?? 'Dataset'}`,
                        datasetId: activeId,
                        roofArea: parseFloat(values.roofArea),
                        efficiency: parseFloat(values.efficiency),
                        tankCapacity: parseFloat(values.tankCapacity),
                        initialStorage: parseFloat(values.initialStorage),
                        dailyDemand: parseFloat(values.dailyDemand),
                      },
                      `tank-simulation-${(activeDataset?.district ?? 'data').toLowerCase()}.csv`,
                    ).catch(() => {
                      buildCsv(output.results, activeDataset?.district ?? 'data');
                    });
                  }}
                >
                  <Download className="size-4" />
                  Export CSV
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <div className="max-h-[480px] overflow-auto rounded-b-xl">
                <Table>
                  <TableHeader className="sticky top-0 z-10 bg-card">
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead className="text-right">Rainfall (mm)</TableHead>
                      <TableHead className="text-right">Inflow (L)</TableHead>
                      <TableHead className="text-right">Storage Before Inflow (L)</TableHead>
                      <TableHead className="text-right">Available Water (L)</TableHead>
                      <TableHead className="text-right">Overflow (L)</TableHead>
                      <TableHead className="text-right">Supplied (L)</TableHead>
                      <TableHead className="text-right">Unmet (L)</TableHead>
                      <TableHead className="text-right">Final Storage (L)</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {output.results.map((row) => (
                      <TableRow key={row.date}>
                        <TableCell className="font-mono text-xs">{formatDate(row.date)}</TableCell>
                        <TableCell className="text-right tabular-nums text-xs">{row.rainfallMm.toFixed(1)}</TableCell>
                        <TableCell className="text-right tabular-nums text-xs">{row.inflowLitres.toFixed(0)}</TableCell>
                        <TableCell className="text-right tabular-nums text-xs">{row.storageBeforeInflow.toFixed(0)}</TableCell>
                        <TableCell className="text-right tabular-nums text-xs">{row.availableWater.toFixed(0)}</TableCell>
                        <TableCell className="text-right tabular-nums text-xs">
                          {row.overflowLitres > 0 ? (
                            <span className="text-chart-4">{row.overflowLitres.toFixed(0)}</span>
                          ) : (
                            '0'
                          )}
                        </TableCell>
                        <TableCell className="text-right tabular-nums text-xs">{row.suppliedDemand.toFixed(0)}</TableCell>
                        <TableCell className="text-right tabular-nums text-xs">
                          {row.unmetDemand > 0 ? (
                            <span className="text-destructive">{row.unmetDemand.toFixed(0)}</span>
                          ) : (
                            '0'
                          )}
                        </TableCell>
                        <TableCell className="text-right tabular-nums text-xs">{row.finalStorage.toFixed(0)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>

          <Separator />

          {/* Methodology card */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-sm">
                <Info className="size-4 text-primary" />
                Simulation Methodology
              </CardTitle>
              <CardDescription>
                Exact order of operations applied each day.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ol className="space-y-2 text-sm text-muted-foreground list-decimal list-inside">
                <li>
                  <strong className="text-foreground">Storage Before Inflow</strong>
                  {' '}&mdash; equals the previous day&rsquo;s Final Storage (or Initial Storage on Day 1).
                </li>
                <li>
                  <strong className="text-foreground">Daily Inflow</strong>
                  {' '}&mdash; <code className="rounded bg-muted px-1 text-xs">roofArea (m²) × rainfallMm (mm) × efficiency</code> (1 mm rain on 1 m² = 1 litre).
                </li>
                <li>
                  <strong className="text-foreground">Available Water</strong>
                  {' '}&mdash; <code className="rounded bg-muted px-1 text-xs">storageBeforeInflow + dailyInflow</code>.
                </li>
                <li>
                  <strong className="text-foreground">Overflow</strong>
                  {' '}&mdash; <code className="rounded bg-muted px-1 text-xs">max(0, availableWater − tankCapacity)</code>. Water lost when tank is already at capacity.
                </li>
                <li>
                  <strong className="text-foreground">Water After Overflow</strong>
                  {' '}&mdash; <code className="rounded bg-muted px-1 text-xs">min(availableWater, tankCapacity)</code>. Tank is capped at capacity.
                </li>
                <li>
                  <strong className="text-foreground">Supplied</strong>
                  {' '}&mdash; <code className="rounded bg-muted px-1 text-xs">min(waterAfterOverflow, dailyDemand)</code>. Only what is in the tank can be supplied.
                </li>
                <li>
                  <strong className="text-foreground">Unmet Demand</strong>
                  {' '}&mdash; <code className="rounded bg-muted px-1 text-xs">dailyDemand − supplied</code>. Demand not met needs supplemental supply.
                </li>
                <li>
                  <strong className="text-foreground">Final Storage</strong>
                  {' '}&mdash; <code className="rounded bg-muted px-1 text-xs">waterAfterOverflow − supplied</code>. Carried forward to the next day.
                </li>
              </ol>
              <div className="mt-4 rounded-lg bg-muted/50 px-4 py-3 text-xs text-muted-foreground space-y-1">
                <p><strong>Invariants guaranteed each day:</strong></p>
                <ul className="list-disc list-inside space-y-0.5 ml-2">
                  <li>Final Storage is always within [0, tankCapacity].</li>
                  <li>Overflow is always ≥ 0.</li>
                  <li>Supplied ≤ dailyDemand and ≤ waterAfterOverflow.</li>
                  <li>Unmet Demand is always ≥ 0.</li>
                </ul>
              </div>
            </CardContent>
          </Card>
        </>
      )}

      {/* ---- Limitation Notice ---- */}
      <LimitationNotice />
    </div>
  );
}
