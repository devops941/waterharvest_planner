import { Router } from 'express';
import multer from 'multer';
import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';
import { dbConnect } from '@/config/db';
import {
  RainfallDataset,
  RainfallRecord as RainfallRecordModel,
  type IRainfallRecord,
} from '@/models';
import { parseRainfallCsv } from '@/csv/parse';
import { aggregateRainfall } from '@/calc/aggregate';
import { mapRecordDocToDomain } from '@/services/recordsLoader';
import { ok, fail } from '@/utils/response';
import { HttpError } from '@/middleware/errorHandler';

const router = Router();

// Multer configuration for CSV uploads (in-memory, max 5 MB, .csv check)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const mimeOk =
      file.mimetype === 'text/csv' ||
      file.mimetype === 'application/csv' ||
      file.mimetype === 'application/vnd.ms-excel' ||
      file.mimetype === 'text/plain' ||
      file.mimetype === 'application/octet-stream';
    if (ext !== '.csv' && !mimeOk) {
      cb(new HttpError('Unsupported file format. Please upload a .csv file.', 400));
      return;
    }
    if (ext && ext !== '.csv') {
      cb(new HttpError('Unsupported file format. Only .csv files are allowed.', 400));
      return;
    }
    cb(null, true);
  },
});

async function ensureDb(res: Parameters<typeof fail>[0]): Promise<boolean> {
  try {
    await dbConnect();
    return true;
  } catch {
    fail(res, 'Database not configured. Set MONGODB_URI in backend/.env', 503);
    return false;
  }
}

async function persistParsedDataset(params: {
  parseResult: ReturnType<typeof parseRainfallCsv>;
  metaDistrict?: string;
  metaSource?: string;
  metaVerification?: string;
  fileName: string;
}) {
  const {
    parseResult,
    metaDistrict,
    metaSource,
    metaVerification,
    fileName,
  } = params;
  const { summary, validRecords, warnings } = parseResult;

  const district = summary.district ?? metaDistrict ?? 'Unknown';
  const source =
    metaSource ||
    (summary.sourceFiles.length > 0 ? summary.sourceFiles[0] : fileName);
  const verificationStatus =
    metaVerification &&
    ['unverified', 'verified', 'provisional'].includes(metaVerification)
      ? (metaVerification as 'unverified' | 'verified' | 'provisional')
      : 'unverified';

  const dataset = await RainfallDataset.create({
    district,
    startDate: new Date(summary.startDate!),
    endDate: new Date(summary.endDate!),
    source,
    verificationStatus,
    recordCount: summary.recordCount,
    totalRainfallMm: summary.totalRainfallMm,
    uploadedAt: new Date(),
  });

  const docs = validRecords.map((r) => ({
    datasetId: dataset._id,
    date: new Date(r.date),
    district: r.district,
    dailyRainfallMm: r.dailyRainfallMm,
    dailyNormalMm: r.dailyNormalMm ?? null,
    sourceFile: r.sourceFile,
  }));

  let insertedCount = docs.length;
  let duplicateCount = 0;
  try {
    const resDocs = await RainfallRecordModel.insertMany(docs, {
      ordered: false,
    });
    insertedCount = resDocs.length;
  } catch (err: unknown) {
    type BulkWriteError = {
      writeErrors?: unknown[];
    };
    const bwe = err as BulkWriteError;
    if (bwe?.writeErrors) {
      duplicateCount = bwe.writeErrors.length;
      insertedCount = docs.length - duplicateCount;
    } else {
      throw err;
    }
  }

  const responseWarnings = warnings.map((w) => w.message);
  if (duplicateCount > 0) {
    responseWarnings.push(
      `${duplicateCount} record(s) skipped due to duplicate date+dataset key.`,
    );
  }

  return {
    datasetId: dataset._id.toString(),
    summary,
    insertedCount,
    errorsCount: parseResult.errors.length,
    warnings: responseWarnings,
  };
}

