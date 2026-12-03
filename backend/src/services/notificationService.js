import { Notification, User } from '../models/index.js';

const TYPE_TO_PREF_KEY = {
  low_moisture: 'lowMoisture',
  pump_started: 'pumpEvents',
  pump_stopped: 'pumpEvents',
  animal_intrusion: 'animalIntrusion',
  alarm_activated: 'animalIntrusion',
  sensor_disconnected: 'sensorDisconnected',
  weather_warning: 'weatherWarnings',
};

/**
 * Persists an in-app notification and prepares future external delivery channel states
 * (browser/mobile push, Telegram Bot API, SMS gateway) based on user preferences.
 */
export async function createNotification({
  userId,
  farmId = null,
  fieldId = null,
  type,
  title,
  message,
  severity = 'info',
  dataSource = 'system',
  metadata = {},
}) {
  const user = await User.findByPk(userId, { raw: true });
  const prefs = user?.notificationPreferences || {};
  const prefKey = TYPE_TO_PREF_KEY[type];

  if (prefKey && prefs[prefKey] === false) {
    return null;
  }

  const channels = {
    inApp: 'delivered',
    push: prefs.pushEnabled ? 'queued' : 'disabled',
    telegram:
      prefs.telegramEnabled && prefs.telegramChatId ? 'queued' : 'disabled',
    sms: prefs.smsEnabled && user?.phone ? 'queued' : 'disabled',
  };

  return Notification.create({
    userId,
    farmId,
    fieldId,
    type,
    title,
    message,
    severity,
    dataSource,
    channels,
    metadata,
  });
}
