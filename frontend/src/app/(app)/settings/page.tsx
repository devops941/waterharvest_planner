'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Database,
  RefreshCw,
  Server,
  Trash2,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';

import PageHeader from '@/components/common/PageHeader';
import LimitationNotice from '@/components/common/LimitationNotice';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

import { apiGet } from '@/lib/api/client';
import {
  DEFAULT_EFFICIENCY_BY_MATERIAL,
  DISTRICTS,
  PRESET_TANK_CAPACITIES,
} from '@/lib/constants';
import { formatLitres } from '@/lib/format';

interface HealthStatus {
  status: string;
  dbConfigured: boolean;
  dbConnected: boolean;
  readyState: number;
}

export default function SettingsPage() {
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [healthError, setHealthError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  const apiBase =
    process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

  const checkHealth = useCallback(async () => {
    setChecking(true);
    setHealthError(null);
    try {
      const res = await apiGet<HealthStatus>('/api/health');
      setHealth(res);
    } catch (err) {
      setHealth(null);
      setHealthError(
        err instanceof Error ? err.message : 'Unable to reach backend server',
      );
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    apiGet<HealthStatus>('/api/health')
      .then((res) => {
        if (!active) return;
        setHealth(res);
        setHealthError(null);
      })
      .catch((err) => {
        if (!active) return;
        setHealth(null);
        setHealthError(
          err instanceof Error ? err.message : 'Unable to reach backend server',
        );
      });
    return () => {
      active = false;
    };
  }, []);

  const clearLocalSelections = () => {
    try {
      window.localStorage.removeItem('whp.activeDatasetId');
      window.localStorage.removeItem('whp.activeSiteId');
      toast.success('Cleared active dataset & site selections from browser storage.');
    } catch {
      toast.error('Unable to access localStorage.');
    }
  };

  return (
    <div className="space-y-7">
      <PageHeader
        title="Settings & System Status"
        description="Inspect backend API connectivity, MongoDB Atlas configuration, and default planning assumptions."
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => void checkHealth()}
            disabled={checking}
          >
            <RefreshCw className={`size-3.5 ${checking ? 'animate-spin' : ''}`} />
            Refresh Status
          </Button>
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Server className="size-4 text-primary" />
              Backend API Connection
            </CardTitle>
            <CardDescription>
              Configured endpoint: <code className="text-xs">{apiBase}</code>
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {health ? (
              <div className="flex items-center gap-2 text-accent">
                <CheckCircle2 className="size-4" />
                <span>Backend API is online ({health.status})</span>
              </div>
            ) : (
              <div className="flex items-center gap-2 text-destructive">
                <XCircle className="size-4" />
                <span>{healthError ?? 'Backend unreachable'}</span>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Database className="size-4 text-primary" />
              MongoDB Atlas Persistence
            </CardTitle>
            <CardDescription>
              Configured via backend server environment
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex items-center gap-2">
              <span className="text-muted-foreground">URI Configured:</span>
              <Badge variant={health?.dbConfigured ? 'default' : 'secondary'}>
                {health?.dbConfigured ? 'Yes' : 'No'}
              </Badge>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-muted-foreground">Connection State:</span>
              <Badge variant={health?.dbConnected ? 'default' : 'outline'}>
                {health?.dbConnected ? 'Connected' : 'Disconnected'}
              </Badge>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Expected Rainfall CSV Format</CardTitle>
          <CardDescription>
            Required schema for Madurai_Daily_Rainfall_November_2026_Clean.csv or custom uploads
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div className="rounded-lg bg-muted/50 p-3 font-mono text-xs overflow-x-auto">
            date,district,daily_rainfall_mm,daily_normal_mm,source_file
          </div>
          <ul className="list-disc list-inside text-xs text-muted-foreground space-y-1">
            <li>Supported districts: {DISTRICTS.join(', ')} (or any valid district string in CSV)</li>
            <li>Zero rainfall observations (0 mm) are preserved as valid dry-day records.</li>
            <li>Duplicates, missing dates, negative values, and malformed rows are validated and reported.</li>
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Default Planning Assumptions</CardTitle>
          <CardDescription>
            Editable starting points used in forms and quick-picks
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div>
            <p className="font-medium mb-2">Roof Material Run-off Coefficients</p>
            <ul className="space-y-1 text-xs text-muted-foreground">
              {Object.entries(DEFAULT_EFFICIENCY_BY_MATERIAL).map(([mat, eff]) => (
                <li key={mat} className="flex justify-between max-w-xs">
                  <span>{mat}</span>
                  <span className="font-medium text-foreground">{(eff * 100).toFixed(0)}% ({eff})</span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="font-medium mb-2">Preset Tank Capacities</p>
            <div className="flex flex-wrap gap-1.5">
              {PRESET_TANK_CAPACITIES.map((cap) => (
                <Badge key={cap} variant="outline">
                  {formatLitres(cap)}
                </Badge>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Browser Workspace Preferences</CardTitle>
          <CardDescription>
            Reset locally remembered active dataset and active site profile selections.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button variant="outline" size="sm" onClick={clearLocalSelections}>
            <Trash2 className="size-3.5" />
            Clear Local Selection Cache
          </Button>
        </CardContent>
      </Card>

      <LimitationNotice />
    </div>
  );
}
