// ============================================================
// Zod 4 schemas for API input validation
// ============================================================

import { z } from 'zod';

export const roofProfileSchema = z.object({
  buildingName: z
    .string()
    .trim()
    .min(1, { error: 'buildingName must not be empty.' }),
  district: z.string().trim().min(1, { error: 'district must not be empty.' }),
  siteDescription: z.string().optional(),
  roofLength: z
    .number({ error: 'roofLength must be a positive number.' })
    .positive({ error: 'roofLength must be > 0.' })
    .optional(),
  roofWidth: z
    .number({ error: 'roofWidth must be a positive number.' })
    .positive({ error: 'roofWidth must be > 0.' })
    .optional(),
  roofArea: z
    .number({ error: 'roofArea must be a number greater than 0.' })
    .positive({ error: 'roofArea must be > 0.' }),
  roofMaterial: z.enum(['Concrete', 'Metal sheet', 'Tiles', 'Other'], {
    error: 'roofMaterial must be one of: Concrete, Metal sheet, Tiles, Other.',
  }),
  efficiency: z
    .number({ error: 'efficiency must be a number between 0 and 1.' })
    .min(0, { error: 'efficiency must be >= 0.' })
    .max(1, { error: 'efficiency must be <= 1.' }),
  initialStorage: z
    .number({ error: 'initialStorage must be a number >= 0.' })
    .min(0, { error: 'initialStorage must be >= 0.' }),
});

export type RoofProfileInput = z.infer<typeof roofProfileSchema>;

export const tankScenarioSchema = z
  .object({
    tankCapacity: z
      .number({ error: 'tankCapacity must be a number greater than 0.' })
      .positive({ error: 'tankCapacity must be > 0.' }),
    initialStorage: z
      .number({ error: 'initialStorage must be a number >= 0.' })
      .min(0, { error: 'initialStorage must be >= 0.' }),
    dailyDemand: z
      .number({ error: 'dailyDemand must be a number >= 0.' })
      .min(0, { error: 'dailyDemand must be >= 0.' }),
    efficiency: z
      .number({ error: 'efficiency must be a number between 0 and 1.' })
      .min(0, { error: 'efficiency must be >= 0.' })
      .max(1, { error: 'efficiency must be <= 1.' }),
    roofArea: z
      .number({ error: 'roofArea must be a number >= 0.' })
      .min(0, { error: 'roofArea must be >= 0.' }),
  })
  .refine((data) => data.initialStorage <= data.tankCapacity, {
    message: 'initialStorage must not exceed tankCapacity.',
    path: ['initialStorage'],
  });

export type TankScenarioSchemaInput = z.infer<typeof tankScenarioSchema>;

export const scenarioCompareSchema = z.object({
  initialStorage: z
    .number({ error: 'initialStorage must be a number >= 0.' })
    .min(0, { error: 'initialStorage must be >= 0.' }),
  dailyDemand: z
    .number({ error: 'dailyDemand must be a number >= 0.' })
    .min(0, { error: 'dailyDemand must be >= 0.' }),
  efficiency: z
    .number({ error: 'efficiency must be a number between 0 and 1.' })
    .min(0, { error: 'efficiency must be >= 0.' })
    .max(1, { error: 'efficiency must be <= 1.' }),
  roofArea: z
    .number({ error: 'roofArea must be a number >= 0.' })
    .min(0, { error: 'roofArea must be >= 0.' }),
  capacities: z
    .array(
      z
        .number({ error: 'each capacity must be a positive number.' })
        .positive({ error: 'each capacity must be > 0.' }),
    )
    .min(1, { error: 'capacities must contain at least one value.' }),
});

export type ScenarioCompareInput = z.infer<typeof scenarioCompareSchema>;

export const customScenarioItemSchema = z
  .object({
    name: z.string().trim().min(1, { error: 'Scenario name is required.' }),
    tankCapacity: z
      .number({ error: 'tankCapacity must be > 0.' })
      .positive({ error: 'tankCapacity must be > 0.' }),
    initialStorage: z
      .number({ error: 'initialStorage must be >= 0.' })
      .min(0, { error: 'initialStorage must be >= 0.' }),
    dailyDemand: z
      .number({ error: 'dailyDemand must be >= 0.' })
      .min(0, { error: 'dailyDemand must be >= 0.' }),
    efficiency: z
      .number({ error: 'efficiency must be between 0 and 1.' })
      .min(0)
      .max(1),
    roofArea: z
      .number({ error: 'roofArea must be >= 0.' })
      .min(0, { error: 'roofArea must be >= 0.' }),
  })
  .refine((data) => data.initialStorage <= data.tankCapacity, {
    message: 'initialStorage must not exceed tankCapacity.',
    path: ['initialStorage'],
  });

export const customScenarioCompareSchema = z.object({
  scenarios: z
    .array(customScenarioItemSchema)
    .min(1, { error: 'Provide at least one scenario to compare.' })
    .max(20, { error: 'Maximum 20 scenarios per comparison.' }),
});

export const harvestCalculateSchema = z.object({
  roofArea: z
    .number({ error: 'roofArea must be a non-negative number.' })
    .min(0, { error: 'roofArea must be >= 0.' }),
  efficiency: z
    .number({ error: 'efficiency must be between 0 and 1.' })
    .min(0, { error: 'efficiency must be >= 0.' })
    .max(1, { error: 'efficiency must be <= 1.' }),
});

export const datasetMetaSchema = z.object({
  district: z.string().min(1, { error: 'district must not be empty.' }),
  source: z.string().min(1, { error: 'source must not be empty.' }),
  verificationStatus: z.enum(['unverified', 'verified', 'provisional'], {
    error: 'verificationStatus must be one of: unverified, verified, provisional.',
  }),
});

export type DatasetMetaInput = z.infer<typeof datasetMetaSchema>;

export const reportRequestSchema = z
  .object({
    reportName: z
      .string()
      .trim()
      .min(1, { error: 'reportName must not be empty.' }),
  })
  .passthrough();

export type ReportRequestInput = z.infer<typeof reportRequestSchema>;

export const reportGenerateSchema = z.object({
  reportName: z.string().trim().min(1).default('WaterHarvest Planning Report'),
  datasetId: z.string().optional(),
  siteId: z.string().optional(),
  siteProfile: roofProfileSchema.partial().optional(),
  roofArea: z.number().min(0).default(100),
  efficiency: z.number().min(0).max(1).default(0.8),
  tankCapacity: z.number().positive().default(5000),
  initialStorage: z.number().min(0).default(0),
  dailyDemand: z.number().min(0).default(150),
  capacities: z.array(z.number().positive()).optional(),
  customScenarios: z.array(customScenarioItemSchema).optional(),
  records: z
    .array(
      z.object({
        date: z.string(),
        district: z.string(),
        dailyRainfallMm: z.number().min(0),
        dailyNormalMm: z.number().nullable().optional(),
        sourceFile: z.string().optional(),
      }),
    )
    .optional(),
  saveReport: z.boolean().optional(),
});
