export type RoofMaterial = 'Concrete' | 'Metal sheet' | 'Tiles' | 'Other';
export type VerificationStatus = 'unverified' | 'verified' | 'provisional';

export interface RainfallRecord {
  date: string;
  district: string;
  dailyRainfallMm: number;
  dailyNormalMm: number | null;
  sourceFile?: string;
}

export interface RoofProfile {
  buildingName: string;
  district: string;
  siteDescription?: string;
  roofLength?: number;
  roofWidth?: number;
  roofArea: number;
  roofMaterial: RoofMaterial;
  efficiency: number;
  initialStorage: number;
}

export interface TankScenarioInput {
  tankCapacity: number;
  initialStorage: number;
  dailyDemand: number;
  efficiency: number;
  roofArea: number;
}

export interface CustomScenarioInput extends TankScenarioInput {
  name: string;
}

export interface DailySimResult {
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

export interface SimulationSummary {
  days: number;
  totalRainfallMm: number;
  totalInflowLitres: number;
  totalOverflowLitres: number;
  totalSuppliedLitres: number;
  totalDemandLitres: number;
  totalUnmetLitres: number;
  endStorageLitres: number;
  demandMetPct: number;
  daysFullyMet?: number;
  daysWithSupply?: number;
  remainingAutonomyDays?: number | null;
}

export interface SimulationOutput {
  results: DailySimResult[];
  summary: SimulationSummary;
}

export interface ScenarioResult {
  tankCapacity: number;
  summary: SimulationSummary;
}

export interface CustomScenarioResult {
  name: string;
  input: TankScenarioInput;
  summary: SimulationSummary;
}

export interface DailyHarvest {
  date: string;
  rainfallMm: number;
  litres: number;
}

export interface MonthlyHarvest {
  month: string;
  rainfallMm: number;
  litres: number;
  theoreticalLitres: number;
  efficiencyLossLitres: number;
  dayCount: number;
}

export interface RainfallAggregate {
  totalRainfallMm: number;
  totalNormalMm: number | null;
  dayCount: number;
  rainyDays: number;
  maxDailyMm: number;
  meanDailyMm: number;
  byMonth: {
    month: string;
    totalMm: number;
    dayCount: number;
  }[];
}

export interface CsvValidationError {
  row: number;
  field: string;
  value: string;
  message: string;
}

export interface CsvValidationWarning {
  type: 'missing_date' | 'duplicate' | 'out_of_range' | 'other';
  message: string;
  detail?: string;
}

export interface CsvParseResult {
  validRecords: RainfallRecord[];
  errors: CsvValidationError[];
  warnings: CsvValidationWarning[];
  summary: {
    district: string | null;
    startDate: string | null;
    endDate: string | null;
    recordCount: number;
    totalRainfallMm: number;
    missingDates: string[];
    duplicateDates: string[];
    sourceFiles: string[];
  };
}
