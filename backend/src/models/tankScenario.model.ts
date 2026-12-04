import mongoose, { Schema, model, models, Document, Types } from 'mongoose';

export interface ITankScenario extends Document {
  siteId?: Types.ObjectId;
  datasetId?: Types.ObjectId;
  tankCapacity: number;
  initialStorage: number;
  dailyDemand: number;
  efficiency: number;
  roofArea: number;
  createdAt: Date;
  updatedAt: Date;
}

const tankScenarioSchema = new Schema<ITankScenario>(
  {
    siteId: { type: Schema.Types.ObjectId, ref: 'SiteProfile' },
    datasetId: { type: Schema.Types.ObjectId, ref: 'RainfallDataset' },
    tankCapacity: { type: Number, required: true, min: 0 },
    initialStorage: { type: Number, required: true, min: 0 },
    dailyDemand: { type: Number, required: true, min: 0 },
    efficiency: { type: Number, required: true, min: 0, max: 1 },
    roofArea: { type: Number, required: true, min: 0 },
  },
  { timestamps: true },
);

export const TankScenario =
  (models.TankScenario as mongoose.Model<ITankScenario>) ||
  model<ITankScenario>('TankScenario', tankScenarioSchema);
