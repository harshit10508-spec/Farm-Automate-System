import crypto from 'crypto';
import { Op } from 'sequelize';
import { connectDB, disconnectDB, sequelize } from '../config/db.js';
import { runMigrations } from '../db/migrate.js';
import {
  User,
  Farm,
  Field,
  Sensor,
  MoistureReading,
  PumpLog,
  AnimalDetection,
  Notification,
  WeatherRecord,
  DeviceCommand,
} from '../models/index.js';
import { classifyMoistureStatus } from '../utils/helpers.js';
import { generateEventId } from '../services/intrusionService.js';
import { generateSimulatedWeather } from '../services/weatherService.js';

function randRange(min, max) {
  return min + Math.random() * (max - min);
}

export async function seedSampleForUser(user) {
  const existingFarms = await Farm.count({ where: { userId: user.id } });
  if (existingFarms > 0) {
    return { skipped: true };
  }

  const now = new Date();
  const daysAgo = (d, h = 8, m = 15) => {
    const dt = new Date(now.getTime() - d * 24 * 60 * 60 * 1000);
    dt.setHours(h, m, 0, 0);
    return dt;
  };

  const farm1 = await Farm.create({
    userId: user.id,
    name: 'Green Valley Farm',
    location: 'Baramati Road, Pune, Maharashtra',
    landArea: 14.5,
    areaUnit: 'acres',
    description: 'Primary irrigated grain and vegetable cultivation farm.',
  });

  const farm2 = await Farm.create({
    userId: user.id,
    name: 'Riverbend Agro Estate',
    location: 'Dindori Sector, Nashik, Maharashtra',
    landArea: 11.0,
    areaUnit: 'acres',
    description: 'Cash-crop plots with automated drip irrigation and perimeter sensors.',
  });

  const fields = await Field.bulkCreate(
    [
      {
        userId: user.id,
        farmId: farm1.id,
        name: 'North Wheat Plot',
        zoneName: 'Zone A - North Perimeter',
        cropName: 'Wheat',
        soilType: 'Loamy',
        plantingDate: daysAgo(45),
        area: 6.0,
        minMoistureThreshold: 30,
        maxMoistureThreshold: 70,
        irrigationMode: 'automatic',
        pumpStatus: 'OFF',
        alarmStatus: 'ON',
        currentMoisture: 48.2,
        pumpFlowRateLpm: 50,
        lastIrrigationAt: daysAgo(0, 6),
      },
      {
        userId: user.id,
        farmId: farm1.id,
        name: 'South Tomato Block',
        zoneName: 'Zone B - South Fence',
        cropName: 'Tomato',
        soilType: 'Red Laterite',
        plantingDate: daysAgo(28),
        area: 4.5,
        minMoistureThreshold: 35,
        maxMoistureThreshold: 75,
        irrigationMode: 'automatic',
        pumpStatus: 'OFF',
        alarmStatus: 'OFF',
        currentMoisture: 42.6,
        pumpFlowRateLpm: 40,
        lastIrrigationAt: daysAgo(1, 17),
      },
      {
        userId: user.id,
        farmId: farm2.id,
        name: 'East Sugarcane Strip',
        zoneName: 'Zone C - East Gate',
        cropName: 'Sugarcane',
        soilType: 'Black Cotton',
        plantingDate: daysAgo(90),
        area: 5.5,
        minMoistureThreshold: 40,
        maxMoistureThreshold: 80,
        irrigationMode: 'automatic',
        pumpStatus: 'OFF',
        alarmStatus: 'ON',
        currentMoisture: 57.4,
        pumpFlowRateLpm: 65,
        lastIrrigationAt: daysAgo(1, 6),
      },
      {
        userId: user.id,
        farmId: farm2.id,
        name: 'West Cotton Field',
        zoneName: 'Zone D - West Canal',
        cropName: 'Cotton',
        soilType: 'Clay',
        plantingDate: daysAgo(62),
        area: 5.5,
        minMoistureThreshold: 25,
        maxMoistureThreshold: 65,
        irrigationMode: 'manual',
        pumpStatus: 'OFF',
        alarmStatus: 'OFF',
        currentMoisture: 38.9,
        pumpFlowRateLpm: 55,
        lastIrrigationAt: daysAgo(2, 7),
      },
    ],
    { returning: true }
  );

  const userTag = `U${user.id}`;
  const sensorSpecs = [
    // Field 0: North Wheat Plot
    {
      farmId: farm1.id,
      fieldId: fields[0].id,
      deviceId: `SM-${userTag}-01`,
      name: 'North Wheat Soil Moisture Sensor',
      deviceType: 'soil_moisture',
      zone: fields[0].zoneName,
      status: 'online',
    },
    {
      farmId: farm1.id,
      fieldId: fields[0].id,
      deviceId: `PIR-${userTag}-01`,
      name: 'North Perimeter PIR Motion Sensor',
      deviceType: 'pir',
      zone: fields[0].zoneName,
      status: 'online',
    },
    {
      farmId: farm1.id,
      fieldId: fields[0].id,
      deviceId: `PUMP-${userTag}-01`,
      name: 'Green Valley Main Pump Relay',
      deviceType: 'pump_controller',
      zone: fields[0].zoneName,
      status: 'online',
    },
    {
      farmId: farm1.id,
      fieldId: fields[0].id,
      deviceId: `ESP-${userTag}-01`,
      name: 'Green Valley ESP8266 Hub',
      deviceType: 'arduino_esp8266',
      zone: fields[0].zoneName,
      status: 'online',
    },
    // Field 1: South Tomato Block
    {
      farmId: farm1.id,
      fieldId: fields[1].id,
      deviceId: `SM-${userTag}-02`,
      name: 'South Tomato Soil Moisture Sensor',
      deviceType: 'soil_moisture',
      zone: fields[1].zoneName,
      status: 'online',
    },
    {
      farmId: farm1.id,
      fieldId: fields[1].id,
      deviceId: `IR-${userTag}-02`,
      name: 'South Fence IR/Laser Beam',
      deviceType: 'ir_laser',
      zone: fields[1].zoneName,
      status: 'online',
    },
    // Field 2: East Sugarcane Strip
    {
      farmId: farm2.id,
      fieldId: fields[2].id,
      deviceId: `SM-${userTag}-03`,
      name: 'East Sugarcane Soil Moisture Sensor',
      deviceType: 'soil_moisture',
      zone: fields[2].zoneName,
      status: 'online',
    },
    {
      farmId: farm2.id,
      fieldId: fields[2].id,
      deviceId: `PIR-${userTag}-03`,
      name: 'East Gate PIR Motion Detector',
      deviceType: 'pir',
      zone: fields[2].zoneName,
      status: 'offline',
    },
    {
      farmId: farm2.id,
      fieldId: fields[2].id,
      deviceId: `PUMP-${userTag}-02`,
      name: 'Riverbend Submersible Pump Relay',
      deviceType: 'pump_controller',
      zone: fields[2].zoneName,
      status: 'online',
    },
    {
      farmId: farm2.id,
      fieldId: fields[2].id,
      deviceId: `ESP-${userTag}-02`,
      name: 'Riverbend Arduino/ESP8266 Controller',
      deviceType: 'arduino_esp8266',
      zone: fields[2].zoneName,
      status: 'online',
    },
    // Field 3: West Cotton Field
    {
      farmId: farm2.id,
      fieldId: fields[3].id,
      deviceId: `SM-${userTag}-04`,
      name: 'West Cotton Soil Moisture Sensor',
      deviceType: 'soil_moisture',
      zone: fields[3].zoneName,
      status: 'online',
    },
    {
      farmId: farm2.id,
      fieldId: fields[3].id,
      deviceId: `LASER-${userTag}-04`,
      name: 'West Canal Laser Tripwire',
      deviceType: 'ir_laser',
      zone: fields[3].zoneName,
      status: 'online',
    },
    {
      farmId: farm2.id,
      fieldId: fields[3].id,
      deviceId: `PIR-${userTag}-04`,
      name: 'West Canal Backup PIR Node',
      deviceType: 'pir',
      zone: fields[3].zoneName,
      status: 'offline',
    },
  ];

  const sensors = await Sensor.bulkCreate(
    sensorSpecs.map((spec) => {
      const { hash, prefix } = Sensor.generateApiKey();
      return {
        ...spec,
        userId: user.id,
        dataSource: 'demo',
        firmwareVersion: '1.2.0-sim',
        apiKeyHash: hash,
        apiKeyPrefix: prefix,
        lastCommunicationAt:
          spec.status === 'online'
            ? new Date(now.getTime() - Math.floor(randRange(1, 8)) * 60000)
            : daysAgo(1, 14),
        metadata: { simulated: true },
      };
    }),
    { returning: true }
  );

  const smSensors = sensors.filter((s) => s.deviceType === 'soil_moisture');
  const pumpSensors = sensors.filter((s) => s.deviceType === 'pump_controller');

  // Generate 14 full days of hourly moisture readings + matching historical pump cycles
  const readings = [];
  const pumpLogs = [];

  for (let idx = 0; idx < fields.length; idx += 1) {
    const field = fields[idx];
    const smSensor = smSensors[idx];
    const pumpDevice =
      pumpSensors.find((p) => p.farmId === field.farmId) || pumpSensors[0];

    let moisture = field.minMoistureThreshold + 18 + idx * 3;
    let lastIrrig = null;

    // 14 days * 24 hours = 336 hourly points per sensor
    const totalHours = 14 * 24;
    for (let hOffset = totalHours; hOffset >= 0; hOffset -= 1) {
      const ts = new Date(now.getTime() - hOffset * 60 * 60 * 1000);
      ts.setMinutes(0, 0, 0);
      if (ts > now) continue;

      const hour = ts.getHours();
      // Higher evapotranspiration in afternoon (11..16)
      const evapFactor = hour >= 11 && hour <= 16 ? 1.55 : hour >= 6 && hour <= 18 ? 1.0 : 0.45;
      const cropDrain = (0.7 + idx * 0.14) * evapFactor + randRange(0.1, 0.55);
      moisture = Math.max(16, moisture - cropDrain);

      // Occasional wet spike from evening dew/light rain simulation on day 5 & day 10
      if ((Math.floor(hOffset / 24) === 5 || Math.floor(hOffset / 24) === 10) && hour === 20) {
        moisture = Math.min(82, moisture + randRange(12, 18));
      }

      // Trigger irrigation cycle when moisture drops near/below minMoistureThreshold
      const shouldAutoIrrigate =
        field.irrigationMode === 'automatic' &&
        moisture < field.minMoistureThreshold - randRange(0, 2);
      const shouldManualIrrigate =
        field.irrigationMode === 'manual' &&
        moisture < field.minMoistureThreshold + 2 &&
        (hour === 6 || hour === 17);

      if (shouldAutoIrrigate || shouldManualIrrigate) {
        const triggerVal = Number(moisture.toFixed(1));
        const targetVal = Number(
          Math.min(
            84,
            field.maxMoistureThreshold + randRange(-2.5, 4.5)
          ).toFixed(1)
        );
        const durationSeconds = Math.round(randRange(14, 38) * 60);
        const startTime = new Date(ts.getTime() + 5 * 60 * 1000);
        const stopTime = new Date(startTime.getTime() + durationSeconds * 1000);
        const flowRate = field.pumpFlowRateLpm || 45;
        const liters = Number(((durationSeconds / 60) * flowRate).toFixed(1));
        const reason =
          field.irrigationMode === 'manual' || hOffset % 48 === 0
            ? 'manual'
            : 'automatic';

        if (stopTime <= now) {
          pumpLogs.push({
            userId: user.id,
            farmId: field.farmId,
            fieldId: field.id,
            deviceId: pumpDevice?.deviceId || `PUMP-${userTag}-01`,
            status: 'completed',
            startTime,
            stopTime,
            durationSeconds,
            activationReason: reason,
            stopReason:
              reason === 'manual' ? 'manual_stop' : 'target_moisture_reached',
            triggerMoisture: triggerVal,
            endMoisture: targetVal,
            estimatedWaterLiters: liters,
            dataSource: 'demo',
            events: [
              {
                eventType: 'START',
                timestamp: startTime.toISOString(),
                reason:
                  reason === 'manual'
                    ? 'Manual irrigation started by farmer'
                    : 'Moisture below lower threshold',
                dataSource: 'demo',
              },
              {
                eventType: 'STOP',
                timestamp: stopTime.toISOString(),
                reason:
                  reason === 'manual'
                    ? 'Manual irrigation stopped'
                    : 'Target moisture threshold reached',
                dataSource: 'demo',
              },
            ],
          });

          moisture = targetVal;
          lastIrrig = startTime;
        }
      }

      const pct = Number(
        Math.max(12, Math.min(92, moisture + randRange(-1.4, 1.4))).toFixed(1)
      );
      readings.push({
        userId: user.id,
        farmId: field.farmId,
        fieldId: field.id,
        sensorRecordId: smSensor.id,
        sensorId: smSensor.deviceId,
        moisturePercentage: pct,
        status: classifyMoistureStatus(
          pct,
          field.minMoistureThreshold,
          field.maxMoistureThreshold
        ),
        dataSource: 'demo',
        timestamp: ts,
      });
    }

    const fieldReadings = readings.filter((r) => r.fieldId === field.id);
    const finalReading = fieldReadings[fieldReadings.length - 1];
    if (finalReading) {
      field.currentMoisture = finalReading.moisturePercentage;
    }
    if (lastIrrig) {
      field.lastIrrigationAt = lastIrrig;
    }
    await field.save();
  }

  await MoistureReading.bulkCreate(readings);
  if (pumpLogs.length > 0) {
    await PumpLog.bulkCreate(pumpLogs);
  }

  // Generate 12 realistic animal intrusion events across 14 days (PIR, IR, Laser)
  const detectionTemplates = [
    { d: 0, h: 3, m: 42, fieldIdx: 0, type: 'PIR', ack: false },
    { d: 0, h: 5, m: 18, fieldIdx: 2, type: 'PIR', ack: false },
    { d: 1, h: 23, m: 11, fieldIdx: 1, type: 'Laser', ack: true },
    { d: 2, h: 2, m: 47, fieldIdx: 3, type: 'IR', ack: true },
    { d: 3, h: 21, m: 35, fieldIdx: 0, type: 'PIR', ack: true },
    { d: 5, h: 1, m: 24, fieldIdx: 1, type: 'IR', ack: true },
    { d: 6, h: 4, m: 55, fieldIdx: 3, type: 'Laser', ack: true },
    { d: 7, h: 22, m: 19, fieldIdx: 2, type: 'PIR', ack: true },
    { d: 9, h: 0, m: 40, fieldIdx: 0, type: 'PIR', ack: true },
    { d: 10, h: 3, m: 12, fieldIdx: 1, type: 'Laser', ack: true },
    { d: 12, h: 22, m: 50, fieldIdx: 3, type: 'IR', ack: true },
    { d: 13, h: 4, m: 15, fieldIdx: 2, type: 'PIR', ack: true },
  ];

  const detections = detectionTemplates.map((t) => {
    const f = fields[t.fieldIdx];
    const detectedAt = daysAgo(t.d, t.h, t.m);
    const matchingSensor =
      sensors.find(
        (s) =>
          s.fieldId === f.id &&
          (t.type === 'PIR' ? s.deviceType === 'pir' : s.deviceType === 'ir_laser')
      ) || sensors.find((s) => s.fieldId === f.id);

    return {
      userId: user.id,
      farmId: f.farmId,
      fieldId: f.id,
      eventId: generateEventId(detectedAt),
      sensorId: matchingSensor?.deviceId || `${t.type}-${userTag}-01`,
      sensorType: t.type,
      farmZone: f.zoneName,
      detectionStatus: t.ack ? 'Acknowledged' : 'Detected',
      alarmStatus: t.ack ? 'OFF' : 'ON',
      notificationDeliveryStatus: 'Delivered',
      acknowledged: t.ack,
      acknowledgedAt: t.ack ? new Date(detectedAt.getTime() + 540000) : null,
      dataSource: 'demo',
      detectedAt,
      notes: `${t.type} perimeter sensor triggered in ${f.zoneName}. Motion/beam interruption detected; species cannot be identified by PIR/IR/Laser hardware.`,
    };
  });
  await AnimalDetection.bulkCreate(detections);

  // Historical weather records (clearly labelled as simulated estimates)
  const location = user.location || {};
  const locationName =
    [location.city, location.country].filter(Boolean).join(', ') || 'Pune, IN';
  const weatherHistory = [];
  for (let d = 4; d >= 1; d -= 1) {
    const refDate = daysAgo(d, 9, 0);
    const payload = generateSimulatedWeather(
      locationName,
      location.lat ?? 18.5204,
      location.lon ?? 73.8567,
      48,
      'Historical simulated weather record for demo timeline (not live OpenWeather telemetry).',
      refDate
    );
    weatherHistory.push({
      userId: user.id,
      ...payload,
      fetchedAt: refDate,
      createdAt: refDate,
      updatedAt: refDate,
    });
  }
  await WeatherRecord.bulkCreate(weatherHistory);

  // Notifications covering all 7 types, varied severities, and read/unread statuses
  const notifSpecs = [
    {
      farmId: farm1.id,
      fieldId: fields[0].id,
      type: 'animal_intrusion',
      title: `Intrusion Detected – ${fields[0].zoneName}`,
      message: `PIR sensor (${sensors[1].deviceId}) detected perimeter movement at 03:42.`,
      severity: 'critical',
      read: false,
      acknowledged: false,
      createdAt: daysAgo(0, 3, 42),
    },
    {
      farmId: farm1.id,
      fieldId: fields[0].id,
      type: 'alarm_activated',
      title: `Perimeter Alarm Activated – ${fields[0].zoneName}`,
      message: `Deterrent alarm automatically turned ON in ${fields[0].zoneName}.`,
      severity: 'warning',
      read: false,
      acknowledged: false,
      createdAt: daysAgo(0, 3, 43),
    },
    {
      farmId: farm2.id,
      fieldId: fields[2].id,
      type: 'animal_intrusion',
      title: `Intrusion Detected – ${fields[2].zoneName}`,
      message: `PIR sensor (${sensors[7].deviceId}) triggered in ${fields[2].zoneName} at 05:18.`,
      severity: 'critical',
      read: false,
      acknowledged: false,
      createdAt: daysAgo(0, 5, 18),
    },
    {
      farmId: farm1.id,
      fieldId: fields[0].id,
      type: 'pump_started',
      title: `Pump Started – ${fields[0].name}`,
      message: `Automatic irrigation started when soil moisture dropped below ${fields[0].minMoistureThreshold}%.`,
      severity: 'info',
      read: true,
      acknowledged: true,
      createdAt: daysAgo(0, 6, 0),
    },
    {
      farmId: farm1.id,
      fieldId: fields[0].id,
      type: 'pump_stopped',
      title: `Pump Stopped – ${fields[0].name}`,
      message: `Automatic irrigation cycle completed for ${fields[0].name}.`,
      severity: 'info',
      read: false,
      acknowledged: false,
      createdAt: daysAgo(0, 6, 28),
    },
    {
      farmId: farm1.id,
      fieldId: fields[1].id,
      type: 'low_moisture',
      title: `Low Soil Moisture – ${fields[1].name}`,
      message: `Soil moisture dropped below ${fields[1].minMoistureThreshold}% threshold in ${fields[1].name}.`,
      severity: 'warning',
      read: true,
      acknowledged: true,
      createdAt: daysAgo(1, 16, 40),
    },
    {
      farmId: farm2.id,
      fieldId: fields[2].id,
      type: 'sensor_disconnected',
      title: `Sensor Disconnected – ${sensors[7].deviceId}`,
      message: `${sensors[7].name} in ${fields[2].zoneName} has missed scheduled heartbeats.`,
      severity: 'warning',
      read: true,
      acknowledged: false,
      createdAt: daysAgo(1, 14, 15),
    },
    {
      farmId: farm1.id,
      fieldId: null,
      type: 'weather_warning',
      title: 'Rainfall Outlook Advisory',
      message: 'Elevated rainfall probability detected in upcoming forecast window. Monitor automatic thresholds.',
      severity: 'warning',
      read: true,
      acknowledged: true,
      createdAt: daysAgo(2, 9, 0),
    },
  ];

  await Notification.bulkCreate(
    notifSpecs.map((n) => ({
      ...n,
      userId: user.id,
      dataSource: 'demo',
      channels: {
        inApp: 'delivered',
        push: 'disabled',
        telegram: 'disabled',
        sms: 'disabled',
      },
      metadata: { seeded: true },
      updatedAt: n.createdAt,
    }))
  );

  return {
    skipped: false,
    farms: 2,
    fields: fields.length,
    sensors: sensors.length,
    moistureReadings: readings.length,
    pumpLogs: pumpLogs.length,
    detections: detections.length,
  };
}