// POST /api/rainfall/upload
// Accepts multipart/form-data { file } OR application/json { csvText, meta?, preview? }
router.post('/upload', upload.single('file'), async (req, res, next) => {
  try {
    const isPreview =
      req.query.preview === '1' ||
      req.query.preview === 'true' ||
      req.body?.preview === true;

    let csvText = '';
    let metaDistrict: string | undefined;
    let metaSource: string | undefined;
    let metaVerification: string | undefined;
    let fileName = 'upload.csv';

    if (req.file) {
      fileName = req.file.originalname || 'upload.csv';
      csvText = req.file.buffer.toString('utf-8');
      metaDistrict =
        typeof req.body?.district === 'string' && req.body.district.trim()
          ? req.body.district.trim()
          : undefined;
      metaSource =
        typeof req.body?.source === 'string' && req.body.source.trim()
          ? req.body.source.trim()
          : undefined;
      metaVerification =
        typeof req.body?.verificationStatus === 'string'
          ? req.body.verificationStatus
          : undefined;
    } else if (typeof req.body?.csvText === 'string' && req.body.csvText.trim()) {
      csvText = req.body.csvText;
      if (req.body.meta && typeof req.body.meta === 'object') {
        const m = req.body.meta as Record<string, unknown>;
        metaDistrict = typeof m.district === 'string' ? m.district : undefined;
        metaSource = typeof m.source === 'string' ? m.source : undefined;
        metaVerification =
          typeof m.verificationStatus === 'string'
            ? m.verificationStatus
            : undefined;
      }
    } else {
      return fail(
        res,
        'Provide a .csv file upload (`file`) or JSON `{ csvText }`.',
        400,
      );
    }

    const parseResult = parseRainfallCsv(csvText, {
      expectedDistrict: metaDistrict,
    });

    if (isPreview) {
      return ok(res, parseResult);
    }

    if (parseResult.validRecords.length === 0) {
      return fail(
        res,
        parseResult.errors[0]?.message || 'No valid records to import.',
        422,
      );
    }

    if (!(await ensureDb(res))) return;

    const saved = await persistParsedDataset({
      parseResult,
      metaDistrict,
      metaSource,
      metaVerification,
      fileName,
    });

    return ok(
      res,
      {
        datasetId: saved.datasetId,
        summary: saved.summary,
        insertedCount: saved.insertedCount,
        errorsCount: saved.errorsCount,
      },
      { warnings: saved.warnings },
    );
  } catch (err) {
    next(err);
  }
});

// POST /api/rainfall/seed
router.post('/seed', async (_req, res, next) => {
  try {
    const candidateDirs = [
      path.join(process.cwd(), 'data'),
      path.resolve(process.cwd(), '..', 'data'),
    ];
    const existingDirs = candidateDirs.filter((d) => fs.existsSync(d));

    if (existingDirs.length === 0) {
      return fail(
        res,
        'No CSV found in /data. Supply Madurai_Daily_Rainfall_November_2026_Clean.csv in /data or upload via the UI.',
        404,
      );
    }

    const csvEntries: Array<{ fileName: string; filePath: string }> = [];
    const seenFiles = new Set<string>();
    for (const dir of existingDirs) {
      for (const f of fs.readdirSync(dir)) {
        if (f.toLowerCase().endsWith('.csv') && !seenFiles.has(f)) {
          seenFiles.add(f);
          csvEntries.push({ fileName: f, filePath: path.join(dir, f) });
        }
      }
    }

    if (csvEntries.length === 0) {
      return fail(
        res,
        'No CSV found in /data. Supply Madurai_Daily_Rainfall_November_2026_Clean.csv in /data or upload via the UI.',
        404,
      );
    }

    if (!(await ensureDb(res))) return;

    const importResults = [];
    for (const { fileName, filePath } of csvEntries) {
      const csvText = fs.readFileSync(filePath, 'utf-8');
      const parseResult = parseRainfallCsv(csvText);

      if (parseResult.validRecords.length === 0) {
        importResults.push({
          file: fileName,
          datasetId: '',
          insertedCount: 0,
          errorsCount: parseResult.errors.length,
          warnings: [`No valid records found in ${fileName}.`],
          summary: parseResult.summary,
        });
        continue;
      }

      const saved = await persistParsedDataset({
        parseResult,
        fileName,
      });

      importResults.push({
        file: fileName,
        datasetId: saved.datasetId,
        insertedCount: saved.insertedCount,
        errorsCount: saved.errorsCount,
        warnings: saved.warnings,
        summary: saved.summary,
      });
    }

    return ok(res, { filesProcessed: csvEntries.length, results: importResults });
  } catch (err) {
    next(err);
  }
});

