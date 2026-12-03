import { Op, fn, col } from 'sequelize';
import { MoistureReading, Field, Farm, Sensor } from '../models/index.js';
import { recordMoistureReading } from '../services/irrigationService.js';
import {
  classifyMoistureStatus,
  getPeriodBucketKey,
  parseDateRangeQuery,
  parsePositiveInt,
} from '../utils/helpers.js';
import { AppError } from '../middleware/errorMiddleware.js';

export async function getMoistureReadings(req, res, next) {
  try {
    const userId = req.user.id;
    const {
      fieldId,
      farmId,
      dataSource,
      status,
      startDate,
      endDate,
      page = 1,
      limit = 25,
      sort = 'desc',
    } = req.query;

    const where = { userId };
    const parsedFieldId = parsePositiveInt(fieldId);
    const parsedFarmId = parsePositiveInt(farmId);
    if (parsedFieldId) where.fieldId = parsedFieldId;
    if (parsedFarmId) where.farmId = parsedFarmId;
    if (dataSource && ['demo', 'hardware'].includes(dataSource)) {
      where.dataSource = dataSource;
    }
    if (status && ['Dry', 'Normal', 'Wet'].includes(status)) {
      where.status = status;
    }

    const dateRange = parseDateRangeQuery({ startDate, endDate });
    if (dateRange) where.timestamp = dateRange;

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(500, Math.max(1, Number(limit) || 25));
    const sortDir = sort === 'asc' ? 'ASC' : 'DESC';

    const [{ rows, count }, statsRow, fields, perFieldRows, lastReading] =
      await Promise.all([
        MoistureReading.findAndCountAll({
          where,
          order: [['timestamp', sortDir]],
          offset: (pageNum - 1) * limitNum,
          limit: limitNum,
          include: [
            {
              model: Field,
              as: 'field',
              attributes: [
                'id',
                'name',
                'cropName',
                'soilType',
                'minMoistureThreshold',
                'maxMoistureThreshold',
              ],
            },
            { model: Farm, as: 'farm', attributes: ['id', 'name'] },
          ],
        }),
        MoistureReading.findOne({
          where,
          attributes: [
            [fn('MIN', col('moisture_percentage')), 'minMoisture'],
            [fn('MAX', col('moisture_percentage')), 'maxMoisture'],
            [fn('AVG', col('moisture_percentage')), 'avgMoisture'],
          ],
          raw: true,
        }),
        Field.findAll({
          where: { userId },
          include: [{ model: Farm, as: 'farm', attributes: ['id', 'name'] }],
          order: [['id', 'ASC']],
        }),
        MoistureReading.findAll({
          where: {
            userId,
            ...(dataSource && ['demo', 'hardware'].includes(dataSource)
              ? { dataSource }
              : {}),
            ...(dateRange ? { timestamp: dateRange } : {}),
          },
          attributes: [
            'fieldId',
            [fn('AVG', col('moisture_percentage')), 'avgMoisture'],
            [fn('MIN', col('moisture_percentage')), 'minMoisture'],
            [fn('MAX', col('moisture_percentage')), 'maxMoisture'],
            [fn('MAX', col('timestamp')), 'lastTimestamp'],
            [fn('COUNT', col('id')), 'readingCount'],
          ],
          group: ['field_id'],
          raw: true,
        }),
        MoistureReading.findOne({
          where,
          order: [['timestamp', 'DESC']],
          attributes: ['timestamp', 'sensorId', 'moisturePercentage', 'status'],
          raw: true,
        }),
      ]);

    const stats =
      statsRow && statsRow.avgMoisture !== null
        ? {
            min: Number(Number(statsRow.minMoisture).toFixed(1)),
            max: Number(Number(statsRow.maxMoisture).toFixed(1)),
            avg: Number(Number(statsRow.avgMoisture).toFixed(1)),
          }
        : { min: 0, max: 0, avg: 0 };

    const perFieldMap = new Map(perFieldRows.map((r) => [Number(r.fieldId), r]));
    const fieldComparison = fields.map((f) => {
      const plain = f.get({ plain: true });
      const agg = perFieldMap.get(plain.id);
      const currentMoisture = Number((plain.currentMoisture ?? 0).toFixed(1));
      return {
        fieldId: plain.id,
        fieldName: plain.name,
        farmName: plain.farm?.name || '',
        cropName: plain.cropName,
        soilType: plain.soilType,
        currentMoisture,
        status: classifyMoistureStatus(
          currentMoisture,
          plain.minMoistureThreshold,
          plain.maxMoistureThreshold
        ),
        minThreshold: plain.minMoistureThreshold,
        maxThreshold: plain.maxMoistureThreshold,
        avgMoisture: agg ? Number(Number(agg.avgMoisture).toFixed(1)) : currentMoisture,
        minMoisture: agg ? Number(Number(agg.minMoisture).toFixed(1)) : currentMoisture,
        maxMoisture: agg ? Number(Number(agg.maxMoisture).toFixed(1)) : currentMoisture,
        readingCount: agg ? Number(agg.readingCount) : 0,
        lastUpdatedAt: agg?.lastTimestamp || plain.updatedAt,
      };
    });

    const overallCurrentMoisture =
      fieldComparison.length > 0
        ? Number(
            (
              fieldComparison.reduce((s, f) => s + f.currentMoisture, 0) /
              fieldComparison.length
            ).toFixed(1)
          )
        : lastReading?.moisturePercentage ?? 0;

    res.json({
      success: true,
      data: rows.map((r) => r.get({ plain: true })),
      stats,
      currentMoisture: overallCurrentMoisture,
      lastUpdatedAt: lastReading?.timestamp || null,
      fieldComparison,
      pagination: {
        total: count,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(count / limitNum) || 1,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getMoistureChartData(req, res, next) {
  try {
    const userId = req.user.id;
    const { period = 'daily', fieldId, dataSource, startDate, endDate } =
      req.query;

    const now = new Date();
    let defaultStart = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    if (period === 'hourly') {
      defaultStart = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    } else if (period === 'daily') {
      defaultStart = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);
    } else if (period === 'weekly') {
      defaultStart = new Date(now.getTime() - 56 * 24 * 60 * 60 * 1000);
    } else if (period === 'monthly') {
      defaultStart = new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000);
    }

    const where = {
      userId,
      timestamp: { [Op.gte]: defaultStart },
    };

    const customRange = parseDateRangeQuery({ startDate, endDate });
    if (customRange) where.timestamp = customRange;
    const parsedFieldId = parsePositiveInt(fieldId);
    if (parsedFieldId) where.fieldId = parsedFieldId;
    if (dataSource && ['demo', 'hardware'].includes(dataSource)) {
      where.dataSource = dataSource;
    }

    const rows = await MoistureReading.findAll({
      where,
      order: [['timestamp', 'ASC']],
      attributes: ['timestamp', 'moisturePercentage'],
      raw: true,
    });

    const buckets = new Map();
    for (const r of rows) {
      const label = getPeriodBucketKey(r.timestamp, period);
      const val = Number(r.moisturePercentage);
      if (!buckets.has(label)) {
        buckets.set(label, {
          label,
          sum: 0,
          min: val,
          max: val,
          count: 0,
        });
      }
      const b = buckets.get(label);
      b.sum += val;
      if (val < b.min) b.min = val;
      if (val > b.max) b.max = val;
      b.count += 1;
    }

    const series = Array.from(buckets.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, b]) => ({
        label: b.label,
        avg: Number((b.sum / b.count).toFixed(1)),
        min: Number(b.min.toFixed(1)),
        max: Number(b.max.toFixed(1)),
        count: b.count,
      }));

    res.json({
      success: true,
      period,
      data: series,
    });
  } catch (err) {
    next(err);
  }
}

export async function createSampleMoistureReading(req, res, next) {
  try {
    const { fieldId, moisturePercentage, sensorId } = req.body;
    const parsedFieldId = parsePositiveInt(fieldId);

    const field = parsedFieldId
      ? await Field.findOne({ where: { id: parsedFieldId, userId: req.user.id } })
      : await Field.findOne({ where: { userId: req.user.id }, order: [['id', 'ASC']] });

    if (!field) {
      throw new AppError(
        'No field found for this farmer. Create a field first.',
        404
      );
    }

    const sensor = await Sensor.findOne({
      where: { fieldId: field.id, deviceType: 'soil_moisture' },
    });

    const readingValue =
      moisturePercentage !== undefined
        ? Number(moisturePercentage)
        : Number((22 + Math.random() * 56).toFixed(1));

    if (Number.isNaN(readingValue) || readingValue < 0 || readingValue > 100) {
      throw new AppError('moisturePercentage must be between 0 and 100.', 400);
    }

    if (sensor) {
      sensor.lastCommunicationAt = new Date();
      await sensor.save();
    }

    const reading = await recordMoistureReading({
      userId: req.user.id,
      farmId: field.farmId,
      field,
      sensorId: sensorId || sensor?.deviceId || `SM-DEMO-${field.id}`,
      sensorRecordId: sensor?.id || null,
      moisturePercentage: readingValue,
      dataSource: 'demo',
      timestamp: new Date(),
      autoControl: true,
    });

    res.status(201).json({
      success: true,
      message: `Sample moisture reading (${reading.moisturePercentage}%) recorded for ${field.name}.`,
      data: reading,
    });
  } catch (err) {
    next(err);
  }
}

export async function exportMoistureCsv(req, res, next) {
  try {
    const userId = req.user.id;
    const { fieldId, status, dataSource, startDate, endDate } = req.query;
    const where = { userId };

    const parsedFieldId = parsePositiveInt(fieldId);
    if (parsedFieldId) where.fieldId = parsedFieldId;
    if (status && ['Dry', 'Normal', 'Wet'].includes(status)) {
      where.status = status;
    }
    if (dataSource && ['demo', 'hardware'].includes(dataSource)) {
      where.dataSource = dataSource;
    }
    const dateRange = parseDateRangeQuery({ startDate, endDate });
    if (dateRange) where.timestamp = dateRange;

    const readings = await MoistureReading.findAll({
      where,
      order: [['timestamp', 'DESC']],
      limit: 5000,
      include: [
        { model: Field, as: 'field', attributes: ['id', 'name', 'cropName'] },
        { model: Farm, as: 'farm', attributes: ['id', 'name'] },
      ],
    });

    const header = [
      'Timestamp',
      'Farm',
      'Field',
      'Crop',
      'Sensor ID',
      'Moisture (%)',
      'Status',
      'Data Source',
    ].join(',');

    const rows = readings.map((r) =>
      [
        new Date(r.timestamp).toISOString(),
        `"${(r.farm?.name || 'N/A').replace(/"/g, '""')}"`,
        `"${(r.field?.name || 'N/A').replace(/"/g, '""')}"`,
        `"${(r.field?.cropName || 'N/A').replace(/"/g, '""')}"`,
        r.sensorId,
        r.moisturePercentage,
        r.status,
        r.dataSource,
      ].join(',')
    );

    const csv = [header, ...rows].join('\n');
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="smartfarm-moisture-report.csv"'
    );
    res.send(csv);
  } catch (err) {
    next(err);
  }
}
