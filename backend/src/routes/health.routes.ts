import { Router } from 'express';
import { getDbStatus } from '@/config/db';
import { ok } from '@/utils/response';

const router = Router();

router.get('/', (_req, res) => {
  const db = getDbStatus();
  return ok(res, {
    status: 'ok',
    dbConfigured: db.configured,
    dbConnected: db.connected,
    readyState: db.readyState,
  });
});

export default router;
