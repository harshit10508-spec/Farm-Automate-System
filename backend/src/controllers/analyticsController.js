import { Op } from 'sequelize';
import {
  MoistureReading,
  PumpLog,
  AnimalDetection,
} from '../models/index.js';
import { getPeriodBucketKey, parsePositiveInt } from '../utils/helpers.js';

function getAnalyticsStartDate(period) {
  const now = new Date();
  if (period === 'weekly') {
    return new Date(now.getTime() - 84 * 24 * 60 * 60 * 1000);
  }
  if (period === 'monthly') {
    return new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000);
  }
  return new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);
}

async function computeAnalyticsData(userId, period, fieldId, dataSource) {
  const startDate = getAnalyticsStartDate(period);
  const baseWhere = { userId };

  const parsedFieldId = parsePositiveInt(fieldId);
  if (parsedFieldId) baseWhere.fieldId = parsedFieldId;
  if (dataSource && ['demo', 'hardware'].includes(dataSource)) {
    baseWhere.dataSource = dataSource;
  }

  const [readings, pumpLogs, detections] = await Promise.all([
    MoistureReading.findAll({
      where: { ...baseWhere, timestamp: { [Op.gte]: startDate } },
      order: [['timestamp', 'ASC']],
      attributes: ['timestamp', 'moisturePercentage'],
      raw: true,
    }),
    PumpLog.findAll({
      where: { ...baseWhere, startTime: { [Op.gte]: startDate } },
      order: [['startTime', 'ASC']],
      attributes: ['startTime', 'estimatedWaterLiters', 'durationSeconds'],
      raw: true,
    }),
    AnimalDetection.findAll({
      where: { ...baseWhere, detectedAt: { [Op.gte]: startDate } },
      order: [['detectedAt', 'ASC']],
      attributes: ['detectedAt'],
      raw: true,
    }),
  ]);

  const mBuckets = new Map();
  let minM = Infinity;
  let maxM = -Infinity;
  let sumM = 0;

  for (const r of readings) {
    const val = Number(r.moisturePercentage);
    sumM += val;
    if (val < minM) minM = val;
    if (val > maxM) maxM = val;

    const label = getPeriodBucketKey(r.timestamp, period);
    if (!mBuckets.has(label)) {
      mBuckets.set(label, { label, sum: 0, min: val, max: val, count: 0 });
    }
    const b = mBuckets.get(label);
    b.sum += val;
    if (val < b.min) b.min = val;
    if (val > b.max) b.max = val;
    b.count += 1;
  }

  const moistureSeries = Array.from(mBuckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, b]) => ({
      label: b.label,
      avg: Number((b.sum / b.count).toFixed(1)),
      min: Number(b.min.toFixed(1)),
      max: Number(b.max.toFixed(1)),
    }));

  const pBuckets = new Map();
  for (const p of pumpLogs) {
    const label = getPeriodBucketKey(p.startTime, period);
    if (!pBuckets.has(label)) {
      pBuckets.set(label, { label, waterLiters: 0, durationSeconds: 0, cycles: 0 });
    }
    const b = pBuckets.get(label);
    b.waterLiters += Number(p.estimatedWaterLiters || 0);
    b.durationSeconds += Number(p.durationSeconds || 0);
    b.cycles += 1;
  }

  const pumpSeries = Array.from(pBuckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, b]) => ({
      label: b.label,
      waterLiters: Number(b.waterLiters.toFixed(1)),
      runningHours: Number((b.durationSeconds / 3600).toFixed(2)),
      cycles: b.cycles,
    }));

  const iBuckets = new Map();
  for (const d of detections) {
    const label = getPeriodBucketKey(d.detectedAt, period);
    iBuckets.set(label, (iBuckets.get(label) || 0) + 1);
  }

  const intrusionSeries = Array.from(iBuckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([label, count]) => ({ label, detections: count }));

  const summaryStats =
    readings.length > 0
      ? {
          minMoisture: Number(minM.toFixed(1)),
          maxMoisture: Number(maxM.toFixed(1)),
          avgMoisture: Number((sumM / readings.length).toFixed(1)),
          totalReadings: readings.length,
        }
      : { minMoisture: 0, maxMoisture: 0, avgMoisture: 0, totalReadings: 0 };

  const totalWaterLiters = Number(
    pumpSeries.reduce((a, b) => a + b.waterLiters, 0).toFixed(1)
  );
  const totalRunningHours = Number(
    pumpSeries.reduce((a, b) => a + b.runningHours, 0).toFixed(2)
  );
  const totalCycles = pumpSeries.reduce((a, b) => a + b.cycles, 0);
  const totalIntrusions = intrusionSeries.reduce((a, b) => a + b.detections, 0);

  return {
    summary: {
      ...summaryStats,
      totalWaterLiters,
      totalRunningHours,
      totalCycles,
      totalIntrusions,
    },
    charts: {
      moistureSeries,
      pumpSeries,
      intrusionSeries,
    },
  };
}

export async function getAnalytics(req, res, next) {
  try {
    const { period = 'daily', fieldId, dataSource } = req.query;
    const result = await computeAnalyticsData(
      req.user.id,
      period,
      fieldId,
      dataSource
    );

    res.json({
      success: true,
      period,
      ...result,
    });
  } catch (err) {
    next(err);
  }
}

export async function exportAnalyticsCsv(req, res, next) {
  try {
    const { period = 'daily', fieldId, dataSource } = req.query;
    const { charts } = await computeAnalyticsData(
      req.user.id,
      period,
      fieldId,
      dataSource
    );

    const mMap = Object.fromEntries(charts.moistureSeries.map((m) => [m.label, m]));
    const pMap = Object.fromEntries(charts.pumpSeries.map((p) => [p.label, p]));
    const iMap = Object.fromEntries(
      charts.intrusionSeries.map((i) => [i.label, i])
    );

    const labels = [
      ...new Set([
        ...Object.keys(mMap),
        ...Object.keys(pMap),
        ...Object.keys(iMap),
      ]),
    ].sort();

    const header = [
      'Period',
      'Min Moisture (%)',
      'Max Moisture (%)',
      'Avg Moisture (%)',
      'Irrigation Cycles',
      'Pump Running Hours',
      'Est. Water Usage (L)',
      'Animal Intrusions',
    ].join(',');

    const rows = labels.map((label) => {
      const m = mMap[label] || {};
      const p = pMap[label] || {};
      const i = iMap[label] || {};
      return [
        label,
        m.min ?? 0,
        m.max ?? 0,
        m.avg ?? 0,
        p.cycles ?? 0,
        p.runningHours ?? 0,
        p.waterLiters ?? 0,
        i.detections ?? 0,
      ].join(',');
    });

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="smartfarm-analytics-${period}.csv"`
    );
    res.send([header, ...rows].join('\n'));
  } catch (err) {
    next(err);
  }
}
