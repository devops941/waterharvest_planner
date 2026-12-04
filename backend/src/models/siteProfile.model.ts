import mongoose, { Schema, model, models, Document } from 'mongoose';
import type { RoofMaterial } from '@/types';

export interface ISiteProfile extends Document {
  buildingName: string;
  district: string;
  siteDescription?: string;
  roofLength?: number;
  roofWidth?: number;
  roofArea: number;
  roofMaterial: RoofMaterial;
  efficiency: number;
  initialStorage: number;
  createdAt: Date;
  updatedAt: Date;
}

const siteProfileSchema = new Schema<ISiteProfile>(
  {
    buildingName: { type: String, required: true, trim: true },
    district: { type: String, required: true, trim: true, index: true },
    siteDescription: { type: String, trim: true },
    roofLength: { type: Number, min: 0 },
    roofWidth: { type: Number, min: 0 },
    roofArea: { type: Number, required: true, min: 0 },
    roofMaterial: {
      type: String,
      required: true,
      enum: ['Concrete', 'Metal sheet', 'Tiles', 'Other'],
    },
    efficiency: { type: Number, required: true, min: 0, max: 1 },
    initialStorage: { type: Number, required: true, min: 0 },
  },
  { timestamps: true },
);

export const SiteProfile =
  (models.SiteProfile as mongoose.Model<ISiteProfile>) ||
  model<ISiteProfile>('SiteProfile', siteProfileSchema);
