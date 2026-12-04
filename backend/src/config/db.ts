// ============================================================
// Mongoose connection helper for Express backend
// ============================================================

import mongoose from 'mongoose';

let connectPromise: Promise<typeof mongoose> | null = null;

/**
 * Returns whether MONGODB_URI is configured in environment variables.
 */
export function isDbConfigured(): boolean {
  return Boolean(process.env.MONGODB_URI && process.env.MONGODB_URI.trim());
}

/**
 * Returns current connection state summary (never exposes URI or secrets).
 */
export function getDbStatus(): {
  configured: boolean;
  connected: boolean;
  readyState: number;
} {
  const readyState = mongoose.connection.readyState;
  return {
    configured: isDbConfigured(),
    connected: readyState === 1,
    readyState,
  };
}

/**
 * Connects to MongoDB Atlas using MONGODB_URI.
 * Throws a clear error if MONGODB_URI is missing.
 */
export async function dbConnect(): Promise<typeof mongoose> {
  if (mongoose.connection.readyState === 1) {
    return mongoose;
  }

  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    throw new Error(
      'dbConnect: MONGODB_URI environment variable is not set. Add it to backend/.env before starting the server.',
    );
  }

  if (!connectPromise) {
    connectPromise = mongoose
      .connect(uri, {
        bufferCommands: false,
      })
      .catch((err) => {
        connectPromise = null;
        throw err;
      });
  }

  return connectPromise;
}
