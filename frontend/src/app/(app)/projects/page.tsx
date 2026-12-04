'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Building2,
  Droplets,
  Eye,
  FolderKanban,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';

import PageHeader from '@/components/common/PageHeader';
import EmptyState from '@/components/common/EmptyState';
import ErrorState from '@/components/common/ErrorState';
import LoadingState from '@/components/common/LoadingState';
import TankStorageChart from '@/components/charts/TankStorageChart';

import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

import { apiDelete, apiGet } from '@/lib/api/client';
import { formatArea, formatDate, formatLitres, formatPct } from '@/lib/format';

interface SiteProfileDto {
  _id: string;
  buildingName: string;
  district: string;
  roofArea: number;
  roofMaterial: string;
  efficiency: number;
  initialStorage: number;
  createdAt: string;
}

interface TankScenarioDto {
  _id: string;
  tankCapacity: number;
  initialStorage: number;
  dailyDemand: number;
  efficiency: number;
  roofArea: number;
  createdAt: string;
}

interface ScenarioDetailDto {
  scenario: TankScenarioDto;
  results: Array<{
    date: string;
    rainfall: number;
    inflow: number;
    overflow: number;
    suppliedDemand: number;
    unmetDemand: number;
    finalStorage: number;
  }>;
}

export default function ProjectsPage() {
  const [profiles, setProfiles] = useState<SiteProfileDto[]>([]);
  const [scenarios, setScenarios] = useState<TankScenarioDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [detailLoading, setDetailLoading] = useState(false);
  const [selectedDetail, setSelectedDetail] = useState<ScenarioDetailDto | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [profs, scens] = await Promise.all([
        apiGet<SiteProfileDto[]>('/api/site-profiles'),
        apiGet<TankScenarioDto[]>('/api/scenarios'),
      ]);
      setProfiles(Array.isArray(profs) ? profs : []);
      setScenarios(Array.isArray(scens) ? scens : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load saved projects');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      apiGet<SiteProfileDto[]>('/api/site-profiles'),
      apiGet<TankScenarioDto[]>('/api/scenarios'),
    ])
      .then(([profs, scens]) => {
        if (!active) return;
        setProfiles(Array.isArray(profs) ? profs : []);
        setScenarios(Array.isArray(scens) ? scens : []);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error ? err.message : 'Failed to load saved projects',
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleInspectScenario = async (id: string) => {
    setDetailLoading(true);
    try {
      const detail = await apiGet<ScenarioDetailDto>(`/api/scenarios/${id}`);
      setSelectedDetail(detail);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load scenario details');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleDeleteScenario = async (id: string) => {
    try {
      await apiDelete(`/api/scenarios/${id}`);
      setScenarios((prev) => prev.filter((s) => s._id !== id));
      if (selectedDetail?.scenario._id === id) {
        setSelectedDetail(null);
      }
      toast.success('Saved scenario deleted.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Delete failed');
    }
  };

  return (
    <div className="space-y-7">
      <PageHeader
        title="Saved Projects & Scenarios"
        description="Browse saved site profiles and persisted tank simulation scenarios stored in MongoDB."
        actions={
          <div className="flex gap-2">
            <Button variant="outline" size="sm" render={<Link href="/site-profile" />}>
              <Building2 className="size-3.5" />
              New Site Profile
            </Button>
            <Button size="sm" render={<Link href="/tank-simulator" />}>
              <Droplets className="size-3.5" />
              New Simulation
            </Button>
          </div>
        }
      />

      {loading && <LoadingState label="Loading saved projects…" rows={4} />}

      {!loading && error && (
        <ErrorState
          title="Could not load saved projects"
          message={error}
          onRetry={() => void loadData()}
        />
      )}

      {!loading && !error && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Site Profiles */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span>Saved Site Profiles</span>
                <Badge variant="secondary">{profiles.length}</Badge>
              </CardTitle>
              <CardDescription>
                Roof dimensions, materials, and collection efficiencies
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {profiles.length === 0 ? (
                <EmptyState
                  icon={<Building2 className="size-8" />}
                  title="No saved sites"
                  description="Create a building profile on the Site & Roof Profile page."
                  action={
                    <Button size="sm" render={<Link href="/site-profile" />}>
                      Create Site Profile
                    </Button>
                  }
                />
              ) : (
                profiles.map((p) => (
                  <div
                    key={p._id}
                    className="rounded-lg border border-border px-3 py-2.5 flex items-center justify-between gap-2"
                  >
                    <div>
                      <p className="font-medium text-sm">{p.buildingName}</p>
                      <p className="text-xs text-muted-foreground">
                        {p.district} · {formatArea(p.roofArea)} · {p.roofMaterial} ·{' '}
                        {formatPct(p.efficiency * 100)} eff.
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      render={<Link href="/site-profile" />}
                    >
                      Manage
                    </Button>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          {/* Saved Tank Scenarios */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span>Saved Tank Simulations</span>
                <Badge variant="secondary">{scenarios.length}</Badge>
              </CardTitle>
              <CardDescription>
                Simulations saved from the Tank Simulator
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {scenarios.length === 0 ? (
                <EmptyState
                  icon={<FolderKanban className="size-8" />}
                  title="No saved simulations"
                  description="Check 'Save this scenario' when running a simulation in the Tank Simulator."
                  action={
                    <Button size="sm" render={<Link href="/tank-simulator" />}>
                      Open Tank Simulator
                    </Button>
                  }
                />
              ) : (
                scenarios.map((s) => (
                  <div
                    key={s._id}
                    className="rounded-lg border border-border px-3 py-2.5 flex items-center justify-between gap-2"
                  >
                    <div>
                      <p className="font-medium text-sm">
                        {formatLitres(s.tankCapacity)} Tank · {s.roofArea} m² Roof
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Demand: {formatLitres(s.dailyDemand)}/day · Eff:{' '}
                        {(s.efficiency * 100).toFixed(0)}% · Saved {formatDate(s.createdAt)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => void handleInspectScenario(s._id)}
                        title="View daily simulation results"
                      >
                        <Eye className="size-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => void handleDeleteScenario(s._id)}
                        title="Delete scenario"
                      >
                        <Trash2 className="size-4 text-destructive" />
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {detailLoading && <LoadingState label="Loading saved simulation results…" rows={3} />}

      {selectedDetail && !detailLoading && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div>
                <CardTitle>
                  Scenario Results — {formatLitres(selectedDetail.scenario.tankCapacity)} Tank
                </CardTitle>
                <CardDescription>
                  Roof {selectedDetail.scenario.roofArea} m² · Efficiency{' '}
                  {(selectedDetail.scenario.efficiency * 100).toFixed(0)}% · Demand{' '}
                  {formatLitres(selectedDetail.scenario.dailyDemand)}/day
                </CardDescription>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setSelectedDetail(null)}
              >
                Close
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <TankStorageChart
              data={selectedDetail.results.map((r) => ({
                date: r.date.slice(0, 10),
                finalStorage: r.finalStorage,
                overflowLitres: r.overflow,
              }))}
              title="Persisted Daily Tank Storage & Overflow"
              height={260}
            />
            <div className="max-h-72 overflow-auto rounded-lg border border-border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead className="text-right">Rain (mm)</TableHead>
                    <TableHead className="text-right">Inflow (L)</TableHead>
                    <TableHead className="text-right">Overflow (L)</TableHead>
                    <TableHead className="text-right">Supplied (L)</TableHead>
                    <TableHead className="text-right">Unmet (L)</TableHead>
                    <TableHead className="text-right">Final Storage (L)</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {selectedDetail.results.map((r, idx) => (
                    <TableRow key={idx}>
                      <TableCell className="font-mono text-xs">
                        {formatDate(r.date)}
                      </TableCell>
                      <TableCell className="text-right text-xs">
                        {r.rainfall.toFixed(1)}
                      </TableCell>
                      <TableCell className="text-right text-xs">
                        {r.inflow.toFixed(0)}
                      </TableCell>
                      <TableCell className="text-right text-xs">
                        {r.overflow.toFixed(0)}
                      </TableCell>
                      <TableCell className="text-right text-xs">
                        {r.suppliedDemand.toFixed(0)}
                      </TableCell>
                      <TableCell className="text-right text-xs">
                        {r.unmetDemand.toFixed(0)}
                      </TableCell>
                      <TableCell className="text-right text-xs">
                        {r.finalStorage.toFixed(0)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
