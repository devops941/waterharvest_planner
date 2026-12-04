'use client';

import React, { useCallback, useRef, useState } from 'react';
import {
  Upload,
  FileText,
  Database,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  Info,
  RefreshCw,
  CloudUpload,
  CalendarDays,
  MapPin,
  BarChart3,
} from 'lucide-react';
import { toast } from 'sonner';

import PageHeader from '@/components/common/PageHeader';
import StatCard from '@/components/common/StatCard';
import EmptyState from '@/components/common/EmptyState';
import ErrorState from '@/components/common/ErrorState';
import LoadingState from '@/components/common/LoadingState';
import LimitationNotice from '@/components/common/LimitationNotice';
import DataSourceBadge from '@/components/common/DataSourceBadge';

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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

import { apiDelete, apiPost, apiUpload } from '@/lib/api/client';
import { useDatasets } from '@/lib/hooks/useDatasets';
import type { CsvParseResult, VerificationStatus } from '@/lib/types';
import type { DatasetDto } from '@/lib/hooks/useDatasets';
import { formatMm, formatNumber, formatDate } from '@/lib/format';
import { DISTRICTS } from '@/lib/constants';

// ---------------------------------------------------------------------------
// Types for API responses
// ---------------------------------------------------------------------------
interface ImportResult {
  datasetId: string;
  summary: {
    district: string | null;
    startDate: string | null;
    endDate: string | null;
    recordCount: number;
    totalRainfallMm: number;
  };
  insertedCount: number;
  errorsCount: number;
}

