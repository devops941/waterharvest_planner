'use client';

// ============================================================
// /scenarios — Scenario Comparison page
// Compares multiple tank capacities side-by-side using the
// POST /api/scenarios/compare endpoint.
// ============================================================

import { useCallback, useMemo, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import {
  Database,
  Plus,
  X,
  Loader2,
  CheckSquare,
  Square,
  TrendingUp,
  Droplets,
  Star,
} from 'lucide-react';

import PageHeader from '@/components/common/PageHeader';
import DatasetSelector from '@/components/common/DatasetSelector';
import DataSourceBadge from '@/components/common/DataSourceBadge';
import EmptyState from '@/components/common/EmptyState';
import ErrorState from '@/components/common/ErrorState';
import LimitationNotice from '@/components/common/LimitationNotice';
import ScenarioComparisonChart from '@/components/charts/ScenarioComparisonChart';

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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

import { Badge } from '@/components/ui/badge';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import { useDatasets } from '@/lib/hooks/useDatasets';
import { apiGet, apiPost } from '@/lib/api/client';
import { formatLitres, formatPct, formatDate } from '@/lib/format';
import { PRESET_TANK_CAPACITIES } from '@/lib/constants';
import type {
  CustomScenarioInput,
  CustomScenarioResult,
  ScenarioResult,
} from '@/lib/types';

// ------------------------------------------------------------------ types

interface SiteProfileDto {
  _id: string;
  buildingName: string;
  roofArea: number;
  efficiency: number;
  initialStorage: number;
  dailyDemand?: number;
}

interface CompareResponse {
  results: ScenarioResult[];
  recommendation: { tankCapacity: number; reason: string } | null;
}

// ------------------------------------------------------------------ helpers

function isDbUnavailableError(msg: string): boolean {
  return (
    msg.toLowerCase().includes('database not configured') ||
    msg.toLowerCase().includes('mongodb') ||
    msg.toLowerCase().includes('503')
  );
}

function demandMetColor(pct: number): string {
  if (pct >= 90) return 'text-green-600 dark:text-green-400';
  if (pct >= 70) return 'text-yellow-600 dark:text-yellow-400';
  if (pct >= 50) return 'text-orange-500 dark:text-orange-400';
  return 'text-red-600 dark:text-red-400';
}

function formatCapacity(litres: number): string {
  return litres >= 1000
    ? `${(litres / 1000).toLocaleString('en-IN')} kL`
    : `${litres.toLocaleString('en-IN')} L`;
}

// ------------------------------------------------------------------ page

export default function ScenariosPage() {
  // ----- datasets -----
  const { datasets, activeId, activeDataset, setActiveId, loading: datasetsLoading, error: datasetsError } = useDatasets();

  // ----- base inputs -----
  const [initialStorage, setInitialStorage] = useState<string>('0');
  const [dailyDemand, setDailyDemand] = useState<string>('100');
  const [efficiency, setEfficiency] = useState<string>('0.8');
  const [roofArea, setRoofArea] = useState<string>('50');

  // ----- capacity selection -----
  const [selectedCapacities, setSelectedCapacities] = useState<Set<number>>(
    new Set([1000, 2000, 3000, 5000, 10000])
  );
  const [customCapacityInput, setCustomCapacityInput] = useState<string>('');
  const [customCapacityError, setCustomCapacityError] = useState<string | null>(null);

  // ----- site profile prefill -----
  const [profileLoadError, setProfileLoadError] = useState<string | null>(null);

  // ----- comparison state (tank capacity sweep) -----
  const [comparing, setComparing] = useState(false);
  const [compareError, setCompareError] = useState<string | null>(null);
  const [results, setResults] = useState<ScenarioResult[] | null>(null);
  const [recommendation, setRecommendation] = useState<{ tankCapacity: number; reason: string } | null>(null);

  // ----- multi-parameter custom scenario comparison state -----
  const [customScenarios, setCustomScenarios] = useState<CustomScenarioInput[]>([
    {
      name: 'Baseline (100 m², 3 kL)',
      roofArea: 100,
      efficiency: 0.8,
      tankCapacity: 3000,
      initialStorage: 0,
      dailyDemand: 150,
    },
    {
      name: 'Larger Roof & Tank (150 m², 5 kL)',
      roofArea: 150,
      efficiency: 0.85,
      tankCapacity: 5000,
      initialStorage: 0,
      dailyDemand: 150,
    },
    {
      name: 'High Demand (150 m², 10 kL, 250 L/d)',
      roofArea: 150,
      efficiency: 0.9,
      tankCapacity: 10000,
      initialStorage: 0,
      dailyDemand: 250,
    },
  ]);
  const [customComparing, setCustomComparing] = useState(false);
  const [customError, setCustomError] = useState<string | null>(null);
  const [customResults, setCustomResults] = useState<CustomScenarioResult[] | null>(null);

  // ---------------------------------------------------------------- derived

  const sortedCapacities = useMemo(
    () => Array.from(selectedCapacities).sort((a, b) => a - b),
    [selectedCapacities],
  );

  const initialStorageNum = parseFloat(initialStorage) || 0;
  const dailyDemandNum = parseFloat(dailyDemand) || 0;
  const efficiencyNum = parseFloat(efficiency) || 0;
  const roofAreaNum = parseFloat(roofArea) || 0;

  const minSelectedCapacity = sortedCapacities.length > 0 ? sortedCapacities[0] : Infinity;

  // Validation: initialStorage must be <= smallest selected capacity
  const initialStorageExceedsMin =
    sortedCapacities.length > 0 && initialStorageNum > minSelectedCapacity;

  const canCompare =
    !comparing &&
    activeId !== null &&
    sortedCapacities.length > 0 &&
    !initialStorageExceedsMin &&
    dailyDemandNum > 0 &&
    efficiencyNum > 0 &&
    efficiencyNum <= 1 &&
    roofAreaNum > 0;

  // ---------------------------------------------------------------- site profile prefill

  const loadSiteProfile = useCallback(async () => {
    setProfileLoadError(null);
    let siteId: string | null = null;
    try {
      siteId = localStorage.getItem('whp.activeSiteId');
    } catch {
      // ignore storage errors
    }
    try {
      let profile: SiteProfileDto | null = null;
      if (siteId) {
        profile = await apiGet<SiteProfileDto>(`/api/site-profiles/${siteId}`).catch(() => null);
      }
      if (!profile) {
        const list = await apiGet<SiteProfileDto[]>('/api/site-profiles');
        profile = Array.isArray(list) && list.length > 0 ? list[0] : null;
      }
      if (!profile) {
        toast.info('No saved site profile found. Create one on the Site & Roof Profile page.');
        return;
      }
      setRoofArea(String(profile.roofArea));
      setEfficiency(String(profile.efficiency));
      if (profile.initialStorage !== undefined) {
        setInitialStorage(String(profile.initialStorage));
      }
      if (profile.dailyDemand !== undefined && profile.dailyDemand > 0) {
        setDailyDemand(String(profile.dailyDemand));
      }
      toast.success(`Prefilled from "${profile.buildingName}"`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setProfileLoadError(msg);
      toast.error(`Could not load site profile: ${msg}`);
    }
  }, []);

  // ---------------------------------------------------------------- capacity handlers

  function togglePreset(cap: number) {
    setSelectedCapacities((prev) => {
      const next = new Set(prev);
      if (next.has(cap)) {
        next.delete(cap);
      } else {
        next.add(cap);
      }
      return next;
    });
  }

  function removeCapacity(cap: number) {
    setSelectedCapacities((prev) => {
      const next = new Set(prev);
      next.delete(cap);
      return next;
    });
  }

  function addCustomCapacity() {
    setCustomCapacityError(null);
    const val = parseFloat(customCapacityInput);
    if (isNaN(val) || val <= 0) {
      setCustomCapacityError('Enter a positive number greater than 0.');
      return;
    }
    const rounded = Math.round(val);
    if (selectedCapacities.has(rounded)) {
      setCustomCapacityError(`${formatCapacity(rounded)} is already in the list.`);
      return;
    }
    setSelectedCapacities((prev) => new Set([...prev, rounded]));
    setCustomCapacityInput('');
  }

  // ---------------------------------------------------------------- compare

  const handleCompare = useCallback(async () => {
    if (!canCompare || !activeId) return;
    setComparing(true);
    setCompareError(null);
    setResults(null);
    setRecommendation(null);

    try {
      const payload = {
        initialStorage: initialStorageNum,
        dailyDemand: dailyDemandNum,
        efficiency: efficiencyNum,
        roofArea: roofAreaNum,
        capacities: sortedCapacities,
        datasetId: activeId,
      };

      const data = await apiPost<CompareResponse>('/api/scenarios/compare', payload);
      const sorted = [...data.results].sort((a, b) => a.tankCapacity - b.tankCapacity);
      setResults(sorted);
      setRecommendation(data.recommendation);
      toast.success(`Compared ${sorted.length} scenario${sorted.length !== 1 ? 's' : ''}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const isDb = isDbUnavailableError(msg);
      setCompareError(
        isDb
          ? 'Database connection is currently unavailable.'
          : msg
      );
      toast.error(isDb ? 'Database unavailable' : 'Comparison failed');
    } finally {
      setComparing(false);
    }
  }, [
    canCompare,
    activeId,
    initialStorageNum,
    dailyDemandNum,
    efficiencyNum,
    roofAreaNum,
    sortedCapacities,
  ]);

  const handleAddCustomScenario = () => {
    setCustomScenarios((prev) => [
      ...prev,
      {
        name: `Scenario ${prev.length + 1}`,
        roofArea: roofAreaNum > 0 ? roofAreaNum : 100,
        efficiency: efficiencyNum > 0 && efficiencyNum <= 1 ? efficiencyNum : 0.8,
        tankCapacity: 5000,
        initialStorage: 0,
        dailyDemand: dailyDemandNum > 0 ? dailyDemandNum : 150,
      },
    ]);
  };

  const updateCustomScenario = (
    idx: number,
    field: keyof CustomScenarioInput,
    raw: string,
  ) => {
    setCustomScenarios((prev) =>
      prev.map((sc, i) => {
        if (i !== idx) return sc;
        if (field === 'name') return { ...sc, name: raw };
        const num = parseFloat(raw);
        return { ...sc, [field]: Number.isNaN(num) ? 0 : num };
      }),
    );
  };

  const removeCustomScenario = (idx: number) => {
    setCustomScenarios((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleCompareCustom = async () => {
    if (!activeId || customScenarios.length === 0) return;
    for (const sc of customScenarios) {
      if (!sc.name.trim()) {
        toast.error('Each scenario needs a name.');
        return;
      }
      if (sc.tankCapacity <= 0) {
        toast.error(`Scenario "${sc.name}": Tank capacity must be > 0.`);
        return;
      }
      if (sc.initialStorage > sc.tankCapacity) {
        toast.error(`Scenario "${sc.name}": Initial storage cannot exceed tank capacity.`);
        return;
      }
      if (sc.efficiency < 0 || sc.efficiency > 1) {
        toast.error(`Scenario "${sc.name}": Efficiency must be between 0 and 1.`);
        return;
      }
    }

    setCustomComparing(true);
    setCustomError(null);
    setCustomResults(null);
    try {
      const data = await apiPost<{ results: CustomScenarioResult[] }>(
        '/api/scenarios/compare-custom',
        {
          datasetId: activeId,
          scenarios: customScenarios,
        },
      );
      setCustomResults(data.results);
      toast.success(`Compared ${data.results.length} custom scenarios`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setCustomError(msg);
      toast.error(msg);
    } finally {
      setCustomComparing(false);
    }
  };

  // ---------------------------------------------------------------- early returns

  if (datasetsLoading) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Scenario Comparison"
          description="Compare multiple tank sizes side-by-side to find the best fit for your site."
        />
        <div className="flex items-center gap-2 text-sm text-muted-foreground py-10 justify-center">
          <Loader2 className="size-4 animate-spin" />
          Loading datasets…
        </div>
      </div>
    );
  }

  if (datasetsError) {
    return (
      <div className="space-y-6">
        <PageHeader title="Scenario Comparison" />
        <ErrorState
          title="Could not load datasets"
          message={datasetsError}
        />
      </div>
    );
  }

  if (datasets.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Scenario Comparison"
          description="Compare multiple tank sizes side-by-side to find the best fit for your site."
        />
        <EmptyState
          icon={<Database className="size-10" />}
          title="No rainfall datasets available"
          description="Upload at least one rainfall CSV to run scenario comparisons."
          action={
            <Button render={<Link href="/rainfall/upload" />}>
              Upload Rainfall Data
            </Button>
          }
        />
      </div>
    );
  }

  // ---------------------------------------------------------------- render

  return (
    <div className="space-y-7">
      {/* ---- Page Header ---- */}
      <PageHeader
        title="Scenario Comparison"
        description="Compare multiple tank capacities side-by-side to find the best fit for your site and rainfall data."
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            <DatasetSelector
              datasets={datasets}
              value={activeId}
              onChange={setActiveId}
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
        }
      />

      <Tabs defaultValue="capacity" className="w-full">
        <TabsList>
          <TabsTrigger value="capacity">Compare Tank Capacities</TabsTrigger>
          <TabsTrigger value="custom">Compare Multi-Parameter Scenarios</TabsTrigger>
        </TabsList>

        <TabsContent value="capacity" className="space-y-6 mt-4">
      {/* ---- Base Inputs Card ---- */}
      <Card>
        <CardHeader>
          <div className="flex items-start justify-between gap-3">
            <div>
              <CardTitle>Simulation Parameters</CardTitle>
              <CardDescription>
                Configure the base parameters used for all scenarios.
              </CardDescription>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={loadSiteProfile}
            >
              Load from saved site profile
            </Button>
          </div>
          {profileLoadError && (
            <p className="text-xs text-destructive mt-1">{profileLoadError}</p>
          )}
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {/* Initial Storage */}
            <div className="space-y-1.5">
              <Label htmlFor="initialStorage">Initial Storage (L)</Label>
              <Input
                id="initialStorage"
                type="number"
                min={0}
                step={1}
                value={initialStorage}
                onChange={(e) => setInitialStorage(e.target.value)}
                placeholder="0"
                aria-invalid={initialStorageExceedsMin}
              />
              {initialStorageExceedsMin && (
                <p className="text-xs text-destructive" role="alert">
                  Initial storage ({initialStorageNum.toLocaleString('en-IN')} L) must not
                  exceed the smallest selected capacity (
                  {minSelectedCapacity.toLocaleString('en-IN')} L). The simulation
                  requires the tank to be able to hold the starting water.
                </p>
              )}
            </div>

            {/* Daily Demand */}
            <div className="space-y-1.5">
              <Label htmlFor="dailyDemand">Daily Demand (L/day)</Label>
              <Input
                id="dailyDemand"
                type="number"
                min={0.1}
                step={1}
                value={dailyDemand}
                onChange={(e) => setDailyDemand(e.target.value)}
                placeholder="100"
              />
            </div>

            {/* Collection Efficiency */}
            <div className="space-y-1.5">
              <Label htmlFor="efficiency">
                Collection Efficiency{' '}
                <span className="text-muted-foreground font-normal">
                  ({efficiencyNum > 0 ? (efficiencyNum * 100).toFixed(0) : '0'}%)
                </span>
              </Label>
              <Input
                id="efficiency"
                type="number"
                min={0.01}
                max={1}
                step={0.01}
                value={efficiency}
                onChange={(e) => setEfficiency(e.target.value)}
                placeholder="0.8"
              />
              <p className="text-xs text-muted-foreground">Enter a value between 0 and 1</p>
            </div>

            {/* Roof Area */}
            <div className="space-y-1.5">
              <Label htmlFor="roofArea">Roof Area (m²)</Label>
              <Input
                id="roofArea"
                type="number"
                min={0.1}
                step={0.1}
                value={roofArea}
                onChange={(e) => setRoofArea(e.target.value)}
                placeholder="50"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* ---- Capacity Selection Card ---- */}
      <Card>
        <CardHeader>
          <CardTitle>Tank Capacities to Compare</CardTitle>
          <CardDescription>
            Select one or more tank sizes. At least one capacity is required.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Preset toggle chips */}
          <div>
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2">
              Common sizes
            </p>
            <div className="flex flex-wrap gap-2">
              {PRESET_TANK_CAPACITIES.map((cap) => {
                const isSelected = selectedCapacities.has(cap);
                return (
                  <button
                    key={cap}
                    type="button"
                    onClick={() => togglePreset(cap)}
                    className={[
                      'inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors',
                      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      isSelected
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-border bg-background text-foreground hover:bg-muted',
                    ].join(' ')}
                    aria-pressed={isSelected}
                    aria-label={`${isSelected ? 'Deselect' : 'Select'} ${formatCapacity(cap)}`}
                  >
                    {isSelected ? (
                      <CheckSquare className="size-3.5" />
                    ) : (
                      <Square className="size-3.5" />
                    )}
                    {formatCapacity(cap)}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Custom capacity input */}
          <div>
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2">
              Add custom capacity
            </p>
            <div className="flex items-start gap-2">
              <div className="space-y-1">
                <div className="flex gap-2">
                  <Input
                    type="number"
                    min={1}
                    step={1}
                    value={customCapacityInput}
                    onChange={(e) => {
                      setCustomCapacityInput(e.target.value);
                      setCustomCapacityError(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') addCustomCapacity();
                    }}
                    placeholder="e.g. 7500"
                    className="w-36"
                    aria-label="Custom tank capacity in litres"
                    aria-invalid={customCapacityError !== null}
                  />
                  <Button
                    variant="outline"
                    size="default"
                    onClick={addCustomCapacity}
                    aria-label="Add custom capacity"
                  >
                    <Plus className="size-4" />
                    Add
                  </Button>
                </div>
                {customCapacityError && (
                  <p className="text-xs text-destructive" role="alert">
                    {customCapacityError}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Removable chips for all selected capacities */}
          {sortedCapacities.length > 0 && (
            <div>
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2">
                Selected ({sortedCapacities.length})
              </p>
              <div className="flex flex-wrap gap-2">
                {sortedCapacities.map((cap) => (
                  <span
                    key={cap}
                    className="inline-flex items-center gap-1 rounded-full border border-primary/30 bg-primary/5 px-3 py-1 text-xs font-medium text-primary"
                  >
                    {formatCapacity(cap)}
                    <button
                      type="button"
                      onClick={() => removeCapacity(cap)}
                      className="ml-0.5 rounded-full hover:bg-primary/20 p-0.5 transition-colors"
                      aria-label={`Remove ${formatCapacity(cap)}`}
                    >
                      <X className="size-3" />
                    </button>
                  </span>
                ))}
              </div>
            </div>
          )}

          {sortedCapacities.length === 0 && (
            <p className="text-sm text-destructive" role="alert">
              Select at least one tank capacity to compare.
            </p>
          )}

          {/* initialStorage validation error (also shown in the inputs card, repeated here for proximity) */}
          {initialStorageExceedsMin && sortedCapacities.length > 0 && (
            <div
              className="rounded-lg border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive"
              role="alert"
            >
              <strong>Initial storage exceeds smallest tank.</strong> The simulation
              engine requires that the starting water volume fits inside each tested
              tank. Your initial storage ({formatLitres(initialStorageNum)}) exceeds
              the smallest selected capacity ({formatLitres(minSelectedCapacity)}).
              Either reduce initial storage or remove smaller capacities.
            </div>
          )}
        </CardContent>
      </Card>

      {/* ---- Compare button ---- */}
      <div className="flex justify-end">
        <Button
          size="lg"
          onClick={handleCompare}
          disabled={!canCompare}
          aria-busy={comparing}
        >
          {comparing && <Loader2 className="size-4 animate-spin" />}
          {comparing ? 'Comparing…' : 'Compare Scenarios'}
        </Button>
      </div>

      {/* ---- Error state ---- */}
      {compareError && (
        <ErrorState
          title="Comparison failed"
          message={compareError}
          onRetry={handleCompare}
        />
      )}

      {/* ---- Results ---- */}
      {results && results.length > 0 && (
        <div className="space-y-6">
          {/* Scenario Cards */}
          <section aria-label="Scenario cards">
            <h2 className="text-lg font-semibold text-foreground mb-3">
              Scenario Results
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {results.map((r) => {
                const isRecommended =
                  recommendation !== null &&
                  r.tankCapacity === recommendation.tankCapacity;
                const pct = r.summary.demandMetPct;

                return (
                  <Card
                    key={r.tankCapacity}
                    className={
                      isRecommended
                        ? 'ring-2 ring-primary border-primary/40'
                        : ''
                    }
                  >
                    <CardHeader>
                      <div className="flex items-start justify-between gap-2">
                        <CardTitle className="text-base">
                          {formatCapacity(r.tankCapacity)} tank
                        </CardTitle>
                        {isRecommended && (
                          <Badge variant="default" className="shrink-0">
                            <Star className="size-3 mr-0.5" />
                            Recommended
                          </Badge>
                        )}
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      {/* Demand Met — big, color-coded */}
                      <div className="text-center py-2 rounded-lg bg-muted/50">
                        <p className={`text-3xl font-bold leading-none ${demandMetColor(pct)}`}>
                          {formatPct(pct)}
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">Demand Met</p>
                      </div>

                      {/* Stats grid */}
                      <dl className="space-y-1.5 text-sm">
                        <div className="flex justify-between gap-2">
                          <dt className="text-muted-foreground">Collected</dt>
                          <dd className="font-medium text-right">
                            {formatLitres(r.summary.totalInflowLitres)}
                          </dd>
                        </div>
                        <div className="flex justify-between gap-2">
                          <dt className="text-muted-foreground">Supplied</dt>
                          <dd className="font-medium text-right">
                            {formatLitres(r.summary.totalSuppliedLitres)}
                          </dd>
                        </div>
                        <div className="flex justify-between gap-2">
                          <dt className="text-muted-foreground">Overflow</dt>
                          <dd className="font-medium text-right">
                            {formatLitres(r.summary.totalOverflowLitres)}
                          </dd>
                        </div>
                        <div className="flex justify-between gap-2">
                          <dt className="text-muted-foreground">Unmet Demand</dt>
                          <dd className="font-medium text-right">
                            {formatLitres(r.summary.totalUnmetLitres)}
                          </dd>
                        </div>
                        <div className="flex justify-between gap-2">
                          <dt className="text-muted-foreground">End Storage</dt>
                          <dd className="font-medium text-right">
                            {formatLitres(r.summary.endStorageLitres)}
                          </dd>
                        </div>
                      </dl>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </section>

          {/* Chart */}
          <section aria-label="Comparison chart">
            <h2 className="text-lg font-semibold text-foreground mb-3">
              Visual Comparison
            </h2>
            <ScenarioComparisonChart
              data={results.map((r) => ({
                tankCapacity: r.tankCapacity,
                demandMetPct: r.summary.demandMetPct,
                totalOverflowLitres: r.summary.totalOverflowLitres,
              }))}
              title="Demand Met (%) and Overflow (kL) by Tank Capacity"
            />
          </section>

          {/* Comparison Table */}
          <section aria-label="Comparison table">
            <h2 className="text-lg font-semibold text-foreground mb-3">
              Detailed Comparison
            </h2>
            <Card>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Capacity</TableHead>
                      <TableHead>Collected</TableHead>
                      <TableHead>Supplied</TableHead>
                      <TableHead>Overflow</TableHead>
                      <TableHead>Demand Met %</TableHead>
                      <TableHead>Unmet</TableHead>
                      <TableHead>End Storage</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {results.map((r) => {
                      const isRecommended =
                        recommendation !== null &&
                        r.tankCapacity === recommendation.tankCapacity;
                      return (
                        <TableRow
                          key={r.tankCapacity}
                          className={isRecommended ? 'bg-primary/5' : ''}
                        >
                          <TableCell className="font-medium">
                            <span className="flex items-center gap-1.5">
                              {formatCapacity(r.tankCapacity)}
                              {isRecommended && (
                                <Star className="size-3 text-primary" aria-label="Recommended" />
                              )}
                            </span>
                          </TableCell>
                          <TableCell>{formatLitres(r.summary.totalInflowLitres)}</TableCell>
                          <TableCell>{formatLitres(r.summary.totalSuppliedLitres)}</TableCell>
                          <TableCell>{formatLitres(r.summary.totalOverflowLitres)}</TableCell>
                          <TableCell>
                            <span className={`font-semibold ${demandMetColor(r.summary.demandMetPct)}`}>
                              {formatPct(r.summary.demandMetPct)}
                            </span>
                          </TableCell>
                          <TableCell>{formatLitres(r.summary.totalUnmetLitres)}</TableCell>
                          <TableCell>{formatLitres(r.summary.endStorageLitres)}</TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </section>

          {/* Recommendation */}
          <section aria-label="Recommendation">
            <h2 className="text-lg font-semibold text-foreground mb-3">
              Recommendation
            </h2>
            {recommendation !== null ? (
              <Card className="border-primary/30 bg-primary/5">
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <TrendingUp className="size-5 text-primary" />
                    <CardTitle className="text-primary">
                      {formatCapacity(recommendation.tankCapacity)} tank suggested
                    </CardTitle>
                    <Badge variant="default">
                      <Star className="size-3 mr-0.5" />
                      Best among tested
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="text-sm text-foreground leading-relaxed">
                    {recommendation.reason}
                  </p>
                  <div
                    className="rounded-lg border border-secondary/30 bg-secondary/5 px-4 py-3 text-xs text-muted-foreground"
                    role="note"
                  >
                    <strong>Scope of this recommendation:</strong> This suggestion
                    applies only to the {results.length} capacities tested (
                    {sortedCapacities.map(formatCapacity).join(', ')}) over the
                    single available data period (
                    {activeDataset
                      ? `${formatDate(activeDataset.startDate)}–${formatDate(activeDataset.endDate)}, ${activeDataset.recordCount} days`
                      : 'the selected dataset'}
                    ). It is <strong>not</strong> a global optimum — other capacities
                    or different rainfall years may yield different results. Do not
                    treat this as a certified engineering recommendation.
                  </div>
                </CardContent>
              </Card>
            ) : (
              <Card>
                <CardContent className="py-6 flex items-center gap-3 text-muted-foreground">
                  <Droplets className="size-5 shrink-0" />
                  <p className="text-sm">
                    No recommendation could be derived from the tested scenarios. This
                    may occur if all scenarios perform similarly or if the results do
                    not contain enough differentiation to rank them. Review the
                    scenario cards and table above to make your own assessment.
                  </p>
                </CardContent>
              </Card>
            )}
          </section>
        </div>
      )}
        </TabsContent>

        <TabsContent value="custom" className="space-y-6 mt-4">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div>
                  <CardTitle>Multi-Parameter Scenario Builder</CardTitle>
                  <CardDescription>
                    Compare different roof areas, collection efficiencies, tank capacities, and daily water demands side-by-side.
                  </CardDescription>
                </div>
                <Button variant="outline" size="sm" onClick={handleAddCustomScenario}>
                  <Plus className="size-4" />
                  Add Scenario
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {customScenarios.map((sc, idx) => (
                <div
                  key={idx}
                  className="rounded-lg border border-border p-4 space-y-3 bg-muted/20"
                >
                  <div className="flex items-center justify-between gap-2">
                    <Input
                      value={sc.name}
                      onChange={(e) => updateCustomScenario(idx, 'name', e.target.value)}
                      placeholder="Scenario name"
                      className="max-w-sm font-medium"
                      aria-label={`Scenario ${idx + 1} name`}
                    />
                    {customScenarios.length > 1 && (
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => removeCustomScenario(idx)}
                        aria-label={`Remove ${sc.name}`}
                      >
                        <X className="size-4" />
                      </Button>
                    )}
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                    <div className="space-y-1">
                      <Label className="text-xs">Roof Area (m²)</Label>
                      <Input
                        type="number"
                        min={0}
                        step={1}
                        value={sc.roofArea}
                        onChange={(e) => updateCustomScenario(idx, 'roofArea', e.target.value)}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Efficiency (0–1)</Label>
                      <Input
                        type="number"
                        min={0}
                        max={1}
                        step={0.01}
                        value={sc.efficiency}
                        onChange={(e) => updateCustomScenario(idx, 'efficiency', e.target.value)}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Tank Capacity (L)</Label>
                      <Input
                        type="number"
                        min={1}
                        step={100}
                        value={sc.tankCapacity}
                        onChange={(e) => updateCustomScenario(idx, 'tankCapacity', e.target.value)}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Initial Storage (L)</Label>
                      <Input
                        type="number"
                        min={0}
                        step={50}
                        value={sc.initialStorage}
                        onChange={(e) => updateCustomScenario(idx, 'initialStorage', e.target.value)}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Daily Demand (L/d)</Label>
                      <Input
                        type="number"
                        min={0}
                        step={10}
                        value={sc.dailyDemand}
                        onChange={(e) => updateCustomScenario(idx, 'dailyDemand', e.target.value)}
                      />
                    </div>
                  </div>
                </div>
              ))}

              <div className="flex justify-end pt-2">
                <Button
                  size="lg"
                  onClick={() => void handleCompareCustom()}
                  disabled={customComparing || !activeId || customScenarios.length === 0}
                >
                  {customComparing && <Loader2 className="size-4 animate-spin" />}
                  {customComparing ? 'Comparing…' : 'Compare Custom Scenarios'}
                </Button>
              </div>
            </CardContent>
          </Card>

          {customError && (
            <ErrorState
              title="Custom comparison failed"
              message={customError}
              onRetry={handleCompareCustom}
            />
          )}

          {customResults && customResults.length > 0 && (
            <div className="space-y-6">
              <div className="rounded-lg border border-border bg-card p-4">
                <p className="text-sm font-medium text-foreground mb-3">
                  Multi-Parameter Scenario Comparison (Demand Met % &amp; Harvested vs Supplied)
                </p>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart
                    data={customResults.map((r) => ({
                      name: r.name,
                      demandMetPct: r.summary.demandMetPct,
                      harvestedKL: Math.round((r.summary.totalInflowLitres / 1000) * 100) / 100,
                      suppliedKL: Math.round((r.summary.totalSuppliedLitres / 1000) * 100) / 100,
                    }))}
                    margin={{ top: 4, right: 8, left: 0, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} />
                    <YAxis yAxisId="left" unit="%" domain={[0, 100]} tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} />
                    <YAxis yAxisId="right" orientation="right" unit=" kL" tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} />
                    <Tooltip
                      contentStyle={{
                        background: 'var(--popover)',
                        border: '1px solid var(--border)',
                        borderRadius: 'var(--radius)',
                        fontSize: 12,
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar yAxisId="left" dataKey="demandMetPct" fill="var(--chart-3)" name="Demand Met (%)" radius={[2, 2, 0, 0]} />
                    <Bar yAxisId="right" dataKey="harvestedKL" fill="var(--chart-1)" name="Harvested (kL)" radius={[2, 2, 0, 0]} />
                    <Bar yAxisId="right" dataKey="suppliedKL" fill="var(--chart-2)" name="Supplied (kL)" radius={[2, 2, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <Card>
                <CardContent className="p-0 overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Scenario</TableHead>
                        <TableHead className="text-right">Roof (m²)</TableHead>
                        <TableHead className="text-right">Eff.</TableHead>
                        <TableHead className="text-right">Tank (L)</TableHead>
                        <TableHead className="text-right">Demand (L/d)</TableHead>
                        <TableHead className="text-right">Harvested</TableHead>
                        <TableHead className="text-right">Supplied</TableHead>
                        <TableHead className="text-right">Overflow</TableHead>
                        <TableHead className="text-right">Shortage</TableHead>
                        <TableHead className="text-right">Demand Met %</TableHead>
                        <TableHead className="text-right">Final Storage</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {customResults.map((r) => (
                        <TableRow key={r.name}>
                          <TableCell className="font-medium">{r.name}</TableCell>
                          <TableCell className="text-right tabular-nums">{r.input.roofArea}</TableCell>
                          <TableCell className="text-right tabular-nums">{r.input.efficiency.toFixed(2)}</TableCell>
                          <TableCell className="text-right tabular-nums">{formatLitres(r.input.tankCapacity)}</TableCell>
                          <TableCell className="text-right tabular-nums">{formatLitres(r.input.dailyDemand)}</TableCell>
                          <TableCell className="text-right tabular-nums">{formatLitres(r.summary.totalInflowLitres)}</TableCell>
                          <TableCell className="text-right tabular-nums">{formatLitres(r.summary.totalSuppliedLitres)}</TableCell>
                          <TableCell className="text-right tabular-nums">{formatLitres(r.summary.totalOverflowLitres)}</TableCell>
                          <TableCell className="text-right tabular-nums">{formatLitres(r.summary.totalUnmetLitres)}</TableCell>
                          <TableCell className={`text-right tabular-nums font-semibold ${demandMetColor(r.summary.demandMetPct)}`}>
                            {formatPct(r.summary.demandMetPct)}
                          </TableCell>
                          <TableCell className="text-right tabular-nums">{formatLitres(r.summary.endStorageLitres)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* ---- Limitation Notice ---- */}
      <LimitationNotice>
        <strong>Scenario comparisons are planning estimates only.</strong> Results
        depend entirely on the single available rainfall data period — different
        years or seasonal patterns will produce different outcomes. Tank sizing
        recommendations are derived solely from the capacities you tested, not from
        all possible options. Efficiency coefficients, roof area, and demand values
        are user-supplied assumptions that have not been independently verified.
        These outputs should not replace a formal hydrology or engineering
        assessment.
      </LimitationNotice>
    </div>
  );
}
