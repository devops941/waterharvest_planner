import mongoose from 'mongoose';
import { dbConnect } from '@/config/db';
import {
  RainfallDataset,
  RainfallRecord as RainfallRecordModel,
  type IRainfallDataset,
  type IRainfallRecord,
} from '@/models';
import type { RainfallRecord } from '@/types';
import { HttpError } from '@/middleware/errorHandler';

function toISO(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function mapRecordDocToDomain(doc: IRainfallRecord): RainfallRecord {
  return {
    date: toISO(doc.date),
    district: doc.district,
    dailyRainfallMm: doc.dailyRainfallMm,
    dailyNormalMm: doc.dailyNormalMm ?? null,
    sourceFile: doc.sourceFile,
  };
}

export interface LoadedDatasetRecords {
  records: RainfallRecord[];
  datasetMeta: {
    _id: string;
    district: string;
    startDate: string;
    endDate: string;
    source: string;
    verificationStatus: string;
    recordCount: number;
    totalRainfallMm: number;
  } | null;
}

/**
 * Loads RainfallRecord[] either from MongoDB (by datasetId) or from an inline array.
 * Throws HttpError with 400/404/503 on invalid input or missing DB config.
 */
export async function loadRainfallRecords(params: {
  datasetId?: string;
  records?: unknown;
}): Promise<LoadedDatasetRecords> {
  const { datasetId, records } = params;

  if (datasetId) {
    if (!mongoose.isValidObjectId(datasetId)) {
      throw new HttpError('Invalid datasetId.', 400);
    }

    try {
      await dbConnect();
    } catch {
      throw new HttpError(
        'Database not configured. Set MONGODB_URI in backend/.env',
        503,
      );
    }

    const datasetDoc = (await RainfallDataset.findById(
      datasetId,
    ).lean()) as IRainfallDataset | null;
    if (!datasetDoc) {
      throw new HttpError('Rainfall dataset not found.', 404);
    }

    const docs = await RainfallRecordModel.find({
      datasetId: new mongoose.Types.ObjectId(datasetId),
    })
      .sort({ date: 1 })
      .lean();

    return {
      records: docs.map((d) =>
        mapRecordDocToDomain(d as unknown as IRainfallRecord),
      ),
      datasetMeta: {
        _id: String(datasetDoc._id),
        district: datasetDoc.district,
        startDate: toISO(new Date(datasetDoc.startDate)),
        endDate: toISO(new Date(datasetDoc.endDate)),
        source: datasetDoc.source,
        verificationStatus: datasetDoc.verificationStatus,
        recordCount: datasetDoc.recordCount,
        totalRainfallMm: datasetDoc.totalRainfallMm,
      },
    };
  }

  if (Array.isArray(records)) {
    const normalized: RainfallRecord[] = records.map((r) => {
      const rec = r as Record<string, unknown>;
      return {
        date: String(rec.date),
        district: String(rec.district ?? 'Madurai'),
        dailyRainfallMm: Number(rec.dailyRainfallMm),
        dailyNormalMm:
          rec.dailyNormalMm !== null && rec.dailyNormalMm !== undefined
            ? Number(rec.dailyNormalMm)
            : null,
        sourceFile:
          typeof rec.sourceFile === 'string' ? rec.sourceFile : undefined,
      };
    });
    return { records: normalized, datasetMeta: null };
  }

  throw new HttpError(
    'Provide either `datasetId` or `records` in the request body.',
    400,
  );
}
