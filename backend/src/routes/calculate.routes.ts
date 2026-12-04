import { Router } from 'express';
import {
  dailyHarvest,
  efficiencyLossLitres,
  monthlyHarvest,
  totalHarvestLitres,
} from '@/calc/harvesting';
import { harvestCalculateSchema } from '@/validation/schemas';
import { loadRainfallRecords } from '@/services/recordsLoader';
import { ok, fail } from '@/utils/response';

const router = Router();

// POST /api/calculate/harvest
router.post('/harvest', async (req, res, next) => {
  try {
    const parsed = harvestCalculateSchema.safeParse({
      roofArea: Number(req.body?.roofArea),
      efficiency: Number(req.body?.efficiency),
    });
    if (!parsed.success) {
      const msg = parsed.error.issues
        .map((i) => `${i.path.join('.')}: ${i.message}`)
        .join('; ');
      return fail(res, msg, 400);
    }

    const { roofArea, efficiency } = parsed.data;
    const { records } = await loadRainfallRecords({
      datasetId:
        typeof req.body?.datasetId === 'string'
          ? req.body.datasetId
          : undefined,
      records: req.body?.records,
    });

    if (records.length === 0) {
      return ok(res, {
        daily: [],
        monthly: [],
        totalLitres: 0,
        efficiencyLossLitres: 0,
        totalRainfallMm: 0,
        dayCount: 0,
        isFullYear: false,
        annualLitres: null,
      });
    }

    const daily = dailyHarvest(records, roofArea, efficiency);
    const monthly = monthlyHarvest(records, roofArea, efficiency);
    const total = totalHarvestLitres(records, roofArea, efficiency);
    const loss = efficiencyLossLitres(records, roofArea, efficiency);
    const totalRainfallMm =
      Math.round(records.reduce((s, r) => s + r.dailyRainfallMm, 0) * 100) /
      100;

    // Only present annual collection when dataset actually spans a full year
    const isFullYear = records.length >= 365 || monthly.length >= 12;

    return ok(res, {
      daily,
      monthly,
      totalLitres: total,
      efficiencyLossLitres: loss,
      totalRainfallMm,
      dayCount: records.length,
      isFullYear,
      annualLitres: isFullYear ? total : null,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