// GET /api/rainfall/datasets
router.get('/datasets', async (_req, res, next) => {
  try {
    if (!(await ensureDb(res))) return;
    const datasets = await RainfallDataset.find({}).sort({ createdAt: -1 }).lean();
    return ok(res, datasets);
  } catch (err) {
    next(err);
  }
});

// GET /api/rainfall/datasets/:id
router.get('/datasets/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return fail(res, 'Invalid dataset id.', 400);
    }
    if (!(await ensureDb(res))) return;

    const dataset = await RainfallDataset.findById(id).lean();
    if (!dataset) return fail(res, 'Dataset not found.', 404);

    const recordCount = await RainfallRecordModel.countDocuments({
      datasetId: new mongoose.Types.ObjectId(id),
    });

    return ok(res, { ...dataset, recordCount });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/rainfall/datasets/:id
router.delete('/datasets/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return fail(res, 'Invalid dataset id.', 400);
    }
    if (!(await ensureDb(res))) return;

    const dataset = await RainfallDataset.findByIdAndDelete(id);
    if (!dataset) return fail(res, 'Dataset not found.', 404);

    const deleted = await RainfallRecordModel.deleteMany({
      datasetId: new mongoose.Types.ObjectId(id),
    });

    return ok(res, {
      deleted: true,
      datasetId: id,
      recordsDeleted: deleted.deletedCount,
    });
  } catch (err) {
    next(err);
  }
});

function buildRecordFilter(query: Record<string, unknown>) {
  const datasetId =
    typeof query.datasetId === 'string' ? query.datasetId : undefined;
  const district =
    typeof query.district === 'string' ? query.district : undefined;
  const start = typeof query.start === 'string' ? query.start : undefined;
  const end = typeof query.end === 'string' ? query.end : undefined;

  if (!datasetId && !district) {
    return { error: 'Provide either `datasetId` or `district` query parameter.' };
  }

  const filter: Record<string, unknown> = {};
  if (datasetId) {
    if (!mongoose.isValidObjectId(datasetId)) {
      return { error: 'Invalid datasetId.' };
    }
    filter.datasetId = new mongoose.Types.ObjectId(datasetId);
  } else {
    filter.district = district;
    if (start || end) {
      const dateFilter: Record<string, Date> = {};
      if (start) dateFilter.$gte = new Date(start);
      if (end) dateFilter.$lte = new Date(end);
      filter.date = dateFilter;
    }
  }

  return { filter };
}

// GET /api/rainfall/records
router.get('/records', async (req, res, next) => {
  try {
    const built = buildRecordFilter(req.query);
    if ('error' in built) {
      return fail(res, built.error!, 400);
    }

    if (!(await ensureDb(res))) return;
    const docs = await RainfallRecordModel.find(built.filter)
      .sort({ date: 1 })
      .lean();
    const records = docs.map((d) =>
      mapRecordDocToDomain(d as unknown as IRainfallRecord),
    );
    return ok(res, records);
  } catch (err) {
    next(err);
  }
});

// GET /api/rainfall/summary
router.get('/summary', async (req, res, next) => {
  try {
    const built = buildRecordFilter(req.query);
    if ('error' in built) {
      return fail(res, built.error!, 400);
    }

    if (!(await ensureDb(res))) return;
    const docs = await RainfallRecordModel.find(built.filter)
      .sort({ date: 1 })
      .lean();
    const records = docs.map((d) =>
      mapRecordDocToDomain(d as unknown as IRainfallRecord),
    );

    const aggregate = aggregateRainfall(records);
    const startDate = records.length > 0 ? records[0].date : null;
    const endDate =
      records.length > 0 ? records[records.length - 1].date : null;

    return ok(res, {
      aggregate,
      startDate,
      endDate,
      recordCount: records.length,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