export async function resetDemoDataForUser(user) {
  const userId = user.id;

  await sequelize.transaction(async (t) => {
    await MoistureReading.destroy({
      where: { userId, dataSource: 'demo' },
      transaction: t,
    });
    await PumpLog.destroy({
      where: { userId, dataSource: 'demo' },
      transaction: t,
    });
    await AnimalDetection.destroy({
      where: { userId, dataSource: 'demo' },
      transaction: t,
    });
    await Notification.destroy({
      where: { userId, dataSource: { [Op.in]: ['demo', 'system'] } },
      transaction: t,
    });
    await WeatherRecord.destroy({
      where: { userId },
      transaction: t,
    });
    await DeviceCommand.destroy({
      where: { userId, issuedBy: 'demo' },
      transaction: t,
    });
    await Sensor.destroy({
      where: { userId, dataSource: 'demo' },
      transaction: t,
    });

    // Only delete farms/fields that do not own any remaining hardware sensors
    const hardwareSensors = await Sensor.findAll({
      where: { userId, dataSource: 'hardware' },
      attributes: ['farmId', 'fieldId'],
      raw: true,
      transaction: t,
    });
    const protectedFieldIds = [
      ...new Set(hardwareSensors.map((s) => s.fieldId)),
    ];
    const protectedFarmIds = [
      ...new Set(hardwareSensors.map((s) => s.farmId)),
    ];

    await Field.destroy({
      where: {
        userId,
        ...(protectedFieldIds.length > 0
          ? { id: { [Op.notIn]: protectedFieldIds } }
          : {}),
      },
      transaction: t,
    });
    await Farm.destroy({
      where: {
        userId,
        ...(protectedFarmIds.length > 0
          ? { id: { [Op.notIn]: protectedFarmIds } }
          : {}),
      },
      transaction: t,
    });
  });

  // If user had no hardware farms left, re-seed full 14-day demo farm data
  const remainingFarms = await Farm.count({ where: { userId } });
  if (remainingFarms === 0) {
    return seedSampleForUser(user);
  }

  return { reset: true, preservedHardwareFarms: remainingFarms };
}

