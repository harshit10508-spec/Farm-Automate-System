import {
  buildSimulatedWeather,
  classifyMoistureStatus,
  generateEventId,
  getPeriodBucketKey,
} from './demoData.js';
import {
  emitDemoStateChange,
  isDemoSignedOut,
  loadDemoState,
  resetDemoState,
  saveDemoState,
  setDemoSignedOut,
} from './storageService.js';

function createHttpError(message, status = 400) {
  const err = new Error(message);
  err.response = {
    status,
    data: { success: false, message },
  };
  return err;
}

function attachRelations(state) {
  const farmMap = new Map(state.farms.map((f) => [f.id, f]));
  const fieldMap = new Map(state.fields.map((fl) => [fl.id, fl]));
  return { farmMap, fieldMap };
}

function addNotification(state, payload) {
  const prefs = state.user?.notificationPreferences || {};
  const map = {
    low_moisture: 'lowMoisture',
    pump_started: 'pumpEvents',
    pump_stopped: 'pumpEvents',
    animal_intrusion: 'animalIntrusion',
    alarm_activated: 'animalIntrusion',
    sensor_disconnected: 'sensorDisconnected',
    weather_warning: 'weatherWarnings',
  };
  const prefKey = map[payload.type];
  if (prefKey && prefs[prefKey] === false) return null;

  const id = state.nextIds.notification++;
  const notif = {
    id,
    userId: state.user.id,
    farmId: payload.farmId ?? null,
    fieldId: payload.fieldId ?? null,
    type: payload.type,
    title: payload.title,
    message: payload.message,
    severity: payload.severity || 'info',
    read: false,
    acknowledged: false,
    acknowledgedAt: null,
    dataSource: payload.dataSource || 'demo',
    channels: {
      inApp: 'delivered',
      push: prefs.pushEnabled ? 'queued' : 'disabled',
      telegram:
        prefs.telegramEnabled && prefs.telegramChatId ? 'queued' : 'disabled',
      sms: prefs.smsEnabled && state.user?.phone ? 'queued' : 'disabled',
    },
    createdAt: new Date().toISOString(),
  };
  state.notifications.unshift(notif);
  return notif;
}

function startPumpInState(state, field, activationReason = 'manual') {
  if (field.pumpStatus === 'ON') {
    const existing = state.pumpLogs.find(
      (l) => l.fieldId === field.id && l.status === 'running'
    );
    return { field, pumpLog: existing || null, alreadyRunning: true };
  }

  const now = new Date();
  const pumpSensor = state.sensors.find(
    (s) => s.fieldId === field.id && s.deviceType === 'pump_controller'
  );
  const log = {
    id: state.nextIds.pumpLog++,
    userId: state.user.id,
    farmId: field.farmId,
    fieldId: field.id,
    deviceId: pumpSensor?.deviceId || `PUMP-DEMO-0${field.farmId}`,
    status: 'running',
    startTime: now.toISOString(),
    stopTime: null,
    durationSeconds: 0,
    activationReason,
    stopReason: '',
    triggerMoisture: field.currentMoisture,
    endMoisture: null,
    estimatedWaterLiters: 0,
    dataSource: 'demo',
    events: [
      {
        eventType: 'START',
        timestamp: now.toISOString(),
        reason: `Simulated pump started (${activationReason}) at ${field.currentMoisture}%`,
        dataSource: 'demo',
      },
    ],
  };

  state.pumpLogs.unshift(log);
  field.pumpStatus = 'ON';
  field.lastIrrigationAt = now.toISOString();

  addNotification(state, {
    farmId: field.farmId,
    fieldId: field.id,
    type: 'pump_started',
    title: `Pump Started – ${field.name}`,
    message: `Simulated water pump turned ON (${activationReason}) at ${field.currentMoisture}% soil moisture.`,
    severity: 'info',
    dataSource: 'demo',
  });

  return { field, pumpLog: log, alreadyRunning: false };
}

function stopPumpInState(state, field, stopReason = 'manual_stop') {
  const now = new Date();
  const activeLog = state.pumpLogs.find(
    (l) => l.fieldId === field.id && l.status === 'running'
  );

  let finalized = null;
  if (activeLog) {
    const durationSeconds = Math.max(
      1,
      Math.round((now.getTime() - new Date(activeLog.startTime).getTime()) / 1000)
    );
    const flow = field.pumpFlowRateLpm || 45;
    const liters = Number(((durationSeconds / 60) * flow).toFixed(2));
    activeLog.status = 'completed';
    activeLog.stopTime = now.toISOString();
    activeLog.durationSeconds = durationSeconds;
    activeLog.stopReason = stopReason;
    activeLog.endMoisture = field.currentMoisture;
    activeLog.estimatedWaterLiters = liters;
    activeLog.events = [
      ...(activeLog.events || []),
      {
        eventType: 'STOP',
        timestamp: now.toISOString(),
        reason: `Simulated pump stopped (${stopReason}) at ${field.currentMoisture}%`,
        dataSource: 'demo',
      },
    ];
    finalized = activeLog;
  }

  const wasOn = field.pumpStatus === 'ON';
  field.pumpStatus = 'OFF';

  if (wasOn || finalized) {
    addNotification(state, {
      farmId: field.farmId,
      fieldId: field.id,
      type: 'pump_stopped',
      title: `Pump Stopped – ${field.name}`,
      message: `Simulated water pump stopped (${stopReason}). Duration: ${finalized ? Math.max(1, Math.round(finalized.durationSeconds / 60)) : 0
        } min, Est. water: ${finalized?.estimatedWaterLiters || 0} L.`,
      severity: 'info',
      dataSource: 'demo',
    });
  }

  return { field, pumpLog: finalized };
}

function recordMoistureInState(
  state,
  field,
  moisturePercentage,
  sensorId,
  autoControl = true
) {
  const clamped = Math.max(
    0,
    Math.min(100, Number(Number(moisturePercentage).toFixed(1)))
  );
  const status = classifyMoistureStatus(
    clamped,
    field.minMoistureThreshold,
    field.maxMoistureThreshold
  );
  const nowIso = new Date().toISOString();

  const reading = {
    id: state.nextIds.reading++,
    userId: state.user.id,
    farmId: field.farmId,
    fieldId: field.id,
    sensorId: sensorId || `SM-DEMO-0${field.id}`,
    moisturePercentage: clamped,
    status,
    dataSource: 'demo',
    timestamp: nowIso,
  };

  state.moistureReadings.push(reading);
  field.currentMoisture = clamped;

  const smSensor = state.sensors.find(
    (s) => s.fieldId === field.id && s.deviceType === 'soil_moisture'
  );
  if (smSensor) smSensor.lastCommunicationAt = nowIso;

  if (status === 'Dry') {
    addNotification(state, {
      farmId: field.farmId,
      fieldId: field.id,
      type: 'low_moisture',
      title: `Low Soil Moisture – ${field.name}`,
      message: `Simulated moisture dropped to ${clamped}% (below ${field.minMoistureThreshold}% threshold).`,
      severity: 'warning',
      dataSource: 'demo',
    });
  }

  if (autoControl && field.irrigationMode === 'automatic') {
    if (clamped < field.minMoistureThreshold && field.pumpStatus === 'OFF') {
      startPumpInState(state, field, 'automatic');
    } else if (
      clamped >= field.maxMoistureThreshold &&
      field.pumpStatus === 'ON'
    ) {
      stopPumpInState(state, field, 'target_moisture_reached');
    }
  }

  return reading;
}

