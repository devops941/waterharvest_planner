import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { aggregateRainfall } from '@/calc/aggregate';
import {
  efficiencyLossLitres,
  monthlyHarvest,
  totalHarvestLitres,
} from '@/calc/harvesting';
import { simulateTank } from '@/calc/tank-simulation';
import {
  compareCustomScenarios,
  compareScenarios,
  recommendCapacity,
} from '@/calc/scenario';
import type {
  CustomScenarioInput,
  CustomScenarioResult,
  MonthlyHarvest,
  RainfallAggregate,
  RainfallRecord,
  RoofProfile,
  ScenarioResult,
  SimulationOutput,
} from '@/types';

export interface ReportContextInput {
  reportName: string;
  site?: Partial<RoofProfile> & {
    roofArea: number;
    efficiency: number;
    initialStorage: number;
  };
  datasetMeta?: {
    district: string;
    startDate: string;
    endDate: string;
    source: string;
    verificationStatus: string;
    recordCount: number;
  } | null;
  records: RainfallRecord[];
  tankCapacity: number;
  initialStorage: number;
  dailyDemand: number;
  roofArea: number;
  efficiency: number;
  capacities?: number[];
  customScenarios?: CustomScenarioInput[];
}

export interface ComputedReportData {
  reportName: string;
  generatedAt: string;
  site: {
    buildingName: string;
    district: string;
    roofMaterial: string;
    roofArea: number;
    efficiency: number;
    initialStorage: number;
    siteDescription?: string;
  };
  tankConfig: {
    tankCapacity: number;
    initialStorage: number;
    dailyDemand: number;
  };
  dataset: {
    district: string;
    source: string;
    verificationStatus: string;
    startDate: string | null;
    endDate: string | null;
    recordCount: number;
    isFullYear: boolean;
  };
  rainfallSummary: RainfallAggregate;
  harvestSummary: {
    totalLitres: number;
    theoreticalAt100Litres: number;
    efficiencyLossLitres: number;
    byMonth: MonthlyHarvest[];
  };
  tankSimulation: SimulationOutput;
  capacityComparison: ScenarioResult[];
  capacityRecommendation: { tankCapacity: number; reason: string } | null;
  customScenarioComparison: CustomScenarioResult[];
  assumptionsAndLimitations: string[];
}

