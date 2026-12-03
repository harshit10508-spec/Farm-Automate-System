import { Op } from 'sequelize';
import { Field, Farm, PumpLog, Sensor } from '../models/index.js';
import {
  startPumpForField,
  stopPumpForField,
} from '../services/irrigationService.js';
import { parseDateRangeQuery, parsePositiveInt } from '../utils/helpers.js';
import { AppError } from '../middleware/errorMiddleware.js';

export async function getIrrigationOverview(req, res, next) {
  try {
    const userId = req.user.id;
    const { fieldId, dataSource, startDate, endDate, page = 1, limit = 20 } =
      req.query;

    const fields = await Field.findAll({
      where: { userId },
      include: [{ model: Farm, as: 'farm', attributes: ['id', 'name', 'location'] }],
      order: [['id', 'ASC']],
    });

    const logWhere = { userId };
    const parsedFieldId = parsePositiveInt(fieldId);
    if (parsedFieldId) logWhere.fieldId = parsedFieldId;
    if (dataSource && ['demo', 'hardware'].includes(dataSource)) {
      logWhere.dataSource = dataSource;
    }
    const dateRange = parseDateRangeQuery({ startDate, endDate });
    if (dateRange) logWhere.startTime = dateRange;

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(100, Math.max(1, Number(limit) || 20));

    const now = new Date();
    const startOfDay = new Date(now);
    startOfDay.setHours(0, 0, 0, 0);
    const startOfWeek = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const startOfMonth = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    const [{ rows, count }, allPeriodLogs] = await Promise.all([
      PumpLog.findAndCountAll({
        where: logWhere,
        order: [['startTime', 'DESC']],
        offset: (pageNum - 1) * limitNum,
        limit: limitNum,
        include: [
          { model: Field, as: 'field', attributes: ['id', 'name', 'cropName'] },
          { model: Farm, as: 'farm', attributes: ['id', 'name'] },
        ],
      }),
      PumpLog.findAll({
        where: { userId, startTime: { [Op.gte]: startOfMonth } },
        raw: true,
      }),
    ]);

    const summarize = (since) => {
      const subset = allPeriodLogs.filter((l) => new Date(l.startTime) >= since);
      const totalSeconds = subset.reduce(
        (acc, l) => acc + (l.durationSeconds || 0),
        0
      );
      const totalWaterLiters = subset.reduce(
        (acc, l) => acc + (l.estimatedWaterLiters || 0),
        0
      );
      return {
        cycles: subset.length,
        runningMinutes: Number((totalSeconds / 60).toFixed(1)),
        runningHours: Number((totalSeconds / 3600).toFixed(2)),
        waterLiters: Number(totalWaterLiters.toFixed(1)),
      };
    };

    res.json({
      success: true,
      fields: fields.map((f) => f.get({ plain: true })),
      summary: {
        daily: summarize(startOfDay),
        weekly: summarize(startOfWeek),
        monthly: summarize(startOfMonth),
      },
      logs: rows.map((l) => l.get({ plain: true })),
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

export async function controlPump(req, res, next) {
  try {
    const { fieldId, action, confirmed } = req.body;
    if (!['ON', 'OFF'].includes(action)) {
      throw new AppError('Action must be ON or OFF.', 400);
    }

    if (action === 'ON' && confirmed !== true) {
      throw new AppError(
        'Safety confirmation is required before manually activating the pump.',
        400
      );
    }

    const parsedFieldId = parsePositiveInt(fieldId);
    if (!parsedFieldId) {
      throw new AppError('Valid fieldId is required.', 400);
    }

    const field = await Field.findOne({
      where: { id: parsedFieldId, userId: req.user.id },
    });
    if (!field) {
      throw new AppError('Field not found.', 404);
    }

    const pumpDevice = await Sensor.findOne({
      where: { fieldId: field.id, deviceType: 'pump_controller' },
    });

    const dataSource = req.user.demoModeEnabled ? 'demo' : 'hardware';
    const queueDeviceCommand = !req.user.demoModeEnabled;

    if (action === 'ON') {
      const result = await startPumpForField({
        field,
        activationReason: 'manual',
        dataSource,
        deviceId: pumpDevice?.deviceId || `PUMP-${field.id}`,
        queueDeviceCommand,
      });

      return res.json({
        success: true,
        message: req.user.demoModeEnabled
          ? `Pump turned ON for ${field.name} (Demo simulation).`
          : `Pump ON command queued securely for hardware controller (${
              pumpDevice?.deviceId || 'PUMP-01'
            }).`,
        data: result,
      });
    }

    const result = await stopPumpForField({
      field,
      stopReason: 'manual_stop',
      dataSource,
      deviceId: pumpDevice?.deviceId || `PUMP-${field.id}`,
      queueDeviceCommand,
    });

    return res.json({
      success: true,
      message: req.user.demoModeEnabled
        ? `Pump turned OFF for ${field.name} (Demo simulation).`
        : 'Pump OFF command queued securely for hardware controller.',
      data: result,
    });
  } catch (err) {
    next(err);
  }
}

export async function updateFieldIrrigationConfig(req, res, next) {
  try {
    const parsedFieldId = parsePositiveInt(req.params.fieldId);
    if (!parsedFieldId) throw new AppError('Invalid field ID.', 400);

    const {
      irrigationMode,
      minMoistureThreshold,
      maxMoistureThreshold,
      pumpFlowRateLpm,
    } = req.body;

    const field = await Field.findOne({
      where: { id: parsedFieldId, userId: req.user.id },
    });
    if (!field) {
      throw new AppError('Field not found.', 404);
    }

    const nextMin =
      minMoistureThreshold !== undefined
        ? Number(minMoistureThreshold)
        : field.minMoistureThreshold;
    const nextMax =
      maxMoistureThreshold !== undefined
        ? Number(maxMoistureThreshold)
        : field.maxMoistureThreshold;

    if (
      Number.isNaN(nextMin) ||
      Number.isNaN(nextMax) ||
      nextMin < 5 ||
      nextMax > 95 ||
      nextMin >= nextMax
    ) {
      throw new AppError(
        'Minimum moisture threshold (5-80) must be lower than maximum threshold (15-95).',
        400
      );
    }

    if (irrigationMode && ['automatic', 'manual'].includes(irrigationMode)) {
      field.irrigationMode = irrigationMode;
    }
    field.minMoistureThreshold = nextMin;
    field.maxMoistureThreshold = nextMax;
    if (pumpFlowRateLpm !== undefined) {
      const flow = Number(pumpFlowRateLpm);
      if (Number.isNaN(flow) || flow < 1) {
        throw new AppError('Pump flow rate must be at least 1 L/min.', 400);
      }
      field.pumpFlowRateLpm = flow;
    }

    await field.save();

    res.json({
      success: true,
      message: `Irrigation configuration updated for ${field.name}.`,
      data: field,
    });
  } catch (err) {
    next(err);
  }
}
