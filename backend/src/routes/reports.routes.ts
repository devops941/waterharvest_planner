import { Router } from 'express';
import mongoose from 'mongoose';
import { dbConnect } from '@/config/db';
import { Report, SiteProfile, type ISiteProfile } from '@/models';
import {
  reportGenerateSchema,
  reportRequestSchema,
} from '@/validation/schemas';
import { loadRainfallRecords } from '@/services/recordsLoader';
import {
  computeReportData,
  generateCsvReport,
  generatePdfBuffer,
  type ComputedReportData,
} from '@/services/reportGenerator';
import { ok, fail } from '@/utils/response';
import type { RoofProfile } from '@/types';

const router = Router();

async function ensureDb(res: Parameters<typeof fail>[0]): Promise<boolean> {
  try {
    await dbConnect();
    return true;
  } catch {
    fail(res, 'Database not configured. Set MONGODB_URI in backend/.env', 503);
    return false;
  }
}

async function buildComputedReport(
  body: unknown,
): Promise<{ data?: ComputedReportData; error?: string; status?: number }> {
  const parsed = reportGenerateSchema.safeParse(body);
  if (!parsed.success) {
    const msg = parsed.error.issues
      .map((i) => `${i.path.join('.')}: ${i.message}`)
      .join('; ');
    return { error: msg, status: 400 };
  }

  const input = parsed.data;
  const { records, datasetMeta } = await loadRainfallRecords({
    datasetId: input.datasetId,
    records: input.records,
  });

  if (records.length === 0) {
    return {
      error: 'Selected dataset has no rainfall records to include in report.',
      status: 422,
    };
  }

  let siteFromDb: Partial<RoofProfile> | undefined;
  if (input.siteId && mongoose.isValidObjectId(input.siteId)) {
    try {
      await dbConnect();
      const doc = (await SiteProfile.findById(
        input.siteId,
      ).lean()) as ISiteProfile | null;
      if (doc) {
        siteFromDb = {
          buildingName: doc.buildingName,
          district: doc.district,
          siteDescription: doc.siteDescription,
          roofArea: doc.roofArea,
          roofMaterial: doc.roofMaterial,
          efficiency: doc.efficiency,
          initialStorage: doc.initialStorage,
        };
      }
    } catch {
      // Ignore if DB unavailable when inline params are supplied
    }
  }

  const siteMerged = {
    ...siteFromDb,
    ...input.siteProfile,
    roofArea: input.roofArea,
    efficiency: input.efficiency,
    initialStorage: input.initialStorage,
  };

  if (input.initialStorage > input.tankCapacity) {
    return {
      error: 'initialStorage must not exceed tankCapacity.',
      status: 400,
    };
  }

  const computed = computeReportData({
    reportName: input.reportName,
    site: siteMerged,
    datasetMeta,
    records,
    tankCapacity: input.tankCapacity,
    initialStorage: input.initialStorage,
    dailyDemand: input.dailyDemand,
    roofArea: input.roofArea,
    efficiency: input.efficiency,
    capacities: input.capacities,
    customScenarios: input.customScenarios,
  });

  if (input.saveReport) {
    try {
      await dbConnect();
      await Report.create({
        reportName: input.reportName,
        meta: {
          datasetId: input.datasetId,
          siteId: input.siteId,
          tankCapacity: input.tankCapacity,
          dailyDemand: input.dailyDemand,
          roofArea: input.roofArea,
          efficiency: input.efficiency,
          totalRainfallMm: computed.rainfallSummary.totalRainfallMm,
          totalHarvestLitres: computed.harvestSummary.totalLitres,
          demandMetPct: computed.tankSimulation.summary.demandMetPct,
        },
      });
    } catch {
      // Non-fatal if saving metadata fails when generating downloadable report
    }
  }

  return { data: computed };
}

// GET /api/reports
router.get('/', async (_req, res, next) => {
  try {
    if (!(await ensureDb(res))) return;
    const reports = await Report.find({}).sort({ createdAt: -1 }).lean();
    return ok(res, reports);
  } catch (err) {
    next(err);
  }
});

// POST /api/reports
router.post('/', async (req, res, next) => {
  try {
    const parsed = reportRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      const msg = parsed.error.issues
        .map((i) => `${i.path.join('.')}: ${i.message}`)
        .join('; ');
      return fail(res, msg, 400);
    }

    const { reportName, ...rest } = parsed.data as {
      reportName: string;
      [key: string]: unknown;
    };

    if (!(await ensureDb(res))) return;
    const report = await Report.create({ reportName, meta: rest });
    return ok(res, report.toObject(), { status: 201 });
  } catch (err) {
    next(err);
  }
});

// POST /api/reports/preview
router.post('/preview', async (req, res, next) => {
  try {
    const result = await buildComputedReport(req.body);
    if (result.error || !result.data) {
      return fail(res, result.error ?? 'Failed to build report.', result.status ?? 400);
    }
    return ok(res, result.data);
  } catch (err) {
    next(err);
  }
});

// POST /api/reports/generate-pdf
router.post('/generate-pdf', async (req, res, next) => {
  try {
    const result = await buildComputedReport(req.body);
    if (result.error || !result.data) {
      return fail(res, result.error ?? 'Failed to build PDF report.', result.status ?? 400);
    }

    const pdfBuffer = generatePdfBuffer(result.data);
    const safeName =
      result.data.reportName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'waterharvest-report';

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${safeName}.pdf"`,
    );
    return res.status(200).send(pdfBuffer);
  } catch (err) {
    next(err);
  }
});

// POST /api/reports/export-csv
router.post('/export-csv', async (req, res, next) => {
  try {
    const result = await buildComputedReport(req.body);
    if (result.error || !result.data) {
      return fail(res, result.error ?? 'Failed to build CSV report.', result.status ?? 400);
    }

    const csvText = generateCsvReport(result.data);
    const safeName =
      result.data.reportName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'waterharvest-report';

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${safeName}.csv"`,
    );
    return res.status(200).send(csvText);
  } catch (err) {
    next(err);
  }
});

// GET /api/reports/:id
router.get('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return fail(res, 'Invalid report id.', 400);
    }
    if (!(await ensureDb(res))) return;

    const report = await Report.findById(id).lean();
    if (!report) return fail(res, 'Report not found.', 404);
    return ok(res, report);
  } catch (err) {
    next(err);
  }
});

// DELETE /api/reports/:id
router.delete('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return fail(res, 'Invalid report id.', 400);
    }
    if (!(await ensureDb(res))) return;

    const report = await Report.findByIdAndDelete(id);
    if (!report) return fail(res, 'Report not found.', 404);
    return ok(res, { deleted: true, id });
  } catch (err) {
    next(err);
  }
});

export default router;
