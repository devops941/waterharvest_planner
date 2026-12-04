import { Router } from 'express';
import mongoose from 'mongoose';
import { simulateTank } from '@/calc/tank-simulation';
import { tankScenarioSchema } from '@/validation/schemas';
import { dbConnect } from '@/config/db';
import { SimulationResult, TankScenario } from '@/models';
import { loadRainfallRecords } from '@/services/recordsLoader';
import { ok, fail } from '@/utils/response';

const router = Router();

// POST /api/simulate/tank
router.post('/tank', async (req, res, next) => {
  try {
    const parsed = tankScenarioSchema.safeParse(req.body);
    if (!parsed.success) {
      const msg = parsed.error.issues
        .map((i) => `${i.path.join('.')}: ${i.message}`)
        .join('; ');
      return fail(res, msg, 400);
    }

    const scenarioInput = parsed.data;
    const datasetId =
      typeof req.body?.datasetId === 'string' ? req.body.datasetId : undefined;
    const siteId =
      typeof req.body?.siteId === 'string' &&
      mongoose.isValidObjectId(req.body.siteId)
        ? req.body.siteId
        : undefined;
    const shouldSave = req.body?.save === true;

    const { records } = await loadRainfallRecords({
      datasetId,
      records: req.body?.records,
    });

    const output = simulateTank(records, scenarioInput);

    let scenarioId: string | undefined;
    if (shouldSave) {
      try {
        await dbConnect();
        const scenario = await TankScenario.create({
          siteId: siteId ? new mongoose.Types.ObjectId(siteId) : undefined,
          datasetId: datasetId
            ? new mongoose.Types.ObjectId(datasetId)
            : undefined,
          tankCapacity: scenarioInput.tankCapacity,
          initialStorage: scenarioInput.initialStorage,
          dailyDemand: scenarioInput.dailyDemand,
          efficiency: scenarioInput.efficiency,
          roofArea: scenarioInput.roofArea,
        });
        scenarioId = scenario._id.toString();

        const resultDocs = output.results.map((r) => ({
          scenarioId: scenario._id,
          date: new Date(r.date),
          rainfall: r.rainfallMm,
          inflow: r.inflowLitres,
          overflow: r.overflowLitres,
          suppliedDemand: r.suppliedDemand,
          unmetDemand: r.unmetDemand,
          finalStorage: r.finalStorage,
        }));

        if (resultDocs.length > 0) {
          await SimulationResult.insertMany(resultDocs, { ordered: false });
        }
      } catch (saveErr: unknown) {
        const msg =
          saveErr instanceof Error ? saveErr.message : String(saveErr);
        return ok(
          res,
          { ...output, scenarioId: undefined },
          { warnings: [`Save failed: ${msg}`] },
        );
      }
    }

    return ok(res, { ...output, scenarioId });
  } catch (err) {
    next(err);
  }
});

export default router;
