import crypto from 'crypto';
import { AnimalDetection, DeviceCommand } from '../models/index.js';
import { createNotification } from './notificationService.js';

export function generateEventId(date = new Date()) {
  const datePart = date.toISOString().slice(0, 10).replace(/-/g, '');
  const randPart = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `DET-${datePart}-${randPart}`;
}

/**
 * Records an animal intrusion detection event from PIR, IR, or Laser sensors.
 * Never claims animal species identification because PIR/IR/laser hardware
 * only detects motion or beam interruption.
 */
export async function recordAnimalDetection({
  userId,
  farmId,
  field,
  sensorId,
  sensorType = 'PIR',
  farmZone,
  activateAlarm = true,
  dataSource = 'demo',
  detectedAt = new Date(),
  notes,
}) {
  const zone = farmZone || field.zoneName || field.name;
  const alarmStatus = activateAlarm ? 'ON' : 'OFF';

  const detection = await AnimalDetection.create({
    userId,
    farmId,
    fieldId: field.id,
    eventId: generateEventId(detectedAt),
    sensorId,
    sensorType,
    farmZone: zone,
    detectionStatus: 'Detected',
    alarmStatus,
    notificationDeliveryStatus: 'Delivered',
    acknowledged: false,
    dataSource,
    detectedAt,
    notes:
      notes ||
      `${sensorType} perimeter sensor triggered in ${zone}. Hardware detects motion/beam break only; animal species cannot be identified.`,
  });

  if (activateAlarm && field.alarmStatus !== 'ON') {
    field.alarmStatus = 'ON';
    await field.save();

    if (dataSource === 'hardware') {
      await DeviceCommand.create({
        userId,
        fieldId: field.id,
        deviceId: sensorId,
        commandType: 'ALARM_ON',
        payload: { eventId: detection.eventId, zone },
        issuedBy: 'system',
      });
    }
  }

  await createNotification({
    userId,
    farmId,
    fieldId: field.id,
    type: 'animal_intrusion',
    title: `Intrusion Detected – ${zone}`,
    message: `${sensorType} sensor (${sensorId}) triggered in ${zone} (${field.name}). Alarm ${alarmStatus} [${dataSource.toUpperCase()}].`,
    severity: 'critical',
    dataSource,
    metadata: { eventId: detection.eventId, sensorType, zone },
  });

  if (activateAlarm) {
    await createNotification({
      userId,
      farmId,
      fieldId: field.id,
      type: 'alarm_activated',
      title: `Perimeter Alarm Activated – ${zone}`,
      message: `Deterrent alarm turned ON for ${zone} following ${sensorType} detection (${detection.eventId}).`,
      severity: 'warning',
      dataSource,
      metadata: { eventId: detection.eventId, zone },
    });
  }

  return detection;
}