function recordIntrusionInState(
  state,
  field,
  sensorType = 'PIR',
  activateAlarm = true
) {
  const now = new Date();
  const zone = field.zoneName || field.name;
  const matchingSensor =
    state.sensors.find(
      (s) =>
        s.fieldId === field.id &&
        (sensorType === 'PIR'
          ? s.deviceType === 'pir'
          : s.deviceType === 'ir_laser')
    ) || state.sensors.find((s) => s.fieldId === field.id);

  if (matchingSensor) {
    matchingSensor.lastCommunicationAt = now.toISOString();
  }

  const event = {
    id: state.nextIds.detection++,
    userId: state.user.id,
    farmId: field.farmId,
    fieldId: field.id,
    eventId: generateEventId(now),
    sensorId: matchingSensor?.deviceId || `${sensorType.toUpperCase()}-DEMO-01`,
    sensorType: ['PIR', 'IR', 'Laser'].includes(sensorType)
      ? sensorType
      : 'PIR',
    farmZone: zone,
    detectionStatus: 'Detected',
    alarmStatus: activateAlarm ? 'ON' : 'OFF',
    notificationDeliveryStatus: 'Delivered',
    acknowledged: false,
    acknowledgedAt: null,
    notes: `${sensorType} simulated perimeter event in ${zone}. Hardware detects motion/beam break only; animal species cannot be identified.`,
    dataSource: 'demo',
    detectedAt: now.toISOString(),
  };

  state.animalDetections.unshift(event);

  if (activateAlarm) {
    field.alarmStatus = 'ON';
  }

  addNotification(state, {
    farmId: field.farmId,
    fieldId: field.id,
    type: 'animal_intrusion',
    title: `Animal Intrusion Detected – ${zone}`,
    message: `Simulated ${event.sensorType} sensor (${event.sensorId}) triggered in ${zone}.`,
    severity: 'critical',
    dataSource: 'demo',
  });

  if (activateAlarm) {
    addNotification(state, {
      farmId: field.farmId,
      fieldId: field.id,
      type: 'alarm_activated',
      title: `Deterrent Alarm Activated – ${zone}`,
      message: `Simulated deterrent alarm turned ON for ${zone} (${event.eventId}).`,
      severity: 'warning',
      dataSource: 'demo',
    });
  }

  return event;
}

function filterByDateRange(items, dateField, startDate, endDate) {
  let result = items;
  if (startDate) {
    const startMs = new Date(startDate).getTime();
    if (Number.isNaN(startMs)) {
      throw createHttpError('Invalid startDate format.', 400);
    }
    result = result.filter((item) => new Date(item[dateField]).getTime() >= startMs);
  }
  if (endDate) {
    const end = new Date(endDate);
    if (Number.isNaN(end.getTime())) {
      throw createHttpError('Invalid endDate format.', 400);
    }
    if (String(endDate).length <= 10) {
      end.setHours(23, 59, 59, 999);
    }
    const endMs = end.getTime();
    result = result.filter((item) => new Date(item[dateField]).getTime() <= endMs);
  }
  return result;
}

export function runFrontendSimulatorTick() {
  if (isDemoSignedOut()) return;
  const state = loadDemoState();
  if (!state.user?.demoModeEnabled || state.fields.length === 0) return;

  for (const field of state.fields) {
    const smSensor = state.sensors.find(
      (s) =>
        s.fieldId === field.id &&
        s.deviceType === 'soil_moisture' &&
        s.status === 'online'
    );
    if (!smSensor) continue;

    const delta =
      field.pumpStatus === 'ON'
        ? 3.4 + Math.random() * 2.6
        : -(0.5 + Math.random() * 1.1);
    const nextMoisture = Math.max(
      12,
      Math.min(92, (field.currentMoisture ?? 34) + delta)
    );
    recordMoistureInState(state, field, nextMoisture, smSensor.deviceId, true);
  }

  // Occasional simulated perimeter detection (~8% chance per tick)
  if (Math.random() < 0.08 && state.fields.length > 0) {
    const field =
      state.fields[Math.floor(Math.random() * state.fields.length)];
    const types = ['PIR', 'IR', 'Laser'];
    const type = types[Math.floor(Math.random() * types.length)];
    recordIntrusionInState(state, field, type, true);
  }

  saveDemoState(state);
  emitDemoStateChange();
}

export function getInitialDemoSessionUser() {
  if (isDemoSignedOut()) return null;
  const state = loadDemoState();
  localStorage.setItem('smartfarm_token', 'demo-frontend-token');
  localStorage.setItem('smartfarm_user', JSON.stringify(state.user));
  return state.user;
}

