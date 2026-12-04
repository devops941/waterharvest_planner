import { describe, it, expect } from 'vitest';
import { simulateTank } from '@/calc/tank-simulation';
import type { RainfallRecord, TankScenarioInput } from '@/types';

function mkRecord(date: string, mm: number): RainfallRecord {
  return { date, district: 'Madurai', dailyRainfallMm: mm, dailyNormalMm: null };
}

const BASE_INPUT: TankScenarioInput = {
  tankCapacity: 1000,
  initialStorage: 200,
  dailyDemand: 100,
  efficiency: 0.8,
  roofArea: 50,
};

const THREE_DAY_RECORDS = [
  mkRecord('2023-01-01', 10),
  mkRecord('2023-01-02', 25),
  mkRecord('2023-01-03', 0),
];

describe('simulateTank — 3-day hand-worked scenario', () => {
  const output = simulateTank(THREE_DAY_RECORDS, BASE_INPUT);

  it('produces 3 daily results', () => {
    expect(output.results).toHaveLength(3);
  });

  it('day 1: inflow = 400, overflow = 0, supplied = 100, finalStorage = 500', () => {
    const d = output.results[0];
    expect(d.inflowLitres).toBe(400);
    expect(d.overflowLitres).toBe(0);
    expect(d.suppliedDemand).toBe(100);
    expect(d.unmetDemand).toBe(0);
    expect(d.finalStorage).toBe(500);
  });

  it('day 2: overflow = 500 (tank capped at 1000), finalStorage = 900', () => {
    const d = output.results[1];
    expect(d.inflowLitres).toBe(1000);
    expect(d.overflowLitres).toBe(500);
    expect(d.suppliedDemand).toBe(100);
    expect(d.unmetDemand).toBe(0);
    expect(d.finalStorage).toBe(900);
  });

  it('day 3: no rain, draws from storage, finalStorage = 800', () => {
    const d = output.results[2];
    expect(d.inflowLitres).toBe(0);
    expect(d.overflowLitres).toBe(0);
    expect(d.suppliedDemand).toBe(100);
    expect(d.unmetDemand).toBe(0);
    expect(d.finalStorage).toBe(800);
  });

  it('summary totals are correct', () => {
    const s = output.summary;
    expect(s.days).toBe(3);
    expect(s.totalRainfallMm).toBe(35);
    expect(s.totalOverflowLitres).toBe(500);
    expect(s.totalSuppliedLitres).toBe(300);
    expect(s.totalDemandLitres).toBe(300);
    expect(s.totalUnmetLitres).toBe(0);
    expect(s.endStorageLitres).toBe(800);
    expect(s.demandMetPct).toBe(100);
    expect(s.daysFullyMet).toBe(3);
    expect(s.daysWithSupply).toBe(3);
    expect(s.remainingAutonomyDays).toBe(8);
  });
});

describe('simulateTank — invariants', () => {
  it('storage never exceeds capacity', () => {
    const records = Array.from({ length: 30 }, (_, i) =>
      mkRecord(`2023-01-${String(i + 1).padStart(2, '0')}`, 50),
    );
    const { results } = simulateTank(records, {
      ...BASE_INPUT,
      tankCapacity: 500,
      initialStorage: 0,
    });
    for (const r of results) {
      expect(r.finalStorage).toBeLessThanOrEqual(500);
    }
  });

  it('storage never goes negative', () => {
    const records = Array.from({ length: 10 }, (_, i) =>
      mkRecord(`2023-02-${String(i + 1).padStart(2, '0')}`, 0),
    );
    const { results } = simulateTank(records, {
      ...BASE_INPUT,
      initialStorage: 150,
      dailyDemand: 200,
    });
    for (const r of results) {
      expect(r.finalStorage).toBeGreaterThanOrEqual(0);
    }
  });

  it('records out of date order are sorted before simulation', () => {
    const unordered = [
      mkRecord('2023-01-03', 0),
      mkRecord('2023-01-01', 10),
      mkRecord('2023-01-02', 25),
    ];
    const ordered = [...THREE_DAY_RECORDS];
    const out1 = simulateTank(unordered, BASE_INPUT);
    const out2 = simulateTank(ordered, BASE_INPUT);
    expect(out1.summary.endStorageLitres).toBe(out2.summary.endStorageLitres);
    expect(out1.results.map((r) => r.date)).toEqual(['2023-01-01', '2023-01-02', '2023-01-03']);
  });
});

describe('simulateTank — validation', () => {
  it('throws when initialStorage > tankCapacity', () => {
    expect(() =>
      simulateTank(THREE_DAY_RECORDS, {
        ...BASE_INPUT,
        initialStorage: 1500,
        tankCapacity: 1000,
      }),
    ).toThrow();
  });

  it('throws on tankCapacity <= 0', () => {
    expect(() =>
      simulateTank(THREE_DAY_RECORDS, { ...BASE_INPUT, tankCapacity: 0 }),
    ).toThrow();
  });

  it('throws on negative dailyDemand', () => {
    expect(() =>
      simulateTank(THREE_DAY_RECORDS, { ...BASE_INPUT, dailyDemand: -10 }),
    ).toThrow();
  });

  it('throws on efficiency out of range', () => {
    expect(() =>
      simulateTank(THREE_DAY_RECORDS, { ...BASE_INPUT, efficiency: 1.5 }),
    ).toThrow();
    expect(() =>
      simulateTank(THREE_DAY_RECORDS, { ...BASE_INPUT, efficiency: -0.1 }),
    ).toThrow();
  });

  it('throws on negative roofArea', () => {
    expect(() =>
      simulateTank(THREE_DAY_RECORDS, { ...BASE_INPUT, roofArea: -1 }),
    ).toThrow();
  });

  it('throws on negative initialStorage', () => {
    expect(() =>
      simulateTank(THREE_DAY_RECORDS, { ...BASE_INPUT, initialStorage: -50 }),
    ).toThrow();
  });
});

describe('simulateTank — edge cases', () => {
  it('empty records returns empty results with summary', () => {
    const out = simulateTank([], BASE_INPUT);
    expect(out.results).toHaveLength(0);
    expect(out.summary.days).toBe(0);
    expect(out.summary.demandMetPct).toBe(100);
  });

  it('zero demand always has demandMetPct = 100', () => {
    const out = simulateTank(THREE_DAY_RECORDS, {
      ...BASE_INPUT,
      dailyDemand: 0,
    });
    expect(out.summary.demandMetPct).toBe(100);
  });

  it('full tank with large rainfall caps storage and spills overflow', () => {
    const out = simulateTank([mkRecord('2023-05-01', 200)], {
      tankCapacity: 1000,
      initialStorage: 1000,
      dailyDemand: 100,
      efficiency: 0.8,
      roofArea: 100,
    });
    const r = out.results[0];
    expect(r.inflowLitres).toBe(16000);
    expect(r.overflowLitres).toBe(16000);
    expect(r.suppliedDemand).toBe(100);
    expect(r.finalStorage).toBe(900);
  });

  it('unmet demand scenario works correctly', () => {
    const records = [mkRecord('2023-05-01', 0)];
    const out = simulateTank(records, {
      ...BASE_INPUT,
      initialStorage: 50,
      dailyDemand: 200,
      roofArea: 0,
    });
    const r = out.results[0];
    expect(r.suppliedDemand).toBe(50);
    expect(r.unmetDemand).toBe(150);
    expect(r.finalStorage).toBe(0);
    expect(out.summary.daysFullyMet).toBe(0);
    expect(out.summary.daysWithSupply).toBe(1);
    expect(out.summary.remainingAutonomyDays).toBe(0);
  });
});
