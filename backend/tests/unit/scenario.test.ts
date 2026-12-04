import { describe, it, expect } from 'vitest';
import {
  compareScenarios,
  compareCustomScenarios,
  recommendCapacity,
} from '@/calc/scenario';
import type { RainfallRecord, ScenarioResult } from '@/types';

function mkRecord(date: string, mm: number): RainfallRecord {
  return { date, district: 'Madurai', dailyRainfallMm: mm, dailyNormalMm: null };
}

const RECORDS: RainfallRecord[] = [
  mkRecord('2023-06-01', 20),
  mkRecord('2023-06-02', 5),
  mkRecord('2023-06-03', 0),
  mkRecord('2023-06-04', 30),
  mkRecord('2023-06-05', 0),
];

const BASE_INPUT = {
  initialStorage: 0,
  dailyDemand: 150,
  efficiency: 0.8,
  roofArea: 60,
};

describe('compareScenarios', () => {
  it('returns one result per capacity', () => {
    const results = compareScenarios(RECORDS, BASE_INPUT, [500, 1000, 2000]);
    expect(results).toHaveLength(3);
  });

  it('sorts results by tankCapacity ascending', () => {
    const results = compareScenarios(RECORDS, BASE_INPUT, [2000, 500, 1000]);
    expect(results.map((r) => r.tankCapacity)).toEqual([500, 1000, 2000]);
  });

  it('each result has a summary with correct days', () => {
    const results = compareScenarios(RECORDS, BASE_INPUT, [1000]);
    expect(results[0].summary.days).toBe(5);
  });

  it('larger tank has >= demandMetPct than smaller tank', () => {
    const results = compareScenarios(RECORDS, BASE_INPUT, [100, 500, 2000]);
    const pcts = results.map((r) => r.summary.demandMetPct);
    for (let i = 1; i < pcts.length; i++) {
      expect(pcts[i]).toBeGreaterThanOrEqual(pcts[i - 1]);
    }
  });

  it('returns empty array for empty capacities', () => {
    const results = compareScenarios(RECORDS, BASE_INPUT, []);
    expect(results).toEqual([]);
  });
});

describe('compareCustomScenarios', () => {
  it('compares heterogeneous roof areas, efficiencies, capacities, and demands', () => {
    const results = compareCustomScenarios(RECORDS, [
      {
        name: 'Small Roof',
        roofArea: 40,
        efficiency: 0.75,
        tankCapacity: 1000,
        initialStorage: 0,
        dailyDemand: 150,
      },
      {
        name: 'Large Metal Roof',
        roofArea: 120,
        efficiency: 0.9,
        tankCapacity: 5000,
        initialStorage: 0,
        dailyDemand: 150,
      },
    ]);
    expect(results).toHaveLength(2);
    expect(results[1].summary.totalInflowLitres).toBeGreaterThan(
      results[0].summary.totalInflowLitres,
    );
    expect(results[1].summary.demandMetPct).toBeGreaterThanOrEqual(
      results[0].summary.demandMetPct,
    );
  });
});

describe('recommendCapacity', () => {
  it('returns null for empty results', () => {
    expect(recommendCapacity([])).toBeNull();
  });

  it('picks the smallest capacity in the best band (within 1%)', () => {
    const results: ScenarioResult[] = [
      {
        tankCapacity: 1000,
        summary: {
          days: 30,
          totalRainfallMm: 100,
          totalInflowLitres: 5000,
          totalOverflowLitres: 0,
          totalSuppliedLitres: 2400,
          totalDemandLitres: 3000,
          totalUnmetLitres: 600,
          endStorageLitres: 500,
          demandMetPct: 80,
          daysFullyMet: 24,
          daysWithSupply: 24,
          remainingAutonomyDays: 5,
        },
      },
      {
        tankCapacity: 2000,
        summary: {
          days: 30,
          totalRainfallMm: 100,
          totalInflowLitres: 5000,
          totalOverflowLitres: 0,
          totalSuppliedLitres: 2850,
          totalDemandLitres: 3000,
          totalUnmetLitres: 150,
          endStorageLitres: 1000,
          demandMetPct: 95,
          daysFullyMet: 28,
          daysWithSupply: 29,
          remainingAutonomyDays: 10,
        },
      },
      {
        tankCapacity: 3000,
        summary: {
          days: 30,
          totalRainfallMm: 100,
          totalInflowLitres: 5000,
          totalOverflowLitres: 0,
          totalSuppliedLitres: 2865,
          totalDemandLitres: 3000,
          totalUnmetLitres: 135,
          endStorageLitres: 1200,
          demandMetPct: 95.5,
          daysFullyMet: 28,
          daysWithSupply: 29,
          remainingAutonomyDays: 12,
        },
      },
    ];

    const rec = recommendCapacity(results);
    expect(rec).not.toBeNull();
    expect(rec!.tankCapacity).toBe(2000);
  });

  it('picks only entry when results has one item', () => {
    const results: ScenarioResult[] = [
      {
        tankCapacity: 5000,
        summary: {
          days: 10,
          totalRainfallMm: 50,
          totalInflowLitres: 2000,
          totalOverflowLitres: 0,
          totalSuppliedLitres: 1000,
          totalDemandLitres: 1000,
          totalUnmetLitres: 0,
          endStorageLitres: 1000,
          demandMetPct: 100,
          daysFullyMet: 10,
          daysWithSupply: 10,
          remainingAutonomyDays: 10,
        },
      },
    ];
    const rec = recommendCapacity(results);
    expect(rec!.tankCapacity).toBe(5000);
  });

  it('reason string mentions the scenario disclaimer', () => {
    const results: ScenarioResult[] = [
      {
        tankCapacity: 1000,
        summary: {
          days: 5,
          totalRainfallMm: 20,
          totalInflowLitres: 800,
          totalOverflowLitres: 0,
          totalSuppliedLitres: 500,
          totalDemandLitres: 500,
          totalUnmetLitres: 0,
          endStorageLitres: 300,
          demandMetPct: 100,
          daysFullyMet: 5,
          daysWithSupply: 5,
          remainingAutonomyDays: 3,
        },
      },
    ];
    const rec = recommendCapacity(results);
    expect(rec!.reason.toLowerCase()).toContain('tested');
  });
});
