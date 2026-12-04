import express from 'express';
import cors from 'cors';
import healthRoutes from '@/routes/health.routes';
import siteProfilesRoutes from '@/routes/siteProfiles.routes';
import rainfallRoutes from '@/routes/rainfall.routes';
import calculateRoutes from '@/routes/calculate.routes';
import simulateRoutes from '@/routes/simulate.routes';
import scenariosRoutes from '@/routes/scenarios.routes';
import reportsRoutes from '@/routes/reports.routes';
import { errorHandler } from '@/middleware/errorHandler';
import { fail } from '@/utils/response';

export function createApp() {
  const app = express();

  const allowedOrigin = process.env.FRONTEND_URL || 'http://localhost:3000';
  app.use(
    cors({
      origin: [allowedOrigin, 'http://127.0.0.1:3000'],
      credentials: true,
    }),
  );

  app.use(express.json({ limit: '5mb' }));
  app.use(express.urlencoded({ extended: true }));

  app.get('/', (_req, res) => {
    return res.status(200).json({
      success: true,
      data: {
        service: 'WaterHarvest Planner Backend API',
        status: 'ok',
        healthEndpoint: '/api/health',
        frontendUrl: allowedOrigin,
      },
    });
  });

  app.use('/api/health', healthRoutes);
  app.use('/api/site-profiles', siteProfilesRoutes);
  app.use('/api/rainfall', rainfallRoutes);
  app.use('/api/calculate', calculateRoutes);
  app.use('/api/simulate', simulateRoutes);
  app.use('/api/scenarios', scenariosRoutes);
  app.use('/api/reports', reportsRoutes);

  app.use('/api', (_req, res) => {
    return fail(res, 'API endpoint not found.', 404);
  });

  app.use(errorHandler);

  return app;
}