export async function handleDemoRequest(config) {
  const method = (config.method || 'get').toUpperCase();
  const rawUrl = (config.url || '').split('?')[0];
  const path = rawUrl.replace(/^\/api/, '') || '/';

  // Parse query params from both URL query string and config.params
  const queryObj = {};
  const qIdx = (config.url || '').indexOf('?');
  if (qIdx !== -1) {
    const sp = new URLSearchParams(config.url.slice(qIdx + 1));
    for (const [k, v] of sp.entries()) queryObj[k] = v;
  }
  if (config.params) {
    for (const [k, v] of Object.entries(config.params)) {
      if (v !== undefined && v !== null && v !== '') queryObj[k] = String(v);
    }
  }

  const body =
    typeof config.data === 'string'
      ? JSON.parse(config.data || '{}')
      : config.data || {};

  const state = loadDemoState();
  const { farmMap, fieldMap } = attachRelations(state);
  const now = new Date();

  // AUTH ROUTES
  if (method === 'POST' && path === '/auth/login') {
    const email = (body.email || '').trim().toLowerCase();
    if (!email || !body.password) {
      throw createHttpError('Email and password are required.', 400);
    }
    setDemoSignedOut(false);
    localStorage.setItem('smartfarm_token', 'demo-frontend-token');
    localStorage.setItem('smartfarm_user', JSON.stringify(state.user));
    return {
      success: true,
      message: 'Signed in to Farm Automate System Demo Mode.',
      token: 'demo-frontend-token',
      user: state.user,
    };
  }

  if (method === 'POST' && path === '/auth/register') {
    if (!body.name || !body.email) {
      throw createHttpError('Name and email are required.', 400);
    }
    const fresh = body.loadDemoData === false ? loadDemoState() : resetDemoState();
    fresh.user = {
      ...fresh.user,
      name: body.name.trim(),
      email: body.email.trim().toLowerCase(),
      phone: body.phone || fresh.user.phone,
      location: { ...fresh.user.location, ...(body.location || {}) },
      demoModeEnabled:
        body.demoModeEnabled !== undefined ? Boolean(body.demoModeEnabled) : true,
    };
    saveDemoState(fresh);
    setDemoSignedOut(false);
    localStorage.setItem('smartfarm_token', 'demo-frontend-token');
    localStorage.setItem('smartfarm_user', JSON.stringify(fresh.user));
    emitDemoStateChange();
    return {
      success: true,
      message: 'Demo farmer profile created locally.',
      token: 'demo-frontend-token',
      user: fresh.user,
    };
  }

  if (method === 'POST' && path === '/auth/logout') {
    setDemoSignedOut(true);
    return { success: true, message: 'Signed out.' };
  }

  if (method === 'GET' && path === '/auth/me') {
    if (isDemoSignedOut()) {
      throw createHttpError('Authentication required.', 401);
    }
    return { success: true, user: state.user };
  }

  if (method === 'PUT' && path === '/auth/profile') {
    const allowed = [
      'name',
      'phone',
      'location',
      'irrigationSettings',
      'notificationPreferences',
      'demoModeEnabled',
    ];
    for (const key of allowed) {
      if (body[key] !== undefined) {
        if (typeof body[key] === 'object' && body[key] !== null) {
          state.user[key] = { ...(state.user[key] || {}), ...body[key] };
        } else {
          state.user[key] = body[key];
        }
      }
    }
    state.weather = buildSimulatedWeather(state.user.location, state.fields, now);
    saveDemoState(state);
    localStorage.setItem('smartfarm_user', JSON.stringify(state.user));
    emitDemoStateChange();
    return {
      success: true,
      message: 'Settings saved to browser storage (Demo Mode).',
      user: state.user,
    };
  }

  if (method === 'PUT' && path === '/auth/password') {
    return {
      success: true,
      message: 'Password updated locally in Demo Mode.',
    };
  }

  // DASHBOARD
  if (method === 'GET' && path === '/dashboard') {
    const startOfToday = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      0,
      0,
      0,
      0
    ).getTime();
    const last24h = now.getTime() - 24 * 60 * 60 * 1000;

    const fieldsWithFarm = state.fields.map((f) => ({
      ...f,
      farm: farmMap.get(f.farmId) || null,
    }));

    const avgMoisture =
      fieldsWithFarm.length > 0
        ? Number(
          (
            fieldsWithFarm.reduce((s, f) => s + (f.currentMoisture ?? 0), 0) /
            fieldsWithFarm.length
          ).toFixed(1)
        )
        : 0;

    const anyPumpOn = fieldsWithFarm.some((f) => f.pumpStatus === 'ON');
    const anyAlarmOn = fieldsWithFarm.some((f) => f.alarmStatus === 'ON');
    const modes = [...new Set(fieldsWithFarm.map((f) => f.irrigationMode))];
    const irrigationMode =
      modes.length === 1 ? modes[0] : modes.length > 1 ? 'mixed' : 'automatic';

    const todayPumpLogs = state.pumpLogs.filter(
      (l) => new Date(l.startTime).getTime() >= startOfToday
    );
    const waterUsageTodayLiters = Number(
      todayPumpLogs
        .reduce((s, l) => s + (l.estimatedWaterLiters || 0), 0)
        .toFixed(1)
    );

    const recentPumpLogs = [...state.pumpLogs]
      .sort((a, b) => new Date(b.startTime) - new Date(a.startTime))
      .slice(0, 5)
      .map((l) => ({
        ...l,
        field: fieldMap.get(l.fieldId) || null,
      }));

    const lastIrrigationTime =
      fieldsWithFarm
        .map((f) => f.lastIrrigationAt)
        .filter(Boolean)
        .sort((a, b) => new Date(b) - new Date(a))[0] ||
      recentPumpLogs[0]?.startTime ||
      null;

    const todayDetections = state.animalDetections.filter(
      (d) => new Date(d.detectedAt).getTime() >= startOfToday
    ).length;
    const unackedDetections = state.animalDetections.filter(
      (d) => !d.acknowledged
    ).length;

    const hourlyReadings = state.moistureReadings
      .filter((r) => new Date(r.timestamp).getTime() >= last24h)
      .sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));

    const bucketMap = new Map();
    for (const r of hourlyReadings) {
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

    const weather =
      state.weather ||
      buildSimulatedWeather(state.user.location, state.fields, now);

    return {
      success: true,
      data: {
        demoModeEnabled: state.user.demoModeEnabled,
        overview: {
          currentMoisture: avgMoisture,
          pumpStatus: anyPumpOn ? 'ON' : 'OFF',
          irrigationMode,
          temperature: weather.current?.temperature ?? 29,
          humidity: weather.current?.humidity ?? 68,
          rainfallProbability: weather.current?.rainfallProbability ?? 25,
          waterUsageTodayLiters,
          animalIntrusionToday: todayDetections,
          unacknowledgedIntrusions: unackedDetections,
          securityStatus: anyAlarmOn ? 'Alarm Active' : 'Active',
          alarmStatus: anyAlarmOn ? 'ON' : 'OFF',
          lastIrrigationTime,
          unreadNotifications: state.notifications.filter((n) => !n.read).length,
          totalFarms: state.farms.length,
          totalFields: fieldsWithFarm.length,
          onlineSensors: state.sensors.filter((s) => s.status === 'online').length,
          totalSensors: state.sensors.length,
        },
        fields: fieldsWithFarm,
        moistureChart,
        recentActivity: [...state.notifications]
          .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
          .slice(0, 8),
        recentPumpLogs,
        weather,
      },
    };
  }

  // DEMO CONTROLS
  if (method === 'GET' && path === '/demo/status') {
    return {
      success: true,
      data: {
        userDemoModeEnabled: Boolean(state.user.demoModeEnabled),
        mode: 'frontend-only-demo',
      },
    };
  }

  if (method === 'POST' && path === '/demo/reset') {
    const fresh = resetDemoState();
    localStorage.setItem('smartfarm_user', JSON.stringify(fresh.user));
    emitDemoStateChange();
    return {
      success: true,
      message:
        'Demo dataset restored to original 14-day sample farms, fields, sensors, and telemetry.',
      data: { reset: true, fields: fresh.fields.length },
    };
  }

  if (method === 'POST' && (path === '/demo/generate' || path === '/farms/sample-setup')) {
    if (state.fields.length === 0) {
      const fresh = resetDemoState();
      emitDemoStateChange();
      return {
        success: true,
        message: 'Sample 2 farms, 4 fields, sensors, and 14-day history loaded.',
        data: { fullSeed: true, fields: fresh.fields.length },
      };
    }

    let readingsAdded = 0;
    for (const field of state.fields) {
      const nextVal = Math.max(
        14,
        Math.min(88, (field.currentMoisture ?? 34) + (Math.random() * 18 - 8))
      );
      recordMoistureInState(state, field, nextVal, null, true);
      readingsAdded += 1;
    }
    const targetField =
      state.fields[Math.floor(Math.random() * state.fields.length)];
    const types = ['PIR', 'IR', 'Laser'];
    recordIntrusionInState(
      state,
      targetField,
      types[Math.floor(Math.random() * types.length)],
      true
    );

    saveDemoState(state);
    emitDemoStateChange();
    return {
      success: true,
      message: `Generated ${readingsAdded} simulated moisture readings and 1 perimeter intrusion event.`,
      data: { fullSeed: false, readingsAdded, detectionsAdded: 1 },
    };
  }

  // FARMS & FIELDS
  if (method === 'GET' && path === '/farms') {
    return {
      success: true,
      farms: state.farms,
      fields: state.fields.map((f) => ({
        ...f,
        farm: farmMap.get(f.farmId) || null,
      })),
    };
  }

  if (method === 'POST' && path === '/farms') {
    const farm = {
      id: state.nextIds.farm++,
      userId: state.user.id,
      name: body.name,
      location: body.location,
      landArea: Number(body.landArea),
      areaUnit: body.areaUnit || 'acres',
      description: body.description || '',
      createdAt: now.toISOString(),
    };
    state.farms.unshift(farm);
    saveDemoState(state);
    return { success: true, message: 'Demo farm created.', data: farm };
  }

  const farmIdMatch = path.match(/^\/farms\/(\d+)$/);
  if (farmIdMatch) {
    const id = Number(farmIdMatch[1]);
    const idx = state.farms.findIndex((f) => f.id === id);
    if (idx === -1) throw createHttpError('Farm not found.', 404);

    if (method === 'PUT') {
      state.farms[idx] = {
        ...state.farms[idx],
        ...(body.name !== undefined ? { name: body.name } : {}),
        ...(body.location !== undefined ? { location: body.location } : {}),
        ...(body.landArea !== undefined
          ? { landArea: Number(body.landArea) }
          : {}),
        ...(body.areaUnit !== undefined ? { areaUnit: body.areaUnit } : {}),
        ...(body.description !== undefined
          ? { description: body.description }
          : {}),
      };
      saveDemoState(state);
      return {
        success: true,
        message: 'Demo farm updated.',
        data: state.farms[idx],
      };
    }

    if (method === 'DELETE') {
      const removedFieldIds = new Set(
        state.fields.filter((fl) => fl.farmId === id).map((fl) => fl.id)
      );
      state.farms.splice(idx, 1);
      state.fields = state.fields.filter((fl) => fl.farmId !== id);
      state.sensors = state.sensors.filter((s) => s.farmId !== id);
      state.moistureReadings = state.moistureReadings.filter(
        (r) => !removedFieldIds.has(r.fieldId)
      );
      saveDemoState(state);
      return {
        success: true,
        message: 'Farm and its associated fields removed.',
      };
    }
  }

  if (method === 'POST' && path === '/farms/fields') {
    const parentFarmId = Number(body.farmId);
    if (!farmMap.has(parentFarmId)) {
      throw createHttpError('Parent farm not found.', 404);
    }
    const minT =
      body.minMoistureThreshold !== undefined
        ? Number(body.minMoistureThreshold)
        : 30;
    const maxT =
      body.maxMoistureThreshold !== undefined
        ? Number(body.maxMoistureThreshold)
        : 70;
    if (minT >= maxT) {
      throw createHttpError(
        'Minimum moisture threshold must be less than maximum threshold.',
        400
      );
    }

    const field = {
      id: state.nextIds.field++,
      userId: state.user.id,
      farmId: parentFarmId,
      name: body.name,
      zoneName: body.zoneName || body.name,
      cropName: body.cropName,
      soilType: body.soilType || 'Loamy',
      plantingDate: body.plantingDate
        ? new Date(body.plantingDate).toISOString()
        : now.toISOString(),
      area: body.area ? Number(body.area) : 1,
      minMoistureThreshold: minT,
      maxMoistureThreshold: maxT,
      irrigationMode: body.irrigationMode || 'automatic',
      pumpStatus: 'OFF',
      alarmStatus: 'OFF',
      currentMoisture: 45,
      pumpFlowRateLpm: body.pumpFlowRateLpm ? Number(body.pumpFlowRateLpm) : 45,
      lastIrrigationAt: null,
    };
    state.fields.push(field);

    // Also add a simulated soil moisture sensor for the new field
    state.sensors.push({
      id: state.nextIds.sensor++,
      userId: state.user.id,
      farmId: parentFarmId,
      fieldId: field.id,
      deviceId: `SM-DEMO-0${field.id}`,
      name: `${field.name} Moisture Sensor`,
      deviceType: 'soil_moisture',
      zone: field.zoneName,
      status: 'online',
      dataSource: 'demo',
      apiKeyPrefix: `sf_dev_f${field.id}`,
      lastCommunicationAt: now.toISOString(),
    });

    recordMoistureInState(state, field, 45, `SM-DEMO-0${field.id}`, false);
    saveDemoState(state);
    return {
      success: true,
      message: 'Field and simulated moisture sensor created.',
      data: field,
    };
  }

  const fieldIdMatch = path.match(/^\/farms\/fields\/(\d+)$/);
  if (fieldIdMatch) {
    const id = Number(fieldIdMatch[1]);
    const idx = state.fields.findIndex((f) => f.id === id);
    if (idx === -1) throw createHttpError('Field not found.', 404);

    if (method === 'PUT') {
      const next = { ...state.fields[idx] };
      const keys = [
        'name',
        'zoneName',
        'cropName',
        'soilType',
        'plantingDate',
        'area',
        'minMoistureThreshold',
        'maxMoistureThreshold',
        'irrigationMode',
        'pumpFlowRateLpm',
      ];
      for (const k of keys) {
        if (body[k] !== undefined) {
          next[k] = [
            'area',
            'minMoistureThreshold',
            'maxMoistureThreshold',
            'pumpFlowRateLpm',
          ].includes(k)
            ? Number(body[k])
            : body[k];
        }
      }
      if (next.minMoistureThreshold >= next.maxMoistureThreshold) {
        throw createHttpError(
          'Minimum moisture threshold must be less than maximum threshold.',
          400
        );
      }
      state.fields[idx] = next;
      saveDemoState(state);
      return { success: true, message: 'Field updated.', data: next };
    }

    if (method === 'DELETE') {
      state.fields.splice(idx, 1);
      state.sensors = state.sensors.filter((s) => s.fieldId !== id);
      state.moistureReadings = state.moistureReadings.filter(
        (r) => r.fieldId !== id
      );
      saveDemoState(state);
      return { success: true, message: 'Field deleted.' };
    }
  }

  // SOIL MOISTURE
  if (method === 'GET' && path === '/moisture') {
    let list = [...state.moistureReadings];
    if (queryObj.fieldId) {
      const fid = Number(queryObj.fieldId);
      list = list.filter((r) => r.fieldId === fid);
    }
    if (queryObj.farmId) {
      const farmId = Number(queryObj.farmId);
      list = list.filter((r) => r.farmId === farmId);
    }
    if (queryObj.status) {
      list = list.filter((r) => r.status === queryObj.status);
    }
    if (queryObj.dataSource) {
      list = list.filter((r) => r.dataSource === queryObj.dataSource);
    }
    list = filterByDateRange(
      list,
      'timestamp',
      queryObj.startDate,
      queryObj.endDate
    );

    const sortDir = queryObj.sort === 'asc' ? 1 : -1;
    list.sort(
      (a, b) => sortDir * (new Date(a.timestamp) - new Date(b.timestamp))
    );

    const stats =
      list.length > 0
        ? {
          min: Number(
            Math.min(...list.map((r) => r.moisturePercentage)).toFixed(1)
          ),
          max: Number(
            Math.max(...list.map((r) => r.moisturePercentage)).toFixed(1)
          ),
          avg: Number(
            (
              list.reduce((s, r) => s + r.moisturePercentage, 0) / list.length
            ).toFixed(1)
          ),
        }
        : { min: 0, max: 0, avg: 0 };

    const page = Math.max(1, Number(queryObj.page) || 1);
    const limit = Math.min(500, Math.max(1, Number(queryObj.limit) || 25));
    const paged = list
      .slice((page - 1) * limit, page * limit)
      .map((r) => ({
        ...r,
        field: fieldMap.get(r.fieldId) || null,
        farm: farmMap.get(r.farmId) || null,
      }));

    const fieldComparison = state.fields.map((f) => {
      const fReadings = state.moistureReadings.filter((r) => r.fieldId === f.id);
      const latest = fReadings[fReadings.length - 1];
      const avg =
        fReadings.length > 0
          ? fReadings.reduce((s, r) => s + r.moisturePercentage, 0) /
          fReadings.length
          : f.currentMoisture;
      const min =
        fReadings.length > 0
          ? Math.min(...fReadings.map((r) => r.moisturePercentage))
          : f.currentMoisture;
      const max =
        fReadings.length > 0
          ? Math.max(...fReadings.map((r) => r.moisturePercentage))
          : f.currentMoisture;

      return {
        fieldId: f.id,
        fieldName: f.name,
        farmName: farmMap.get(f.farmId)?.name || '',
        cropName: f.cropName,
        soilType: f.soilType,
        currentMoisture: Number((f.currentMoisture ?? 0).toFixed(1)),
        status: classifyMoistureStatus(
          f.currentMoisture,
          f.minMoistureThreshold,
          f.maxMoistureThreshold
        ),
        minThreshold: f.minMoistureThreshold,
        maxThreshold: f.maxMoistureThreshold,
        avgMoisture: Number(avg.toFixed(1)),
        minMoisture: Number(min.toFixed(1)),
        maxMoisture: Number(max.toFixed(1)),
        readingCount: fReadings.length,
        lastUpdatedAt: latest?.timestamp || now.toISOString(),
      };
    });

    const overallCurrentMoisture =
      fieldComparison.length > 0
        ? Number(
          (
            fieldComparison.reduce((s, f) => s + f.currentMoisture, 0) /
            fieldComparison.length
          ).toFixed(1)
        )
        : 0;

    const latestTs =
      state.moistureReadings.length > 0
        ? state.moistureReadings.reduce((latest, r) =>
          new Date(r.timestamp) > new Date(latest) ? r.timestamp : latest,
          state.moistureReadings[0].timestamp
        )
        : null;

    return {
      success: true,
      data: paged,
      stats,
      currentMoisture: overallCurrentMoisture,
      lastUpdatedAt: latestTs,
      fieldComparison,
      pagination: {
        total: list.length,
        page,
        limit,
        totalPages: Math.ceil(list.length / limit) || 1,
      },
    };
  }

  if (method === 'GET' && path === '/moisture/charts') {
    const period = queryObj.period || 'daily';
    let defaultStart = now.getTime() - 14 * 24 * 60 * 60 * 1000;
    if (period === 'hourly') defaultStart = now.getTime() - 24 * 60 * 60 * 1000;
    else if (period === 'weekly')
      defaultStart = now.getTime() - 56 * 24 * 60 * 60 * 1000;
    else if (period === 'monthly')
      defaultStart = now.getTime() - 365 * 24 * 60 * 60 * 1000;

    let list = [...state.moistureReadings];
    if (queryObj.fieldId) {
      const fid = Number(queryObj.fieldId);
      list = list.filter((r) => r.fieldId === fid);
    }
    if (queryObj.dataSource) {
      list = list.filter((r) => r.dataSource === queryObj.dataSource);
    }
    if (queryObj.startDate || queryObj.endDate) {
      list = filterByDateRange(
        list,
        'timestamp',
        queryObj.startDate,
        queryObj.endDate
      );
    } else {
      list = list.filter((r) => new Date(r.timestamp).getTime() >= defaultStart);
    }

    list.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));

    const buckets = new Map();
    for (const r of list) {
      const label = getPeriodBucketKey(r.timestamp, period);
      const val = Number(r.moisturePercentage);
      if (!buckets.has(label)) {
        buckets.set(label, { label, sum: 0, min: val, max: val, count: 0 });
      }
      const b = buckets.get(label);
      b.sum += val;
      if (val < b.min) b.min = val;
      if (val > b.max) b.max = val;
      b.count += 1;
    }

    const series = Array.from(buckets.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, b]) => ({
        label: b.label,
        avg: Number((b.sum / b.count).toFixed(1)),
        min: Number(b.min.toFixed(1)),
        max: Number(b.max.toFixed(1)),
        count: b.count,
      }));

    return { success: true, period, data: series };
  }

  if (method === 'POST' && path === '/moisture/sample') {
    const field = body.fieldId
      ? fieldMap.get(Number(body.fieldId))
      : state.fields[0];
    if (!field) throw createHttpError('No field found. Create a field first.', 404);

    const val =
      body.moisturePercentage !== undefined
        ? Number(body.moisturePercentage)
        : Number((22 + Math.random() * 58).toFixed(1));
    if (Number.isNaN(val) || val < 0 || val > 100) {
      throw createHttpError('moisturePercentage must be between 0 and 100.', 400);
    }
    const reading = recordMoistureInState(state, field, val, null, true);
    saveDemoState(state);
    emitDemoStateChange();
    return {
      success: true,
      message: `Simulated moisture reading (${reading.moisturePercentage}%) recorded for ${field.name}.`,
      data: reading,
    };
  }

  // IRRIGATION
  if (method === 'GET' && path === '/irrigation') {
    const startOfDay = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      0,
      0,
      0,
      0
    ).getTime();
    const startOfWeek = now.getTime() - 7 * 24 * 60 * 60 * 1000;
    const startOfMonth = now.getTime() - 30 * 24 * 60 * 60 * 1000;

    let logs = [...state.pumpLogs];
    if (queryObj.fieldId) {
      const fid = Number(queryObj.fieldId);
      logs = logs.filter((l) => l.fieldId === fid);
    }
    logs.sort((a, b) => new Date(b.startTime) - new Date(a.startTime));

    const summarize = (sinceMs) => {
      const subset = state.pumpLogs.filter(
        (l) => new Date(l.startTime).getTime() >= sinceMs
      );
      const totalSec = subset.reduce((s, l) => s + (l.durationSeconds || 0), 0);
      const totalWater = subset.reduce(
        (s, l) => s + (l.estimatedWaterLiters || 0),
        0
      );
      return {
        cycles: subset.length,
        runningMinutes: Number((totalSec / 60).toFixed(1)),
        runningHours: Number((totalSec / 3600).toFixed(2)),
        waterLiters: Number(totalWater.toFixed(1)),
      };
    };

    const page = Math.max(1, Number(queryObj.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(queryObj.limit) || 12));
    const pagedLogs = logs
      .slice((page - 1) * limit, page * limit)
      .map((l) => ({
        ...l,
        field: fieldMap.get(l.fieldId) || null,
        farm: farmMap.get(l.farmId) || null,
      }));

    return {
      success: true,
      fields: state.fields.map((f) => ({
        ...f,
        farm: farmMap.get(f.farmId) || null,
      })),
      summary: {
        daily: summarize(startOfDay),
        weekly: summarize(startOfWeek),
        monthly: summarize(startOfMonth),
      },
      logs: pagedLogs,
      pagination: {
        total: logs.length,
        page,
        limit,
        totalPages: Math.ceil(logs.length / limit) || 1,
      },
    };
  }

  if (method === 'POST' && path === '/irrigation/pump') {
    const field = fieldMap.get(Number(body.fieldId));
    if (!field) throw createHttpError('Field not found.', 404);
    if (!['ON', 'OFF'].includes(body.action)) {
      throw createHttpError('Action must be ON or OFF.', 400);
    }
    if (body.action === 'ON' && body.confirmed !== true) {
      throw createHttpError(
        'Safety confirmation is required before manually activating the pump.',
        400
      );
    }

    const result =
      body.action === 'ON'
        ? startPumpInState(state, field, 'manual')
        : stopPumpInState(state, field, 'manual_stop');
    saveDemoState(state);
    emitDemoStateChange();

    return {
      success: true,
      message: `Simulated pump turned ${body.action} for ${field.name}.`,
      data: result,
    };
  }

  const irrFieldMatch = path.match(/^\/irrigation\/fields\/(\d+)$/);
  if (method === 'PUT' && irrFieldMatch) {
    const id = Number(irrFieldMatch[1]);
    const field = fieldMap.get(id);
    if (!field) throw createHttpError('Field not found.', 404);

    const nextMin =
      body.minMoistureThreshold !== undefined
        ? Number(body.minMoistureThreshold)
        : field.minMoistureThreshold;
    const nextMax =
      body.maxMoistureThreshold !== undefined
        ? Number(body.maxMoistureThreshold)
        : field.maxMoistureThreshold;
    if (nextMin >= nextMax) {
      throw createHttpError(
        'Minimum moisture threshold must be lower than maximum threshold.',
        400
      );
    }
    if (body.irrigationMode && ['automatic', 'manual'].includes(body.irrigationMode)) {
      field.irrigationMode = body.irrigationMode;
    }
    field.minMoistureThreshold = nextMin;
    field.maxMoistureThreshold = nextMax;
    if (body.pumpFlowRateLpm !== undefined) {
      field.pumpFlowRateLpm = Number(body.pumpFlowRateLpm);
    }
    saveDemoState(state);
    return {
      success: true,
      message: `Irrigation thresholds updated for ${field.name}.`,
      data: field,
    };
  }

  // ANIMAL INTRUSION DETECTION
  if (method === 'GET' && path === '/intrusions') {
    let list = [...state.animalDetections];
    if (queryObj.farmZone) {
      list = list.filter((d) => d.farmZone === queryObj.farmZone);
    }
    if (queryObj.sensorType) {
      list = list.filter((d) => d.sensorType === queryObj.sensorType);
    }
    list = filterByDateRange(
      list,
      'detectedAt',
      queryObj.startDate,
      queryObj.endDate
    );
    list.sort((a, b) => new Date(b.detectedAt) - new Date(a.detectedAt));

    const startOfDay = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      0,
      0,
      0,
      0
    ).getTime();
    const startOfWeek = now.getTime() - 7 * 24 * 60 * 60 * 1000;
    const startOfMonth = now.getTime() - 30 * 24 * 60 * 60 * 1000;

    const zoneMap = new Map();
    const trendMap = new Map();
    for (const d of state.animalDetections) {
      if (!zoneMap.has(d.farmZone)) {
        zoneMap.set(d.farmZone, {
          zone: d.farmZone,
          count: 0,
          lastDetectedAt: d.detectedAt,
        });
      }
      const z = zoneMap.get(d.farmZone);
      z.count += 1;
      if (new Date(d.detectedAt) > new Date(z.lastDetectedAt)) {
        z.lastDetectedAt = d.detectedAt;
      }

      if (new Date(d.detectedAt).getTime() >= startOfMonth) {
        const label = getPeriodBucketKey(d.detectedAt, 'daily');
        trendMap.set(label, (trendMap.get(label) || 0) + 1);
      }
    }

    const zoneBreakdown = Array.from(zoneMap.values()).sort(
      (a, b) => b.count - a.count
    );
    const mostActiveZone = zoneBreakdown[0] || { zone: 'None', count: 0 };

    const page = Math.max(1, Number(queryObj.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(queryObj.limit) || 12));

    return {
      success: true,
      data: list.slice((page - 1) * limit, page * limit),
      stats: {
        totalDetections: state.animalDetections.length,
        dailyCount: state.animalDetections.filter(
          (d) => new Date(d.detectedAt).getTime() >= startOfDay
        ).length,
        weeklyCount: state.animalDetections.filter(
          (d) => new Date(d.detectedAt).getTime() >= startOfWeek
        ).length,
        monthlyCount: state.animalDetections.filter(
          (d) => new Date(d.detectedAt).getTime() >= startOfMonth
        ).length,
        unacknowledgedCount: state.animalDetections.filter(
          (d) => !d.acknowledged
        ).length,
        mostActiveZone,
        zoneBreakdown,
        dailyTrend: Array.from(trendMap.entries())
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([label, detections]) => ({ label, detections })),
      },
      zones: state.fields.map((f) => ({
        ...f,
        farm: farmMap.get(f.farmId) || null,
      })),
      alarmHistory: state.animalDetections
        .filter((d) => d.alarmStatus === 'ON')
        .sort((a, b) => new Date(b.detectedAt) - new Date(a.detectedAt))
        .slice(0, 10),
      pagination: {
        total: list.length,
        page,
        limit,
        totalPages: Math.ceil(list.length / limit) || 1,
      },
    };
  }

  if (method === 'POST' && path === '/intrusions/sample') {
    const field = body.fieldId
      ? fieldMap.get(Number(body.fieldId))
      : state.fields[0];
    if (!field) throw createHttpError('No field found.', 404);
    const det = recordIntrusionInState(
      state,
      field,
      body.sensorType || 'PIR',
      body.activateAlarm !== false
    );
    saveDemoState(state);
    emitDemoStateChange();
    return {
      success: true,
      message: `Simulated ${det.sensorType} intrusion event (${det.eventId}) logged and alarm activated.`,
      data: det,
    };
  }

  const ackDetMatch = path.match(/^\/intrusions\/(\d+)\/acknowledge$/);
  if (method === 'PUT' && ackDetMatch) {
    const id = Number(ackDetMatch[1]);
    const det = state.animalDetections.find((d) => d.id === id);
    if (!det) throw createHttpError('Detection event not found.', 404);

    det.acknowledged = true;
    det.acknowledgedAt = now.toISOString();
    det.detectionStatus = 'Acknowledged';
    det.alarmStatus = 'OFF';

    const remaining = state.animalDetections.filter(
      (d) => d.fieldId === det.fieldId && !d.acknowledged && d.alarmStatus === 'ON'
    );
    if (remaining.length === 0) {
      const f = fieldMap.get(det.fieldId);
      if (f) f.alarmStatus = 'OFF';
    }

    saveDemoState(state);
    return {
      success: true,
      message: `Detection event ${det.eventId} acknowledged.`,
      data: det,
    };
  }

  const zoneAlarmMatch = path.match(/^\/intrusions\/zones\/(\d+)\/alarm$/);
  if (method === 'PUT' && zoneAlarmMatch) {
    const fid = Number(zoneAlarmMatch[1]);
    const field = fieldMap.get(fid);
    if (!field) throw createHttpError('Zone/field not found.', 404);
    field.alarmStatus = body.alarmStatus === 'ON' ? 'ON' : 'OFF';

    addNotification(state, {
      farmId: field.farmId,
      fieldId: field.id,
      type: 'alarm_activated',
      title: `Zone Alarm Turned ${field.alarmStatus} – ${field.zoneName}`,
      message: `Simulated deterrent alarm manually switched ${field.alarmStatus} for ${field.zoneName}.`,
      severity: field.alarmStatus === 'ON' ? 'warning' : 'info',
      dataSource: 'demo',
    });

    saveDemoState(state);
    emitDemoStateChange();
    return {
      success: true,
      message: `Alarm for ${field.zoneName} turned ${field.alarmStatus}.`,
      data: field,
    };
  }

  // WEATHER
  if (method === 'GET' && path === '/weather') {
    const refreshed =
      queryObj.refresh === 'true'
        ? buildSimulatedWeather(state.user.location, state.fields, now)
        : state.weather ||
        buildSimulatedWeather(state.user.location, state.fields, now);
    state.weather = refreshed;
    saveDemoState(state);
    return {
      success: true,
      data: refreshed,
      history: state.weatherHistory || [],
    };
  }

  if (method === 'PUT' && path === '/weather/location') {
    state.user.location = {
      ...state.user.location,
      city: body.city || state.user.location.city,
      country: body.country || state.user.location.country,
    };
    state.weather = buildSimulatedWeather(state.user.location, state.fields, now);
    saveDemoState(state);
    localStorage.setItem('smartfarm_user', JSON.stringify(state.user));
    return {
      success: true,
      message: `Demo weather location updated to ${state.weather.locationName}.`,
      data: state.weather,
      location: state.user.location,
    };
  }

  // NOTIFICATIONS
  if (method === 'GET' && path === '/notifications') {
    let list = [...state.notifications];
    if (queryObj.type) list = list.filter((n) => n.type === queryObj.type);
    if (queryObj.severity) {
      list = list.filter((n) => n.severity === queryObj.severity);
    }
    if (queryObj.read === 'true') list = list.filter((n) => n.read);
    if (queryObj.read === 'false') list = list.filter((n) => !n.read);

    list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    const page = Math.max(1, Number(queryObj.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(queryObj.limit) || 15));

    return {
      success: true,
      data: list.slice((page - 1) * limit, page * limit),
      unreadCount: state.notifications.filter((n) => !n.read).length,
      pagination: {
        total: list.length,
        page,
        limit,
        totalPages: Math.ceil(list.length / limit) || 1,
      },
    };
  }

  if (method === 'PUT' && path === '/notifications/read-all') {
    state.notifications.forEach((n) => {
      n.read = true;
    });
    saveDemoState(state);
    emitDemoStateChange();
    return { success: true, message: 'All notifications marked as read.' };
  }

  const notifReadMatch = path.match(/^\/notifications\/(\d+)\/read$/);
  if (method === 'PUT' && notifReadMatch) {
    const id = Number(notifReadMatch[1]);
    const notif = state.notifications.find((n) => n.id === id);
    if (!notif) throw createHttpError('Notification not found.', 404);
    notif.read = true;
    saveDemoState(state);
    emitDemoStateChange();
    return { success: true, data: notif };
  }

  const notifAckMatch = path.match(/^\/notifications\/(\d+)\/acknowledge$/);
  if (method === 'PUT' && notifAckMatch) {
    const id = Number(notifAckMatch[1]);
    const notif = state.notifications.find((n) => n.id === id);
    if (!notif) throw createHttpError('Notification not found.', 404);
    notif.read = true;
    notif.acknowledged = true;
    notif.acknowledgedAt = now.toISOString();
    saveDemoState(state);
    emitDemoStateChange();
    return { success: true, message: 'Notification acknowledged.', data: notif };
  }

  // ANALYTICS
  if (method === 'GET' && path === '/analytics') {
    const period = queryObj.period || 'daily';
    const startMs =
      period === 'weekly'
        ? now.getTime() - 84 * 24 * 60 * 60 * 1000
        : period === 'monthly'
          ? now.getTime() - 365 * 24 * 60 * 60 * 1000
          : now.getTime() - 14 * 24 * 60 * 60 * 1000;

    const fid = queryObj.fieldId ? Number(queryObj.fieldId) : null;

    const readings = state.moistureReadings.filter(
      (r) =>
        new Date(r.timestamp).getTime() >= startMs &&
        (!fid || r.fieldId === fid)
    );
    const pumps = state.pumpLogs.filter(
      (p) =>
        new Date(p.startTime).getTime() >= startMs &&
        (!fid || p.fieldId === fid)
    );
    const detections = state.animalDetections.filter(
      (d) =>
        new Date(d.detectedAt).getTime() >= startMs &&
        (!fid || d.fieldId === fid)
    );

    const mBuckets = new Map();
    for (const r of readings) {
      const label = getPeriodBucketKey(r.timestamp, period);
      const val = Number(r.moisturePercentage);
      if (!mBuckets.has(label)) {
        mBuckets.set(label, { label, sum: 0, min: val, max: val, count: 0 });
      }
      const b = mBuckets.get(label);
      b.sum += val;
      if (val < b.min) b.min = val;
      if (val > b.max) b.max = val;
      b.count += 1;
    }

    const moistureSeries = Array.from(mBuckets.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, b]) => ({
        label: b.label,
        avg: Number((b.sum / b.count).toFixed(1)),
        min: Number(b.min.toFixed(1)),
        max: Number(b.max.toFixed(1)),
      }));

    const pBuckets = new Map();
    for (const p of pumps) {
      const label = getPeriodBucketKey(p.startTime, period);
      if (!pBuckets.has(label)) {
        pBuckets.set(label, { label, waterLiters: 0, seconds: 0, cycles: 0 });
      }
      const b = pBuckets.get(label);
      b.waterLiters += p.estimatedWaterLiters || 0;
      b.seconds += p.durationSeconds || 0;
      b.cycles += 1;
    }

    const pumpSeries = Array.from(pBuckets.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, b]) => ({
        label: b.label,
        waterLiters: Number(b.waterLiters.toFixed(1)),
        runningHours: Number((b.seconds / 3600).toFixed(2)),
        cycles: b.cycles,
      }));

    const iBuckets = new Map();
    for (const d of detections) {
      const label = getPeriodBucketKey(d.detectedAt, period);
      iBuckets.set(label, (iBuckets.get(label) || 0) + 1);
    }

    const intrusionSeries = Array.from(iBuckets.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([label, count]) => ({ label, detections: count }));

    const summary =
      readings.length > 0
        ? {
          minMoisture: Number(
            Math.min(...readings.map((r) => r.moisturePercentage)).toFixed(1)
          ),
          maxMoisture: Number(
            Math.max(...readings.map((r) => r.moisturePercentage)).toFixed(1)
          ),
          avgMoisture: Number(
            (
              readings.reduce((s, r) => s + r.moisturePercentage, 0) /
              readings.length
            ).toFixed(1)
          ),
          totalReadings: readings.length,
        }
        : { minMoisture: 0, maxMoisture: 0, avgMoisture: 0, totalReadings: 0 };

    return {
      success: true,
      period,
      summary: {
        ...summary,
        totalWaterLiters: Number(
          pumpSeries.reduce((s, p) => s + p.waterLiters, 0).toFixed(1)
        ),
        totalRunningHours: Number(
          pumpSeries.reduce((s, p) => s + p.runningHours, 0).toFixed(2)
        ),
        totalCycles: pumpSeries.reduce((s, p) => s + p.cycles, 0),
        totalIntrusions: intrusionSeries.reduce((s, i) => s + i.detections, 0),
      },
      charts: { moistureSeries, pumpSeries, intrusionSeries },
    };
  }

  // SENSORS & DEVICES
  if (method === 'GET' && path === '/sensors') {
    return {
      success: true,
      data: state.sensors.map((s) => ({
        ...s,
        farm: farmMap.get(s.farmId) || null,
        field: fieldMap.get(s.fieldId) || null,
      })),
    };
  }

  if (method === 'POST' && path === '/sensors') {
    const farmId = Number(body.farmId);
    const fieldId = Number(body.fieldId);
    const field = fieldMap.get(fieldId);
    if (!farmMap.has(farmId) || !field) {
      throw createHttpError('Valid farm and field are required.', 400);
    }
    const code = (body.deviceId || '').trim().toUpperCase();
    if (!code) throw createHttpError('Device ID is required.', 400);
    if (state.sensors.some((s) => s.deviceId === code)) {
      throw createHttpError(`Device ID ${code} already exists.`, 409);
    }
    const rawKey = `sf_dev_${Math.random().toString(36).slice(2, 14)}${Date.now().toString(36)}`;
    const sensor = {
      id: state.nextIds.sensor++,
      userId: state.user.id,
      farmId,
      fieldId,
      deviceId: code,
      name: body.name,
      deviceType: body.deviceType,
      zone: body.zone || field.zoneName || field.name,
      status: 'online',
      dataSource: body.dataSource || 'demo',
      apiKeyPrefix: rawKey.slice(0, 14),
      lastCommunicationAt: now.toISOString(),
    };
    state.sensors.unshift(sensor);
    saveDemoState(state);
    return {
      success: true,
      message: 'Simulated device registered in local Demo Mode.',
      data: sensor,
      deviceApiKey: rawKey,
    };
  }

  const sensorStatusMatch = path.match(/^\/sensors\/(\d+)\/status$/);
  if (method === 'PUT' && sensorStatusMatch) {
    const id = Number(sensorStatusMatch[1]);
    const sensor = state.sensors.find((s) => s.id === id);
    if (!sensor) throw createHttpError('Device not found.', 404);
    sensor.status = sensor.status === 'online' ? 'offline' : 'online';
    if (sensor.status === 'online') {
      sensor.lastCommunicationAt = now.toISOString();
    } else {
      addNotification(state, {
        farmId: sensor.farmId,
        fieldId: sensor.fieldId,
        type: 'sensor_disconnected',
        title: `Sensor Disconnected – ${sensor.deviceId}`,
        message: `${sensor.name} (${sensor.deviceId}) in ${sensor.zone} toggled offline.`,
        severity: 'warning',
        dataSource: 'demo',
      });
    }
    saveDemoState(state);
    emitDemoStateChange();
    return {
      success: true,
      message: `Device ${sensor.deviceId} is now ${sensor.status}.`,
      data: sensor,
    };
  }

  const sensorRotateMatch = path.match(/^\/sensors\/(\d+)\/rotate-key$/);
  if (method === 'POST' && sensorRotateMatch) {
    const id = Number(sensorRotateMatch[1]);
    const sensor = state.sensors.find((s) => s.id === id);
    if (!sensor) throw createHttpError('Device not found.', 404);
    const rawKey = `sf_dev_${Math.random().toString(36).slice(2, 14)}${Date.now().toString(36)}`;
    sensor.apiKeyPrefix = rawKey.slice(0, 14);
    saveDemoState(state);
    return {
      success: true,
      message: 'Simulated device API key rotated.',
      deviceApiKey: rawKey,
      apiKeyPrefix: sensor.apiKeyPrefix,
    };
  }

  const sensorDeleteMatch = path.match(/^\/sensors\/(\d+)$/);
  if (method === 'DELETE' && sensorDeleteMatch) {
    const id = Number(sensorDeleteMatch[1]);
    const idx = state.sensors.findIndex((s) => s.id === id);
    if (idx === -1) throw createHttpError('Device not found.', 404);
    const devCode = state.sensors[idx].deviceId;
    state.sensors.splice(idx, 1);
    saveDemoState(state);
    return { success: true, message: `Device ${devCode} deleted.` };
  }

  throw createHttpError(`Demo endpoint not implemented: ${method} ${path}`, 404);
}
