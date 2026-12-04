'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiGet } from '@/lib/api/client';
import type { VerificationStatus } from '@/lib/types';

export interface DatasetDto {
  _id: string;
  district: string;
  startDate: string;
  endDate: string;
  source: string;
  verificationStatus: VerificationStatus;
  recordCount: number;
  totalRainfallMm: number;
  uploadedAt: string;
}

const ACTIVE_KEY = 'whp.activeDatasetId';

function readActiveId(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(ACTIVE_KEY);
  } catch {
    return null;
  }
}

function writeActiveId(id: string | null) {
  if (typeof window === 'undefined') return;
  try {
    if (id) window.localStorage.setItem(ACTIVE_KEY, id);
    else window.localStorage.removeItem(ACTIVE_KEY);
  } catch {
    /* ignore storage errors */
  }
}

export interface UseDatasetsResult {
  datasets: DatasetDto[];
  activeId: string | null;
  activeDataset: DatasetDto | null;
  setActiveId: (id: string | null) => void;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
}

export function useDatasets(): UseDatasetsResult {
  const [datasets, setDatasets] = useState<DatasetDto[]>([]);
  const [activeId, setActiveIdState] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const setActiveId = useCallback((id: string | null) => {
    setActiveIdState(id);
    writeActiveId(id);
  }, []);

  const applyFetched = useCallback((list: DatasetDto[]) => {
    setDatasets(list);
    const stored = readActiveId();
    const storedExists = stored && list.some((d) => d._id === stored);
    const next = storedExists ? stored : list[0]?._id ?? null;
    setActiveIdState(next);
    if (next !== stored) writeActiveId(next);
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiGet<DatasetDto[]>('/api/rainfall/datasets');
      applyFetched(Array.isArray(data) ? data : []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load datasets');
      setDatasets([]);
    } finally {
      setLoading(false);
    }
  }, [applyFetched]);

  useEffect(() => {
    let active = true;
    apiGet<DatasetDto[]>('/api/rainfall/datasets')
      .then((data) => {
        if (!active) return;
        applyFetched(Array.isArray(data) ? data : []);
        setError(null);
      })
      .catch((e) => {
        if (!active) return;
        setError(e instanceof Error ? e.message : 'Failed to load datasets');
        setDatasets([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [applyFetched]);

  const activeDataset = datasets.find((d) => d._id === activeId) ?? null;

  return {
    datasets,
    activeId,
    activeDataset,
    setActiveId,
    loading,
    error,
    refresh,
  };
}
