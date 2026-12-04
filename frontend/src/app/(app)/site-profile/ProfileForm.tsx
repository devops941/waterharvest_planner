'use client';

import React, { useId, useState } from 'react';
import { toast } from 'sonner';
import { Building2, RotateCcw, Save } from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import StatCard from '@/components/common/StatCard';

import {
  DISTRICTS,
  ROOF_MATERIALS,
  DEFAULT_EFFICIENCY_BY_MATERIAL,
} from '@/lib/constants';
import { formatArea } from '@/lib/format';
import { apiPost, apiPut } from '@/lib/api/client';
import type { RoofMaterial } from '@/lib/types';

export interface ISiteProfile {
  _id: string;
  buildingName: string;
  district: string;
  siteDescription?: string;
  roofLength?: number;
  roofWidth?: number;
  roofArea: number;
  roofMaterial: RoofMaterial;
  efficiency: number;
  initialStorage: number;
  createdAt: string;
}

interface FormValues {
  buildingName: string;
  district: string;
  siteDescription: string;
  roofLength: string;
  roofWidth: string;
  roofArea: string;
  roofMaterial: RoofMaterial;
  efficiency: string;
  initialStorage: string;
}

interface FormErrors {
  buildingName?: string;
  district?: string;
  roofLength?: string;
  roofWidth?: string;
  roofArea?: string;
  efficiency?: string;
  initialStorage?: string;
}

function calcRectangularArea(lengthM: number, widthM: number): number {
  return Math.round(lengthM * widthM * 100) / 100;
}

function defaultForm(): FormValues {
  return {
    buildingName: '',
    district: DISTRICTS[0],
    siteDescription: '',
    roofLength: '',
    roofWidth: '',
    roofArea: '',
    roofMaterial: 'Concrete',
    efficiency: String(DEFAULT_EFFICIENCY_BY_MATERIAL['Concrete']),
    initialStorage: '0',
  };
}

function profileToForm(p: ISiteProfile): FormValues {
  return {
    buildingName: p.buildingName,
    district: p.district,
    siteDescription: p.siteDescription ?? '',
    roofLength: p.roofLength != null ? String(p.roofLength) : '',
    roofWidth: p.roofWidth != null ? String(p.roofWidth) : '',
    roofArea: String(p.roofArea),
    roofMaterial: p.roofMaterial,
    efficiency: String(p.efficiency),
    initialStorage: String(p.initialStorage),
  };
}

function validate(values: FormValues): FormErrors {
  const errors: FormErrors = {};

  if (!values.buildingName.trim()) {
    errors.buildingName = 'Building name is required.';
  }
  if (!values.district.trim()) {
    errors.district = 'District is required.';
  }

  const len = values.roofLength !== '' ? Number(values.roofLength) : NaN;
  if (values.roofLength !== '' && (isNaN(len) || len <= 0)) {
    errors.roofLength = 'Roof length must be > 0.';
  }

  const wid = values.roofWidth !== '' ? Number(values.roofWidth) : NaN;
  if (values.roofWidth !== '' && (isNaN(wid) || wid <= 0)) {
    errors.roofWidth = 'Roof width must be > 0.';
  }

  const area = Number(values.roofArea);
  if (values.roofArea === '' || isNaN(area) || area <= 0) {
    errors.roofArea = 'Roof area (catchment) must be > 0 m².';
  }

  const eff = Number(values.efficiency);
  if (values.efficiency === '' || isNaN(eff) || eff < 0 || eff > 1) {
    errors.efficiency = 'Efficiency must be a number between 0 and 1.';
  }

  const stor = Number(values.initialStorage);
  if (values.initialStorage === '' || isNaN(stor) || stor < 0) {
    errors.initialStorage = 'Initial storage must be >= 0 litres.';
  }

  return errors;
}

interface ProfileFormProps {
  editingProfile: ISiteProfile | null;
  onSaved: (profile: ISiteProfile) => void;
  onCancelEdit: () => void;
  dbUnavailable: boolean;
}

