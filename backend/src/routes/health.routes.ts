import { Router } from 'express';
import { dbConnect, getDbStatus, isDbConfigured } from '@/config/db';
import { ok } from '@/utils/response';

const router = Router();

router.get('/', async (_req, res) => {
  if (isDbConfigured()) {
    try {
      await dbConnect();
    } catch {
      // Health endpoint reports connection status instead of failing the probe.
    }
  }
  const db = getDbStatus();
  return ok(res, {
    status: 'ok',
    dbConfigured: db.configured,
    dbConnected: db.connected,
    readyState: db.readyState,
  });
});

export default router;