export function computeReportData(input: ReportContextInput): ComputedReportData {
  const sortedRecords = [...input.records].sort((a, b) =>
    a.date.localeCompare(b.date),
  );
  const rainfallSummary = aggregateRainfall(sortedRecords);
  const totalLitres = totalHarvestLitres(
    sortedRecords,
    input.roofArea,
    input.efficiency,
  );
  const lossLitres = efficiencyLossLitres(
    sortedRecords,
    input.roofArea,
    input.efficiency,
  );
  const theoreticalAt100Litres =
    Math.round((totalLitres + lossLitres) * 100) / 100;
  const byMonth = monthlyHarvest(
    sortedRecords,
    input.roofArea,
    input.efficiency,
  );

  const tankSimulation = simulateTank(sortedRecords, {
    tankCapacity: input.tankCapacity,
    initialStorage: input.initialStorage,
    dailyDemand: input.dailyDemand,
    efficiency: input.efficiency,
    roofArea: input.roofArea,
  });

  const capacities =
    input.capacities && input.capacities.length > 0
      ? input.capacities.filter((c) => c >= input.initialStorage)
      : [1000, 2000, 3000, 5000, 10000].filter(
          (c) => c >= input.initialStorage,
        );

  const capacityComparison =
    capacities.length > 0
      ? compareScenarios(
          sortedRecords,
          {
            initialStorage: input.initialStorage,
            dailyDemand: input.dailyDemand,
            efficiency: input.efficiency,
            roofArea: input.roofArea,
          },
          capacities,
        )
      : [];

  const capacityRecommendation = recommendCapacity(capacityComparison);

  const customScenarioComparison =
    input.customScenarios && input.customScenarios.length > 0
      ? compareCustomScenarios(sortedRecords, input.customScenarios)
      : [];

  const startDate =
    input.datasetMeta?.startDate ??
    (sortedRecords.length > 0 ? sortedRecords[0].date : null);
  const endDate =
    input.datasetMeta?.endDate ??
    (sortedRecords.length > 0
      ? sortedRecords[sortedRecords.length - 1].date
      : null);

  const isFullYear =
    rainfallSummary.dayCount >= 365 || rainfallSummary.byMonth.length >= 12;

  const district =
    input.site?.district ??
    input.datasetMeta?.district ??
    sortedRecords[0]?.district ??
    'Madurai';

  const source =
    input.datasetMeta?.source ??
    sortedRecords.find((r) => r.sourceFile)?.sourceFile ??
    'Uploaded dataset';

  const verificationStatus =
    input.datasetMeta?.verificationStatus ?? 'unverified';

  const assumptionsAndLimitations: string[] = [
    'Results are planning estimates only and not certified engineering designs.',
    `Harvested water formula: Roof Area (${input.roofArea} m2) x Daily Rainfall (mm) x Collection Efficiency (${input.efficiency}).`,
    `Tank daily water balance assumes constant daily demand of ${input.dailyDemand} L/day and starting storage of ${input.initialStorage} L inside a ${input.tankCapacity} L tank.`,
    `Rainfall dataset source: "${source}" (Verification status: ${verificationStatus}).`,
    isFullYear
      ? `Dataset spans ${rainfallSummary.dayCount} days across ${rainfallSummary.byMonth.length} months.`
      : `Data coverage notice: Dataset covers ${rainfallSummary.dayCount} day(s) (${startDate ?? 'N/A'} to ${endDate ?? 'N/A'}). Do NOT extrapolate partial-period results as verified annual rainfall statistics.`,
  ];

  return {
    reportName: input.reportName,
    generatedAt: new Date().toISOString(),
    site: {
      buildingName: input.site?.buildingName ?? 'Custom Site Configuration',
      district,
      roofMaterial: input.site?.roofMaterial ?? 'Custom',
      roofArea: input.roofArea,
      efficiency: input.efficiency,
      initialStorage: input.initialStorage,
      siteDescription: input.site?.siteDescription,
    },
    tankConfig: {
      tankCapacity: input.tankCapacity,
      initialStorage: input.initialStorage,
      dailyDemand: input.dailyDemand,
    },
    dataset: {
      district,
      source,
      verificationStatus,
      startDate,
      endDate,
      recordCount: sortedRecords.length,
      isFullYear,
    },
    rainfallSummary,
    harvestSummary: {
      totalLitres,
      theoreticalAt100Litres,
      efficiencyLossLitres: lossLitres,
      byMonth,
    },
    tankSimulation,
    capacityComparison,
    capacityRecommendation,
    customScenarioComparison,
    assumptionsAndLimitations,
  };
}

