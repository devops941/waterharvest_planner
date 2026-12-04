'use client';

import { useCallback, useEffect, useState } from 'react';
import { Layers } from 'lucide-react';

import PageHeader from '@/components/common/PageHeader';
import LimitationNotice from '@/components/common/LimitationNotice';
import ErrorState from '@/components/common/ErrorState';
import StatCard from '@/components/common/StatCard';

import { apiDelete, apiGet } from '@/lib/api/client';
import { formatArea } from '@/lib/format';

import ProfileForm, { type ISiteProfile } from './ProfileForm';
import ProfileList from './ProfileList';

function isDbUnavailableError(msg: string): boolean {
  const lower = msg.toLowerCase();
  return (
    lower.includes('database not configured') ||
    lower.includes('mongodb') ||
    lower.includes('503')
  );
}

function readStoredActiveSiteId(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return localStorage.getItem('whp.activeSiteId');
  } catch {
    return null;
  }
}

export default function SiteProfilePage() {
  const [profiles, setProfiles] = useState<ISiteProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [dbUnavailable, setDbUnavailable] = useState(false);
  const [editingProfile, setEditingProfile] = useState<ISiteProfile | null>(null);
  const [activeSiteId, setActiveSiteId] = useState<string | null>(readStoredActiveSiteId);

  const fetchProfiles = useCallback(async () => {
    setLoading(true);
    setFetchError(null);
    try {
      const data = await apiGet<ISiteProfile[]>('/api/site-profiles');
      setProfiles(data);
      setDbUnavailable(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (isDbUnavailableError(msg)) {
        setDbUnavailable(true);
        setProfiles([]);
        setFetchError(null);
      } else {
        setFetchError(msg);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    apiGet<ISiteProfile[]>('/api/site-profiles')
      .then((data) => {
        if (!active) return;
        setProfiles(data);
        setDbUnavailable(false);
        setFetchError(null);
      })
      .catch((err) => {
        if (!active) return;
        const msg = err instanceof Error ? err.message : String(err);
        if (isDbUnavailableError(msg)) {
          setDbUnavailable(true);
          setProfiles([]);
          setFetchError(null);
        } else {
          setFetchError(msg);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  function handleSaved(saved: ISiteProfile) {
    setProfiles((prev) => {
      const idx = prev.findIndex((p) => p._id === saved._id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = saved;
        return next;
      }
      return [saved, ...prev];
    });
    setActiveSiteId(saved._id);
    setEditingProfile(null);
  }

  async function handleDelete(id: string) {
    await apiDelete(`/api/site-profiles/${id}`);
    setProfiles((prev) => prev.filter((p) => p._id !== id));
    if (activeSiteId === id) {
      setActiveSiteId(null);
      try {
        localStorage.removeItem('whp.activeSiteId');
      } catch {
        // ignore
      }
    }
  }

  function handleSetActive(id: string) {
    setActiveSiteId(id);
    try {
      localStorage.setItem('whp.activeSiteId', id);
    } catch {
      // ignore
    }
  }

  function handleCancelEdit() {
    setEditingProfile(null);
  }

  const activeProfile = profiles.find((p) => p._id === activeSiteId) ?? null;

  return (
    <div className="space-y-7">
      <PageHeader
        title="Site & Roof Profile"
        description="Configure your rooftop catchment area, material, and efficiency. Saved profiles are used across all simulations."
      />

      {dbUnavailable && (
        <div
          className="rounded-lg border border-secondary/40 bg-secondary/5 px-4 py-3 text-sm text-muted-foreground"
          role="status"
          aria-live="polite"
        >
          <strong>Database connection unavailable.</strong> Saving profiles
          requires an active database connection. You can still compute roof
          area and plan your harvest using the form below.
        </div>
      )}

      {activeProfile && (
        <StatCard
          title="Active profile"
          value={activeProfile.buildingName}
          unit={activeProfile.district}
          icon={<Layers className="size-4" />}
          hint={`${formatArea(activeProfile.roofArea)} catchment · ${activeProfile.roofMaterial} · ${(activeProfile.efficiency * 100).toFixed(0)}% efficiency`}
        />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        <div>
          <ProfileForm
            key={editingProfile?._id ?? 'new'}
            editingProfile={editingProfile}
            onSaved={handleSaved}
            onCancelEdit={handleCancelEdit}
            dbUnavailable={dbUnavailable}
          />
        </div>

        <div className="space-y-4">
          {fetchError ? (
            <ErrorState
              title="Could not load profiles"
              message={fetchError}
              onRetry={fetchProfiles}
            />
          ) : (
            <ProfileList
              profiles={profiles}
              loading={loading}
              activeSiteId={activeSiteId}
              onEdit={(p) => {
                setEditingProfile(p);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onDelete={handleDelete}
              onSetActive={handleSetActive}
            />
          )}
        </div>
      </div>

      <LimitationNotice>
        <strong>Efficiency assumptions are editable planning values only.</strong> The
        default run-off coefficients (Concrete 80%, Metal sheet 90%, Tiles 75%, Other
        70%) are starting points drawn from common rainwater harvesting literature. They
        are <em>not</em> certified engineering values. Adjust them based on roof slope,
        surface condition, local standards, and professional advice. Results are
        indicative estimates and should not replace a formal hydrology assessment.
      </LimitationNotice>
    </div>
  );
}
