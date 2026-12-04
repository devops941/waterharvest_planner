import { describe, it, expect } from 'vitest';
import {
  harvestedLitres,
  rectangularArea,
  dailyHarvest,
  monthlyHarvest,
  totalHarvestLitres,
  efficiencyLossLitres,
  round2,
} from '@/calc/harvesting';
import type { RainfallRecord } from '@/types';

function mkRecord(date: string, mm: number, district = 'Madurai'): RainfallRecord {
  return { date, district, dailyRainfallMm: mm, dailyNormalMm: null };
}

describe('round2', () => {
  it('rounds to 2 decimal places', () => {
    expect(round2(1.005)).toBe(1);
    expect(round2(1.006)).toBe(1.01);
    expect(round2(1.004)).toBe(1);
    expect(round2(3.14159)).toBe(3.14);
    expect(round2(2.555)).toBe(2.56);
  });
  it('handles integers unchanged', () => {
    expect(round2(5)).toBe(5);
    expect(round2(0)).toBe(0);
  });
});

describe('harvestedLitres', () => {
  it('computes 150 m² * 34.5 mm * 0.80 = 4140 litres exactly', () => {
    expect(harvestedLitres(150, 34.5, 0.8)).toBe(4140);
  });

  it('returns 0 for zero rainfall', () => {
    expect(harvestedLitres(150, 0, 0.8)).toBe(0);
  });

  it('returns 0 for zero area', () => {
    expect(harvestedLitres(0, 50, 0.9)).toBe(0);
  });

  it('handles efficiency of 1 (theoretical maximum)', () => {
    expect(harvestedLitres(100, 10, 1)).toBe(1000);
  });

  it('handles efficiency of 0 (no harvest)', () => {
    expect(harvestedLitres(100, 10, 0)).toBe(0);
  });

  it('rounds to 2 decimal places', () => {
    expect(harvestedLitres(10, 1, 0.333)).toBe(3.33);
  });

  it('throws on negative rainfall', () => {
    expect(() => harvestedLitres(100, -1, 0.8)).toThrow();
  });

  it('throws on negative area', () => {
    expect(() => harvestedLitres(-10, 5, 0.8)).toThrow();
  });

  it('throws on efficiency > 1', () => {
    expect(() => harvestedLitres(100, 10, 1.1)).toThrow();
  });

  it('throws on negative efficiency', () => {
    expect(() => harvestedLitres(100, 10, -0.1)).toThrow();
  });

  it('throws on NaN inputs', () => {
    expect(() => harvestedLitres(NaN, 10, 0.8)).toThrow();
    expect(() => harvestedLitres(100, NaN, 0.8)).toThrow();
    expect(() => harvestedLitres(100, 10, NaN)).toThrow();
  });
});

describe('rectangularArea', () => {
  it('multiplies length and width', () => {
    expect(rectangularArea(10, 15)).toBe(150);
  });

  it('returns 0 when either dimension is 0', () => {
    expect(rectangularArea(0, 10)).toBe(0);
    expect(rectangularArea(10, 0)).toBe(0);
  });

  it('rounds to 2 decimal places', () => {
    expect(rectangularArea(3.333, 3)).toBe(10);
    expect(rectangularArea(1.1, 1.1)).toBe(1.21);
    expect(rectangularArea(2.55, 2)).toBe(5.1);
  });

  it('throws on negative dimensions', () => {
    expect(() => rectangularArea(-1, 10)).toThrow();
    expect(() => rectangularArea(10, -1)).toThrow();
  });
});

describe('dailyHarvest', () => {
  it('maps each record to its harvested litres', () => {
    const records = [
      mkRecord('2023-01-01', 10),
      mkRecord('2023-01-02', 20),
      mkRecord('2023-01-03', 0),
    ];
    const result = dailyHarvest(records, 100, 0.8);
    expect(result).toHaveLength(3);
    expect(result[0]).toEqual({ date: '2023-01-01', rainfallMm: 10, litres: 800 });
    expect(result[1]).toEqual({ date: '2023-01-02', rainfallMm: 20, litres: 1600 });
    expect(result[2]).toEqual({ date: '2023-01-03', rainfallMm: 0, litres: 0 });
  });

  it('returns empty array for empty records', () => {
    expect(dailyHarvest([], 100, 0.8)).toEqual([]);
  });
});

describe('monthlyHarvest', () => {
  it('aggregates harvested litres and losses per month', () => {
    const records = [
      mkRecord('2026-11-01', 10),
      mkRecord('2026-11-02', 24.5),
    ];
    const m = monthlyHarvest(records, 150, 0.8);
    expect(m).toHaveLength(1);
    expect(m[0]).toEqual({
      month: '2026-11',
      rainfallMm: 34.5,
      litres: 4140,
      theoreticalLitres: 5175,
      efficiencyLossLitres: 1035,
      dayCount: 2,
    });
  });
});

describe('totalHarvestLitres', () => {
  it('sums harvest across records', () => {
    const records = [
      mkRecord('2023-01-01', 10),
      mkRecord('2023-01-02', 20),
    ];
    expect(totalHarvestLitres(records, 100, 0.8)).toBe(2400);
  });

  it('returns 0 for empty records', () => {
    expect(totalHarvestLitres([], 100, 0.8)).toBe(0);
  });
});

describe('efficiencyLossLitres', () => {
  it('computes theoretical - actual', () => {
    const records = [mkRecord('2023-01-01', 100)];
    expect(efficiencyLossLitres(records, 50, 0.8)).toBe(1000);
  });

  it('returns 0 when efficiency is 1', () => {
    const records = [mkRecord('2023-01-01', 50), mkRecord('2023-01-02', 30)];
    expect(efficiencyLossLitres(records, 100, 1)).toBe(0);
  });

  it('returns entire theoretical when efficiency is 0', () => {
    const records = [mkRecord('2023-01-01', 20)];
    expect(efficiencyLossLitres(records, 100, 0)).toBe(2000);
  });

  it('is consistent: theoretical = actual + loss', () => {
    const records = [
      mkRecord('2023-01-01', 15),
      mkRecord('2023-01-02', 25),
    ];
    const area = 80;
    const eff = 0.75;
    const actual = totalHarvestLitres(records, area, eff);
    const loss = efficiencyLossLitres(records, area, eff);
    const theoretical = totalHarvestLitres(records, area, 1);
    expect(round2(actual + loss)).toBe(theoretical);
  });
});
