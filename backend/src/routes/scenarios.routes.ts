import { Router } from 'express';
import mongoose from 'mongoose';
import { dbConnect } from '@/config/db';
import { SimulationResult, TankScenario } from '@/models';
import {
  compareCustomScenarios,
  compareScenarios,
  recommendCapacity,
} from '@/calc/scenario';
import {
  customScenarioCompareSchema,
  scenarioCompareSchema,
} from '@/validation/schemas';
import { loadRainfallRecords } from '@/services/recordsLoader';
import { ok, fail } from '@/utils/response';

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

// GET /api/scenarios — list saved scenarios
router.get('/', async (_req, res, next) => {
  try {
    if (!(await ensureDb(res))) return;
    const scenarios = await TankScenario.find({}).sort({ createdAt: -1 }).lean();
    return ok(res, scenarios);
  } catch (err) {
    next(err);
  }
});

// GET /api/scenarios/:id — get saved scenario + daily results
router.get('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return fail(res, 'Invalid scenario id.', 400);
    }
    if (!(await ensureDb(res))) return;

    const scenario = await TankScenario.findById(id).lean();
    if (!scenario) return fail(res, 'Scenario not found.', 404);

    const results = await SimulationResult.find({
      scenarioId: new mongoose.Types.ObjectId(id),
    })
      .sort({ date: 1 })
      .lean();

    return ok(res, { scenario, results });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/scenarios/:id — delete saved scenario and its simulation results
router.delete('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return fail(res, 'Invalid scenario id.', 400);
    }
    if (!(await ensureDb(res))) return;

    const scenario = await TankScenario.findByIdAndDelete(id);
    if (!scenario) return fail(res, 'Scenario not found.', 404);

    const deleted = await SimulationResult.deleteMany({
      scenarioId: new mongoose.Types.ObjectId(id),
    });

    return ok(res, {
      deleted: true,
      id,
      resultsDeleted: deleted.deletedCount,
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/scenarios/compare — compare multiple tank capacities
router.post('/compare', async (req, res, next) => {
  try {
    const parsed = scenarioCompareSchema.safeParse(req.body);
    if (!parsed.success) {
      const msg = parsed.error.issues
        .map((i) => `${i.path.join('.')}: ${i.message}`)
        .join('; ');
      return fail(res, msg, 400);
    }

    const { capacities, ...base } = parsed.data;
    const minCap = Math.min(...capacities);
    if (base.initialStorage > minCap) {
      return fail(
        res,
        `initialStorage (${base.initialStorage}) must not exceed smallest capacity (${minCap}).`,
        400,
      );
    }

    const { records } = await loadRainfallRecords({
      datasetId:
        typeof req.body?.datasetId === 'string'
          ? req.body.datasetId
          : undefined,
      records: req.body?.records,
    });

    const results = compareScenarios(records, base, capacities);
    const recommendation = recommendCapacity(results);

    return ok(res, { results, recommendation });
  } catch (err) {
    next(err);
  }
});

// POST /api/scenarios/compare-custom — compare custom scenarios varying roof area, efficiency, tank capacity, demand
router.post('/compare-custom', async (req, res, next) => {
  try {
    const parsed = customScenarioCompareSchema.safeParse(req.body);
    if (!parsed.success) {
      const msg = parsed.error.issues
        .map((i) => `${i.path.join('.')}: ${i.message}`)
        .join('; ');
      return fail(res, msg, 400);
    }

    const { records } = await loadRainfallRecords({
      datasetId:
        typeof req.body?.datasetId === 'string'
          ? req.body.datasetId
          : undefined,
      records: req.body?.records,
    });

    const results = compareCustomScenarios(records, parsed.data.scenarios);
    return ok(res, { results });
  } catch (err) {
    next(err);
  }
});

export default router;
