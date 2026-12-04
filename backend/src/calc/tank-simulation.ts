// ============================================================
// Pure daily water-balance simulation — no UI / DB imports
// ============================================================

import type {
  RainfallRecord,
  TankScenarioInput,
  DailySimResult,
  SimulationOutput,
  SimulationSummary,
} from '@/types';
import { harvestedLitres, round2 } from './harvesting';

function validateInput(input: TankScenarioInput): void {
  const { tankCapacity, initialStorage, dailyDemand, efficiency, roofArea } =
    input;

  if (tankCapacity <= 0) {
    throw new Error(
      `simulateTank: tankCapacity must be > 0 (received ${tankCapacity}).`,
    );
  }
  if (initialStorage < 0) {
    throw new Error(
      `simulateTank: initialStorage must be >= 0 (received ${initialStorage}).`,
    );
  }
  if (initialStorage > tankCapacity) {
    throw new Error(
      `simulateTank: initialStorage (${initialStorage}) must not exceed tankCapacity (${tankCapacity}).`,
    );
  }
  if (dailyDemand < 0) {
    throw new Error(
      `simulateTank: dailyDemand must be >= 0 (received ${dailyDemand}).`,
    );
  }
  if (efficiency < 0 || efficiency > 1) {
    throw new Error(
      `simulateTank: efficiency must be between 0 and 1 (received ${efficiency}).`,
    );
  }
  if (roofArea < 0) {
    throw new Error(
      `simulateTank: roofArea must be >= 0 (received ${roofArea}).`,
    );
  }
}

/**
 * Run a daily water-balance simulation over the provided rainfall records.
 */
export function simulateTank(
  records: RainfallRecord[],
  input: TankScenarioInput,
): SimulationOutput {
  validateInput(input);

  const { tankCapacity, initialStorage, dailyDemand, efficiency, roofArea } =
    input;

  const sorted = [...records].sort((a, b) => a.date.localeCompare(b.date));
  const results: DailySimResult[] = [];
  let previousStorage = initialStorage;

  for (const rec of sorted) {
    const storageBeforeInflow = previousStorage;
    const inflowLitres = harvestedLitres(roofArea, rec.dailyRainfallMm, efficiency);
    const availableWater = round2(storageBeforeInflow + inflowLitres);
    const overflowLitres = round2(Math.max(0, availableWater - tankCapacity));
    const waterAfterOverflow = round2(Math.min(availableWater, tankCapacity));
    const suppliedDemand = round2(Math.min(waterAfterOverflow, dailyDemand));
    const unmetDemand = round2(dailyDemand - suppliedDemand);
    const finalStorage = round2(waterAfterOverflow - suppliedDemand);

    results.push({
      date: rec.date,
      rainfallMm: rec.dailyRainfallMm,
      inflowLitres,
      storageBeforeInflow,
      availableWater,
      overflowLitres,
      suppliedDemand,
      unmetDemand,
      finalStorage,
    });

    previousStorage = finalStorage;
  }

  const days = results.length;
  const totalRainfallMm = round2(
    results.reduce((s, r) => s + r.rainfallMm, 0),
  );
  const totalInflowLitres = round2(
    results.reduce((s, r) => s + r.inflowLitres, 0),
  );
  const totalOverflowLitres = round2(
    results.reduce((s, r) => s + r.overflowLitres, 0),
  );
  const totalSuppliedLitres = round2(
    results.reduce((s, r) => s + r.suppliedDemand, 0),
  );
  const totalDemandLitres = round2(days * dailyDemand);
  const totalUnmetLitres = round2(
    results.reduce((s, r) => s + r.unmetDemand, 0),
  );
  const endStorageLitres =
    results.length > 0 ? results[results.length - 1].finalStorage : initialStorage;

  const demandMetPct =
    totalDemandLitres > 0
      ? round2((totalSuppliedLitres / totalDemandLitres) * 100)
      : 100;

  const daysFullyMet = results.filter((r) => r.unmetDemand === 0).length;
  const daysWithSupply = results.filter((r) => r.suppliedDemand > 0).length;
  const remainingAutonomyDays =
    dailyDemand > 0 ? round2(endStorageLitres / dailyDemand) : null;

  const summary: SimulationSummary = {
    days,
    totalRainfallMm,
    totalInflowLitres,
    totalOverflowLitres,
    totalSuppliedLitres,
    totalDemandLitres,
    totalUnmetLitres,
    endStorageLitres,
    demandMetPct,
    daysFullyMet,
    daysWithSupply,
    remainingAutonomyDays,
  };

  return { results, summary };
}
