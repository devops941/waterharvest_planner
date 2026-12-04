// ============================================================
// Scenario comparison and capacity recommendation — pure functions
// ============================================================

import type {
  RainfallRecord,
  TankScenarioInput,
  ScenarioResult,
  CustomScenarioInput,
  CustomScenarioResult,
} from '@/types';
import { simulateTank } from './tank-simulation';

/**
 * Run simulateTank for each capacity value and return summaries sorted
 * by capacity ascending.
 */
export function compareScenarios(
  records: RainfallRecord[],
  base: Omit<TankScenarioInput, 'tankCapacity'>,
  capacities: number[],
): ScenarioResult[] {
  const results: ScenarioResult[] = capacities.map((cap) => {
    const output = simulateTank(records, { ...base, tankCapacity: cap });
    return { tankCapacity: cap, summary: output.summary };
  });

  results.sort((a, b) => a.tankCapacity - b.tankCapacity);
  return results;
}

/**
 * Run simulateTank for heterogeneous custom scenarios (varying roof area,
 * collection efficiency, tank capacity, initial storage, and daily demand).
 */
export function compareCustomScenarios(
  records: RainfallRecord[],
  scenarios: CustomScenarioInput[],
): CustomScenarioResult[] {
  return scenarios.map((sc) => {
    const { name, ...input } = sc;
    const output = simulateTank(records, input);
    return {
      name,
      input,
      summary: output.summary,
    };
  });
}

/**
 * Pick the SMALLEST tested capacity that falls within the highest
 * demandMetPct band (within 1 percentage point of the best result).
 */
export function recommendCapacity(
  results: ScenarioResult[],
): { tankCapacity: number; reason: string } | null {
  if (results.length === 0) {
    return null;
  }

  const bestPct = Math.max(...results.map((r) => r.summary.demandMetPct));
  const withinBand = results.filter(
    (r) => r.summary.demandMetPct >= bestPct - 1,
  );

  withinBand.sort((a, b) => a.tankCapacity - b.tankCapacity);
  const chosen = withinBand[0];

  const reason =
    `A ${chosen.tankCapacity.toLocaleString()} L tank achieves ` +
    `${chosen.summary.demandMetPct.toFixed(1)}% demand satisfaction ` +
    `(within 1% of the best result of ${bestPct.toFixed(1)}% across tested sizes). ` +
    `This is the smallest capacity that reaches the top performance band ` +
    `in the tested scenarios based on the available rainfall data. ` +
    `It does not claim to be a globally optimal size.`;

  return { tankCapacity: chosen.tankCapacity, reason };
}
