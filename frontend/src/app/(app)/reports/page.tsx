'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Download,
  FileSpreadsheet,
  FileText,
  Loader2,
  Trash2,
  Upload,
} from 'lucide-react';
import { toast } from 'sonner';

import PageHeader from '@/components/common/PageHeader';
import DatasetSelector from '@/components/common/DatasetSelector';
import DataSourceBadge from '@/components/common/DataSourceBadge';
import EmptyState from '@/components/common/EmptyState';
import ErrorState from '@/components/common/ErrorState';
import LoadingState from '@/components/common/LoadingState';
import LimitationNotice from '@/components/common/LimitationNotice';
import StatCard from '@/components/common/StatCard';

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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

import { useDatasets } from '@/lib/hooks/useDatasets';
import {
  apiDelete,
  apiDownloadBlob,
  apiGet,
  apiPost,
} from '@/lib/api/client';
import {
  formatDate,
  formatLitres,
  formatMm,
  formatPct,
} from '@/lib/format';
import type {
  MonthlyHarvest,
  RainfallAggregate,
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

interface SavedReportDto {
  _id: string;
  reportName: string;
  meta: Record<string, unknown>;
  createdAt: string;
}

interface ComputedReportDto {
  reportName: string;
  generatedAt: string;
  site: {
    buildingName: string;
    district: string;
    roofMaterial: string;
    roofArea: number;
    efficiency: number;
    initialStorage: number;
  };
  tankConfig: {
    tankCapacity: number;
    initialStorage: number;
    dailyDemand: number;
  };
  dataset: {
    district: string;
    source: string;
    verificationStatus: string;
    startDate: string | null;
    endDate: string | null;
    recordCount: number;
    isFullYear: boolean;
  };
  rainfallSummary: RainfallAggregate;
  harvestSummary: {
    totalLitres: number;
    theoreticalAt100Litres: number;
    efficiencyLossLitres: number;
    byMonth: MonthlyHarvest[];
  };
  tankSimulation: SimulationOutput;
  capacityComparison: ScenarioResult[];
  capacityRecommendation: { tankCapacity: number; reason: string } | null;
  assumptionsAndLimitations: string[];
}

export default function ReportsPage() {
  const {
    datasets,
    activeId,
    activeDataset,
    setActiveId,
    loading: dsLoading,
    error: dsError,
  } = useDatasets();

  const [profiles, setProfiles] = useState<SiteProfileDto[]>([]);
  const [selectedSiteId, setSelectedSiteId] = useState<string>('');
  const [reportName, setReportName] = useState<string>(
    'Rainwater Harvesting Assessment Report',
  );
  const [roofArea, setRoofArea] = useState<string>('150');
  const [efficiency, setEfficiency] = useState<string>('0.8');
  const [tankCapacity, setTankCapacity] = useState<string>('5000');
  const [initialStorage, setInitialStorage] = useState<string>('0');
  const [dailyDemand, setDailyDemand] = useState<string>('200');

  const [previewData, setPreviewData] = useState<ComputedReportDto | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [downloadingCsv, setDownloadingCsv] = useState(false);

  const [savedReports, setSavedReports] = useState<SavedReportDto[]>([]);
  const [reportsLoading, setReportsLoading] = useState(false);

  const loadSavedReports = useCallback(async () => {
    setReportsLoading(true);
    try {
      const list = await apiGet<SavedReportDto[]>('/api/reports');
      setSavedReports(Array.isArray(list) ? list : []);
    } catch {
      setSavedReports([]);
    } finally {
      setReportsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    apiGet<SiteProfileDto[]>('/api/site-profiles')
      .then((list) => {
        if (!active || !Array.isArray(list) || list.length === 0) return;
        setProfiles(list);
        const storedId =
          typeof window !== 'undefined'
            ? window.localStorage.getItem('whp.activeSiteId')
            : null;
        const chosen = list.find((p) => p._id === storedId) ?? list[0];
        if (chosen) {
          setSelectedSiteId(chosen._id);
          setRoofArea(String(chosen.roofArea));
          setEfficiency(String(chosen.efficiency));
          setInitialStorage(String(chosen.initialStorage));
        }
      })
      .catch(() => {
        /* DB optional */
      });

    apiGet<SavedReportDto[]>('/api/reports')
      .then((list) => {
        if (active) setSavedReports(Array.isArray(list) ? list : []);
      })
      .catch(() => {
        if (active) setSavedReports([]);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSiteChange = (id: string) => {
    setSelectedSiteId(id);
    const p = profiles.find((item) => item._id === id);
    if (p) {
      setRoofArea(String(p.roofArea));
      setEfficiency(String(p.efficiency));
      setInitialStorage(String(p.initialStorage));
    }
  };

  const buildPayload = (saveReport = false) => {
    const area = parseFloat(roofArea);
    const eff = parseFloat(efficiency);
    const cap = parseFloat(tankCapacity);
    const init = parseFloat(initialStorage);
    const demand = parseFloat(dailyDemand);

    if (!activeId) throw new Error('Select a rainfall dataset first.');
    if (isNaN(area) || area <= 0) throw new Error('Roof area must be > 0.');
    if (isNaN(eff) || eff < 0 || eff > 1)
      throw new Error('Efficiency must be between 0 and 1.');
    if (isNaN(cap) || cap <= 0) throw new Error('Tank capacity must be > 0.');
    if (isNaN(init) || init < 0 || init > cap)
      throw new Error('Initial storage must be between 0 and tank capacity.');
    if (isNaN(demand) || demand < 0)
      throw new Error('Daily demand must be >= 0.');

    return {
      reportName: reportName.trim() || 'WaterHarvest Planning Report',
      datasetId: activeId,
      siteId: selectedSiteId || undefined,
      roofArea: area,
      efficiency: eff,
      tankCapacity: cap,
      initialStorage: init,
      dailyDemand: demand,
      saveReport,
    };
  };

  const handlePreview = async () => {
    try {
      const payload = buildPayload(false);
      setPreviewing(true);
      const data = await apiPost<ComputedReportDto>('/api/reports/preview', payload);
      setPreviewData(data);
      toast.success('Report preview generated from live dataset.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Preview failed');
    } finally {
      setPreviewing(false);
    }
  };

  const handleDownloadPdf = async () => {
    try {
      const payload = buildPayload(true);
      setDownloadingPdf(true);
      await apiDownloadBlob(
        '/api/reports/generate-pdf',
        payload,
        'waterharvest-report.pdf',
      );
      toast.success('PDF report downloaded.');
      void loadSavedReports();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'PDF export failed');
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleDownloadCsv = async () => {
    try {
      const payload = buildPayload(true);
      setDownloadingCsv(true);
      await apiDownloadBlob(
        '/api/reports/export-csv',
        payload,
        'waterharvest-report.csv',
      );
      toast.success('CSV report downloaded.');
      void loadSavedReports();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'CSV export failed');
    } finally {
      setDownloadingCsv(false);
    }
  };

  const handleDeleteReport = async (id: string) => {
    try {
      await apiDelete(`/api/reports/${id}`);
      setSavedReports((prev) => prev.filter((r) => r._id !== id));
      toast.success('Saved report entry removed.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Delete failed');
    }
  };

  if (dsLoading) {
    return (
      <div>
        <PageHeader
          title="Reports & Exports"
          description="Generate downloadable PDF and CSV assessment reports with real calculated data."
        />
        <LoadingState label="Loading datasets…" rows={3} />
      </div>
    );
  }

  if (dsError) {
    return (
      <div>
        <PageHeader title="Reports & Exports" />
        <ErrorState title="Could not load datasets" message={dsError} />
      </div>
    );
  }

  if (datasets.length === 0) {
    return (
      <div>
        <PageHeader
          title="Reports & Exports"
          description="Generate downloadable PDF and CSV assessment reports with real calculated data."
        />
        <EmptyState
          icon={<FileText className="size-10" />}
          title="No rainfall datasets found"
          description="Upload a rainfall CSV dataset before generating PDF or CSV reports."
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

  return (
    <div className="space-y-7">
      <PageHeader
        title="Reports & Exports"
        description="Generate comprehensive PDF and CSV rainwater harvesting reports directly from the backend."
        actions={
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
        }
      />

      <Card>
        <CardHeader>
          <CardTitle>Report Configuration</CardTitle>
          <CardDescription>
            Reports include site details, dataset provenance, rainfall summary, harvesting calculations, tank water balance, scenario comparison, and assumptions.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="report-name">Report Title</Label>
              <Input
                id="report-name"
                value={reportName}
                onChange={(e) => setReportName(e.target.value)}
                placeholder="e.g. Madurai Rooftop RWH Assessment"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="report-site">Site Profile (optional)</Label>
              <select
                id="report-site"
                value={selectedSiteId}
                onChange={(e) => handleSiteChange(e.target.value)}
                className="h-9 w-full rounded-lg border border-input bg-card px-3 text-sm"
              >
                <option value="">Custom parameters below</option>
                {profiles.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.buildingName} ({p.roofArea} m², {(p.efficiency * 100).toFixed(0)}%)
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            <div className="space-y-1">
              <Label className="text-xs">Roof Area (m²)</Label>
              <Input
                type="number"
                min={1}
                value={roofArea}
                onChange={(e) => setRoofArea(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Efficiency (0–1)</Label>
              <Input
                type="number"
                min={0}
                max={1}
                step={0.01}
                value={efficiency}
                onChange={(e) => setEfficiency(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Tank Capacity (L)</Label>
              <Input
                type="number"
                min={100}
                step={100}
                value={tankCapacity}
                onChange={(e) => setTankCapacity(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Initial Storage (L)</Label>
              <Input
                type="number"
                min={0}
                value={initialStorage}
                onChange={(e) => setInitialStorage(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Daily Demand (L/d)</Label>
              <Input
                type="number"
                min={0}
                value={dailyDemand}
                onChange={(e) => setDailyDemand(e.target.value)}
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <Button
              variant="outline"
              onClick={() => void handlePreview()}
              disabled={previewing || !activeId}
            >
              {previewing ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <FileText className="size-4" />
              )}
              Preview Report Data
            </Button>

            <Button
              onClick={() => void handleDownloadPdf()}
              disabled={downloadingPdf || !activeId}
            >
              {downloadingPdf ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Download className="size-4" />
              )}
              Download PDF Report
            </Button>

            <Button
              variant="secondary"
              onClick={() => void handleDownloadCsv()}
              disabled={downloadingCsv || !activeId}
            >
              {downloadingCsv ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <FileSpreadsheet className="size-4" />
              )}
              Export CSV Report
            </Button>
          </div>
        </CardContent>
      </Card>

      {previewData && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              title="Total Rainfall"
              value={formatMm(previewData.rainfallSummary.totalRainfallMm)}
              hint={`${previewData.dataset.recordCount} days (${previewData.dataset.verificationStatus})`}
              tone="blue"
            />
            <StatCard
              title="Estimated Harvest"
              value={formatLitres(previewData.harvestSummary.totalLitres)}
              hint={`Roof ${previewData.site.roofArea} m² · ${(previewData.site.efficiency * 100).toFixed(0)}% eff.`}
              tone="teal"
            />
            <StatCard
              title="Demand Met"
              value={formatPct(previewData.tankSimulation.summary.demandMetPct)}
              hint={`${formatLitres(previewData.tankSimulation.summary.totalSuppliedLitres)} supplied`}
              tone="emerald"
            />
            <StatCard
              title="Tank Overflow"
              value={formatLitres(previewData.tankSimulation.summary.totalOverflowLitres)}
              hint={`End storage ${formatLitres(previewData.tankSimulation.summary.endStorageLitres)}`}
              tone="amber"
            />
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Capacity Comparison Summary</CardTitle>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Tank Capacity</TableHead>
                    <TableHead className="text-right">Collected</TableHead>
                    <TableHead className="text-right">Supplied</TableHead>
                    <TableHead className="text-right">Overflow</TableHead>
                    <TableHead className="text-right">Shortage</TableHead>
                    <TableHead className="text-right">Demand Met %</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {previewData.capacityComparison.map((c) => (
                    <TableRow key={c.tankCapacity}>
                      <TableCell className="font-medium">
                        {formatLitres(c.tankCapacity)}
                      </TableCell>
                      <TableCell className="text-right">
                        {formatLitres(c.summary.totalInflowLitres)}
                      </TableCell>
                      <TableCell className="text-right">
                        {formatLitres(c.summary.totalSuppliedLitres)}
                      </TableCell>
                      <TableCell className="text-right">
                        {formatLitres(c.summary.totalOverflowLitres)}
                      </TableCell>
                      <TableCell className="text-right">
                        {formatLitres(c.summary.totalUnmetLitres)}
                      </TableCell>
                      <TableCell className="text-right font-semibold">
                        {formatPct(c.summary.demandMetPct)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Assumptions &amp; Limitations Included in Report</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="list-disc list-inside space-y-1 text-xs text-muted-foreground">
                {previewData.assumptionsAndLimitations.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Report Export History */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Export History</CardTitle>
          <CardDescription>
            Metadata logs of previously generated reports stored in MongoDB.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {reportsLoading ? (
            <LoadingState label="Loading report history…" rows={2} />
          ) : savedReports.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No saved report history yet. Download a PDF or CSV report above to log it.
            </p>
          ) : (
            <div className="space-y-2">
              {savedReports.map((r) => (
                <div
                  key={r._id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2 text-sm"
                >
                  <div>
                    <p className="font-medium">{r.reportName}</p>
                    <p className="text-xs text-muted-foreground">
                      Created {formatDate(r.createdAt)}
                      {typeof r.meta?.demandMetPct === 'number' && (
                        <>
                          {' '}·{' '}
                          <Badge variant="outline" className="ml-1">
                            {formatPct(r.meta.demandMetPct)} demand met
                          </Badge>
                        </>
                      )}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => void handleDeleteReport(r._id)}
                    aria-label="Delete report entry"
                  >
                    <Trash2 className="size-4 text-destructive" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <LimitationNotice />
    </div>
  );
}
