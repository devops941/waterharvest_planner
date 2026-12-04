// ============================================================
// Rainfall aggregation — pure functions, no UI / DB imports
// ============================================================

import type { RainfallRecord, RainfallAggregate } from '@/types';
import { round2 } from './harvesting';

export function aggregateRainfall(
  records: RainfallRecord[],
): RainfallAggregate {
  if (records.length === 0) {
    return {
      totalRainfallMm: 0,
      totalNormalMm: null,
      dayCount: 0,
      rainyDays: 0,
      maxDailyMm: 0,
      meanDailyMm: 0,
      byMonth: [],
    };
  }

  let totalRainfallMm = 0;
  let normalSum = 0;
  let hasAnyNormal = false;
  let rainyDays = 0;
  let maxDailyMm = 0;

  const monthMap = new Map<string, { totalMm: number; dayCount: number }>();

  for (const rec of records) {
    totalRainfallMm += rec.dailyRainfallMm;

    if (rec.dailyNormalMm !== null && rec.dailyNormalMm !== undefined) {
      normalSum += rec.dailyNormalMm;
      hasAnyNormal = true;
    }

    if (rec.dailyRainfallMm > 0) {
      rainyDays += 1;
    }

    if (rec.dailyRainfallMm > maxDailyMm) {
      maxDailyMm = rec.dailyRainfallMm;
    }

    const month = rec.date.slice(0, 7);
    const existing = monthMap.get(month);
    if (existing) {
      existing.totalMm += rec.dailyRainfallMm;
      existing.dayCount += 1;
    } else {
      monthMap.set(month, { totalMm: rec.dailyRainfallMm, dayCount: 1 });
    }
  }

  const dayCount = records.length;
  const meanDailyMm = dayCount > 0 ? round2(totalRainfallMm / dayCount) : 0;

  const byMonth = Array.from(monthMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, { totalMm, dayCount: dc }]) => ({
      month,
      totalMm: round2(totalMm),
      dayCount: dc,
    }));

  return {
    totalRainfallMm: round2(totalRainfallMm),
    totalNormalMm: hasAnyNormal ? round2(normalSum) : null,
    dayCount,
    rainyDays,
    maxDailyMm: round2(maxDailyMm),
    meanDailyMm,
    byMonth,
  };
}
