'use client';

import React, { useState } from 'react';
import { toast } from 'sonner';
import { Building2, Pencil, Star, Trash2 } from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import EmptyState from '@/components/common/EmptyState';
import LoadingState from '@/components/common/LoadingState';

import { formatArea, formatLitres, formatPct } from '@/lib/format';
import type { ISiteProfile } from './ProfileForm';

// ------------------------------------------------------------------ props

interface ProfileListProps {
  profiles: ISiteProfile[];
  loading: boolean;
  activeSiteId: string | null;
  onEdit: (profile: ISiteProfile) => void;
  onDelete: (id: string) => Promise<void>;
  onSetActive: (id: string) => void;
}

// ------------------------------------------------------------------ component

export default function ProfileList({
  profiles,
  loading,
  activeSiteId,
  onEdit,
  onDelete,
  onSetActive,
}: ProfileListProps) {
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [candidateId, setCandidateId] = useState<string | null>(null);

  function openConfirm(id: string) {
    setCandidateId(id);
    setConfirmOpen(true);
  }

  async function handleConfirmDelete() {
    if (!candidateId) return;
    setDeletingId(candidateId);
    setConfirmOpen(false);
    try {
      await onDelete(candidateId);
      toast.success('Profile deleted.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete profile.');
    } finally {
      setDeletingId(null);
      setCandidateId(null);
    }
  }

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Saved Profiles</CardTitle>
        </CardHeader>
        <CardContent>
          <LoadingState label="Loading profiles…" rows={3} />
        </CardContent>
      </Card>
    );
  }

  if (profiles.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Saved Profiles</CardTitle>
        </CardHeader>
        <CardContent>
          <EmptyState
            icon={<Building2 className="size-10" />}
            title="No profiles yet"
            description="Fill in the form and save your first site profile."
          />
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span>Saved Profiles</span>
            <Badge variant="secondary">{profiles.length}</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 p-0 pb-4">
          {profiles.map((p) => {
            const isActive = p._id === activeSiteId;
            const isDeleting = deletingId === p._id;

            return (
              <div
                key={p._id}
                className={`mx-4 rounded-lg border px-4 py-3 transition-colors ${
                  isActive
                    ? 'border-primary/40 bg-primary/5'
                    : 'border-border bg-card'
                }`}
              >
                {/* Header row */}
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-medium text-sm truncate">
                        {p.buildingName}
                      </span>
                      {isActive && (
                        <Badge variant="default" className="shrink-0 text-[10px] h-4 px-1.5">
                          <Star className="size-2.5 mr-0.5" /> Active
                        </Badge>
                      )}
                      <Badge variant="outline" className="shrink-0 text-[10px] h-4 px-1.5">
                        {p.district}
                      </Badge>
                    </div>
                    {p.siteDescription && (
                      <p className="text-xs text-muted-foreground mt-0.5 truncate">
                        {p.siteDescription}
                      </p>
                    )}
                  </div>
                  {/* Actions */}
                  <div className="flex items-center gap-1 shrink-0">
                    {!isActive && (
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        title="Set as active profile"
                        onClick={() => onSetActive(p._id)}
                      >
                        <Star className="size-3.5" />
                        <span className="sr-only">Set active</span>
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      title="Edit profile"
                      onClick={() => onEdit(p)}
                      disabled={isDeleting}
                    >
                      <Pencil className="size-3.5" />
                      <span className="sr-only">Edit</span>
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      title="Delete profile"
                      onClick={() => openConfirm(p._id)}
                      disabled={isDeleting}
                      className="text-destructive hover:text-destructive"
                    >
                      <Trash2 className="size-3.5" />
                      <span className="sr-only">Delete</span>
                    </Button>
                  </div>
                </div>

                {/* Stats row */}
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                  <span>
                    Area:{' '}
                    <strong className="text-foreground">{formatArea(p.roofArea)}</strong>
                  </span>
                  <span>
                    Material:{' '}
                    <strong className="text-foreground">{p.roofMaterial}</strong>
                  </span>
                  <span>
                    Efficiency:{' '}
                    <strong className="text-foreground">
                      {formatPct(p.efficiency * 100)}
                    </strong>
                  </span>
                  <span>
                    Initial storage:{' '}
                    <strong className="text-foreground">
                      {formatLitres(p.initialStorage)}
                    </strong>
                  </span>
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* Delete confirmation dialog */}
      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogTrigger className="hidden" aria-hidden />
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete profile?</DialogTitle>
            <DialogDescription>
              {candidateId
                ? `"${profiles.find((p) => p._id === candidateId)?.buildingName ?? 'This profile'}" will be permanently deleted. This cannot be undone.`
                : 'This profile will be permanently deleted.'}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmOpen(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleConfirmDelete}>
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
