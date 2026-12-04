// ============================================================
// Pure harvesting calculation functions — no UI / DB imports
// ============================================================

import type { RainfallRecord, DailyHarvest, MonthlyHarvest } from '@/types';

/**
 * Round a number to 2 decimal places.
 */
export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Calculate the volume of water harvested from a roof for a given rainfall.
 *
 * Core formula: 1 mm of rain over 1 m² = 1 litre of potential run-off.
 * Harvested Water (litres) = Roof Area (m²) × Rainfall (mm) × Collection Efficiency
 */
export function harvestedLitres(
  roofAreaM2: number,
  rainfallMm: number,
  efficiency: number,
): number {
  if (isNaN(roofAreaM2) || isNaN(rainfallMm) || isNaN(efficiency)) {
    throw new Error(
      'harvestedLitres: all parameters must be valid numbers (received NaN).',
    );
  }
  if (rainfallMm < 0) {
    throw new Error(
      `harvestedLitres: rainfallMm must be >= 0 (received ${rainfallMm}).`,
    );
  }
  if (roofAreaM2 < 0) {
    throw new Error(
      `harvestedLitres: roofAreaM2 must be >= 0 (received ${roofAreaM2}).`,
    );
  }
  if (efficiency < 0 || efficiency > 1) {
    throw new Error(
      `harvestedLitres: efficiency must be between 0 and 1 (received ${efficiency}).`,
    );
  }

  return round2(roofAreaM2 * rainfallMm * efficiency);
}

/**
 * Calculate horizontal catchment area from rectangular roof dimensions.
 */
export function rectangularArea(lengthM: number, widthM: number): number {
  if (lengthM < 0 || widthM < 0) {
    throw new Error(
      `rectangularArea: both dimensions must be non-negative (received length=${lengthM}, width=${widthM}).`,
    );
  }
  if (lengthM === 0 || widthM === 0) {
    return 0;
  }
  return round2(lengthM * widthM);
}

/**
 * Map each RainfallRecord to its harvested volume for the given roof.
 */
export function dailyHarvest(
  records: RainfallRecord[],
  roofAreaM2: number,
  efficiency: number,
): DailyHarvest[] {
  return records.map((rec) => ({
    date: rec.date,
    rainfallMm: rec.dailyRainfallMm,
    litres: harvestedLitres(roofAreaM2, rec.dailyRainfallMm, efficiency),
  }));
}

/**
 * Sum of harvested litres across all records.
 */
export function totalHarvestLitres(
  records: RainfallRecord[],
  roofAreaM2: number,
  efficiency: number,
): number {
  const total = records.reduce(
    (sum, rec) =>
      sum + harvestedLitres(roofAreaM2, rec.dailyRainfallMm, efficiency),
    0,
  );
  return round2(total);
}

/**
 * Volume lost due to run-off inefficiency:
 *   theoretical (efficiency = 1) − actual
 */
export function efficiencyLossLitres(
  records: RainfallRecord[],
  roofAreaM2: number,
  efficiency: number,
): number {
  const theoretical = totalHarvestLitres(records, roofAreaM2, 1);
  const actual = totalHarvestLitres(records, roofAreaM2, efficiency);
  return round2(theoretical - actual);
}

/**
 * Aggregate harvested volume by calendar month (yyyy-MM), sorted ascending.
 */
export function monthlyHarvest(
  records: RainfallRecord[],
  roofAreaM2: number,
  efficiency: number,
): MonthlyHarvest[] {
  const monthMap = new Map<
    string,
    { rainfallMm: number; litres: number; theoreticalLitres: number; dayCount: number }
  >();

  for (const rec of records) {
    const month = rec.date.slice(0, 7);
    const actual = harvestedLitres(roofAreaM2, rec.dailyRainfallMm, efficiency);
    const theoretical = harvestedLitres(roofAreaM2, rec.dailyRainfallMm, 1);
    const existing = monthMap.get(month);
    if (existing) {
      existing.rainfallMm += rec.dailyRainfallMm;
      existing.litres += actual;
      existing.theoreticalLitres += theoretical;
      existing.dayCount += 1;
    } else {
      monthMap.set(month, {
        rainfallMm: rec.dailyRainfallMm,
        litres: actual,
        theoreticalLitres: theoretical,
        dayCount: 1,
      });
    }
  }

  return Array.from(monthMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, v]) => ({
      month,
      rainfallMm: round2(v.rainfallMm),
      litres: round2(v.litres),
      theoreticalLitres: round2(v.theoreticalLitres),
      efficiencyLossLitres: round2(v.theoreticalLitres - v.litres),
      dayCount: v.dayCount,
    }));
}
