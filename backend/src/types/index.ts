// ============================================================
// Shared domain types — single source of truth for WaterHarvest Planner
// ============================================================

/** Materials a roof can be made of, affecting run-off efficiency. */
export type RoofMaterial = 'Concrete' | 'Metal sheet' | 'Tiles' | 'Other';

/** Verification status of an uploaded rainfall dataset. */
export type VerificationStatus = 'unverified' | 'verified' | 'provisional';

// ------------------------------------------------------------------
// Rainfall data
// ------------------------------------------------------------------

/** A single daily rainfall observation for a district. */
export interface RainfallRecord {
  /** ISO date string yyyy-mm-dd */
  date: string;
  district: string;
  dailyRainfallMm: number;
  /** Normal (climatological average) for that day; null if not available */
  dailyNormalMm: number | null;
  /** Name of the CSV file this record was sourced from */
  sourceFile?: string;
}

// ------------------------------------------------------------------
// Site / roof
// ------------------------------------------------------------------

/** Physical description of a site's roof catchment area. */
export interface RoofProfile {
  buildingName: string;
  district: string;
  siteDescription?: string;
  /** Optional measurement used to derive roofArea */
  roofLength?: number;
  roofWidth?: number;
  /** Horizontal catchment area in m² */
  roofArea: number;
  roofMaterial: RoofMaterial;
  /** Run-off coefficient 0..1 */
  efficiency: number;
  /** Starting water in tank (litres) */
  initialStorage: number;
}

// ------------------------------------------------------------------
// Simulation inputs / outputs
// ------------------------------------------------------------------

/** Parameters driving a single daily water-balance simulation. */
export interface TankScenarioInput {
  /** Maximum tank volume in litres */
  tankCapacity: number;
  /** Water already in the tank at day 0 (litres) */
  initialStorage: number;
  /** Constant daily water demand in litres */
  dailyDemand: number;
  /** Run-off coefficient 0..1 */
  efficiency: number;
  /** Roof catchment area in m² */
  roofArea: number;
}

/** Named custom scenario for multi-parameter comparison. */
export interface CustomScenarioInput extends TankScenarioInput {
  name: string;
}

/** Water-balance results for a single simulated day. */
export interface DailySimResult {
  /** ISO date string yyyy-mm-dd */
  date: string;
  rainfallMm: number;
  inflowLitres: number;
  storageBeforeInflow: number;
  availableWater: number;
  overflowLitres: number;
  suppliedDemand: number;
  unmetDemand: number;
  finalStorage: number;
}

/** Aggregated totals across the full simulation period. */
export interface SimulationSummary {
  days: number;
  totalRainfallMm: number;
  totalInflowLitres: number;
  totalOverflowLitres: number;
  totalSuppliedLitres: number;
  totalDemandLitres: number;
  totalUnmetLitres: number;
  endStorageLitres: number;
  /** Percentage of demand met, 0..100 */
  demandMetPct: number;
  /** Number of simulated days where daily demand was 100% met */
  daysFullyMet: number;
  /** Number of simulated days where tank supplied > 0 L */
  daysWithSupply: number;
  /** Additional days end storage can sustain dailyDemand (null if dailyDemand is 0) */
  remainingAutonomyDays: number | null;
}

/** Full output of a tank simulation run. */
export interface SimulationOutput {
  results: DailySimResult[];
  summary: SimulationSummary;
}

/** Summary result for a single tank-capacity scenario. */
export interface ScenarioResult {
  tankCapacity: number;
  summary: SimulationSummary;
}

/** Summary result for a named multi-parameter scenario comparison. */
export interface CustomScenarioResult {
  name: string;
  input: TankScenarioInput;
  summary: SimulationSummary;
}

// ------------------------------------------------------------------
// Harvesting helpers
// ------------------------------------------------------------------

/** Daily harvest volume derived from a rainfall record. */
export interface DailyHarvest {
  /** ISO date string yyyy-mm-dd */
  date: string;
  rainfallMm: number;
  litres: number;
}

/** Monthly harvest summary derived from daily records. */
export interface MonthlyHarvest {
  /** yyyy-MM */
  month: string;
  rainfallMm: number;
  litres: number;
  theoreticalLitres: number;
  efficiencyLossLitres: number;
  dayCount: number;
}

// ------------------------------------------------------------------
// Rainfall aggregation
// ------------------------------------------------------------------

/** Aggregated statistics for a set of rainfall records. */
export interface RainfallAggregate {
  totalRainfallMm: number;
  /** null if no dailyNormalMm values are present in the dataset */
  totalNormalMm: number | null;
  dayCount: number;
  /** Days where dailyRainfallMm > 0 */
  rainyDays: number;
  maxDailyMm: number;
  meanDailyMm: number;
  byMonth: {
    /** yyyy-MM */
    month: string;
    totalMm: number;
    dayCount: number;
  }[];
}

// ------------------------------------------------------------------
// CSV validation
// ------------------------------------------------------------------

/** A hard validation error that rejects a row. */
export interface CsvValidationError {
  row: number;
  field: string;
  value: string;
  message: string;
}

/** A soft warning that does not reject the row. */
export interface CsvValidationWarning {
  type: 'missing_date' | 'duplicate' | 'out_of_range' | 'other';
  message: string;
  detail?: string;
}

/** Full result of parsing a rainfall CSV file. */
export interface CsvParseResult {
  validRecords: RainfallRecord[];
  errors: CsvValidationError[];
  warnings: CsvValidationWarning[];
  summary: {
    /** Most common district, or the expectedDistrict hint if provided */
    district: string | null;
    /** ISO date of earliest valid record */
    startDate: string | null;
    /** ISO date of latest valid record */
    endDate: string | null;
    recordCount: number;
    totalRainfallMm: number;
    /** Calendar dates within [startDate, endDate] with no record */
    missingDates: string[];
    /** Dates that appeared more than once (only first kept) */
    duplicateDates: string[];
    /** Unique source file names from valid records */
    sourceFiles: string[];
  };
}
