import { Op, fn, col } from 'sequelize';
import { AnimalDetection, Field, Farm, Sensor } from '../models/index.js';
import { recordAnimalDetection } from '../services/intrusionService.js';
import { createNotification } from '../services/notificationService.js';
import {
  getPeriodBucketKey,
  parseDateRangeQuery,
  parsePositiveInt,
} from '../utils/helpers.js';
import { AppError } from '../middleware/errorMiddleware.js';

export async function getDetections(req, res, next) {
  try {
    const userId = req.user.id;
    const {
      farmZone,
      sensorType,
      detectionStatus,
      dataSource,
      startDate,
      endDate,
      page = 1,
      limit = 20,
    } = req.query;

    const where = { userId };
    if (farmZone) where.farmZone = farmZone;
    if (sensorType && ['PIR', 'IR', 'Laser'].includes(sensorType)) {
      where.sensorType = sensorType;
    }
    if (
      detectionStatus &&
      ['Detected', 'Cleared', 'Acknowledged'].includes(detectionStatus)
    ) {
      where.detectionStatus = detectionStatus;
    }
    if (dataSource && ['demo', 'hardware'].includes(dataSource)) {
      where.dataSource = dataSource;
    }

    const dateRange = parseDateRangeQuery({ startDate, endDate });
    if (dateRange) where.detectedAt = dateRange;

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(100, Math.max(1, Number(limit) || 20));

    const now = new Date();
    const startOfDay = new Date(now);
    startOfDay.setHours(0, 0, 0, 0);
    const startOfWeek = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const startOfMonth = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    const [
      { rows, count },
      totalAllTime,
      dailyCount,
      weeklyCount,
      monthlyCount,
      unacknowledgedCount,
      zoneAgg,
      fields,
      alarmHistory,
      monthDetections,
    ] = await Promise.all([
      AnimalDetection.findAndCountAll({
        where,
        order: [['detectedAt', 'DESC']],
        offset: (pageNum - 1) * limitNum,
        limit: limitNum,
        include: [
          {
            model: Field,
            as: 'field',
            attributes: ['id', 'name', 'zoneName', 'alarmStatus'],
          },
          { model: Farm, as: 'farm', attributes: ['id', 'name'] },
        ],
      }),
      AnimalDetection.count({ where: { userId } }),
      AnimalDetection.count({
        where: { userId, detectedAt: { [Op.gte]: startOfDay } },
      }),
      AnimalDetection.count({
        where: { userId, detectedAt: { [Op.gte]: startOfWeek } },
      }),
      AnimalDetection.count({
        where: { userId, detectedAt: { [Op.gte]: startOfMonth } },
      }),
      AnimalDetection.count({
        where: { userId, acknowledged: false },
      }),
      AnimalDetection.findAll({
        where: { userId },
        attributes: [
          'farmZone',
          [fn('COUNT', col('id')), 'count'],
          [fn('MAX', col('detected_at')), 'lastDetectedAt'],
        ],
        group: ['farm_zone'],
        order: [[fn('COUNT', col('id')), 'DESC']],
        raw: true,
      }),
      Field.findAll({
        where: { userId },
        attributes: ['id', 'name', 'zoneName', 'alarmStatus', 'farmId', 'cropName'],
        include: [{ model: Farm, as: 'farm', attributes: ['id', 'name'] }],
        order: [['id', 'ASC']],
      }),
      AnimalDetection.findAll({
        where: { userId, alarmStatus: 'ON' },
        order: [['detectedAt', 'DESC']],
        limit: 10,
        attributes: [
          'id',
          'eventId',
          'farmZone',
          'sensorType',
          'alarmStatus',
          'detectedAt',
          'acknowledged',
        ],
        raw: true,
      }),
      AnimalDetection.findAll({
        where: { userId, detectedAt: { [Op.gte]: startOfMonth } },
        order: [['detectedAt', 'ASC']],
        attributes: ['detectedAt', 'sensorType', 'farmZone'],
        raw: true,
      }),
    ]);

    const mostActiveZone = zoneAgg[0]
      ? { zone: zoneAgg[0].farmZone, count: Number(zoneAgg[0].count) }
      : { zone: 'None', count: 0 };

    const trendMap = new Map();
    for (const d of monthDetections) {
      const label = getPeriodBucketKey(d.detectedAt, 'daily');
      trendMap.set(label, (trendMap.get(label) || 0) + 1);
    }
    const dailyTrend = Array.from(trendMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([label, detections]) => ({ label, detections }));

    res.json({
      success: true,
      data: rows.map((d) => d.get({ plain: true })),
      stats: {
        totalDetections: totalAllTime,
        dailyCount,
        weeklyCount,
        monthlyCount,
        unacknowledgedCount,
        mostActiveZone,
        zoneBreakdown: zoneAgg.map((z) => ({
          zone: z.farmZone,
          count: Number(z.count),
          lastDetectedAt: z.lastDetectedAt,
        })),
        dailyTrend,
      },
      zones: fields.map((f) => f.get({ plain: true })),
      alarmHistory,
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

export async function acknowledgeDetection(req, res, next) {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) throw new AppError('Invalid detection ID.', 400);

    const detection = await AnimalDetection.findOne({
      where: { id, userId: req.user.id },
    });

    if (!detection) {
      throw new AppError('Detection event not found.', 404);
    }

    detection.acknowledged = true;
    detection.acknowledgedAt = new Date();
    detection.detectionStatus = 'Acknowledged';
    await detection.save();

    const remainingActive = await AnimalDetection.count({
      where: {
        fieldId: detection.fieldId,
        acknowledged: false,
        alarmStatus: 'ON',
      },
    });

    if (remainingActive === 0) {
      await Field.update(
        { alarmStatus: 'OFF' },
        { where: { id: detection.fieldId, userId: req.user.id } }
      );
    }

    res.json({
      success: true,
      message: `Detection event ${detection.eventId} acknowledged.`,
      data: detection,
    });
  } catch (err) {
    next(err);
  }
}

export async function toggleZoneAlarm(req, res, next) {
  try {
    const parsedFieldId = parsePositiveInt(req.params.fieldId);
    if (!parsedFieldId) throw new AppError('Invalid field ID.', 400);

    const { alarmStatus } = req.body;
    if (!['ON', 'OFF'].includes(alarmStatus)) {
      throw new AppError('alarmStatus must be ON or OFF.', 400);
    }

    const field = await Field.findOne({
      where: { id: parsedFieldId, userId: req.user.id },
    });
    if (!field) {
      throw new AppError('Farm zone/field not found.', 404);
    }

    field.alarmStatus = alarmStatus;
    await field.save();

    await createNotification({
      userId: req.user.id,
      farmId: field.farmId,
      fieldId: field.id,
      type: 'alarm_activated',
      title: `Zone Alarm Turned ${alarmStatus} – ${field.zoneName || field.name}`,
      message: `Farmer manually switched security deterrent alarm ${alarmStatus} for ${
        field.zoneName || field.name
      }.`,
      severity: alarmStatus === 'ON' ? 'warning' : 'info',
      dataSource: req.user.demoModeEnabled ? 'demo' : 'hardware',
    });

    res.json({
      success: true,
      message: `Alarm for ${field.zoneName || field.name} turned ${alarmStatus}.`,
      data: field,
    });
  } catch (err) {
    next(err);
  }
}

export async function triggerSampleIntrusion(req, res, next) {
  try {
    const { fieldId, sensorType = 'PIR', activateAlarm = true } = req.body;
    const parsedFieldId = parsePositiveInt(fieldId);

    const field = parsedFieldId
      ? await Field.findOne({ where: { id: parsedFieldId, userId: req.user.id } })
      : await Field.findOne({ where: { userId: req.user.id }, order: [['id', 'ASC']] });

    if (!field) {
      throw new AppError('No field found. Create a farm and field first.', 404);
    }

    const deviceTypeFilter = sensorType === 'PIR' ? 'pir' : 'ir_laser';
    const sensor =
      (await Sensor.findOne({
        where: { fieldId: field.id, deviceType: deviceTypeFilter },
      })) ||
      (await Sensor.findOne({
        where: {
          fieldId: field.id,
          deviceType: { [Op.in]: ['pir', 'ir_laser'] },
        },
      }));

    if (sensor) {
      sensor.lastCommunicationAt = new Date();
      await sensor.save();
    }

    const detection = await recordAnimalDetection({
      userId: req.user.id,
      farmId: field.farmId,
      field,
      sensorId: sensor?.deviceId || `${sensorType.toUpperCase()}-DEMO-${field.id}`,
      sensorType: ['PIR', 'IR', 'Laser'].includes(sensorType)
        ? sensorType
        : 'PIR',
      farmZone: sensor?.zone || field.zoneName || field.name,
      activateAlarm: Boolean(activateAlarm),
      dataSource: 'demo',
    });

    res.status(201).json({
      success: true,
      message: `Sample ${detection.sensorType} intrusion event (${detection.eventId}) created.`,
      data: detection,
    });
  } catch (err) {
    next(err);
  }
}
