import { describe, it, expect } from 'vitest';
import { aggregateRainfall } from '@/calc/aggregate';
import type { RainfallRecord } from '@/types';

function mkRecord(
  date: string,
  mm: number,
  normalMm: number | null = null,
  district = 'Madurai',
): RainfallRecord {
  return { date, district, dailyRainfallMm: mm, dailyNormalMm: normalMm };
}

describe('aggregateRainfall — empty', () => {
  it('returns zero values and null totalNormalMm for empty array', () => {
    const agg = aggregateRainfall([]);
    expect(agg.totalRainfallMm).toBe(0);
    expect(agg.totalNormalMm).toBeNull();
    expect(agg.dayCount).toBe(0);
    expect(agg.rainyDays).toBe(0);
    expect(agg.maxDailyMm).toBe(0);
    expect(agg.meanDailyMm).toBe(0);
    expect(agg.byMonth).toEqual([]);
  });
});

const RECORDS: RainfallRecord[] = [
  mkRecord('2023-01-05', 0, 2.1),
  mkRecord('2023-01-15', 12.5, 3.0),
  mkRecord('2023-02-10', 8.3, null),
  mkRecord('2023-02-20', 0, 1.5),
  mkRecord('2023-02-28', 25, 4.2),
];

describe('aggregateRainfall — totals', () => {
  const agg = aggregateRainfall(RECORDS);

  it('dayCount equals number of records', () => {
    expect(agg.dayCount).toBe(5);
  });

  it('totalRainfallMm sums all records', () => {
    expect(agg.totalRainfallMm).toBe(45.8);
  });

  it('rainyDays counts records with rainfall > 0', () => {
    expect(agg.rainyDays).toBe(3);
  });

  it('maxDailyMm is the highest single day', () => {
    expect(agg.maxDailyMm).toBe(25);
  });

  it('meanDailyMm = total / dayCount', () => {
    expect(agg.meanDailyMm).toBe(9.16);
  });

  it('totalNormalMm sums only non-null normals', () => {
    expect(agg.totalNormalMm).toBe(10.8);
  });
});

describe('aggregateRainfall — totalNormalMm null when all normals absent', () => {
  it('returns null when no record has dailyNormalMm', () => {
    const recs = [
      mkRecord('2023-03-01', 10, null),
      mkRecord('2023-03-02', 5, null),
    ];
    const agg = aggregateRainfall(recs);
    expect(agg.totalNormalMm).toBeNull();
  });
});

describe('aggregateRainfall — byMonth grouping', () => {
  const agg = aggregateRainfall(RECORDS);

  it('produces 2 monthly buckets', () => {
    expect(agg.byMonth).toHaveLength(2);
  });

  it('byMonth sorted ascending', () => {
    const months = agg.byMonth.map((b) => b.month);
    expect(months).toEqual(['2023-01', '2023-02']);
  });

  it('January: totalMm = 12.5, dayCount = 2', () => {
    const jan = agg.byMonth.find((b) => b.month === '2023-01')!;
    expect(jan.totalMm).toBe(12.5);
    expect(jan.dayCount).toBe(2);
  });

  it('February: totalMm = 33.3, dayCount = 3', () => {
    const feb = agg.byMonth.find((b) => b.month === '2023-02')!;
    expect(feb.totalMm).toBe(33.3);
    expect(feb.dayCount).toBe(3);
  });
});

describe('aggregateRainfall — rounding', () => {
  it('rounds all numeric outputs to 2 decimal places', () => {
    const recs = [
      mkRecord('2023-04-01', 1.111, 0.555),
      mkRecord('2023-04-02', 2.222, 0.444),
    ];
    const agg = aggregateRainfall(recs);
    const checkRound = (n: number) =>
      Math.abs(n - Math.round(n * 100) / 100) < 1e-10;
    expect(checkRound(agg.totalRainfallMm)).toBe(true);
    if (agg.totalNormalMm !== null) {
      expect(checkRound(agg.totalNormalMm)).toBe(true);
    }
    expect(checkRound(agg.meanDailyMm)).toBe(true);
  });
});
