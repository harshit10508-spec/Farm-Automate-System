import { Sensor, Farm, Field } from '../models/index.js';
import { createNotification } from '../services/notificationService.js';
import { AppError } from '../middleware/errorMiddleware.js';
import { parsePositiveInt } from '../utils/helpers.js';

export async function getSensors(req, res, next) {
  try {
    const { deviceType, status, farmId, fieldId } = req.query;
    const where = { userId: req.user.id };
    if (deviceType) where.deviceType = deviceType;
    if (status && ['online', 'offline'].includes(status)) where.status = status;

    const parsedFarmId = parsePositiveInt(farmId);
    const parsedFieldId = parsePositiveInt(fieldId);
    if (parsedFarmId) where.farmId = parsedFarmId;
    if (parsedFieldId) where.fieldId = parsedFieldId;

    const sensors = await Sensor.findAll({
      where,
      include: [
        { model: Farm, as: 'farm', attributes: ['id', 'name'] },
        {
          model: Field,
          as: 'field',
          attributes: ['id', 'name', 'zoneName', 'cropName'],
        },
      ],
      order: [['createdAt', 'DESC']],
    });

    res.json({
      success: true,
      data: sensors.map((s) => s.get({ plain: true })),
    });
  } catch (err) {
    next(err);
  }
}

export async function registerSensor(req, res, next) {
  try {
    const { farmId, fieldId, deviceId, name, deviceType, zone, dataSource } =
      req.body;

    const parsedFarmId = parsePositiveInt(farmId);
    const parsedFieldId = parsePositiveInt(fieldId);
    if (!parsedFarmId || !parsedFieldId) {
      throw new AppError('Valid farmId and fieldId are required.', 400);
    }

    const farm = await Farm.findOne({
      where: { id: parsedFarmId, userId: req.user.id },
    });
    if (!farm) throw new AppError('Farm not found.', 404);

    const field = await Field.findOne({
      where: { id: parsedFieldId, farmId: farm.id, userId: req.user.id },
    });
    if (!field) throw new AppError('Field not found for this farm.', 404);

    const { raw, hash, prefix } = Sensor.generateApiKey();

    const sensor = await Sensor.create({
      userId: req.user.id,
      farmId: farm.id,
      fieldId: field.id,
      deviceId: deviceId.trim().toUpperCase(),
      name,
      deviceType,
      zone: zone || field.zoneName || field.name,
      status: 'online',
      dataSource: dataSource || (req.user.demoModeEnabled ? 'demo' : 'hardware'),
      firmwareVersion: dataSource === 'hardware' ? '1.0.0-esp8266' : '1.0.0-sim',
      apiKeyHash: hash,
      apiKeyPrefix: prefix,
      lastCommunicationAt: new Date(),
    });

    const safeData = sensor.get({ plain: true });
    delete safeData.apiKeyHash;

    res.status(201).json({
      success: true,
      message:
        'Device registered. Save the API key now; it will not be shown again.',
      data: safeData,
      deviceApiKey: raw,
    });
  } catch (err) {
    next(err);
  }
}

export async function toggleSensorStatus(req, res, next) {
  try {
    const sensorId = parsePositiveInt(req.params.id);
    if (!sensorId) throw new AppError('Invalid device ID.', 400);

    const sensor = await Sensor.findOne({
      where: { id: sensorId, userId: req.user.id },
    });
    if (!sensor) throw new AppError('Device/sensor not found.', 404);

    const nextStatus =
      req.body.status && ['online', 'offline'].includes(req.body.status)
        ? req.body.status
        : sensor.status === 'online'
        ? 'offline'
        : 'online';

    sensor.status = nextStatus;
    if (nextStatus === 'online') {
      sensor.lastCommunicationAt = new Date();
    }
    await sensor.save();

    if (nextStatus === 'offline') {
      await createNotification({
        userId: req.user.id,
        farmId: sensor.farmId,
        fieldId: sensor.fieldId,
        type: 'sensor_disconnected',
        title: `Sensor Disconnected – ${sensor.deviceId}`,
        message: `${sensor.name} (${sensor.deviceId}) in ${sensor.zone} went offline.`,
        severity: 'warning',
        dataSource: sensor.dataSource,
      });
    }

    res.json({
      success: true,
      message: `Device ${sensor.deviceId} is now ${nextStatus}.`,
      data: sensor,
    });
  } catch (err) {
    next(err);
  }
}

export async function rotateSensorKey(req, res, next) {
  try {
    const sensorId = parsePositiveInt(req.params.id);
    if (!sensorId) throw new AppError('Invalid device ID.', 400);

    const sensor = await Sensor.scope('withApiKey').findOne({
      where: { id: sensorId, userId: req.user.id },
    });
    if (!sensor) throw new AppError('Device/sensor not found.', 404);

    const { raw, hash, prefix } = Sensor.generateApiKey();
    sensor.apiKeyHash = hash;
    sensor.apiKeyPrefix = prefix;
    await sensor.save();

    res.json({
      success: true,
      message: 'New hardware API key generated.',
      deviceApiKey: raw,
      apiKeyPrefix: prefix,
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteSensor(req, res, next) {
  try {
    const sensorId = parsePositiveInt(req.params.id);
    if (!sensorId) throw new AppError('Invalid device ID.', 400);

    const sensor = await Sensor.findOne({
      where: { id: sensorId, userId: req.user.id },
    });
    if (!sensor) throw new AppError('Device/sensor not found.', 404);

    const devCode = sensor.deviceId;
    await sensor.destroy();

    res.json({
      success: true,
      message: `Device ${devCode} deleted.`,
    });
  } catch (err) {
    next(err);
  }
}
