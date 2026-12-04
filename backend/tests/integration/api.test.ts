import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '@/app';

const app = createApp();

const SAMPLE_RECORDS = [
  { date: '2026-11-01', district: 'Madurai', dailyRainfallMm: 0, dailyNormalMm: 2.1, sourceFile: 'sample.csv' },
  { date: '2026-11-02', district: 'Madurai', dailyRainfallMm: 12.5, dailyNormalMm: 3.0, sourceFile: 'sample.csv' },
  { date: '2026-11-03', district: 'Madurai', dailyRainfallMm: 22.0, dailyNormalMm: 4.5, sourceFile: 'sample.csv' },
];

describe('Backend REST API integration tests', () => {
  it('GET /api/health returns status ok', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('ok');
    expect(typeof res.body.data.dbConfigured).toBe('boolean');
  });

  it('POST /api/rainfall/upload?preview=1 parses multipart CSV via Multer and csv-parse', async () => {
    const csvContent = [
      'date,district,daily_rainfall_mm,daily_normal_mm,source_file',
      '2026-11-01,Madurai,0,2.1,Madurai_Test.csv',
      '2026-11-02,Madurai,12.5,3.0,Madurai_Test.csv',
      '2026-11-04,Madurai,22.0,4.5,Madurai_Test.csv',
      '2026-11-02,Madurai,99.0,3.0,Madurai_Test.csv',
      '2026-11-05,Madurai,-4.0,1.0,Madurai_Test.csv',
    ].join('\n');

    const res = await request(app)
      .post('/api/rainfall/upload?preview=1')
      .attach('file', Buffer.from(csvContent, 'utf-8'), {
        filename: 'Madurai_Test.csv',
        contentType: 'text/csv',
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.validRecords).toHaveLength(3);
    expect(res.body.data.errors).toHaveLength(1);
    expect(res.body.data.summary.totalRainfallMm).toBe(34.5);
    expect(res.body.data.summary.missingDates).toContain('2026-11-03');
    expect(res.body.data.summary.duplicateDates).toContain('2026-11-02');
  });

  it('POST /api/rainfall/upload rejects non-csv file uploads', async () => {
    const res = await request(app)
      .post('/api/rainfall/upload?preview=1')
      .attach('file', Buffer.from('hello'), {
        filename: 'not-csv.txt',
        contentType: 'text/plain',
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('POST /api/calculate/harvest computes harvest and monthly breakdown', async () => {
    const res = await request(app)
      .post('/api/calculate/harvest')
      .send({
        roofArea: 150,
        efficiency: 0.8,
        records: SAMPLE_RECORDS,
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.totalRainfallMm).toBe(34.5);
    expect(res.body.data.totalLitres).toBe(4140);
    expect(res.body.data.efficiencyLossLitres).toBe(1035);
    expect(res.body.data.isFullYear).toBe(false);
    expect(res.body.data.annualLitres).toBeNull();
    expect(res.body.data.monthly).toHaveLength(1);
  });

  it('POST /api/calculate/harvest rejects invalid roofArea', async () => {
    const res = await request(app)
      .post('/api/calculate/harvest')
      .send({ roofArea: -10, efficiency: 0.8, records: SAMPLE_RECORDS });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('POST /api/simulate/tank runs water balance and validates invariants', async () => {
    const res = await request(app)
      .post('/api/simulate/tank')
      .send({
        tankCapacity: 2000,
        initialStorage: 0,
        dailyDemand: 200,
        efficiency: 0.8,
        roofArea: 150,
        records: SAMPLE_RECORDS,
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.results).toHaveLength(3);
    expect(res.body.data.summary.totalInflowLitres).toBe(4140);
  });

  it('POST /api/simulate/tank rejects initialStorage > tankCapacity', async () => {
    const res = await request(app)
      .post('/api/simulate/tank')
      .send({
        tankCapacity: 500,
        initialStorage: 1000,
        dailyDemand: 100,
        efficiency: 0.8,
        roofArea: 100,
        records: SAMPLE_RECORDS,
      });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('POST /api/scenarios/compare and /compare-custom work with real records', async () => {
    const capRes = await request(app)
      .post('/api/scenarios/compare')
      .send({
        initialStorage: 0,
        dailyDemand: 200,
        efficiency: 0.8,
        roofArea: 150,
        capacities: [1000, 3000, 5000],
        records: SAMPLE_RECORDS,
      });
    expect(capRes.status).toBe(200);
    expect(capRes.body.data.results).toHaveLength(3);
    expect(capRes.body.data.recommendation).not.toBeNull();

    const customRes = await request(app)
      .post('/api/scenarios/compare-custom')
      .send({
        scenarios: [
          { name: 'Base', roofArea: 100, efficiency: 0.8, tankCapacity: 2000, initialStorage: 0, dailyDemand: 150 },
          { name: 'Expanded', roofArea: 200, efficiency: 0.9, tankCapacity: 5000, initialStorage: 0, dailyDemand: 150 },
        ],
        records: SAMPLE_RECORDS,
      });
    expect(customRes.status).toBe(200);
    expect(customRes.body.data.results).toHaveLength(2);
  });

  it('POST /api/reports/generate-pdf and /export-csv return valid downloadable reports', async () => {
    const payload = {
      reportName: 'Madurai Nov 2026 Test Report',
      roofArea: 150,
      efficiency: 0.8,
      tankCapacity: 3000,
      initialStorage: 0,
      dailyDemand: 200,
      records: SAMPLE_RECORDS,
    };

    const pdfRes = await request(app)
      .post('/api/reports/generate-pdf')
      .send(payload);
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers['content-type']).toContain('application/pdf');
    const pdfHeader = Buffer.from(pdfRes.body).subarray(0, 5).toString('ascii');
    expect(pdfHeader).toBe('%PDF-');

    const csvRes = await request(app)
      .post('/api/reports/export-csv')
      .send(payload);
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers['content-type']).toContain('text/csv');
    expect(csvRes.text).toContain('Madurai Nov 2026 Test Report');
    expect(csvRes.text).toContain('34.5');
    expect(csvRes.text).toContain('4140');
  });

  it('returns 404 for unknown API endpoint', async () => {
    const res = await request(app).get('/api/unknown-route');
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });
});
