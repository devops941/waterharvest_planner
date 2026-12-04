// ============================================================
// Application-wide constants for WaterHarvest Planner
// ============================================================

import type { RoofMaterial } from '@/lib/types';

/** Districts currently supported for data upload and simulation. */
export const DISTRICTS: string[] = ['Madurai'];

/** All valid roof material options (mirrors the RoofMaterial union). */
export const ROOF_MATERIALS: RoofMaterial[] = [
  'Concrete',
  'Metal sheet',
  'Tiles',
  'Other',
];

/**
 * Default run-off efficiency by material.
 *
 * IMPORTANT: These are EDITABLE PLANNING ASSUMPTIONS, NOT authoritative
 * engineering values. Users should adjust them based on site conditions,
 * local standards, and professional guidance.
 *
 * Sources used as starting points:
 *   - Concrete roofs:    0.80  (smooth, slight ponding losses)
 *   - Metal sheet:       0.90  (low absorption, good run-off)
 *   - Tiles:             0.75  (porous, joints lose some water)
 *   - Other:             0.70  (conservative default for unknown materials)
 */
export const DEFAULT_EFFICIENCY_BY_MATERIAL: Record<RoofMaterial, number> = {
  'Concrete': 0.80,
  'Metal sheet': 0.90,
  'Tiles': 0.75,
  'Other': 0.70,
};

/**
 * Common tank capacities (litres) offered as quick-select presets.
 * Users may enter any positive value.
 */
export const PRESET_TANK_CAPACITIES: number[] = [
  1000,
  2000,
  3000,
  5000,
  10000,
];
