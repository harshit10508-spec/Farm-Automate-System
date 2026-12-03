import env from '../config/env.js';
import { Sensor } from '../models/index.js';

/**
 * Authenticates hardware controllers (ESP8266/Arduino) via x-device-id and x-device-key
 * and validates payload timestamp against configurable tolerance window.
 */
export async function authenticateDevice(req, res, next) {
  try {
    const deviceId = (req.headers['x-device-id'] || req.body?.deviceId || '')
      .toString()
      .trim()
      .toUpperCase();
    const deviceKey = (req.headers['x-device-key'] || '').toString().trim();

    if (!deviceId || !deviceKey) {
      return res.status(401).json({
        success: false,
        message:
          'Missing hardware device credentials (x-device-id and x-device-key).',
      });
    }

    const sensor = await Sensor.scope('withApiKey').findOne({
      where: { deviceId },
    });
    if (!sensor || !sensor.apiKeyHash) {
      return res.status(401).json({
        success: false,
        message: 'Unregistered hardware device or missing device API key.',
      });
    }

    const providedHash = Sensor.hashApiKey(deviceKey);
    if (providedHash !== sensor.apiKeyHash) {
      return res.status(403).json({
        success: false,
        message: 'Invalid hardware device key.',
      });
    }

    if (req.body?.timestamp) {
      const parsed = new Date(req.body.timestamp);
      if (Number.isNaN(parsed.getTime())) {
        return res.status(400).json({
          success: false,
          message: 'Invalid device timestamp format. Use ISO 8601 UTC string.',
        });
      }
      const diffSec = Math.abs(Date.now() - parsed.getTime()) / 1000;
      if (diffSec > env.deviceTimestampToleranceSeconds) {
        return res.status(400).json({
          success: false,
          message: `Device timestamp outside allowed tolerance (${env.deviceTimestampToleranceSeconds}s). Sync RTC/NTP clock.`,
        });
      }
      req.deviceTimestamp = parsed;
    } else {
      req.deviceTimestamp = new Date();
    }

    sensor.lastCommunicationAt = new Date();
    sensor.status = 'online';
    sensor.dataSource = 'hardware';
    await sensor.save();

    req.device = sensor;
    next();
  } catch (err) {
    next(err);
  }
}
