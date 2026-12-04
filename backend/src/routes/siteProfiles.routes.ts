import { Router } from 'express';
import mongoose from 'mongoose';
import { dbConnect } from '@/config/db';
import { SiteProfile } from '@/models';
import { roofProfileSchema } from '@/validation/schemas';
import { rectangularArea } from '@/calc/harvesting';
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

router.get('/', async (_req, res, next) => {
  try {
    if (!(await ensureDb(res))) return;
    const profiles = await SiteProfile.find({}).sort({ createdAt: -1 }).lean();
    return ok(res, profiles);
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const parsed = roofProfileSchema.safeParse(req.body);
    if (!parsed.success) {
      const msg = parsed.error.issues
        .map((i) => `${i.path.join('.')}: ${i.message}`)
        .join('; ');
      return fail(res, msg, 400);
    }

    const data = parsed.data;
    let roofArea = data.roofArea;
    if (!roofArea && data.roofLength && data.roofWidth) {
      roofArea = rectangularArea(data.roofLength, data.roofWidth);
    }

    if (!(await ensureDb(res))) return;
    const profile = await SiteProfile.create({ ...data, roofArea });
    return ok(res, profile.toObject(), { status: 201 });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return fail(res, 'Invalid site profile id.', 400);
    }

    if (!(await ensureDb(res))) return;
    const profile = await SiteProfile.findById(id).lean();
    if (!profile) return fail(res, 'Site profile not found.', 404);

    return ok(res, profile);
  } catch (err) {
    next(err);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return fail(res, 'Invalid site profile id.', 400);
    }

    const parsed = roofProfileSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      const msg = parsed.error.issues
        .map((i) => `${i.path.join('.')}: ${i.message}`)
        .join('; ');
      return fail(res, msg, 400);
    }

    const updates = parsed.data as Record<string, unknown>;
    if (
      !updates.roofArea &&
      updates.roofLength !== undefined &&
      updates.roofWidth !== undefined
    ) {
      updates.roofArea = rectangularArea(
        updates.roofLength as number,
        updates.roofWidth as number,
      );
    }

    if (!(await ensureDb(res))) return;
    const profile = await SiteProfile.findByIdAndUpdate(
      id,
      { $set: updates },
      { new: true, runValidators: true },
    ).lean();

    if (!profile) return fail(res, 'Site profile not found.', 404);
    return ok(res, profile);
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return fail(res, 'Invalid site profile id.', 400);
    }

    if (!(await ensureDb(res))) return;
    const profile = await SiteProfile.findByIdAndDelete(id);
    if (!profile) return fail(res, 'Site profile not found.', 404);

    return ok(res, { deleted: true, id });
  } catch (err) {
    next(err);
  }
});

export default router;
