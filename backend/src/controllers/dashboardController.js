import { Op } from 'sequelize';
import {
  Farm,
  Field,
  MoistureReading,
  PumpLog,
  AnimalDetection,
  Notification,
  Sensor,
} from '../models/index.js';
import { fetchAndStoreWeatherForUser } from '../services/weatherService.js';

export async function getDashboardSummary(req, res, next) {
  try {
    const userId = req.user.id;
    const now = new Date();
    const startOfToday = new Date(now);
    startOfToday.setHours(0, 0, 0, 0);

    const last24h = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    const [
      farms,
      fields,
      latestReadings,
      hourlyTrend,
      todayPumpLogs,
      recentPumpLogs,
      todayDetections,
      unackedDetections,
      recentNotifications,
      unreadCount,
      sensors,
      weather,
    ] = await Promise.all([
      Farm.findAll({ where: { userId }, raw: true }),
      Field.findAll({
        where: { userId },
        include: [{ model: Farm, as: 'farm', attributes: ['id', 'name', 'location'] }],
        order: [['id', 'ASC']],
      }),
      MoistureReading.findAll({
        where: { userId },
        order: [['timestamp', 'DESC']],
        limit: 20,
        raw: true,
      }),
      MoistureReading.findAll({
        where: { userId, timestamp: { [Op.gte]: last24h } },
        order: [['timestamp', 'ASC']],
        limit: 200,
        raw: true,
      }),
      PumpLog.findAll({
        where: { userId, startTime: { [Op.gte]: startOfToday } },
        raw: true,
      }),
      PumpLog.findAll({
        where: { userId },
        include: [{ model: Field, as: 'field', attributes: ['id', 'name'] }],
        order: [['startTime', 'DESC']],
        limit: 5,
      }),
      AnimalDetection.count({
        where: { userId, detectedAt: { [Op.gte]: startOfToday } },
      }),
      AnimalDetection.count({
        where: { userId, acknowledged: false },
      }),
      Notification.findAll({
        where: { userId },
        order: [['createdAt', 'DESC']],
        limit: 8,
        raw: true,
      }),
      Notification.count({ where: { userId, read: false } }),
      Sensor.findAll({ where: { userId }, raw: true }),
      fetchAndStoreWeatherForUser(req.user, false),
    ]);

    const plainFields = fields.map((f) => f.get({ plain: true }));
    const plainRecentPumpLogs = recentPumpLogs.map((l) => l.get({ plain: true }));

    const avgMoisture =
      plainFields.length > 0
        ? Number(
            (
              plainFields.reduce((sum, f) => sum + (f.currentMoisture ?? 0), 0) /
              plainFields.length
            ).toFixed(1)
          )
        : latestReadings[0]?.moisturePercentage ?? 0;

    const anyPumpOn = plainFields.some((f) => f.pumpStatus === 'ON');
    const anyAlarmOn = plainFields.some((f) => f.alarmStatus === 'ON');
    const irrigationModes = [
      ...new Set(plainFields.map((f) => f.irrigationMode)),
    ];
    const irrigationMode =
      irrigationModes.length === 1
        ? irrigationModes[0]
        : irrigationModes.length > 1
        ? 'mixed'
        : 'automatic';

    const waterUsageTodayLiters = Number(
      todayPumpLogs
        .reduce((sum, l) => sum + (l.estimatedWaterLiters || 0), 0)
        .toFixed(1)
    );

    const lastIrrigationTime =
      plainFields
        .map((f) => f.lastIrrigationAt)
        .filter(Boolean)
        .sort((a, b) => new Date(b) - new Date(a))[0] ||
      plainRecentPumpLogs[0]?.startTime ||
      null;

    // Aggregate moisture chart points by hour in chronological order
    const bucketMap = new Map();
    for (const r of hourlyTrend) {
      const dt = new Date(r.timestamp);
      const label = `${String(dt.getHours()).padStart(2, '0')}:00`;
      if (!bucketMap.has(label)) {
        bucketMap.set(label, { time: label, total: 0, count: 0 });
      }
      const b = bucketMap.get(label);
      b.total += Number(r.moisturePercentage);
      b.count += 1;
    }

    const moistureChart = Array.from(bucketMap.values())
      .slice(-24)
      .map((b) => ({
        time: b.time,
        moisture: Number((b.total / b.count).toFixed(1)),
      }));

    res.json({
      success: true,
      data: {
        demoModeEnabled: req.user.demoModeEnabled,
        overview: {
          currentMoisture: avgMoisture,
          pumpStatus: anyPumpOn ? 'ON' : 'OFF',
          irrigationMode,
          temperature: weather.current?.temperature ?? null,
          humidity: weather.current?.humidity ?? null,
          rainfallProbability: weather.current?.rainfallProbability ?? 0,
          waterUsageTodayLiters,
          animalIntrusionToday: todayDetections,
          unacknowledgedIntrusions: unackedDetections,
          securityStatus: anyAlarmOn
            ? 'Alarm Active'
            : unackedDetections > 0
            ? 'Alert Pending'
            : 'Secure',
          alarmStatus: anyAlarmOn ? 'ON' : 'OFF',
          lastIrrigationTime,
          unreadNotifications: unreadCount,
          totalFarms: farms.length,
          totalFields: plainFields.length,
          onlineSensors: sensors.filter((s) => s.status === 'online').length,
          totalSensors: sensors.length,
        },
        fields: plainFields,
        moistureChart,
        recentActivity: recentNotifications,
        recentPumpLogs: plainRecentPumpLogs,
        weather: {
          locationName: weather.locationName,
          current: weather.current,
          irrigationSuggestion: weather.irrigationSuggestion,
          source: weather.source,
          apiNotice: weather.apiNotice,
        },
      },
    });
  } catch (err) {
    next(err);
  }
}