export default function ProfileForm({
  editingProfile,
  onSaved,
  onCancelEdit,
  dbUnavailable,
}: ProfileFormProps) {
  const uid = useId();

  const [areaMode, setAreaMode] = useState<'auto' | 'manual'>(() =>
    editingProfile
      ? editingProfile.roofLength && editingProfile.roofWidth
        ? 'auto'
        : 'manual'
      : 'auto',
  );

  const [values, setValues] = useState<FormValues>(() =>
    editingProfile ? profileToForm(editingProfile) : defaultForm(),
  );
  const [touched, setTouched] = useState<Partial<Record<keyof FormValues, boolean>>>({});
  const [submitting, setSubmitting] = useState(false);

  const computedArea: number | null = (() => {
    const l = Number(values.roofLength);
    const w = Number(values.roofWidth);
    if (values.roofLength && values.roofWidth && l > 0 && w > 0) {
      return calcRectangularArea(l, w);
    }
    return null;
  })();

  const errors = validate(values);
  const isValid = Object.keys(errors).length === 0;

  function touch(field: keyof FormValues) {
    setTouched((prev) => ({ ...prev, [field]: true }));
  }

  function fieldError(field: keyof FormErrors) {
    return touched[field] ? errors[field] : undefined;
  }

  function set(field: keyof FormValues, value: string) {
    setValues((prev) => {
      const next = { ...prev, [field]: value };
      if (areaMode === 'auto' && (field === 'roofLength' || field === 'roofWidth')) {
        const l = Number(next.roofLength);
        const w = Number(next.roofWidth);
        if (next.roofLength && next.roofWidth && l > 0 && w > 0) {
          next.roofArea = String(calcRectangularArea(l, w));
        }
      }
      return next;
    });
  }

  function handleMaterialChange(material: string | null) {
    if (material === null) return;
    const mat = material as RoofMaterial;
    const defaultEff = DEFAULT_EFFICIENCY_BY_MATERIAL[mat];
    setValues((prev) => ({
      ...prev,
      roofMaterial: mat,
      efficiency: String(defaultEff),
    }));
    touch('roofMaterial' as keyof FormValues);
  }

  function handleAreaModeToggle() {
    if (areaMode === 'auto') {
      setAreaMode('manual');
    } else {
      setAreaMode('auto');
      if (computedArea !== null) {
        setValues((prev) => ({ ...prev, roofArea: String(computedArea) }));
      }
    }
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const allFields: (keyof FormValues)[] = [
      'buildingName',
      'district',
      'roofLength',
      'roofWidth',
      'roofArea',
      'efficiency',
      'initialStorage',
    ];
    setTouched(Object.fromEntries(allFields.map((f) => [f, true])));

    if (!isValid) return;

    setSubmitting(true);
    try {
      const payload = {
        buildingName: values.buildingName.trim(),
        district: values.district,
        siteDescription: values.siteDescription.trim() || undefined,
        roofLength: values.roofLength !== '' ? Number(values.roofLength) : undefined,
        roofWidth: values.roofWidth !== '' ? Number(values.roofWidth) : undefined,
        roofArea: Number(values.roofArea),
        roofMaterial: values.roofMaterial,
        efficiency: Number(values.efficiency),
        initialStorage: Number(values.initialStorage),
      };

      let saved: ISiteProfile;
      if (editingProfile) {
        saved = await apiPut<ISiteProfile>(
          `/api/site-profiles/${editingProfile._id}`,
          payload,
        );
        toast.success(`Profile "${saved.buildingName}" updated.`);
      } else {
        saved = await apiPost<ISiteProfile>('/api/site-profiles', payload);
        toast.success(`Profile "${saved.buildingName}" saved.`);
      }

      try {
        localStorage.setItem('whp.activeSiteId', saved._id);
      } catch {
        // ignore
      }

      onSaved(saved);
      if (!editingProfile) {
        setValues(defaultForm());
        setAreaMode('auto');
        setTouched({});
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save profile.');
    } finally {
      setSubmitting(false);
    }
  }

  function handleReset() {
    if (editingProfile) {
      onCancelEdit();
    } else {
      setValues(defaultForm());
      setAreaMode('auto');
      setTouched({});
    }
  }

  const efficiencyPct =
    values.efficiency !== '' && !isNaN(Number(values.efficiency))
      ? (Number(values.efficiency) * 100).toFixed(1)
      : null;

  return (
    <form onSubmit={handleSubmit} noValidate>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Building2 className="size-4" />
            {editingProfile ? `Edit: ${editingProfile.buildingName}` : 'New Site Profile'}
          </CardTitle>
          <CardDescription>
            Describe your rooftop catchment area. All efficiency values are
            editable planning assumptions — adjust for your site conditions.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-5">
          <div className="space-y-1.5">
            <Label htmlFor={`${uid}-buildingName`}>
              Building name <span className="text-destructive">*</span>
            </Label>
            <Input
              id={`${uid}-buildingName`}
              placeholder="e.g. Annex Block A"
              value={values.buildingName}
              onChange={(e) => set('buildingName', e.target.value)}
              onBlur={() => touch('buildingName')}
              aria-invalid={!!fieldError('buildingName')}
              aria-describedby={fieldError('buildingName') ? `${uid}-buildingName-err` : undefined}
            />
            {fieldError('buildingName') && (
              <p id={`${uid}-buildingName-err`} className="text-xs text-destructive" role="alert">
                {fieldError('buildingName')}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor={`${uid}-district`}>
              District <span className="text-destructive">*</span>
            </Label>
            <Select
              value={values.district}
              onValueChange={(v: string | null) => {
                if (v !== null) {
                  set('district', v);
                  touch('district');
                }
              }}
            >
              <SelectTrigger id={`${uid}-district`} className="w-full">
                <SelectValue placeholder="Select district" />
              </SelectTrigger>
              <SelectContent>
                {DISTRICTS.map((d) => (
                  <SelectItem key={d} value={d}>
                    {d}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {fieldError('district') && (
              <p className="text-xs text-destructive" role="alert">
                {fieldError('district')}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor={`${uid}-siteDescription`}>
              Site description{' '}
              <span className="text-muted-foreground font-normal">(optional)</span>
            </Label>
            <Input
              id={`${uid}-siteDescription`}
              placeholder="e.g. Flat RCC terrace, north-facing"
              value={values.siteDescription}
              onChange={(e) => set('siteDescription', e.target.value)}
            />
          </div>

          <fieldset className="space-y-3">
            <legend className="text-sm font-medium mb-1">
              Roof dimensions{' '}
              <span className="text-muted-foreground font-normal">(optional — used to compute area)</span>
            </legend>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor={`${uid}-roofLength`}>Length (m)</Label>
                <Input
                  id={`${uid}-roofLength`}
                  type="number"
                  min={0}
                  step="0.01"
                  placeholder="e.g. 12"
                  value={values.roofLength}
                  onChange={(e) => set('roofLength', e.target.value)}
                  onBlur={() => touch('roofLength')}
                  aria-invalid={!!fieldError('roofLength')}
                />
                {fieldError('roofLength') && (
                  <p className="text-xs text-destructive" role="alert">
                    {fieldError('roofLength')}
                  </p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor={`${uid}-roofWidth`}>Width (m)</Label>
                <Input
                  id={`${uid}-roofWidth`}
                  type="number"
                  min={0}
                  step="0.01"
                  placeholder="e.g. 8"
                  value={values.roofWidth}
                  onChange={(e) => set('roofWidth', e.target.value)}
                  onBlur={() => touch('roofWidth')}
                  aria-invalid={!!fieldError('roofWidth')}
                />
                {fieldError('roofWidth') && (
                  <p className="text-xs text-destructive" role="alert">
                    {fieldError('roofWidth')}
                  </p>
                )}
              </div>
            </div>
            {computedArea !== null && (
              <p className="text-xs text-muted-foreground">
                Rectangular area = {values.roofLength} m &times; {values.roofWidth} m
                = <strong>{formatArea(computedArea)}</strong>
              </p>
            )}
          </fieldset>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <Label htmlFor={`${uid}-roofArea`}>
                Catchment area (m²) <span className="text-destructive">*</span>
              </Label>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleAreaModeToggle}
                className="text-xs h-6 px-2"
              >
                {areaMode === 'auto' ? 'Enter manually' : 'Use L×W'}
              </Button>
            </div>
            <Input
              id={`${uid}-roofArea`}
              type="number"
              min={0}
              step="0.01"
              placeholder="e.g. 96"
              value={values.roofArea}
              onChange={(e) => {
                set('roofArea', e.target.value);
                if (areaMode === 'auto') setAreaMode('manual');
              }}
              onBlur={() => touch('roofArea')}
              aria-invalid={!!fieldError('roofArea')}
              aria-describedby={`${uid}-roofArea-hint ${fieldError('roofArea') ? `${uid}-roofArea-err` : ''}`}
            />
            <p id={`${uid}-roofArea-hint`} className="text-xs text-muted-foreground">
              {areaMode === 'auto'
                ? 'Auto-filled from L×W. Click "Enter manually" to override for irregular rooftops.'
                : 'Manual entry mode — enter the actual horizontal catchment area. Click "Use L×W" to restore auto-fill.'}
            </p>
            {fieldError('roofArea') && (
              <p id={`${uid}-roofArea-err`} className="text-xs text-destructive" role="alert">
                {fieldError('roofArea')}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor={`${uid}-roofMaterial`}>Roof material</Label>
            <Select
              value={values.roofMaterial}
              onValueChange={handleMaterialChange}
            >
              <SelectTrigger id={`${uid}-roofMaterial`} className="w-full">
                <SelectValue placeholder="Select material" />
              </SelectTrigger>
              <SelectContent>
                {ROOF_MATERIALS.map((m) => (
                  <SelectItem key={m} value={m}>
                    {m}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              Selecting a material pre-fills the efficiency below as a default planning assumption.
            </p>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-baseline gap-2">
              <Label htmlFor={`${uid}-efficiency`}>Collection efficiency (0–1)</Label>
              {efficiencyPct !== null && (
                <span className="text-xs font-medium text-primary">{efficiencyPct}%</span>
              )}
            </div>
            <Input
              id={`${uid}-efficiency`}
              type="number"
              min={0}
              max={1}
              step="0.01"
              placeholder="e.g. 0.80"
              value={values.efficiency}
              onChange={(e) => set('efficiency', e.target.value)}
              onBlur={() => touch('efficiency')}
              aria-invalid={!!fieldError('efficiency')}
              aria-describedby={`${uid}-efficiency-hint ${fieldError('efficiency') ? `${uid}-efficiency-err` : ''}`}
            />
            <p id={`${uid}-efficiency-hint`} className="text-xs text-muted-foreground">
              <strong>Default planning assumption — editable.</strong> Pre-filled from
              material ({values.roofMaterial}:{' '}
              {(DEFAULT_EFFICIENCY_BY_MATERIAL[values.roofMaterial] * 100).toFixed(0)}%).
              Adjust for slope, local standards, or professional guidance.
            </p>
            {fieldError('efficiency') && (
              <p id={`${uid}-efficiency-err`} className="text-xs text-destructive" role="alert">
                {fieldError('efficiency')}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor={`${uid}-initialStorage`}>Initial storage (litres)</Label>
            <Input
              id={`${uid}-initialStorage`}
              type="number"
              min={0}
              step="1"
              placeholder="0"
              value={values.initialStorage}
              onChange={(e) => set('initialStorage', e.target.value)}
              onBlur={() => touch('initialStorage')}
              aria-invalid={!!fieldError('initialStorage')}
            />
            {fieldError('initialStorage') && (
              <p className="text-xs text-destructive" role="alert">
                {fieldError('initialStorage')}
              </p>
            )}
          </div>

          {values.roofArea !== '' && !errors.roofArea && (
            <StatCard
              title="Computed catchment area"
              value={formatArea(Number(values.roofArea))}
              hint={
                areaMode === 'auto' && computedArea !== null
                  ? `Derived from ${values.roofLength} m × ${values.roofWidth} m`
                  : 'Manually entered'
              }
              icon={<Building2 className="size-4" />}
            />
          )}

          {dbUnavailable && (
            <div
              className="rounded-lg border border-secondary/40 bg-secondary/5 px-3 py-2.5 text-xs text-muted-foreground"
              role="status"
            >
              <strong>Note:</strong> Saving profiles requires an active database
              connection. You can still compute roof area and plan your harvest.
            </div>
          )}

          {Object.keys(touched).length > 0 && !isValid && (
            <div
              className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2.5 text-xs text-destructive space-y-1"
              role="alert"
              aria-live="polite"
            >
              <p className="font-medium">Please fix the following:</p>
              <ul className="list-disc list-inside space-y-0.5">
                {Object.values(errors).map((msg, i) => (
                  <li key={i}>{msg}</li>
                ))}
              </ul>
            </div>
          )}
        </CardContent>

        <CardFooter className="gap-2">
          <Button
            type="submit"
            disabled={submitting || dbUnavailable}
            size="default"
          >
            <Save className="size-4" />
            {submitting
              ? 'Saving…'
              : editingProfile
              ? 'Update Profile'
              : 'Save Profile'}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="default"
            onClick={handleReset}
            disabled={submitting}
          >
            <RotateCcw className="size-4" />
            {editingProfile ? 'Cancel Edit' : 'Reset'}
          </Button>
        </CardFooter>
      </Card>
    </form>
  );
}