export async function generateAdditionalSampleDataForUser(user) {
  const userId = user.id;
  const farmCount = await Farm.count({ where: { userId } });
  if (farmCount === 0) {
    const res = await seedSampleForUser(user);
    return { fullSeed: true, ...res };
  }

  const fields = await Field.findAll({ where: { userId } });
  let readingsAdded = 0;
  let detectionsAdded = 0;
  const now = new Date();

  for (const field of fields) {
    const smSensor = await Sensor.findOne({
      where: { fieldId: field.id, deviceType: 'soil_moisture' },
    });
    const nextMoisture = Number(
      Math.max(
        15,
        Math.min(88, (field.currentMoisture ?? 45) + randRange(-9, 11))
      ).toFixed(1)
    );

    await MoistureReading.create({
      userId,
      farmId: field.farmId,
      fieldId: field.id,
      sensorRecordId: smSensor?.id || null,
      sensorId: smSensor?.deviceId || `SM-DEMO-${field.id}`,
      moisturePercentage: nextMoisture,
      status: classifyMoistureStatus(
        nextMoisture,
        field.minMoistureThreshold,
        field.maxMoistureThreshold
      ),
      dataSource: 'demo',
      timestamp: now,
    });

    field.currentMoisture = nextMoisture;
    await field.save();
    if (smSensor) {
      smSensor.lastCommunicationAt = now;
      await smSensor.save();
    }
    readingsAdded += 1;
  }

  if (fields.length > 0) {
    const targetField = fields[Math.floor(Math.random() * fields.length)];
    const perimeterSensor = await Sensor.findOne({
      where: {
        fieldId: targetField.id,
        deviceType: { [Op.in]: ['pir', 'ir_laser'] },
      },
    });
    const sensorType =
      perimeterSensor?.deviceType === 'ir_laser'
        ? Math.random() > 0.5
          ? 'Laser'
          : 'IR'
        : 'PIR';

    await AnimalDetection.create({
      userId,
      farmId: targetField.farmId,
      fieldId: targetField.id,
      eventId: generateEventId(now),
      sensorId:
        perimeterSensor?.deviceId ||
        `${sensorType.toUpperCase()}-DEMO-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
      sensorType,
      farmZone: perimeterSensor?.zone || targetField.zoneName || targetField.name,
      detectionStatus: 'Detected',
      alarmStatus: 'ON',
      notificationDeliveryStatus: 'Delivered',
      acknowledged: false,
      dataSource: 'demo',
      detectedAt: now,
      notes: `${sensorType} sample intrusion event generated in ${targetField.zoneName}. Species cannot be determined by PIR/IR hardware.`,
    });
    detectionsAdded += 1;
  }

  return { fullSeed: false, readingsAdded, detectionsAdded };
}

export async function seedIfEmpty() {
  let demoUser = await User.findOne({ where: { email: 'demo@smartfarm.io' } });
  const totalUsers = await User.count();

  if (!demoUser && totalUsers === 0) {
    demoUser = await User.create({
      name: 'Rajesh Patil',
      email: 'demo@smartfarm.io',
      password: 'SmartFarm123!',
      phone: '+91 98765 43210',
      location: {
        city: 'Pune',
        state: 'Maharashtra',
        country: 'IN',
        lat: 18.5204,
        lon: 73.8567,
      },
      demoModeEnabled: true,
    });
  }

  if (demoUser) {
    const result = await seedSampleForUser(demoUser);
    if (!result.skipped) {
      console.log(
        '[Seed] Created demo farmer (demo@smartfarm.io / SmartFarm123!) and 14-day sample data.'
      );
    }
  }
}

const isDirectExecution =
  process.argv[1] &&
  (process.argv[1].endsWith('seedData.js') ||
    process.argv[1].endsWith('seedData.mjs'));

if (isDirectExecution) {
  (async () => {
    try {
      await connectDB();
      await runMigrations();
      let user = await User.findOne({ where: { email: 'demo@smartfarm.io' } });
      if (!user) {
        user = await User.create({
          name: 'Rajesh Patil',
          email: 'demo@smartfarm.io',
          password: 'SmartFarm123!',
          phone: '+91 98765 43210',
          location: {
            city: 'Pune',
            state: 'Maharashtra',
            country: 'IN',
            lat: 18.5204,
            lon: 73.8567,
          },
          demoModeEnabled: true,
        });
      }
      const res = await seedSampleForUser(user);
      console.log('[Seed] Result:', res);
      await disconnectDB();
      process.exit(0);
    } catch (err) {
      console.error('[Seed] Failed:', err);
      await disconnectDB().catch(() => {});
      process.exit(1);
    }
  })();
}
