import { Op } from 'sequelize';
import env from '../config/env.js';
import { User, Field, Sensor } from '../models/index.js';
import { recordMoistureReading } from './irrigationService.js';
import { recordAnimalDetection } from './intrusionService.js';

class SimulatorManager {
  constructor() {
    this.timerId = null;
    this.isTickRunning = false;
  }

  start() {
    if (!env.demoSimulatorEnabled) {
      console.log('[Simulator] Disabled via DEMO_SIMULATOR_ENABLED=false.');
      return false;
    }
    if (this.timerId) {
      return false;
    }

    console.log(
      `[Simulator] Demo sensor simulator started (interval: ${env.demoSimulatorIntervalMs}ms).`
    );

    this.timerId = setInterval(() => {
      this.runTick().catch((err) => {
        console.error('[Simulator] Tick error:', err.message);
      });
    }, env.demoSimulatorIntervalMs);

    return true;
  }

  stop() {
    if (this.timerId) {
      clearInterval(this.timerId);
      this.timerId = null;
      console.log('[Simulator] Demo sensor simulator stopped.');
    }
  }

  status() {
    return {
      running: Boolean(this.timerId),
      enabledByEnv: env.demoSimulatorEnabled,
      intervalMs: env.demoSimulatorIntervalMs,
      tickInProgress: this.isTickRunning,
    };
  }

  async runTick() {
    if (this.isTickRunning) return { skipped: true };
    this.isTickRunning = true;

    try {
      const demoUsers = await User.findAll({
        where: { demoModeEnabled: true },
        attributes: ['id'],
        raw: true,
      });
      if (demoUsers.length === 0) return { processedFields: 0 };

      const userIds = demoUsers.map((u) => u.id);
      const fields = await Field.findAll({
        where: { userId: { [Op.in]: userIds } },
      });

      let processedFields = 0;

      for (const field of fields) {
        const moistureSensor = await Sensor.findOne({
          where: {
            fieldId: field.id,
            deviceType: 'soil_moisture',
            dataSource: 'demo',
            status: 'online',
          },
        });

        if (!moistureSensor) continue;

        // Realistic moisture physics: pump ON increases moisture (+3 to +6%), pump OFF slowly dries (-0.6 to -2.0%)
        const delta =
          field.pumpStatus === 'ON'
            ? 3.2 + Math.random() * 2.8
            : -(0.6 + Math.random() * 1.4);

        const nextMoisture = Math.max(
          8,
          Math.min(95, (field.currentMoisture ?? 45) + delta)
        );

        moistureSensor.lastCommunicationAt = new Date();
        await moistureSensor.save();

        await recordMoistureReading({
          userId: field.userId,
          farmId: field.farmId,
          field,
          sensorId: moistureSensor.deviceId,
          sensorRecordId: moistureSensor.id,
          moisturePercentage: nextMoisture,
          dataSource: 'demo',
          timestamp: new Date(),
          autoControl: true,
        });

        processedFields += 1;

        // Occasional simulated animal intrusion on perimeter sensors
        if (
          Math.random() <
          env.demoIntrusionProbability / Math.max(1, fields.length)
        ) {
          const perimeterSensors = await Sensor.findAll({
            where: {
              fieldId: field.id,
              deviceType: { [Op.in]: ['pir', 'ir_laser'] },
              dataSource: 'demo',
              status: 'online',
            },
          });

          if (perimeterSensors.length > 0) {
            const chosen =
              perimeterSensors[
                Math.floor(Math.random() * perimeterSensors.length)
              ];
            chosen.lastCommunicationAt = new Date();
            await chosen.save();

            const sensorType =
              chosen.deviceType === 'pir'
                ? 'PIR'
                : Math.random() > 0.5
                ? 'Laser'
                : 'IR';

            await recordAnimalDetection({
              userId: field.userId,
              farmId: field.farmId,
              field,
              sensorId: chosen.deviceId,
              sensorType,
              farmZone: chosen.zone || field.zoneName || field.name,
              activateAlarm: true,
              dataSource: 'demo',
            });
          }
        }
      }

      return { processedFields };
    } finally {
      this.isTickRunning = false;
    }
  }
}

const simulatorManager = new SimulatorManager();
export default simulatorManager;
