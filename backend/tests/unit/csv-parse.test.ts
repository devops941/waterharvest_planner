import { describe, it, expect } from 'vitest';
import { parseRainfallCsv } from '@/csv/parse';

const SAMPLE_CSV = `date,district,daily_rainfall_mm,daily_normal_mm,source_file
2023-07-01,Madurai,10.5,3.2,file1.csv
2023-07-02,Madurai,0,2.1,file1.csv
2023-07-03,Madurai,22.0,5.5,file1.csv
2023-07-05,Madurai,8.0,2.0,file1.csv
2023-07-06,Madurai,0,1.5,file1.csv
2023-07-07,Madurai,15.5,4.0,file1.csv
2023-07-03,Madurai,99.0,0.0,file1.csv`;

describe('parseRainfallCsv — spec sample (7 rows)', () => {
  const result = parseRainfallCsv(SAMPLE_CSV, { expectedDistrict: 'Madurai' });

  it('has no errors (all rows are individually valid)', () => {
    expect(result.errors).toHaveLength(0);
  });

  it('contains 6 valid records (duplicate dropped)', () => {
    expect(result.validRecords).toHaveLength(6);
  });

  it('records a duplicate warning for 2023-07-03', () => {
    const dup = result.warnings.find((w) => w.type === 'duplicate');
    expect(dup).toBeDefined();
    expect(dup!.message).toContain('2023-07-03');
  });

  it('summary.duplicateDates includes 2023-07-03', () => {
    expect(result.summary.duplicateDates).toContain('2023-07-03');
  });

  it('detects missing date 2023-07-04', () => {
    expect(result.summary.missingDates).toContain('2023-07-04');
  });

  it('records a missing_date warning for 2023-07-04', () => {
    const miss = result.warnings.find(
      (w) => w.type === 'missing_date' && w.detail === '2023-07-04',
    );
    expect(miss).toBeDefined();
  });

  it('summary.startDate and endDate are correct', () => {
    expect(result.summary.startDate).toBe('2023-07-01');
    expect(result.summary.endDate).toBe('2023-07-07');
  });

  it('summary.recordCount = 6 (after dedup)', () => {
    expect(result.summary.recordCount).toBe(6);
  });

  it('summary.totalRainfallMm sums only valid (first occurrence) records', () => {
    expect(result.summary.totalRainfallMm).toBe(56);
  });

  it('summary.district = Madurai', () => {
    expect(result.summary.district).toBe('Madurai');
  });

  it('summary.sourceFiles includes file1.csv', () => {
    expect(result.summary.sourceFiles).toContain('file1.csv');
  });
});

describe('parseRainfallCsv — zero rainfall kept', () => {
  const csv = `date,district,daily_rainfall_mm,daily_normal_mm
2023-08-01,Madurai,0,1.0
2023-08-02,Madurai,0,`;

  it('keeps zero-rainfall rows as valid records', () => {
    const result = parseRainfallCsv(csv);
    expect(result.validRecords).toHaveLength(2);
    expect(result.errors).toHaveLength(0);
  });
});

describe('parseRainfallCsv — negative rainfall', () => {
  const csv = `date,district,daily_rainfall_mm,daily_normal_mm
2023-09-01,Madurai,-5.0,1.0
2023-09-02,Madurai,10.0,2.0`;

  it('rejects the negative row with an error', () => {
    const result = parseRainfallCsv(csv);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0].field).toBe('daily_rainfall_mm');
    expect(result.errors[0].value).toBe('-5.0');
  });

  it('keeps the valid row', () => {
    const result = parseRainfallCsv(csv);
    expect(result.validRecords).toHaveLength(1);
    expect(result.validRecords[0].dailyRainfallMm).toBe(10);
  });
});

describe('parseRainfallCsv — negative daily_normal_mm', () => {
  const csv = `date,district,daily_rainfall_mm,daily_normal_mm
2023-10-01,Madurai,5.0,-2.0`;

  it('records a warning for negative normal', () => {
    const result = parseRainfallCsv(csv);
    const warn = result.warnings.find((w) => w.type === 'out_of_range');
    expect(warn).toBeDefined();
  });

  it('keeps the row but sets dailyNormalMm to null', () => {
    const result = parseRainfallCsv(csv);
    expect(result.validRecords).toHaveLength(1);
    expect(result.validRecords[0].dailyNormalMm).toBeNull();
  });

  it('no errors (row not rejected)', () => {
    const result = parseRainfallCsv(csv);
    expect(result.errors).toHaveLength(0);
  });
});

describe('parseRainfallCsv — invalid date', () => {
  const csv = `date,district,daily_rainfall_mm,daily_normal_mm
not-a-date,Madurai,5.0,1.0
2023-11-01,Madurai,10.0,2.0`;

  it('rejects the row with the bad date', () => {
    const result = parseRainfallCsv(csv);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0].field).toBe('date');
  });

  it('keeps the valid row', () => {
    const result = parseRainfallCsv(csv);
    expect(result.validRecords).toHaveLength(1);
  });
});

describe('parseRainfallCsv — empty input', () => {
  it('returns empty results for header-only CSV', () => {
    const csv = `date,district,daily_rainfall_mm,daily_normal_mm\n`;
    const result = parseRainfallCsv(csv);
    expect(result.validRecords).toHaveLength(0);
    expect(result.errors).toHaveLength(0);
    expect(result.summary.recordCount).toBe(0);
    expect(result.summary.startDate).toBeNull();
    expect(result.summary.endDate).toBeNull();
  });
});

describe('parseRainfallCsv — source_file optional', () => {
  const csv = `date,district,daily_rainfall_mm,daily_normal_mm
2023-12-01,Madurai,10,2`;

  it('parses without source_file column', () => {
    const result = parseRainfallCsv(csv);
    expect(result.validRecords).toHaveLength(1);
    expect(result.validRecords[0].sourceFile).toBeUndefined();
    expect(result.summary.sourceFiles).toHaveLength(0);
  });
});

describe('parseRainfallCsv — invalid numbers and missing required columns', () => {
  it('rejects non-numeric daily_rainfall_mm', () => {
    const csv = `date,district,daily_rainfall_mm\n2023-12-01,Madurai,abc`;
    const result = parseRainfallCsv(csv);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0].field).toBe('daily_rainfall_mm');
    expect(result.validRecords).toHaveLength(0);
  });

  it('rejects CSV missing required columns', () => {
    const csv = `date,city,rain\n2023-12-01,Madurai,10`;
    const result = parseRainfallCsv(csv);
    expect(result.errors.length).toBeGreaterThan(0);
    expect(result.validRecords).toHaveLength(0);
  });

  it('normalizes CR-only (\\r) line endings', () => {
    const csv =
      'date,district,daily_rainfall_mm,daily_normal_mm\r2026-11-01,Madurai,0,6.4\r2026-11-02,Madurai,5.5,7.0';
    const result = parseRainfallCsv(csv);
    expect(result.errors).toHaveLength(0);
    expect(result.validRecords).toHaveLength(2);
    expect(result.summary.totalRainfallMm).toBe(5.5);
  });
});
