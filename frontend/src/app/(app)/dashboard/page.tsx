'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  CalendarDays,
  CloudRain,
  Droplets,
  Gauge,
  Hourglass,
  Layers,
  RefreshCw,
  Upload,
  Waves,
  TrendingDown,
} from 'lucide-react';
import { toast } from 'sonner';

import PageHeader from '@/components/common/PageHeader';
import StatCard from '@/components/common/StatCard';
import EmptyState from '@/components/common/EmptyState';
import ErrorState from '@/components/common/ErrorState';
import LoadingState from '@/components/common/LoadingState';
import LimitationNotice from '@/components/common/LimitationNotice';
import DataSourceBadge from '@/components/common/DataSourceBadge';
import DatasetSelector from '@/components/common/DatasetSelector';
import {
  DemandVsSupplyChart,
  RainfallBarChart,
  RainfallVsNormalChart,
  ScenarioComparisonChart,
  TankStorageChart,
} from '@/components/charts';

import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';

import { useDatasets } from '@/lib/hooks/useDatasets';
import { apiGet, apiPost } from '@/lib/api/client';
import {
  formatDate,
  formatLitres,
  formatMm,
  formatNumber,
  formatPct,
} from '@/lib/format';
import { PRESET_TANK_CAPACITIES } from '@/lib/constants';
import type {
  DailyHarvest,
  RainfallAggregate,
  RainfallRecord,
  ScenarioResult,
  SimulationOutput,
} from '@/lib/types';

interface SiteProfileDto {
  _id: string;
  buildingName: string;
  district: string;
  roofArea: number;
  roofMaterial: string;
  efficiency: number;
  initialStorage: number;
}

interface SummaryDto {
  aggregate: RainfallAggregate;
  startDate: string | null;
  endDate: string | null;
  recordCount: number;
}

interface HarvestDto {
  daily: DailyHarvest[];
  totalLitres: number;
  efficiencyLossLitres: number;
  totalRainfallMm: number;
  dayCount: number;
  isFullYear: boolean;
}

interface CompareDto {
  results: ScenarioResult[];
  recommendation: { tankCapacity: number; reason: string } | null;
}

