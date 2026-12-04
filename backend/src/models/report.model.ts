import mongoose, { Schema, model, models, Document, Types } from 'mongoose';

export interface IReport extends Document {
  scenarioId?: Types.ObjectId;
  reportName: string;
  meta: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

const reportSchema = new Schema<IReport>(
  {
    scenarioId: { type: Schema.Types.ObjectId, ref: 'TankScenario' },
    reportName: { type: String, required: true, trim: true },
    meta: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true },
);

export const Report =
  (models.Report as mongoose.Model<IReport>) ||
  model<IReport>('Report', reportSchema);
