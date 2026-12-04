// ============================================================
// Rainfall CSV parsing orchestration using csv-parse
// ============================================================

import { parse } from 'csv-parse/sync';
import { addDays, format, parseISO } from 'date-fns';
import type {
  RainfallRecord,
  CsvParseResult,
  CsvValidationError,
  CsvValidationWarning,
} from '@/types';
import { round2 } from '@/calc/harvesting';
import {
  REQUIRED_COLUMNS,
  validateDate,
  validateDistrict,
  validateRainfallMm,
  validateNormalMm,
} from './validate';

export interface ParseRainfallCsvOptions {
  expectedDistrict?: string;
}

/**
 * Parse a rainfall CSV text into validated records using csv-parse.
 *
 * Expected columns: date, district, daily_rainfall_mm,
 *   daily_normal_mm (optional), source_file (optional).
 */
export function parseRainfallCsv(
  csvText: string,
  opts?: ParseRainfallCsvOptions,
): CsvParseResult {
  const errors: CsvValidationError[] = [];
  const warnings: CsvValidationWarning[] = [];
  const validRecords: RainfallRecord[] = [];

  const cleanedText = csvText
    .replace(/^\uFEFF/, '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n');
  if (!cleanedText.trim()) {
    return {
      validRecords: [],
      errors: [],
      warnings: [],
      summary: {
        district: opts?.expectedDistrict ?? null,
        startDate: null,
        endDate: null,
        recordCount: 0,
        totalRainfallMm: 0,
        missingDates: [],
        duplicateDates: [],
        sourceFiles: [],
      },
    };
  }

  let rows: Record<string, string>[] = [];
  let headerColumns: string[] = [];

  try {
    const rawHeaderRecords = parse(cleanedText, {
      to_line: 1,
      relax_column_count: true,
      trim: true,
    }) as string[][];
    headerColumns = (rawHeaderRecords[0] ?? []).map((h) => h.trim());

    rows = parse(cleanedText, {
      columns: true,
      skip_empty_lines: true,
      skip_records_with_empty_values: true,
      trim: true,
      relax_column_count: true,
    }) as Record<string, string>[];
  } catch (err) {
    warnings.push({
      type: 'other',
      message: `CSV parse error: ${err instanceof Error ? err.message : String(err)}`,
    });
    return {
      validRecords: [],
      errors: [
        {
          row: 1,
          field: 'csv',
          value: '',
          message: `Malformed CSV: ${err instanceof Error ? err.message : String(err)}`,
        },
      ],
      warnings,
      summary: {
        district: opts?.expectedDistrict ?? null,
        startDate: null,
        endDate: null,
        recordCount: 0,
        totalRainfallMm: 0,
        missingDates: [],
        duplicateDates: [],
        sourceFiles: [],
      },
    };
  }

  // Check required columns in header if header was present
  if (headerColumns.length > 0) {
    const missingCols = REQUIRED_COLUMNS.filter(
      (col) => !headerColumns.includes(col),
    );
    if (missingCols.length > 0) {
      errors.push({
        row: 1,
        field: 'header',
        value: headerColumns.join(','),
        message: `Missing required column(s): ${missingCols.join(', ')}`,
      });
      return {
        validRecords: [],
        errors,
        warnings,
        summary: {
          district: opts?.expectedDistrict ?? null,
          startDate: null,
          endDate: null,
          recordCount: 0,
          totalRainfallMm: 0,
          missingDates: [],
          duplicateDates: [],
          sourceFiles: [],
        },
      };
    }
  }

  const seenKeys = new Map<string, number>();
  const duplicateDateSet = new Set<string>();

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const rowIndex = i + 2; // 1-based + header row

    const dateError = validateDate(row['date'] ?? '', rowIndex);
    if (dateError) {
      errors.push(dateError);
      continue;
    }
    const dateStr = (row['date'] ?? '').trim();

    const districtError = validateDistrict(row['district'] ?? '', rowIndex);
    if (districtError) {
      errors.push(districtError);
      continue;
    }
    const district = (row['district'] ?? '').trim();

    const { error: rainfallError, parsed: rainfallMm } = validateRainfallMm(
      row['daily_rainfall_mm'] ?? '',
      rowIndex,
    );
    if (rainfallError) {
      errors.push(rainfallError);
      continue;
    }

    const { warning: normalWarning, parsed: normalMm } = validateNormalMm(
      row['daily_normal_mm'],
      rowIndex,
    );
    if (normalWarning) {
      warnings.push(normalWarning);
    }

    const sourceFile = row['source_file']?.trim() || undefined;

    const dedupKey = `${dateStr}|${district}`;
    if (seenKeys.has(dedupKey)) {
      duplicateDateSet.add(dateStr);
      warnings.push({
        type: 'duplicate',
        message: `Duplicate record for date ${dateStr} / district "${district}" at row ${rowIndex}; keeping first occurrence.`,
        detail: `first seen at row ${seenKeys.get(dedupKey)}`,
      });
      continue;
    }
    seenKeys.set(dedupKey, rowIndex);

    validRecords.push({
      date: dateStr,
      district,
      dailyRainfallMm: rainfallMm,
      dailyNormalMm: normalMm,
      sourceFile,
    });
  }

  // Missing date detection within [min, max] date range
  const missingDates: string[] = [];

  if (validRecords.length >= 2) {
    const sortedDates = validRecords
      .map((r) => r.date)
      .sort((a, b) => a.localeCompare(b));

    const minDate = parseISO(sortedDates[0]);
    const maxDate = parseISO(sortedDates[sortedDates.length - 1]);
    const presentSet = new Set(sortedDates);

    let cursor = addDays(minDate, 1);
    while (cursor < maxDate) {
      const isoStr = format(cursor, 'yyyy-MM-dd');
      if (!presentSet.has(isoStr)) {
        missingDates.push(isoStr);
        warnings.push({
          type: 'missing_date',
          message: `No record for date ${isoStr} within the dataset's date range.`,
          detail: isoStr,
        });
      }
      cursor = addDays(cursor, 1);
    }
  }

  const recordCount = validRecords.length;
  const totalRainfallMm = round2(
    validRecords.reduce((s, r) => s + r.dailyRainfallMm, 0),
  );

  let startDate: string | null = null;
  let endDate: string | null = null;
  if (recordCount > 0) {
    const sorted = validRecords
      .map((r) => r.date)
      .sort((a, b) => a.localeCompare(b));
    startDate = sorted[0];
    endDate = sorted[sorted.length - 1];
  }

  const districtCount = new Map<string, number>();
  for (const rec of validRecords) {
    districtCount.set(rec.district, (districtCount.get(rec.district) ?? 0) + 1);
  }

  let district: string | null = opts?.expectedDistrict ?? null;
  if (districtCount.size > 0) {
    let best = '';
    let bestCount = 0;
    for (const [d, c] of districtCount.entries()) {
      if (c > bestCount) {
        bestCount = c;
        best = d;
      }
    }
    district = best;
  }

  const sourceFileSet = new Set<string>();
  for (const rec of validRecords) {
    if (rec.sourceFile) sourceFileSet.add(rec.sourceFile);
  }

  return {
    validRecords,
    errors,
    warnings,
    summary: {
      district,
      startDate,
      endDate,
      recordCount,
      totalRainfallMm,
      missingDates,
      duplicateDates: Array.from(duplicateDateSet).sort(),
      sourceFiles: Array.from(sourceFileSet),
    },
  };
}