interface SeedResult {
  filesProcessed: number;
  results: Array<{
    file: string;
    insertedCount?: number;
    error?: string;
  }>;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function isDbNotConfiguredError(message: string): boolean {
  return (
    message.toLowerCase().includes('mongodb') ||
    message.toLowerCase().includes('database') ||
    message.toLowerCase().includes('db') ||
    message.toLowerCase().includes('503') ||
    message.toLowerCase().includes('not configured')
  );
}

const PREVIEW_ROW_LIMIT = 30;

// ---------------------------------------------------------------------------
// Sub-component: DropZone / file picker
// ---------------------------------------------------------------------------
interface DropZoneProps {
  file: File | null;
  onFile: (f: File) => void;
  disabled?: boolean;
}

function DropZone({ file, onFile, disabled }: DropZoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleDrop = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      setIsDragging(false);
      if (disabled) return;
      const dropped = e.dataTransfer.files[0];
      if (dropped && dropped.name.endsWith('.csv')) {
        onFile(dropped);
      } else {
        toast.error('Please drop a .csv file.');
      }
    },
    [disabled, onFile]
  );

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const picked = e.target.files?.[0];
      if (picked) onFile(picked);
      // reset so the same file can be re-selected
      e.target.value = '';
    },
    [onFile]
  );

  return (
    <div
      role="button"
      tabIndex={disabled ? -1 : 0}
      aria-label="Drop CSV file here or click to browse"
      onDragOver={(e) => {
        e.preventDefault();
        if (!disabled) setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={handleDrop}
      onClick={() => !disabled && inputRef.current?.click()}
      onKeyDown={(e) => {
        if ((e.key === 'Enter' || e.key === ' ') && !disabled)
          inputRef.current?.click();
      }}
      className={[
        'flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors cursor-pointer',
        isDragging
          ? 'border-primary bg-primary/5'
          : 'border-border bg-muted/30 hover:bg-muted/50',
        disabled ? 'pointer-events-none opacity-50' : '',
      ].join(' ')}
    >
      <input
        ref={inputRef}
        type="file"
        accept=".csv"
        className="sr-only"
        onChange={handleChange}
        disabled={disabled}
        aria-hidden="true"
      />
      {file ? (
        <>
          <FileText className="size-8 text-primary" />
          <div>
            <p className="font-medium text-foreground">{file.name}</p>
            <p className="text-xs text-muted-foreground">
              {(file.size / 1024).toFixed(1)} KB — click or drop to replace
            </p>
          </div>
        </>
      ) : (
        <>
          <CloudUpload className="size-8 text-muted-foreground" />
          <div>
            <p className="font-medium text-foreground">
              Drop a CSV file here, or click to browse
            </p>
            <p className="text-xs text-muted-foreground">
              Accepts .csv files. Expected columns: date, district,
              daily_rainfall_mm (optional: daily_normal_mm, source_file)
            </p>
          </div>
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Sub-component: Preview Results
// ---------------------------------------------------------------------------
interface PreviewResultsProps {
  result: CsvParseResult;
  fileName: string;
}

function PreviewResults({ result, fileName }: PreviewResultsProps) {
  const { summary, validRecords, errors, warnings } = result;
  const previewRows = validRecords.slice(0, PREVIEW_ROW_LIMIT);

  return (
    <div className="space-y-6 mt-4">
      {/* Summary StatCards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatCard
          title="Valid Records"
          value={formatNumber(summary.recordCount)}
          icon={<BarChart3 className="size-4" />}
          hint={
            errors.length > 0
              ? `${errors.length} row(s) rejected`
              : 'All rows valid'
          }
        />
        <StatCard
          title="Total Rainfall"
          value={formatMm(summary.totalRainfallMm)}
          icon={<CloudUpload className="size-4" />}
        />
        <StatCard
          title="Date Range"
          value={
            summary.startDate && summary.endDate
              ? `${formatDate(summary.startDate)} – ${formatDate(summary.endDate)}`
              : '—'
          }
          icon={<CalendarDays className="size-4" />}
        />
        <StatCard
          title="District"
          value={summary.district ?? '—'}
          icon={<MapPin className="size-4" />}
          hint={
            summary.sourceFiles.length > 0
              ? `Source: ${summary.sourceFiles.join(', ')}`
              : `File: ${fileName}`
          }
        />
      </div>

      {/* Valid Records Table */}
      {validRecords.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">
              Valid Records Preview
            </CardTitle>
            <CardDescription>
              Showing {previewRows.length} of {validRecords.length} valid
              records
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Daily Rainfall (mm)</TableHead>
                  <TableHead>Daily Normal (mm)</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {previewRows.map((r) => (
                  <TableRow key={r.date}>
                    <TableCell>{r.date}</TableCell>
                    <TableCell>{formatMm(r.dailyRainfallMm)}</TableCell>
                    <TableCell>
                      {r.dailyNormalMm !== null
                        ? formatMm(r.dailyNormalMm)
                        : '—'}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {validRecords.length > PREVIEW_ROW_LIMIT && (
              <p className="text-xs text-muted-foreground px-4 py-2 border-t">
                + {validRecords.length - PREVIEW_ROW_LIMIT} more rows not shown
              </p>
            )}
          </CardContent>
        </Card>
      )}

      {/* Errors */}
      {errors.length > 0 && (
        <Card className="border-destructive/30">
          <CardHeader>
            <CardTitle className="text-sm flex items-center gap-2 text-destructive">
              <AlertTriangle className="size-4" />
              Validation Errors ({errors.length})
            </CardTitle>
            <CardDescription>
              These rows were rejected and will not be imported.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Row</TableHead>
                  <TableHead>Field</TableHead>
                  <TableHead>Value</TableHead>
                  <TableHead>Message</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {errors.slice(0, 50).map((err, i) => (
                  <TableRow key={i} className="text-destructive/80">
                    <TableCell>{err.row}</TableCell>
                    <TableCell>
                      <code className="text-xs">{err.field}</code>
                    </TableCell>
                    <TableCell>
                      <code className="text-xs">{err.value}</code>
                    </TableCell>
                    <TableCell>{err.message}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {errors.length > 50 && (
              <p className="text-xs text-muted-foreground px-4 py-2 border-t">
                + {errors.length - 50} more errors not shown
              </p>
            )}
          </CardContent>
        </Card>
      )}

      {/* Warnings */}
      {warnings.length > 0 && (
        <Card className="border-secondary/30">
          <CardHeader>
            <CardTitle className="text-sm flex items-center gap-2 text-secondary-foreground">
              <Info className="size-4" />
              Warnings ({warnings.length})
            </CardTitle>
            <CardDescription>
              These issues were noted but rows were still kept.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {/* Group by type */}
              {summary.missingDates.length > 0 && (
                <li className="text-sm">
                  <Badge variant="outline" className="mr-2">
                    Missing Dates
                  </Badge>
                  {summary.missingDates.length} date(s) in range have no record
                  {summary.missingDates.length <= 10 && (
                    <span className="ml-1 text-muted-foreground">
                      ({summary.missingDates.join(', ')})
                    </span>
                  )}
                </li>
              )}
              {summary.duplicateDates.length > 0 && (
                <li className="text-sm">
                  <Badge variant="destructive" className="mr-2">
                    Duplicate Dates
                  </Badge>
                  {summary.duplicateDates.length} date(s) appeared more than
                  once — only first kept
                  {summary.duplicateDates.length <= 10 && (
                    <span className="ml-1 text-muted-foreground">
                      ({summary.duplicateDates.join(', ')})
                    </span>
                  )}
                </li>
              )}
              {warnings
                .filter(
                  (w) =>
                    w.type !== 'missing_date' && w.type !== 'duplicate'
                )
                .map((w, i) => (
                  <li key={i} className="text-sm flex gap-2">
                    <Badge variant="secondary">{w.type}</Badge>
                    <span>
                      {w.message}
                      {w.detail && (
                        <span className="text-muted-foreground ml-1">
                          — {w.detail}
                        </span>
                      )}
                    </span>
                  </li>
                ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Sub-component: Dataset row card
// ---------------------------------------------------------------------------
interface DatasetRowProps {
  dataset: DatasetDto;
  onDelete: (id: string) => void;
  deleting: boolean;
}

function DatasetRow({ dataset, onDelete, deleting }: DatasetRowProps) {
  const [confirmOpen, setConfirmOpen] = useState(false);

  const dateRange =
    dataset.startDate && dataset.endDate
      ? `${formatDate(dataset.startDate)} – ${formatDate(dataset.endDate)}`
      : undefined;

  return (
    <Card size="sm">
      <CardContent>
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap mb-1.5">
              <span className="font-medium text-foreground">
                {dataset.district}
              </span>
              <DataSourceBadge
                source={dataset.source}
                verificationStatus={dataset.verificationStatus}
                dateRange={dateRange}
              />
            </div>
            <div className="flex items-center gap-4 text-xs text-muted-foreground">
              <span>{formatNumber(dataset.recordCount)} records</span>
              <span>{formatMm(dataset.totalRainfallMm)} total</span>
              <span>Uploaded {formatDate(dataset.uploadedAt)}</span>
            </div>
          </div>
          <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
            <DialogTrigger
              render={
                <Button variant="destructive" size="sm" disabled={deleting} />
              }
            >
              <Trash2 className="size-3.5" />
              Delete
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Delete Dataset</DialogTitle>
                <DialogDescription>
                  This will permanently delete the dataset for{' '}
                  <strong>{dataset.district}</strong> ({dateRange ?? 'unknown range'}) and all{' '}
                  {formatNumber(dataset.recordCount)} associated records. This
                  action cannot be undone.
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setConfirmOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  disabled={deleting}
                  onClick={() => {
                    setConfirmOpen(false);
                    onDelete(dataset._id);
                  }}
                >
                  <Trash2 className="size-3.5" />
                  Delete Dataset
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Main Page
// ---------------------------------------------------------------------------
export default function RainfallUploadPage() {
  // Datasets state
  const { datasets, loading: dsLoading, error: dsError, refresh } = useDatasets();

  // Upload/preview state
  const [file, setFile] = useState<File | null>(null);
  const [district, setDistrict] = useState<string>('');
  const [sourceName, setSourceName] = useState<string>('');
  const [verificationStatus, setVerificationStatus] =
    useState<VerificationStatus>('unverified');

  const [previewing, setPreviewing] = useState(false);
  const [previewResult, setPreviewResult] = useState<CsvParseResult | null>(
    null
  );
  const [previewError, setPreviewError] = useState<string | null>(null);

  const [importing, setImporting] = useState(false);
  const [importDbError, setImportDbError] = useState<string | null>(null);

  // Seed state
  const [seeding, setSeeding] = useState(false);
  const [seedDbError, setSeedDbError] = useState<string | null>(null);

  // Deleting state
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // ---------------------------------------------------------------------------
  // Handlers
  // ---------------------------------------------------------------------------
  const handleFileSelect = useCallback((f: File) => {
    setFile(f);
    setPreviewResult(null);
    setPreviewError(null);
    setImportDbError(null);
    // Auto-populate source name from file
    setSourceName(f.name.replace(/\.csv$/i, ''));
  }, []);

  const handleValidateAndPreview = useCallback(async () => {
    if (!file) return;
    setPreviewing(true);
    setPreviewResult(null);
    setPreviewError(null);

    try {
      const fd = new FormData();
      fd.append('file', file, file.name);
      if (district) fd.append('district', district);
      const result = await apiUpload<CsvParseResult>(
        '/api/rainfall/upload?preview=1',
        fd,
      );
      setPreviewResult(result);
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Preview failed';
      setPreviewError(msg);
    } finally {
      setPreviewing(false);
    }
  }, [file, district]);

  const handleImport = useCallback(async () => {
    if (!file || !previewResult) return;
    setImporting(true);
    setImportDbError(null);

    try {
      const fd = new FormData();
      fd.append('file', file, file.name);
      fd.append('source', sourceName || file.name);
      fd.append('verificationStatus', verificationStatus);
      if (district) fd.append('district', district);

      const result = await apiUpload<ImportResult>('/api/rainfall/upload', fd);

      toast.success(
        `Imported ${formatNumber(result.insertedCount)} records successfully.` +
          (result.errorsCount > 0
            ? ` (${result.errorsCount} skipped)`
            : '')
      );

      // Reset upload state
      setFile(null);
      setPreviewResult(null);
      setPreviewError(null);
      setSourceName('');
      setDistrict('');
      setVerificationStatus('unverified');

      await refresh();
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Import failed';
      if (isDbNotConfiguredError(msg)) {
        setImportDbError(msg);
      } else {
        toast.error(`Import failed: ${msg}`);
      }
    } finally {
      setImporting(false);
    }
  }, [file, previewResult, sourceName, verificationStatus, district, refresh]);

  const handleSeed = useCallback(async () => {
    setSeeding(true);
    setSeedDbError(null);

    try {
      const result = await apiPost<SeedResult>('/api/rainfall/seed');
      toast.success(
        `Seeded ${result.filesProcessed} file(s) from /data folder.`
      );
      await refresh();
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Seed failed';
      if (isDbNotConfiguredError(msg)) {
        setSeedDbError(msg);
      } else {
        toast.error(`Seed failed: ${msg}`);
      }
    } finally {
      setSeeding(false);
    }
  }, [refresh]);

  const handleDelete = useCallback(
    async (id: string) => {
      setDeletingId(id);
      try {
        const res = await apiDelete<{ deleted: boolean; recordsDeleted?: number }>(
          `/api/rainfall/datasets/${id}`
        );
        const deleted = res.recordsDeleted ?? 0;
        toast.success(`Dataset deleted (${formatNumber(deleted)} records removed).`);
        await refresh();
      } catch (e) {
        const msg = e instanceof Error ? e.message : 'Delete failed';
        if (isDbNotConfiguredError(msg)) {
          toast.error('Cannot delete: database connection is unavailable.');
        } else {
          toast.error(`Delete failed: ${msg}`);
        }
      } finally {
        setDeletingId(null);
      }
    },
    [refresh]
  );

  // ---------------------------------------------------------------------------
  // Derived state
  // ---------------------------------------------------------------------------
  const canImport =
    previewResult !== null &&
    previewResult.validRecords.length > 0 &&
    !importing;

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------
  return (
    <div className="space-y-7">
      <PageHeader
        title="Rainfall Upload"
        description="Upload CSV rainfall data, preview and validate records, then manage saved datasets."
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={handleSeed}
            disabled={seeding}
            title="Import CSV files from the project's /data directory on the server"
          >
            <Database className="size-3.5" />
            {seeding ? 'Seeding…' : 'Seed from /data'}
          </Button>
        }
      />

      {/* Seed notice / error */}
      {seedDbError && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive flex gap-2">
          <AlertTriangle className="size-4 flex-shrink-0 mt-0.5" />
          <div>
            <strong>Database unavailable.</strong> Importing requires an active
            database connection. Preview and validation still work offline.
          </div>
        </div>
      )}

      <LimitationNotice />

      <Tabs defaultValue="upload" className="w-full">
        <TabsList>
          <TabsTrigger value="upload">
            <Upload className="size-3.5" />
            Upload &amp; Preview
          </TabsTrigger>
          <TabsTrigger value="datasets">
            <Database className="size-3.5" />
            Existing Datasets
            {datasets.length > 0 && (
              <Badge variant="secondary" className="ml-1">
                {datasets.length}
              </Badge>
            )}
          </TabsTrigger>
        </TabsList>

        {/* ---------------------------------------------------------------- */}
        {/* TAB 1: Upload & Preview                                          */}
        {/* ---------------------------------------------------------------- */}
        <TabsContent value="upload" className="space-y-5 mt-4">
          {/* Step 1 — File picker */}
          <Card>
            <CardHeader>
              <CardTitle>Step 1 — Select a CSV file</CardTitle>
              <CardDescription>
                The CSV should contain columns:{' '}
                <code className="font-mono text-xs">date</code>,{' '}
                <code className="font-mono text-xs">district</code>,{' '}
                <code className="font-mono text-xs">daily_rainfall_mm</code>.
                Optional columns:{' '}
                <code className="font-mono text-xs">daily_normal_mm</code>,{' '}
                <code className="font-mono text-xs">source_file</code>.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <DropZone
                file={file}
                onFile={handleFileSelect}
                disabled={previewing || importing}
              />

              {/* District hint (optional) */}
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="district-select">
                    Expected District{' '}
                    <span className="text-muted-foreground font-normal">
                      (optional)
                    </span>
                  </Label>
                  <Select
                    value={district}
                    onValueChange={(v) => setDistrict(v ?? '')}
                  >
                    <SelectTrigger id="district-select" className="w-full">
                      <SelectValue placeholder="Auto-detect from CSV" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="">Auto-detect from CSV</SelectItem>
                      {DISTRICTS.map((d) => (
                        <SelectItem key={d} value={d}>
                          {d}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <Button
                onClick={handleValidateAndPreview}
                disabled={!file || previewing || importing}
                size="sm"
              >
                {previewing ? (
                  <>
                    <RefreshCw className="size-3.5 animate-spin" />
                    Validating…
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="size-3.5" />
                    Validate &amp; Preview
                  </>
                )}
              </Button>
            </CardContent>
          </Card>

          {/* Preview Error */}
          {previewError && (
            <div className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive flex gap-2">
              <AlertTriangle className="size-4 flex-shrink-0 mt-0.5" />
              <div>
                <strong>Validation error:</strong> {previewError}
              </div>
            </div>
          )}

          {/* Previewing spinner */}
          {previewing && <LoadingState label="Validating CSV…" />}

          {/* Step 2 — Preview results */}
          {previewResult && file && (
            <>
              <Separator />
              <div>
                <h2 className="text-sm font-semibold text-foreground mb-1">
                  Step 2 — Preview Results
                </h2>
                <p className="text-xs text-muted-foreground mb-3">
                  Review the parsed data below. Errors show rows that will be
                  rejected; warnings are informational. Data has{' '}
                  <strong>not</strong> been saved yet.
                </p>
                <PreviewResults result={previewResult} fileName={file.name} />
              </div>

              <Separator />

              {/* Step 3 — Metadata + Import */}
              <Card>
                <CardHeader>
                  <CardTitle>Step 3 — Import Metadata</CardTitle>
                  <CardDescription>
                    Set the source and verification status before importing.
                    These are displayed alongside the dataset to inform users of
                    its provenance. The CSV has{' '}
                    <strong>not</strong> been independently verified against an
                    official meteorological record.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid sm:grid-cols-3 gap-4">
                    {/* Source */}
                    <div className="space-y-1.5">
                      <Label htmlFor="source-input">Source / Label</Label>
                      <Input
                        id="source-input"
                        value={sourceName}
                        onChange={(e) => setSourceName(e.target.value)}
                        placeholder={file?.name ?? 'e.g. IMD_Madurai_2023.csv'}
                      />
                      <p className="text-xs text-muted-foreground">
                        Defaults to the uploaded filename.
                      </p>
                    </div>

                    {/* Verification Status */}
                    <div className="space-y-1.5">
                      <Label htmlFor="status-select">
                        Verification Status
                      </Label>
                      <Select
                        value={verificationStatus}
                        onValueChange={(v) =>
                          setVerificationStatus((v ?? 'unverified') as VerificationStatus)
                        }
                      >
                        <SelectTrigger id="status-select" className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="unverified">Unverified</SelectItem>
                          <SelectItem value="provisional">Provisional</SelectItem>
                          <SelectItem value="verified">Verified</SelectItem>
                        </SelectContent>
                      </Select>
                      <p className="text-xs text-muted-foreground">
                        Default: <strong>Unverified</strong>. Use
                        &ldquo;Verified&rdquo; only when independently checked
                        against an official meteorological source.
                      </p>
                    </div>

                    {/* District (for import, pre-filled) */}
                    <div className="space-y-1.5">
                      <Label htmlFor="import-district">District</Label>
                      <Select
                        value={district}
                        onValueChange={(v) => setDistrict(v ?? '')}
                      >
                        <SelectTrigger id="import-district" className="w-full">
                          <SelectValue
                            placeholder={
                              previewResult.summary.district ??
                              'Auto-detected'
                            }
                          />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="">
                            {previewResult.summary.district
                              ? `Auto (${previewResult.summary.district})`
                              : 'Auto-detected'}
                          </SelectItem>
                          {DISTRICTS.map((d) => (
                            <SelectItem key={d} value={d}>
                              {d}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  {/* DB not configured warning */}
                  {importDbError && (
                    <div className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive flex gap-2">
                      <AlertTriangle className="size-4 flex-shrink-0 mt-0.5" />
                      <div>
                        <strong>Database unavailable.</strong> Importing requires
                        an active database connection on the backend server.
                        Preview and validation still work offline.
                      </div>
                    </div>
                  )}

                  <div className="flex items-center gap-3">
                    <Button
                      onClick={handleImport}
                      disabled={!canImport}
                      size="sm"
                    >
                      {importing ? (
                        <>
                          <RefreshCw className="size-3.5 animate-spin" />
                          Importing…
                        </>
                      ) : (
                        <>
                          <Upload className="size-3.5" />
                          Import to Database
                        </>
                      )}
                    </Button>
                    {!canImport && !importing && (
                      <p className="text-xs text-muted-foreground">
                        {previewResult.validRecords.length === 0
                          ? 'No valid records to import.'
                          : 'Complete the preview step first.'}
                      </p>
                    )}
                  </div>
                </CardContent>
              </Card>
            </>
          )}

          {/* Seed from /data section */}
          <Separator />
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Database className="size-4" />
                Seed from /data Folder
              </CardTitle>
              <CardDescription>
                If you have placed CSV files in the project&apos;s{' '}
                <code className="font-mono text-xs">/data</code> directory on
                the server, clicking &ldquo;Seed&rdquo; will import all of them
                at once. This is useful for initial setup or bulk import.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-xs text-muted-foreground">
                Place your CSV files in{' '}
                <code className="font-mono">
                  {'{project root}'}/data/*.csv
                </code>{' '}
                then click the button. The server reads those files directly —
                no browser upload needed.
              </p>
              {seedDbError && (
                <div className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive flex gap-2">
                  <AlertTriangle className="size-4 flex-shrink-0 mt-0.5" />
                  <div>
                    <strong>Database unavailable.</strong> Seeding requires an
                    active database connection on the backend server.
                  </div>
                </div>
              )}
              <Button
                variant="secondary"
                size="sm"
                onClick={handleSeed}
                disabled={seeding}
              >
                {seeding ? (
                  <>
                    <RefreshCw className="size-3.5 animate-spin" />
                    Seeding…
                  </>
                ) : (
                  <>
                    <Database className="size-3.5" />
                    Seed from /data Folder
                  </>
                )}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ---------------------------------------------------------------- */}
        {/* TAB 2: Existing Datasets                                         */}
        {/* ---------------------------------------------------------------- */}
        <TabsContent value="datasets" className="mt-4">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-foreground">
              {datasets.length > 0
                ? `${datasets.length} Dataset${datasets.length !== 1 ? 's' : ''}`
                : 'No Datasets'}
            </h2>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => void refresh()}
              disabled={dsLoading}
              aria-label="Refresh datasets"
            >
              <RefreshCw
                className={['size-3.5', dsLoading ? 'animate-spin' : ''].join(
                  ' '
                )}
              />
              Refresh
            </Button>
          </div>

          {dsLoading && <LoadingState label="Loading datasets…" rows={3} />}

          {!dsLoading && dsError && (
            <>
              {isDbNotConfiguredError(dsError) ? (
                <div className="rounded-lg border border-secondary/30 bg-secondary/5 px-4 py-3 text-sm text-muted-foreground flex gap-2">
                  <Info className="size-4 flex-shrink-0 mt-0.5 text-secondary-foreground" />
                  <div>
                    <strong>Database unavailable.</strong> Connect the backend
                    database to list saved datasets. Upload preview still works
                    offline.
                  </div>
                </div>
              ) : (
                <ErrorState
                  message={dsError}
                  onRetry={() => void refresh()}
                />
              )}
            </>
          )}

          {!dsLoading && !dsError && datasets.length === 0 && (
            <EmptyState
              icon={<Database className="size-10" />}
              title="No datasets yet"
              description="Upload a CSV file and import it to the database, or use the Seed from /data option."
              action={
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    // Switch to the upload tab programmatically via a simple
                    // approach: scroll and let the user click.
                    document
                      .querySelector('[data-slot="tabs-trigger"][value="upload"]')
                      ?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
                  }}
                >
                  <Upload className="size-3.5" />
                  Go to Upload
                </Button>
              }
            />
          )}

          {!dsLoading && !dsError && datasets.length > 0 && (
            <div className="space-y-3">
              {datasets.map((ds) => (
                <DatasetRow
                  key={ds._id}
                  dataset={ds}
                  onDelete={handleDelete}
                  deleting={deletingId === ds._id}
                />
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
