import { Field, DeviceCommand } from '../models/index.js';
import {
  recordMoistureReading,
  startPumpForField,
  stopPumpForField,
} from '../services/irrigationService.js';
import { recordAnimalDetection } from '../services/intrusionService.js';
import { AppError } from '../middleware/errorMiddleware.js';
import { parsePositiveInt } from '../utils/helpers.js';

export async function ingestHardwareMoisture(req, res, next) {
  try {
    const { moisturePercentage } = req.body;
    if (
      moisturePercentage === undefined ||
      Number.isNaN(Number(moisturePercentage)) ||
      Number(moisturePercentage) < 0 ||
      Number(moisturePercentage) > 100
    ) {
      throw new AppError('moisturePercentage must be between 0 and 100.', 400);
    }

    const field = await Field.findByPk(req.device.fieldId);
    if (!field) throw new AppError('Associated field not found.', 404);

    const reading = await recordMoistureReading({
      userId: req.device.userId,
      farmId: req.device.farmId,
      field,
      sensorId: req.device.deviceId,
      sensorRecordId: req.device.id,
      moisturePercentage: Number(moisturePercentage),
      dataSource: 'hardware',
      timestamp: req.deviceTimestamp,
      autoControl: true,
    });

    res.status(201).json({
      success: true,
      message: 'Hardware moisture reading recorded.',
      data: reading,
      thresholds: {
        minMoistureThreshold: field.minMoistureThreshold,
        maxMoistureThreshold: field.maxMoistureThreshold,
        irrigationMode: field.irrigationMode,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function ingestHardwareIntrusion(req, res, next) {
  try {
    const { sensorType = 'PIR', activateAlarm = true, notes } = req.body;
    if (!['PIR', 'IR', 'Laser'].includes(sensorType)) {
      throw new AppError('sensorType must be PIR, IR, or Laser.', 400);
    }

    const field = await Field.findByPk(req.device.fieldId);
    if (!field) throw new AppError('Associated field not found.', 404);

    const detection = await recordAnimalDetection({
      userId: req.device.userId,
      farmId: req.device.farmId,
      field,
      sensorId: req.device.deviceId,
      sensorType,
      farmZone: req.device.zone || field.zoneName || field.name,
      activateAlarm: Boolean(activateAlarm),
      dataSource: 'hardware',
      detectedAt: req.deviceTimestamp,
      notes,
    });

    res.status(201).json({
      success: true,
      message: 'Hardware intrusion event recorded.',
      data: detection,
    });
  } catch (err) {
    next(err);
  }
}

export async function reportHardwarePumpStatus(req, res, next) {
  try {
    const { pumpStatus, reason = 'hardware_auto', moisturePercentage } =
      req.body;
    if (!['ON', 'OFF'].includes(pumpStatus)) {
      throw new AppError('pumpStatus must be ON or OFF.', 400);
    }

    const field = await Field.findByPk(req.device.fieldId);
    if (!field) throw new AppError('Associated field not found.', 404);

    if (pumpStatus === 'ON') {
      const result = await startPumpForField({
        field,
        activationReason:
          reason === 'manual' || reason === 'automatic'
            ? reason
            : 'hardware_auto',
        dataSource: 'hardware',
        deviceId: req.device.deviceId,
        triggerMoisture:
          moisturePercentage !== undefined ? Number(moisturePercentage) : null,
      });
      return res.json({ success: true, data: result });
    }

    const result = await stopPumpForField({
      field,
      stopReason: reason || 'hardware_cutoff',
      dataSource: 'hardware',
      deviceId: req.device.deviceId,
      endMoisture:
        moisturePercentage !== undefined ? Number(moisturePercentage) : null,
    });
    return res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

export async function hardwareHeartbeat(req, res, next) {
  try {
    const field = await Field.findByPk(req.device.fieldId, { raw: true });
    res.json({
      success: true,
      serverTime: new Date().toISOString(),
      deviceId: req.device.deviceId,
      offlineSafetyConfig: field
        ? {
            irrigationMode: field.irrigationMode,
            minMoistureThreshold: field.minMoistureThreshold,
            maxMoistureThreshold: field.maxMoistureThreshold,
          }
        : null,
    });
  } catch (err) {
    next(err);
  }
}

export async function getDevicePendingCommands(req, res, next) {
  try {
    const commands = await DeviceCommand.findAll({
      where: {
        fieldId: req.device.fieldId,
        status: 'pending',
      },
      order: [['createdAt', 'ASC']],
      limit: 10,
    });

    const field = await Field.findByPk(req.device.fieldId, { raw: true });

    res.json({
      success: true,
      commands,
      safetyConfig: field
        ? {
            irrigationMode: field.irrigationMode,
            minMoistureThreshold: field.minMoistureThreshold,
            maxMoistureThreshold: field.maxMoistureThreshold,
            alarmStatus: field.alarmStatus,
          }
        : null,
    });
  } catch (err) {
    next(err);
  }
}

export async function acknowledgeDeviceCommand(req, res, next) {
  try {
    const commandId = parsePositiveInt(req.params.commandId);
    if (!commandId) throw new AppError('Invalid command ID.', 400);

    const command = await DeviceCommand.findOne({
      where: { id: commandId, fieldId: req.device.fieldId },
    });
    if (!command) throw new AppError('Command not found.', 404);

    command.status = 'executed';
    command.acknowledgedAt = new Date();
    await command.save();

    res.json({ success: true, data: command });
  } catch (err) {
    next(err);
  }
}