function fmtNum(val: number, decimals = 1): string {
  return val.toLocaleString('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function fmtInt(val: number): string {
  return Math.round(val).toLocaleString('en-IN');
}

function getLastTableY(doc: jsPDF, fallback: number): number {
  const withTable = doc as unknown as {
    lastAutoTable?: { finalY?: number };
  };
  return (withTable.lastAutoTable?.finalY ?? fallback) + 16;
}

function ensureSpace(doc: jsPDF, y: number, minRequired = 90): number {
  const pageHeight = doc.internal.pageSize.getHeight();
  if (y + minRequired > pageHeight - 40) {
    doc.addPage();
    return 44;
  }
  return y;
}

export function generatePdfBuffer(data: ComputedReportData): Buffer {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  // Header Banner
  doc.setFillColor(30, 64, 175);
  doc.rect(0, 0, pageWidth, 70, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('WaterHarvest Planner', 40, 30);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.text(data.reportName, 40, 50);

  doc.setTextColor(30, 41, 59);
  let y = 90;
  doc.setFontSize(9);
  doc.text(
    `Generated: ${data.generatedAt.slice(0, 19).replace('T', ' ')} UTC`,
    40,
    y,
  );
  y += 18;

  // 1. Site & Dataset Overview
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('1. Site & Dataset Overview', 40, y);
  y += 6;

  autoTable(doc, {
    startY: y,
    head: [['Site Parameter', 'Value', 'Dataset Parameter', 'Value']],
    body: [
      [
        'Building / Site',
        data.site.buildingName,
        'Dataset Source',
        data.dataset.source,
      ],
      [
        'District',
        data.site.district,
        'Verification Status',
        data.dataset.verificationStatus.toUpperCase(),
      ],
      [
        'Roof Area',
        `${fmtNum(data.site.roofArea, 1)} m2`,
        'Date Range',
        `${data.dataset.startDate ?? 'N/A'} to ${data.dataset.endDate ?? 'N/A'}`,
      ],
      [
        'Roof Material',
        data.site.roofMaterial,
        'Days Covered',
        `${data.dataset.recordCount} days`,
      ],
      [
        'Collection Efficiency',
        `${(data.site.efficiency * 100).toFixed(0)}% (${data.site.efficiency})`,
        'Coverage Scope',
        data.dataset.isFullYear
          ? 'Full Year (>=365 days)'
          : 'Partial Period Only',
      ],
    ],
    theme: 'grid',
    styles: { fontSize: 8.5, cellPadding: 4 },
    headStyles: { fillColor: [30, 64, 175] },
    margin: { left: 40, right: 40 },
  });

  y = getLastTableY(doc, y);
  y = ensureSpace(doc, y, 120);

  // 2. Rainfall & Harvesting Summary
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('2. Rainfall & Harvesting Calculations', 40, y);
  y += 6;

  autoTable(doc, {
    startY: y,
    head: [['Rainfall Metric', 'Value', 'Harvesting Metric', 'Value']],
    body: [
      [
        'Total Rainfall',
        `${fmtNum(data.rainfallSummary.totalRainfallMm, 1)} mm`,
        'Total Harvested Water',
        `${fmtInt(data.harvestSummary.totalLitres)} L`,
      ],
      [
        'Mean Daily Rainfall',
        `${fmtNum(data.rainfallSummary.meanDailyMm, 2)} mm`,
        'Theoretical Max (100%)',
        `${fmtInt(data.harvestSummary.theoreticalAt100Litres)} L`,
      ],
      [
        'Max Daily Rainfall',
        `${fmtNum(data.rainfallSummary.maxDailyMm, 1)} mm`,
        'Efficiency Losses',
        `${fmtInt(data.harvestSummary.efficiencyLossLitres)} L`,
      ],
      [
        'Rainy Days (> 0 mm)',
        `${data.rainfallSummary.rainyDays} / ${data.rainfallSummary.dayCount}`,
        'Total Normal Rainfall',
        data.rainfallSummary.totalNormalMm !== null
          ? `${fmtNum(data.rainfallSummary.totalNormalMm, 1)} mm`
          : 'Not available',
      ],
    ],
    theme: 'grid',
    styles: { fontSize: 8.5, cellPadding: 4 },
    headStyles: { fillColor: [15, 118, 110] },
    margin: { left: 40, right: 40 },
  });

  y = getLastTableY(doc, y);

  if (data.harvestSummary.byMonth.length > 0) {
    y = ensureSpace(doc, y, 80);
    autoTable(doc, {
      startY: y,
      head: [
        [
          'Month',
          'Days',
          'Rainfall (mm)',
          'Harvested (L)',
          'Efficiency Loss (L)',
        ],
      ],
      body: data.harvestSummary.byMonth.map((m) => [
        m.month,
        String(m.dayCount),
        fmtNum(m.rainfallMm, 1),
        fmtInt(m.litres),
        fmtInt(m.efficiencyLossLitres),
      ]),
      theme: 'striped',
      styles: { fontSize: 8, cellPadding: 3.5 },
      headStyles: { fillColor: [51, 65, 85] },
      margin: { left: 40, right: 40 },
    });
    y = getLastTableY(doc, y);
  }

  y = ensureSpace(doc, y, 130);

  // 3. Tank Simulation Results
  const sim = data.tankSimulation.summary;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('3. Tank Storage Simulation Results', 40, y);
  y += 6;

  autoTable(doc, {
    startY: y,
    head: [['Tank Parameter / Metric', 'Value', 'Outcome Metric', 'Value']],
    body: [
      [
        'Tank Capacity',
        `${fmtInt(data.tankConfig.tankCapacity)} L`,
        'Demand Met %',
        `${fmtNum(sim.demandMetPct, 1)}%`,
      ],
      [
        'Initial Storage',
        `${fmtInt(data.tankConfig.initialStorage)} L`,
        'Total Inflow Collected',
        `${fmtInt(sim.totalInflowLitres)} L`,
      ],
      [
        'Daily Water Demand',
        `${fmtInt(data.tankConfig.dailyDemand)} L/day`,
        'Total Supplied',
        `${fmtInt(sim.totalSuppliedLitres)} L`,
      ],
      [
        'Total Period Demand',
        `${fmtInt(sim.totalDemandLitres)} L`,
        'Total Overflow',
        `${fmtInt(sim.totalOverflowLitres)} L`,
      ],
      [
        'End Storage',
        `${fmtInt(sim.endStorageLitres)} L`,
        'Total Unmet Demand',
        `${fmtInt(sim.totalUnmetLitres)} L`,
      ],
      [
        'Days Fully Supplied',
        `${sim.daysFullyMet} / ${sim.days} days`,
        'Remaining Storage Autonomy',
        sim.remainingAutonomyDays !== null
          ? `${fmtNum(sim.remainingAutonomyDays, 1)} days`
          : 'N/A (0 demand)',
      ],
    ],
    theme: 'grid',
    styles: { fontSize: 8.5, cellPadding: 4 },
    headStyles: { fillColor: [30, 64, 175] },
    margin: { left: 40, right: 40 },
  });

  y = getLastTableY(doc, y);

  // 4. Scenario Comparison
  if (data.capacityComparison.length > 0) {
    y = ensureSpace(doc, y, 120);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text('4. Scenario Comparison (Tank Capacities)', 40, y);
    y += 6;

    autoTable(doc, {
      startY: y,
      head: [
        [
          'Capacity (L)',
          'Collected (L)',
          'Supplied (L)',
          'Overflow (L)',
          'Shortage (L)',
          'Demand Met',
          'Final Storage (L)',
        ],
      ],
      body: data.capacityComparison.map((c) => [
        fmtInt(c.tankCapacity),
        fmtInt(c.summary.totalInflowLitres),
        fmtInt(c.summary.totalSuppliedLitres),
        fmtInt(c.summary.totalOverflowLitres),
        fmtInt(c.summary.totalUnmetLitres),
        `${fmtNum(c.summary.demandMetPct, 1)}%`,
        fmtInt(c.summary.endStorageLitres),
      ]),
      theme: 'striped',
      styles: { fontSize: 8, cellPadding: 3.5 },
      headStyles: { fillColor: [15, 118, 110] },
      margin: { left: 40, right: 40 },
    });
    y = getLastTableY(doc, y);

    if (data.capacityRecommendation) {
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(8.5);
      const recLines = doc.splitTextToSize(
        `Suggested among tested sizes: ${data.capacityRecommendation.reason}`,
        pageWidth - 80,
      );
      y = ensureSpace(doc, y, recLines.length * 12 + 10);
      doc.text(recLines, 40, y);
      y += recLines.length * 11 + 8;
    }
  }

  if (data.customScenarioComparison.length > 0) {
    y = ensureSpace(doc, y, 110);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text('4b. Multi-Parameter Scenario Comparison', 40, y);
    y += 6;

    autoTable(doc, {
      startY: y,
      head: [
        [
          'Scenario',
          'Roof (m2)',
          'Eff.',
          'Tank (L)',
          'Demand (L/d)',
          'Supplied (L)',
          'Overflow (L)',
          'Shortage (L)',
          'Met %',
        ],
      ],
      body: data.customScenarioComparison.map((s) => [
        s.name,
        fmtNum(s.input.roofArea, 0),
        s.input.efficiency.toFixed(2),
        fmtInt(s.input.tankCapacity),
        fmtInt(s.input.dailyDemand),
        fmtInt(s.summary.totalSuppliedLitres),
        fmtInt(s.summary.totalOverflowLitres),
        fmtInt(s.summary.totalUnmetLitres),
        `${fmtNum(s.summary.demandMetPct, 1)}%`,
      ]),
      theme: 'striped',
      styles: { fontSize: 7.5, cellPadding: 3 },
      headStyles: { fillColor: [30, 64, 175] },
      margin: { left: 40, right: 40 },
    });
    y = getLastTableY(doc, y);
  }

  // 5. Daily Simulation Breakdown (first 31 rows or all if <= 60)
  if (data.tankSimulation.results.length > 0) {
    y = ensureSpace(doc, y, 120);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text('5. Daily Water-Balance Log', 40, y);
    y += 6;

    autoTable(doc, {
      startY: y,
      head: [
        [
          'Date',
          'Rain (mm)',
          'Inflow (L)',
          'Avail (L)',
          'Overflow (L)',
          'Supplied (L)',
          'Unmet (L)',
          'End Stor (L)',
        ],
      ],
      body: data.tankSimulation.results.map((r) => [
        r.date,
        fmtNum(r.rainfallMm, 1),
        fmtInt(r.inflowLitres),
        fmtInt(r.availableWater),
        fmtInt(r.overflowLitres),
        fmtInt(r.suppliedDemand),
        fmtInt(r.unmetDemand),
        fmtInt(r.finalStorage),
      ]),
      theme: 'grid',
      styles: { fontSize: 7.5, cellPadding: 3 },
      headStyles: { fillColor: [51, 65, 85] },
      margin: { left: 40, right: 40 },
    });
    y = getLastTableY(doc, y);
  }

  // 6. Assumptions & Limitations
  y = ensureSpace(doc, y, 110);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('6. Assumptions & Limitations', 40, y);
  y += 14;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  for (const item of data.assumptionsAndLimitations) {
    const lines = doc.splitTextToSize(`• ${item}`, pageWidth - 80);
    y = ensureSpace(doc, y, lines.length * 11 + 6);
    doc.text(lines, 40, y);
    y += lines.length * 11 + 4;
  }

  return Buffer.from(doc.output('arraybuffer'));
}

function escapeCsvCell(value: string | number): string {
  const s = String(value);
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function generateCsvReport(data: ComputedReportData): string {
  const lines: string[] = [];
  const pushRow = (cols: (string | number)[]) => {
    lines.push(cols.map(escapeCsvCell).join(','));
  };

  pushRow(['WaterHarvest Planner Report', data.reportName]);
  pushRow(['Generated At (UTC)', data.generatedAt]);
  pushRow([]);

  pushRow(['SECTION: SITE & DATASET']);
  pushRow(['Building Name', data.site.buildingName]);
  pushRow(['District', data.site.district]);
  pushRow(['Roof Material', data.site.roofMaterial]);
  pushRow(['Roof Area (m2)', data.site.roofArea]);
  pushRow(['Collection Efficiency', data.site.efficiency]);
  pushRow(['Tank Capacity (L)', data.tankConfig.tankCapacity]);
  pushRow(['Initial Storage (L)', data.tankConfig.initialStorage]);
  pushRow(['Daily Demand (L/day)', data.tankConfig.dailyDemand]);
  pushRow(['Dataset Source', data.dataset.source]);
  pushRow(['Verification Status', data.dataset.verificationStatus]);
  pushRow([
    'Date Range',
    `${data.dataset.startDate ?? ''} to ${data.dataset.endDate ?? ''}`,
  ]);
  pushRow(['Days Covered', data.dataset.recordCount]);
  pushRow([]);

  pushRow(['SECTION: RAINFALL & HARVEST SUMMARY']);
  pushRow(['Total Rainfall (mm)', data.rainfallSummary.totalRainfallMm]);
  pushRow(['Mean Daily Rainfall (mm)', data.rainfallSummary.meanDailyMm]);
  pushRow(['Max Daily Rainfall (mm)', data.rainfallSummary.maxDailyMm]);
  pushRow(['Rainy Days', data.rainfallSummary.rainyDays]);
  pushRow([
    'Total Normal Rainfall (mm)',
    data.rainfallSummary.totalNormalMm ?? 'N/A',
  ]);
  pushRow(['Total Harvested Water (L)', data.harvestSummary.totalLitres]);
  pushRow([
    'Theoretical Harvest at 100% (L)',
    data.harvestSummary.theoreticalAt100Litres,
  ]);
  pushRow([
    'Efficiency Loss (L)',
    data.harvestSummary.efficiencyLossLitres,
  ]);
  pushRow([]);

  pushRow(['SECTION: TANK SIMULATION SUMMARY']);
  const sim = data.tankSimulation.summary;
  pushRow(['Total Inflow (L)', sim.totalInflowLitres]);
  pushRow(['Total Supplied (L)', sim.totalSuppliedLitres]);
  pushRow(['Total Demand (L)', sim.totalDemandLitres]);
  pushRow(['Total Unmet Demand (L)', sim.totalUnmetLitres]);
  pushRow(['Total Overflow (L)', sim.totalOverflowLitres]);
  pushRow(['Demand Met (%)', sim.demandMetPct]);
  pushRow(['Days Fully Supplied', `${sim.daysFullyMet} / ${sim.days}`]);
  pushRow([
    'Remaining Storage Autonomy (days)',
    sim.remainingAutonomyDays ?? 'N/A',
  ]);
  pushRow(['End Storage (L)', sim.endStorageLitres]);
  pushRow([]);

  if (data.capacityComparison.length > 0) {
    pushRow(['SECTION: SCENARIO COMPARISON (TANK CAPACITIES)']);
    pushRow([
      'Tank Capacity (L)',
      'Collected (L)',
      'Supplied (L)',
      'Overflow (L)',
      'Shortage (L)',
      'Demand Met (%)',
      'End Storage (L)',
    ]);
    for (const c of data.capacityComparison) {
      pushRow([
        c.tankCapacity,
        c.summary.totalInflowLitres,
        c.summary.totalSuppliedLitres,
        c.summary.totalOverflowLitres,
        c.summary.totalUnmetLitres,
        c.summary.demandMetPct,
        c.summary.endStorageLitres,
      ]);
    }
    pushRow([]);
  }

  if (data.customScenarioComparison.length > 0) {
    pushRow(['SECTION: MULTI-PARAMETER SCENARIO COMPARISON']);
    pushRow([
      'Scenario Name',
      'Roof Area (m2)',
      'Efficiency',
      'Tank Capacity (L)',
      'Daily Demand (L/day)',
      'Collected (L)',
      'Supplied (L)',
      'Overflow (L)',
      'Shortage (L)',
      'Demand Met (%)',
      'End Storage (L)',
    ]);
    for (const s of data.customScenarioComparison) {
      pushRow([
        s.name,
        s.input.roofArea,
        s.input.efficiency,
        s.input.tankCapacity,
        s.input.dailyDemand,
        s.summary.totalInflowLitres,
        s.summary.totalSuppliedLitres,
        s.summary.totalOverflowLitres,
        s.summary.totalUnmetLitres,
        s.summary.demandMetPct,
        s.summary.endStorageLitres,
      ]);
    }
    pushRow([]);
  }

  pushRow(['SECTION: DAILY SIMULATION RESULTS']);
  pushRow([
    'Date',
    'Rainfall (mm)',
    'Inflow (L)',
    'Storage Before Inflow (L)',
    'Available Water (L)',
    'Overflow (L)',
    'Supplied (L)',
    'Unmet Demand (L)',
    'Final Storage (L)',
  ]);
  for (const r of data.tankSimulation.results) {
    pushRow([
      r.date,
      r.rainfallMm,
      r.inflowLitres,
      r.storageBeforeInflow,
      r.availableWater,
      r.overflowLitres,
      r.suppliedDemand,
      r.unmetDemand,
      r.finalStorage,
    ]);
  }
  pushRow([]);

  pushRow(['SECTION: ASSUMPTIONS & LIMITATIONS']);
  for (const item of data.assumptionsAndLimitations) {
    pushRow([item]);
  }

  return lines.join('\n');
}
