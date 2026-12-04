// ============================================================
// Row-level validators for rainfall CSV data
// ============================================================

import { parseISO, isValid, format } from 'date-fns';
import type { CsvValidationError, CsvValidationWarning } from '@/types';

export const REQUIRED_COLUMNS = [
  'date',
  'district',
  'daily_rainfall_mm',
] as const;

export const OPTIONAL_COLUMNS = [
  'daily_normal_mm',
  'source_file',
] as const;

/**
 * Validate the `date` column value.
 * Returns an error if not a valid yyyy-mm-dd ISO date.
 */
export function validateDate(
  value: string,
  rowIndex: number,
): CsvValidationError | null {
  if (!value || value.trim() === '') {
    return {
      row: rowIndex,
      field: 'date',
      value,
      message: 'date is empty; row rejected.',
    };
  }

  const trimmed = value.trim();
  const isoRegex = /^\d{4}-\d{2}-\d{2}$/;
  if (!isoRegex.test(trimmed)) {
    return {
      row: rowIndex,
      field: 'date',
      value,
      message: `date "${value}" does not match yyyy-mm-dd format; row rejected.`,
    };
  }

  const parsed = parseISO(trimmed);
  if (!isValid(parsed) || format(parsed, 'yyyy-MM-dd') !== trimmed) {
    return {
      row: rowIndex,
      field: 'date',
      value,
      message: `date "${value}" is not a valid calendar date; row rejected.`,
    };
  }

  return null;
}

/**
 * Validate the `district` column value.
 */
export function validateDistrict(
  value: string,
  rowIndex: number,
): CsvValidationError | null {
  if (!value || value.trim() === '') {
    return {
      row: rowIndex,
      field: 'district',
      value,
      message: 'district is empty; row rejected.',
    };
  }
  return null;
}

/**
 * Validate the `daily_rainfall_mm` column value.
 * - Must be numeric.
 * - Negative values are ERRORS (row rejected).
 * - Zero is VALID.
 */
export function validateRainfallMm(
  value: string,
  rowIndex: number,
): { error: CsvValidationError | null; parsed: number } {
  if (value === null || value === undefined || value.trim() === '') {
    return {
      error: {
        row: rowIndex,
        field: 'daily_rainfall_mm',
        value,
        message: 'daily_rainfall_mm is empty; row rejected.',
      },
      parsed: NaN,
    };
  }

  const num = Number(value.trim());

  if (!Number.isFinite(num)) {
    return {
      error: {
        row: rowIndex,
        field: 'daily_rainfall_mm',
        value,
        message: `daily_rainfall_mm "${value}" is not a valid number; row rejected.`,
      },
      parsed: NaN,
    };
  }

  if (num < 0) {
    return {
      error: {
        row: rowIndex,
        field: 'daily_rainfall_mm',
        value,
        message: `daily_rainfall_mm "${value}" is negative; row rejected.`,
      },
      parsed: NaN,
    };
  }

  return { error: null, parsed: num };
}

/**
 * Validate the `daily_normal_mm` column value.
 * - Empty / missing -> null (no error, no warning).
 * - Non-numeric -> warning, treated as null (row not rejected).
 * - Negative -> warning, treated as null (row not rejected).
 * - Valid numeric -> parsed value.
 */
export function validateNormalMm(
  value: string | undefined,
  rowIndex: number,
): { warning: CsvValidationWarning | null; parsed: number | null } {
  if (value === null || value === undefined || value.trim() === '') {
    return { warning: null, parsed: null };
  }

  const num = Number(value.trim());

  if (!Number.isFinite(num)) {
    return {
      warning: {
        type: 'other',
        message: `Row ${rowIndex}: daily_normal_mm "${value}" is not a valid number; treated as null.`,
        detail: `row=${rowIndex}, value="${value}"`,
      },
      parsed: null,
    };
  }

  if (num < 0) {
    return {
      warning: {
        type: 'out_of_range',
        message: `Row ${rowIndex}: daily_normal_mm "${value}" is negative; treated as null.`,
        detail: `row=${rowIndex}, value="${value}"`,
      },
      parsed: null,
    };
  }

  return { warning: null, parsed: num };
}
