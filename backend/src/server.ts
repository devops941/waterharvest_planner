import dotenv from 'dotenv';
dotenv.config();

import { createApp } from '@/app';
import { dbConnect, isDbConfigured } from '@/config/db';

const PORT = Number(process.env.PORT) || 5000;
const app = createApp();

async function start() {
  if (isDbConfigured()) {
    try {
      await dbConnect();
      console.log('[backend] Connected to MongoDB.');
    } catch (err) {
      console.warn(
        '[backend] Could not connect to MongoDB on startup:',
        err instanceof Error ? err.message : String(err),
      );
    }
  } else {
    console.warn(
      '[backend] MONGODB_URI is not set. Database endpoints will return 503 until configured.',
    );
  }

  app.listen(PORT, () => {
    console.log(`[backend] WaterHarvest API listening on http://localhost:${PORT}`);
  });
}

void start();