export default function DashboardPage() {
  const {
    datasets,
    activeId,
    activeDataset,
    setActiveId,
    loading: dsLoading,
    error: dsError,
    refresh: refreshDatasets,
  } = useDatasets();

  // Active site profile + editable parameters (defaults are standard planning assumptions)
  const [activeProfile, setActiveProfile] = useState<SiteProfileDto | null>(null);
  const [roofArea, setRoofArea] = useState<string>('150');
  const [efficiency, setEfficiency] = useState<string>('0.8');
  const [tankCapacity, setTankCapacity] = useState<string>('5000');
  const [initialStorage, setInitialStorage] = useState<string>('0');
  const [dailyDemand, setDailyDemand] = useState<string>('200');

  // Analytics state from backend APIs
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [analyticsError, setAnalyticsError] = useState<string | null>(null);
  const [records, setRecords] = useState<RainfallRecord[]>([]);
  const [rainfallSummary, setRainfallSummary] = useState<SummaryDto | null>(null);
  const [harvestData, setHarvestData] = useState<HarvestDto | null>(null);
  const [simOutput, setSimOutput] = useState<SimulationOutput | null>(null);
  const [scenarioData, setScenarioData] = useState<CompareDto | null>(null);

  // Load saved active site profile on mount if available
  useEffect(() => {
    let active = true;
    let siteId: string | null = null;
    try {
      siteId = window.localStorage.getItem('whp.activeSiteId');
    } catch {
      siteId = null;
    }

    const loadProfile = siteId
      ? apiGet<SiteProfileDto>(`/api/site-profiles/${siteId}`).catch(() => null)
      : apiGet<SiteProfileDto[]>('/api/site-profiles')
          .then((list) => (Array.isArray(list) && list.length > 0 ? list[0] : null))
          .catch(() => null);

    loadProfile.then((profile) => {
      if (!active || !profile) return;
      setActiveProfile(profile);
      setRoofArea(String(profile.roofArea));
      setEfficiency(String(profile.efficiency));
      setInitialStorage(String(profile.initialStorage));
    });

    return () => {
      active = false;
    };
  }, []);

  const runDashboardAnalytics = useCallback(
    async (
      datasetId: string,
      params: {
        area: number;
        eff: number;
        cap: number;
        init: number;
        demand: number;
      },
    ) => {
      setAnalyticsLoading(true);
      setAnalyticsError(null);
      try {
        const validCapacities = PRESET_TANK_CAPACITIES.filter(
          (c) => c >= params.init,
        );
        const capacitiesToTest =
          validCapacities.length > 0 ? validCapacities : [params.cap];

        const [recs, summ, harvest, sim, compare] = await Promise.all([
          apiGet<RainfallRecord[]>(`/api/rainfall/records?datasetId=${datasetId}`),
          apiGet<SummaryDto>(`/api/rainfall/summary?datasetId=${datasetId}`),
          apiPost<HarvestDto>('/api/calculate/harvest', {
            datasetId,
            roofArea: params.area,
            efficiency: params.eff,
          }),
          apiPost<SimulationOutput>('/api/simulate/tank', {
            datasetId,
            tankCapacity: params.cap,
            initialStorage: params.init,
            dailyDemand: params.demand,
            efficiency: params.eff,
            roofArea: params.area,
          }),
          apiPost<CompareDto>('/api/scenarios/compare', {
            datasetId,
            initialStorage: params.init,
            dailyDemand: params.demand,
            efficiency: params.eff,
            roofArea: params.area,
            capacities: capacitiesToTest,
          }),
        ]);

        setRecords(Array.isArray(recs) ? recs : []);
        setRainfallSummary(summ);
        setHarvestData(harvest);
        setSimOutput(sim);
        setScenarioData(compare);
      } catch (err) {
        setAnalyticsError(
          err instanceof Error ? err.message : 'Failed to compute dashboard analytics',
        );
      } finally {
        setAnalyticsLoading(false);
      }
    },
    [],
  );

  // Trigger analytics whenever active dataset changes (and inputs are valid)
  useEffect(() => {
    if (!activeId) return;
    const area = parseFloat(roofArea);
    const eff = parseFloat(efficiency);
    const cap = parseFloat(tankCapacity);
    const init = parseFloat(initialStorage);
    const demand = parseFloat(dailyDemand);

    if (
      isNaN(area) ||
      area < 0 ||
      isNaN(eff) ||
      eff < 0 ||
      eff > 1 ||
      isNaN(cap) ||
      cap <= 0 ||
      isNaN(init) ||
      init < 0 ||
      init > cap ||
      isNaN(demand) ||
      demand < 0
    ) {
      return;
    }

    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) {
        void runDashboardAnalytics(activeId, { area, eff, cap, init, demand });
      }
    });
    return () => {
      cancelled = true;
    };
    // Intentionally only auto-run on dataset change or initial profile load; user clicks Update for parameter tweaks
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId, activeProfile?._id]);

  const handleRecalculate = () => {
    if (!activeId) return;
    const area = parseFloat(roofArea);
    const eff = parseFloat(efficiency);
    const cap = parseFloat(tankCapacity);
    const init = parseFloat(initialStorage);
    const demand = parseFloat(dailyDemand);

    if (isNaN(area) || area <= 0) {
      toast.error('Roof area must be > 0 m².');
      return;
    }
    if (isNaN(eff) || eff < 0 || eff > 1) {
      toast.error('Collection efficiency must be between 0 and 1.');
      return;
    }
    if (isNaN(cap) || cap <= 0) {
      toast.error('Tank capacity must be > 0 L.');
      return;
    }
    if (isNaN(init) || init < 0 || init > cap) {
      toast.error('Initial storage must be between 0 and tank capacity.');
      return;
    }
    if (isNaN(demand) || demand < 0) {
      toast.error('Daily demand must be >= 0 L.');
      return;
    }

    void runDashboardAnalytics(activeId, { area, eff, cap, init, demand });
  };

  const dailyRainfallData = useMemo(
    () =>
      records.map((r) => ({
        date: r.date,
        rainfallMm: r.dailyRainfallMm,
      })),
    [records],
  );

  const normalVsActualData = useMemo(
    () =>
      records.map((r) => ({
        date: r.date,
        rainfallMm: r.dailyRainfallMm,
        normalMm: r.dailyNormalMm,
      })),
    [records],
  );

  const tankStorageData = useMemo(
    () =>
      (simOutput?.results ?? []).map((r) => ({
        date: r.date,
        finalStorage: r.finalStorage,
        overflowLitres: r.overflowLitres,
      })),
    [simOutput],
  );

  const demandVsSupplyData = useMemo(
    () =>
      (simOutput?.results ?? []).map((r) => ({
        date: r.date,
        demand: r.suppliedDemand + r.unmetDemand,
        supplied: r.suppliedDemand,
      })),
    [simOutput],
  );

  const scenarioChartData = useMemo(
    () =>
      (scenarioData?.results ?? []).map((r) => ({
        tankCapacity: r.tankCapacity,
        demandMetPct: r.summary.demandMetPct,
        totalOverflowLitres: r.summary.totalOverflowLitres,
      })),
    [scenarioData],
  );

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
          dateRange={`${formatDate(activeDataset.startDate)}–${formatDate(activeDataset.endDate)}`}
        />
      )}
    </div>
  );

  if (dsLoading) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Analytics Dashboard"
          description="Live rainwater harvesting, storage, overflow, and demand analytics."
        />
        <LoadingState label="Loading datasets…" rows={4} />
      </div>
    );
  }

  if (dsError) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Analytics Dashboard"
          description="Live rainwater harvesting, storage, overflow, and demand analytics."
        />
        <ErrorState
          title="Could not load datasets"
          message={dsError}
          onRetry={() => void refreshDatasets()}
        />
      </div>
    );
  }

  if (datasets.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Analytics Dashboard"
          description="Live rainwater harvesting, storage, overflow, and demand analytics."
        />
        <EmptyState
          icon={<CloudRain className="size-12" />}
          title="No rainfall dataset uploaded yet"
          description="Upload a daily rainfall CSV (such as Madurai_Daily_Rainfall_November_2026_Clean.csv) to compute real dashboard metrics, charts, and tank simulations."
          action={
            <div className="flex flex-wrap gap-2 justify-center">
              <Button render={<Link href="/rainfall/upload" />}>
                <Upload className="size-4" />
                Upload Rainfall CSV
              </Button>
              <Button variant="outline" render={<Link href="/site-profile" />}>
                <Layers className="size-4" />
                Configure Site Profile
              </Button>
            </div>
          }
        />
        <LimitationNotice />
      </div>
    );
  }

  const agg = rainfallSummary?.aggregate;
  const simSum = simOutput?.summary;
  const isFullYear = harvestData?.isFullYear ?? false;

  return (
    <div className="space-y-7">
      <PageHeader
        title="Analytics Dashboard"
        description="Real-time rainwater harvesting metrics calculated from your imported rainfall dataset and site configuration."
        actions={headerActions}
      />

      {/* Data Coverage Indicator */}
      {activeDataset && (
        <Card className="border-primary/20 bg-primary/[0.04]">
          <CardContent className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-2.5">
              <CalendarDays className="size-4 text-primary mt-0.5 flex-shrink-0" />
              <div className="text-sm">
                <span className="font-medium text-foreground">
                  Data Coverage:{' '}
                  {formatDate(activeDataset.startDate)} – {formatDate(activeDataset.endDate)}
                </span>{' '}
                <span className="text-muted-foreground">
                  ({formatNumber(activeDataset.recordCount)} days recorded
                  {agg ? `, ${agg.rainyDays} rainy days` : ''})
                </span>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Source: <strong>{activeDataset.source}</strong> · Status:{' '}
                  <strong className="capitalize">{activeDataset.verificationStatus}</strong>.{' '}
                  {!isFullYear &&
                    'Partial-period dataset — values reflect only the recorded dates and are not annual statistics.'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Badge variant={isFullYear ? 'default' : 'secondary'}>
                {isFullYear ? 'Full Year Coverage' : `${activeDataset.recordCount}-Day Period`}
              </Badge>
              {activeProfile && (
                <Badge variant="outline">Site: {activeProfile.buildingName}</Badge>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Parameter Control Strip */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div>
              <CardTitle className="text-base">Active Site &amp; Tank Parameters</CardTitle>
              <CardDescription>
                {activeProfile
                  ? `Pre-filled from "${activeProfile.buildingName}". Adjust values and update to recalculate.`
                  : 'Adjust roof and tank inputs below or configure a saved site profile.'}
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" render={<Link href="/site-profile" />}>
                Manage Sites
              </Button>
              <Button
                size="sm"
                onClick={handleRecalculate}
                disabled={analyticsLoading || !activeId}
              >
                <RefreshCw className={`size-3.5 ${analyticsLoading ? 'animate-spin' : ''}`} />
                Update Analytics
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            <div className="space-y-1">
              <Label htmlFor="dash-area" className="text-xs">Roof Area (m²)</Label>
              <Input
                id="dash-area"
                type="number"
                min={1}
                step={1}
                value={roofArea}
                onChange={(e) => setRoofArea(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="dash-eff" className="text-xs">Efficiency (0–1)</Label>
              <Input
                id="dash-eff"
                type="number"
                min={0}
                max={1}
                step={0.01}
                value={efficiency}
                onChange={(e) => setEfficiency(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="dash-cap" className="text-xs">Tank Capacity (L)</Label>
              <Input
                id="dash-cap"
                type="number"
                min={100}
                step={100}
                value={tankCapacity}
                onChange={(e) => setTankCapacity(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="dash-init" className="text-xs">Initial Storage (L)</Label>
              <Input
                id="dash-init"
                type="number"
                min={0}
                step={50}
                value={initialStorage}
                onChange={(e) => setInitialStorage(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="dash-demand" className="text-xs">Daily Demand (L/day)</Label>
              <Input
                id="dash-demand"
                type="number"
                min={0}
                step={10}
                value={dailyDemand}
                onChange={(e) => setDailyDemand(e.target.value)}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {analyticsLoading && <LoadingState label="Computing harvesting & tank analytics…" rows={4} />}

      {!analyticsLoading && analyticsError && (
        <ErrorState
          title="Analytics calculation error"
          message={analyticsError}
          onRetry={handleRecalculate}
        />
      )}

      {!analyticsLoading && !analyticsError && agg && harvestData && simSum && (
        <>
          {/* KPI Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <StatCard
              title="Total Rainfall"
              value={formatMm(agg.totalRainfallMm)}
              icon={<CloudRain className="size-4" />}
              hint={`Mean ${formatMm(agg.meanDailyMm)}/day · Max ${formatMm(agg.maxDailyMm)}`}
              tone="blue"
            />
            <StatCard
              title="Estimated Collection"
              value={formatLitres(harvestData.totalLitres)}
              icon={<Droplets className="size-4" />}
              hint={`${formatLitres(harvestData.efficiencyLossLitres)} run-off loss`}
              tone="teal"
            />
            <StatCard
              title="Demand Met"
              value={formatPct(simSum.demandMetPct)}
              icon={<Gauge className="size-4" />}
              hint={`${simSum.daysFullyMet ?? 0} of ${simSum.days} days fully met`}
              tone="emerald"
            />
            <StatCard
              title="Water Supplied"
              value={formatLitres(simSum.totalSuppliedLitres)}
              icon={<Droplets className="size-4" />}
              hint={`Of ${formatLitres(simSum.totalDemandLitres)} demand`}
              tone="emerald"
            />
            <StatCard
              title="Tank Overflow"
              value={formatLitres(simSum.totalOverflowLitres)}
              icon={<Waves className="size-4" />}
              hint="Spill when storage exceeds capacity"
              tone="amber"
            />
            <StatCard
              title="Unmet Demand"
              value={formatLitres(simSum.totalUnmetLitres)}
              icon={<TrendingDown className="size-4" />}
              hint={`End storage: ${formatLitres(simSum.endStorageLitres)}`}
              tone="rose"
            />
          </div>

          {/* Usable Water Duration & Storage Autonomy */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <StatCard
              title="Usable Days Covered"
              value={`${simSum.daysFullyMet ?? 0} / ${simSum.days}`}
              unit="days"
              icon={<CalendarDays className="size-4" />}
              hint={`${simSum.daysWithSupply ?? 0} day(s) supplied water from the tank`}
              tone="teal"
            />
            <StatCard
              title="Remaining Storage Autonomy"
              value={
                simSum.remainingAutonomyDays != null
                  ? simSum.remainingAutonomyDays.toFixed(1)
                  : '—'
              }
              unit={simSum.remainingAutonomyDays != null ? 'more days' : undefined}
              icon={<Hourglass className="size-4" />}
              hint={
                simSum.remainingAutonomyDays != null
                  ? `Extra dry days ${formatLitres(simSum.endStorageLitres)} end storage will last`
                  : 'Zero daily demand configured'
              }
              tone="violet"
            />
          </div>

          {/* Rainfall Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <RainfallBarChart
              data={dailyRainfallData}
              title="Daily Rainfall (mm)"
              height={280}
            />
            <RainfallVsNormalChart
              data={normalVsActualData}
              title="Actual vs Normal Rainfall (mm)"
              height={280}
            />
          </div>

          {/* Tank Storage & Demand Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <TankStorageChart
              data={tankStorageData}
              title="Tank Storage & Overflow Analysis (L)"
              height={280}
            />
            <DemandVsSupplyChart
              data={demandVsSupplyData}
              title="Daily Water Demand vs Supplied (L)"
              height={280}
            />
          </div>

          {/* Scenario Comparison Chart */}
          <ScenarioComparisonChart
            data={scenarioChartData}
            title="Tank Capacity Comparison (Demand Met % vs Overflow)"
            height={300}
          />
          {scenarioData?.recommendation && (
            <div className="rounded-lg border border-primary/20 bg-primary/5 px-4 py-3 text-xs text-muted-foreground">
              <strong className="text-foreground">Scenario Note:</strong>{' '}
              {scenarioData.recommendation.reason}
            </div>
          )}
        </>
      )}

      <LimitationNotice />
    </div>
  );
}
