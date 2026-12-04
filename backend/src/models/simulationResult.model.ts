import mongoose, { Schema, model, models, Document, Types } from 'mongoose';

export interface ISimulationResult extends Document {
  scenarioId: Types.ObjectId;
  date: Date;
  rainfall: number;
  inflow: number;
  overflow: number;
  suppliedDemand: number;
  unmetDemand: number;
  finalStorage: number;
  createdAt: Date;
  updatedAt: Date;
}

const simulationResultSchema = new Schema<ISimulationResult>(
  {
    scenarioId: {
      type: Schema.Types.ObjectId,
      ref: 'TankScenario',
      required: true,
      index: true,
    },
    date: { type: Date, required: true },
    rainfall: { type: Number, required: true, min: 0 },
    inflow: { type: Number, required: true, min: 0 },
    overflow: { type: Number, required: true, min: 0 },
    suppliedDemand: { type: Number, required: true, min: 0 },
    unmetDemand: { type: Number, required: true, min: 0 },
    finalStorage: { type: Number, required: true, min: 0 },
  },
  { timestamps: true },
);

export const SimulationResult =
  (models.SimulationResult as mongoose.Model<ISimulationResult>) ||
  model<ISimulationResult>('SimulationResult', simulationResultSchema);
