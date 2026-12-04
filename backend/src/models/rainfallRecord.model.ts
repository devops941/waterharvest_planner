import mongoose, { Schema, model, models, Document, Types } from 'mongoose';

export interface IRainfallRecord extends Document {
  datasetId: Types.ObjectId;
  date: Date;
  district: string;
  dailyRainfallMm: number;
  dailyNormalMm: number | null;
  sourceFile?: string;
  createdAt: Date;
  updatedAt: Date;
}

const rainfallRecordSchema = new Schema<IRainfallRecord>(
  {
    datasetId: {
      type: Schema.Types.ObjectId,
      ref: 'RainfallDataset',
      required: true,
    },
    date: { type: Date, required: true },
    district: { type: String, required: true, trim: true },
    dailyRainfallMm: { type: Number, required: true, min: 0 },
    dailyNormalMm: { type: Number, default: null },
    sourceFile: { type: String, trim: true },
  },
  { timestamps: true },
);

rainfallRecordSchema.index({ datasetId: 1, date: 1 }, { unique: true });
rainfallRecordSchema.index({ district: 1, date: 1 });

export const RainfallRecord =
  (models.RainfallRecord as mongoose.Model<IRainfallRecord>) ||
  model<IRainfallRecord>('RainfallRecord', rainfallRecordSchema);
