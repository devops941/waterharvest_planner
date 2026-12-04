import mongoose, { Schema, model, models, Document } from 'mongoose';
import type { VerificationStatus } from '@/types';

export interface IRainfallDataset extends Document {
  district: string;
  startDate: Date;
  endDate: Date;
  source: string;
  verificationStatus: VerificationStatus;
  recordCount: number;
  totalRainfallMm: number;
  uploadedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const rainfallDatasetSchema = new Schema<IRainfallDataset>(
  {
    district: { type: String, required: true, trim: true },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    source: { type: String, required: true, trim: true },
    verificationStatus: {
      type: String,
      required: true,
      enum: ['unverified', 'verified', 'provisional'],
      default: 'unverified',
    },
    recordCount: { type: Number, required: true, min: 0 },
    totalRainfallMm: { type: Number, required: true, min: 0 },
    uploadedAt: { type: Date, required: true, default: Date.now },
  },
  { timestamps: true },
);

rainfallDatasetSchema.index({ district: 1, startDate: 1 });

export const RainfallDataset =
  (models.RainfallDataset as mongoose.Model<IRainfallDataset>) ||
  model<IRainfallDataset>('RainfallDataset', rainfallDatasetSchema);
