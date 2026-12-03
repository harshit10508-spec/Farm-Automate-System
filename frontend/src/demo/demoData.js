export function classifyMoistureStatus(moisture, minThreshold = 30, maxThreshold = 70) {
  if (moisture < minThreshold) return 'Dry';
  if (moisture > maxThreshold) return 'Wet';
  return 'Normal';
}

export function generateEventId(date = new Date()) {
  const datePart = date.toISOString().slice(0, 10).replace(/-/g, '');
  const randPart = Math.random().toString(16).slice(2, 8).toUpperCase().padEnd(6, '0');
  return `DET-${datePart}-${randPart}`;
}

export function getPeriodBucketKey(dateInput, period = 'daily') {
  const dt = new Date(dateInput);
  const year = dt.getFullYear();
  const month = String(dt.getMonth() + 1).padStart(2, '0');
  const day = String(dt.getDate()).padStart(2, '0');
  const hour = String(dt.getHours()).padStart(2, '0');

  if (period === 'hourly') {
    return `${year}-${month}-${day} ${hour}:00`;
  }
  if (period === 'monthly') {
    return `${year}-${month}`;
  }
  if (period === 'weekly') {
    const target = new Date(Date.UTC(dt.getFullYear(), dt.getMonth(), dt.getDate()));
    const dayNr = (target.getUTCDay() + 6) % 7;
    target.setUTCDate(target.getUTCDate() - dayNr + 3);
    const firstThursday = new Date(Date.UTC(target.getUTCFullYear(), 0, 4));
    const weekNo =
      1 +
      Math.round(
        ((target - firstThursday) / 86400000 -
          3 +
          ((firstThursday.getUTCDay() + 6) % 7)) /
          7
      );
    return `${target.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
  }
  return `${year}-${month}-${day}`;
}

function seededNoise(seed) {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export function buildSimulatedWeather(location, fields = [], refDate = new Date()) {
  const city = location?.city || 'Pune';
  const country = location?.country || 'IN';
  const locationName = `${city}, ${country}`;

  const avgMoisture =
    fields.length > 0
      ? fields.reduce((acc, f) => acc + (f.currentMoisture ?? 34), 0) / fields.length
      : 34;

  const current = {
    temperature: 29,
    feelsLike: 30.8,
    humidity: 68,
    windSpeed: 12.4,
    rainfallProbability: 25,
    condition: 'Partly Cloudy',
    description: 'Simulated local weather for faculty demo (DEMO WEATHER)',
    icon: '02d',
  };

  const dayPatterns = [
    { cond: 'Partly Cloudy', desc: 'Scattered clouds (simulated)', tMin: 21.4, tMax: 29.8, hum: 66, wind: 12.2, rain: 25 },
    { cond: 'Clear', desc: 'Sunny and warm (simulated)', tMin: 22.0, tMax: 31.5, hum: 58, wind: 10.5, rain: 10 },
    { cond: 'Clouds', desc: 'Cloudy afternoon (simulated)', tMin: 21.1, tMax: 28.4, hum: 72, wind: 14.0, rain: 40 },
    { cond: 'Light Rain', desc: 'Evening light showers (simulated)', tMin: 20.2, tMax: 26.8, hum: 81, wind: 15.6, rain: 72 },
    { cond: 'Partly Cloudy', desc: 'Mild breeze (simulated)', tMin: 20.8, tMax: 28.9, hum: 64, wind: 11.8, rain: 20 },
    { cond: 'Clear', desc: 'Clear sky (simulated)', tMin: 21.6, tMax: 31.0, hum: 56, wind: 9.8, rain: 10 },
    { cond: 'Clear', desc: 'Dry & bright (simulated)', tMin: 22.1, tMax: 32.2, hum: 53, wind: 10.9, rain: 15 },
  ];

  const forecast = dayPatterns.map((p, idx) => {
    const dt = new Date(refDate);
    dt.setDate(dt.getDate() + idx);
    return {
      date: dt.toISOString().slice(0, 10),
      tempMin: p.tMin,
      tempMax: p.tMax,
      humidity: p.hum,
      windSpeed: p.wind,
      rainfallProbability: p.rain,
      condition: p.cond,
      description: p.desc,
      icon: '02d',
    };
  });

  let irrigationSuggestion =
    'Moderate temperature (29°C) with 68% humidity and low immediate rainfall chance (25%). Automatic moisture thresholds are actively monitoring dry plots.';
  if (avgMoisture < 35) {
    irrigationSuggestion =
      'Average soil moisture is currently low (around 34%). Recommend permitting scheduled automatic irrigation early morning or evening; light showers are projected in 3 days.';
  } else if (avgMoisture > 70) {
    irrigationSuggestion =
      'Soil moisture is high across plots. Keep water pumps OFF to prevent waterlogging and conserve groundwater.';
  }

  return {
    id: 1,
    locationName,
    lat: location?.lat ?? 18.5204,
    lon: location?.lon ?? 73.8567,
    current,
    forecast,
    irrigationSuggestion,
    source: 'fallback_estimate',
    apiNotice:
      'DEMO WEATHER MODE: Displaying realistic simulated weather telemetry and 7-day forecast for demonstration. Live OpenWeather API calls are bypassed in frontend demo mode.',
    fetchedAt: refDate.toISOString(),
  };
}

export function createInitialDemoData() {
  const now = new Date();
  const daysAgoAt = (d, h = 8, m = 15) => {
    const dt = new Date(now.getFullYear(), now.getMonth(), now.getDate() - d, h, m, 0, 0);
    return dt;
  };
  const todayAt = (h, m) => daysAgoAt(0, h, m);

  const user = {
    id: 1,
    name: 'Rajesh Patil',
    email: 'demo@smartfarm.io',
    phone: '+91 98765 43210',
    role: 'farmer',
    location: {
      city: 'Pune',
      state: 'Maharashtra',
      country: 'IN',
      lat: 18.5204,
      lon: 73.8567,
    },
    irrigationSettings: {
      defaultMinMoisture: 30,
      defaultMaxMoisture: 70,
      autoIrrigationEnabled: true,
      pumpFlowRateLpm: 50,
      maxContinuousRunMinutes: 60,
    },
    notificationPreferences: {
      lowMoisture: true,
      pumpEvents: true,
      animalIntrusion: true,
      weatherWarnings: true,
      sensorDisconnected: true,
      pushEnabled: false,
      smsEnabled: false,
      telegramEnabled: false,
      telegramChatId: '',
    },
    demoModeEnabled: true,
    createdAt: daysAgoAt(60, 10, 0).toISOString(),
  };

  const farms = [
    {
      id: 1,
      userId: 1,
      name: 'Green Valley Farm',
      location: 'Baramati Road, Pune, Maharashtra',
      landArea: 14.5,
      areaUnit: 'acres',
      description: 'Irrigated wheat and vegetable cultivation plots with automated drip lines.',
      createdAt: daysAgoAt(60, 10, 0).toISOString(),
    },
    {
      id: 2,
      userId: 1,
      name: 'Riverbend Agro Estate',
      location: 'Dindori Sector, Nashik, Maharashtra',
      landArea: 11.0,
      areaUnit: 'acres',
      description: 'Sugarcane and cotton fields monitored by PIR/IR/Laser perimeter sensors.',
      createdAt: daysAgoAt(45, 11, 0).toISOString(),
    },
  ];

  // Target initial values summing to 34.0% average across all 4 crops
  const fieldDefs = [
    {
      id: 1,
      farmId: 1,
      name: 'North Wheat Plot',
      zoneName: 'Zone A - North Perimeter',
      cropName: 'Wheat',
      soilType: 'Loamy',
      plantingDate: daysAgoAt(45, 7, 0).toISOString(),
      area: 6.0,
      minMoistureThreshold: 30,
      maxMoistureThreshold: 70,
      irrigationMode: 'automatic',
      pumpStatus: 'OFF',
      alarmStatus: 'OFF',
      currentMoisture: 35.2,
      pumpFlowRateLpm: 50,
      lastIrrigationAt: todayAt(9, 30).toISOString(),
    },
    {
      id: 2,
      farmId: 1,
      name: 'South Tomato Block',
      zoneName: 'Zone B - South Fence',
      cropName: 'Tomato',
      soilType: 'Red Laterite',
      plantingDate: daysAgoAt(28, 7, 0).toISOString(),
      area: 4.5,
      minMoistureThreshold: 35,
      maxMoistureThreshold: 75,
      irrigationMode: 'automatic',
      pumpStatus: 'OFF',
      alarmStatus: 'OFF',
      currentMoisture: 32.4,
      pumpFlowRateLpm: 40,
      lastIrrigationAt: daysAgoAt(1, 17, 20).toISOString(),
    },
    {
      id: 3,
      farmId: 2,
      name: 'East Sugarcane Strip',
      zoneName: 'Zone C - East Gate',
      cropName: 'Sugarcane',
      soilType: 'Black Cotton',
      plantingDate: daysAgoAt(90, 7, 0).toISOString(),
      area: 5.5,
      minMoistureThreshold: 40,
      maxMoistureThreshold: 80,
      irrigationMode: 'automatic',
      pumpStatus: 'OFF',
      alarmStatus: 'OFF',
      currentMoisture: 38.6,
      pumpFlowRateLpm: 65,
      lastIrrigationAt: daysAgoAt(1, 6, 15).toISOString(),
    },
    {
      id: 4,
      farmId: 2,
      name: 'West Cotton Field',
      zoneName: 'Zone D - West Canal',
      cropName: 'Cotton',
      soilType: 'Clay',
      plantingDate: daysAgoAt(62, 7, 0).toISOString(),
      area: 5.5,
      minMoistureThreshold: 25,
      maxMoistureThreshold: 65,
      irrigationMode: 'automatic',
      pumpStatus: 'OFF',
      alarmStatus: 'OFF',
      currentMoisture: 29.8,
      pumpFlowRateLpm: 55,
      lastIrrigationAt: daysAgoAt(2, 7, 45).toISOString(),
    },
  ];

  const sensors = [
    {
      id: 1,
      userId: 1,
      farmId: 1,
      fieldId: 1,
      deviceId: 'SM-DEMO-01',
      name: 'North Wheat Moisture Probe',
      deviceType: 'soil_moisture',
      zone: 'Zone A - North Perimeter',
      status: 'online',
      dataSource: 'demo',
      apiKeyPrefix: 'sf_dev_demo01',
      lastCommunicationAt: new Date(now.getTime() - 4 * 60000).toISOString(),
    },
    {
      id: 2,
      userId: 1,
      farmId: 1,
      fieldId: 1,
      deviceId: 'PIR-DEMO-01',
      name: 'North Perimeter PIR Sensor',
      deviceType: 'pir',
      zone: 'Zone A - North Perimeter',
      status: 'online',
      dataSource: 'demo',
      apiKeyPrefix: 'sf_dev_demo02',
      lastCommunicationAt: new Date(now.getTime() - 2 * 60000).toISOString(),
    },
    {
      id: 3,
      userId: 1,
      farmId: 1,
      fieldId: 1,
      deviceId: 'PUMP-DEMO-01',
      name: 'Green Valley Pump Relay',
      deviceType: 'pump_controller',
      zone: 'Zone A - North Perimeter',
      status: 'online',
      dataSource: 'demo',
      apiKeyPrefix: 'sf_dev_demo03',
      lastCommunicationAt: new Date(now.getTime() - 5 * 60000).toISOString(),
    },
    {
      id: 4,
      userId: 1,
      farmId: 1,
      fieldId: 1,
      deviceId: 'ESP-DEMO-01',
      name: 'Green Valley ESP8266 Hub',
      deviceType: 'arduino_esp8266',
      zone: 'Zone A - North Perimeter',
      status: 'online',
      dataSource: 'demo',
      apiKeyPrefix: 'sf_dev_demo04',
      lastCommunicationAt: new Date(now.getTime() - 1 * 60000).toISOString(),
    },
    {
      id: 5,
      userId: 1,
      farmId: 1,
      fieldId: 2,
      deviceId: 'SM-DEMO-02',
      name: 'South Tomato Moisture Probe',
      deviceType: 'soil_moisture',
      zone: 'Zone B - South Fence',
      status: 'online',
      dataSource: 'demo',
      apiKeyPrefix: 'sf_dev_demo05',
      lastCommunicationAt: new Date(now.getTime() - 6 * 60000).toISOString(),
    },
    {
      id: 6,
      userId: 1,
      farmId: 1,
      fieldId: 2,
      deviceId: 'IR-DEMO-02',
      name: 'South Fence IR/Laser Beam',
      deviceType: 'ir_laser',
      zone: 'Zone B - South Fence',
      status: 'online',
      dataSource: 'demo',
      apiKeyPrefix: 'sf_dev_demo06',
      lastCommunicationAt: new Date(now.getTime() - 3 * 60000).toISOString(),
    },
    {
      id: 7,
      userId: 1,
      farmId: 2,
      fieldId: 3,
      deviceId: 'SM-DEMO-03',
      name: 'East Sugarcane Moisture Probe',
      deviceType: 'soil_moisture',
      zone: 'Zone C - East Gate',
      status: 'online',
      dataSource: 'demo',
      apiKeyPrefix: 'sf_dev_demo07',
      lastCommunicationAt: new Date(now.getTime() - 4 * 60000).toISOString(),
    },
    {
      id: 8,
      userId: 1,
      farmId: 2,
      fieldId: 3,
      deviceId: 'PIR-DEMO-03',
      name: 'East Gate PIR Motion Sensor',
      deviceType: 'pir',
      zone: 'Zone C - East Gate',
      status: 'offline',
      dataSource: 'demo',
      apiKeyPrefix: 'sf_dev_demo08',
      lastCommunicationAt: daysAgoAt(1, 14, 20).toISOString(),
    },
    {
      id: 9,
      userId: 1,
      farmId: 2,
      fieldId: 3,
      deviceId: 'PUMP-DEMO-02',
      name: 'Riverbend Submersible Pump Relay',
      deviceType: 'pump_controller',
      zone: 'Zone C - East Gate',
      status: 'online',
      dataSource: 'demo',
      apiKeyPrefix: 'sf_dev_demo09',
      lastCommunicationAt: new Date(now.getTime() - 7 * 60000).toISOString(),
    },
    {
      id: 10,
      userId: 1,
      farmId: 2,
      fieldId: 3,
      deviceId: 'ESP-DEMO-02',
      name: 'Riverbend ESP8266 NodeMCU',
      deviceType: 'arduino_esp8266',
      zone: 'Zone C - East Gate',
      status: 'online',
      dataSource: 'demo',
      apiKeyPrefix: 'sf_dev_demo10',
      lastCommunicationAt: new Date(now.getTime() - 2 * 60000).toISOString(),
    },
    {
      id: 11,
      userId: 1,
      farmId: 2,
      fieldId: 4,
      deviceId: 'SM-DEMO-04',
      name: 'West Cotton Moisture Probe',
      deviceType: 'soil_moisture',
      zone: 'Zone D - West Canal',
      status: 'online',
      dataSource: 'demo',
      apiKeyPrefix: 'sf_dev_demo11',
      lastCommunicationAt: new Date(now.getTime() - 5 * 60000).toISOString(),
    },
    {
      id: 12,
      userId: 1,
      farmId: 2,
      fieldId: 4,
      deviceId: 'LASER-DEMO-04',
      name: 'West Canal Laser Tripwire',
      deviceType: 'ir_laser',
      zone: 'Zone D - West Canal',
      status: 'online',
      dataSource: 'demo',
      apiKeyPrefix: 'sf_dev_demo12',
      lastCommunicationAt: new Date(now.getTime() - 3 * 60000).toISOString(),
    },
    {
      id: 13,
      userId: 1,
      farmId: 2,
      fieldId: 4,
      deviceId: 'PIR-DEMO-04',
      name: 'West Canal Backup PIR Node',
      deviceType: 'pir',
      zone: 'Zone D - West Canal',
      status: 'offline',
      dataSource: 'demo',
      apiKeyPrefix: 'sf_dev_demo13',
      lastCommunicationAt: daysAgoAt(2, 11, 40).toISOString(),
    },
  ];

  // Generate 14 days of hourly soil moisture readings for Wheat, Tomato, Sugarcane, Cotton
  const moistureReadings = [];
  const pumpLogs = [];
  let readingSeq = 1;
  let pumpSeq = 1;

  const smByField = {
    1: 'SM-DEMO-01',
    2: 'SM-DEMO-02',
    3: 'SM-DEMO-03',
    4: 'SM-DEMO-04',
  };
  const pumpByFarm = { 1: 'PUMP-DEMO-01', 2: 'PUMP-DEMO-02' };

  fieldDefs.forEach((field, idx) => {
    let val = field.minMoistureThreshold + 22 + idx * 3;
    const totalHours = 14 * 24;

    for (let hOffset = totalHours; hOffset >= 1; hOffset -= 1) {
      const ts = new Date(now.getTime() - hOffset * 60 * 60 * 1000);
      ts.setMinutes(0, 0, 0);
      const hr = ts.getHours();
      const dayIdx = Math.floor(hOffset / 24);
      const n1 = seededNoise(hOffset * 13 + idx * 97);
      const n2 = seededNoise(hOffset * 29 + idx * 53);

      // Diurnal evapotranspiration: faster drying in afternoon
      const evapMultiplier =
        hr >= 11 && hr <= 16 ? 1.55 : hr >= 6 && hr <= 18 ? 1.05 : 0.45;
      const drain = (0.68 + idx * 0.12) * evapMultiplier + n1 * 0.6;
      val = Math.max(16, val - drain);

      // Simulated rain event on day 6 and day 11
      if ((dayIdx === 6 || dayIdx === 11) && hr === 19) {
        val = Math.min(82, val + 15 + n2 * 8);
      }

      // Trigger historical automatic/manual irrigation cycles when dropping below threshold (prior to today)
      if (dayIdx >= 1 && val < field.minMoistureThreshold - n1 * 2.5) {
        const triggerVal = Number(val.toFixed(1));
        const endVal = Number(
          Math.min(85, field.maxMoistureThreshold - 2 + n2 * 7).toFixed(1)
        );
        const durationSeconds = Math.round((15 + n1 * 22) * 60);
        const startTime = new Date(ts.getTime() + 5 * 60000);
        const stopTime = new Date(startTime.getTime() + durationSeconds * 1000);
        const flow = field.pumpFlowRateLpm || 50;
        const liters = Number(((durationSeconds / 60) * flow).toFixed(1));
        const reason = hOffset % 48 === 0 ? 'manual' : 'automatic';

        pumpLogs.push({
          id: pumpSeq++,
          userId: 1,
          farmId: field.farmId,
          fieldId: field.id,
          deviceId: pumpByFarm[field.farmId],
          status: 'completed',
          startTime: startTime.toISOString(),
          stopTime: stopTime.toISOString(),
          durationSeconds,
          activationReason: reason,
          stopReason:
            reason === 'manual' ? 'manual_stop' : 'target_moisture_reached',
          triggerMoisture: triggerVal,
          endMoisture: endVal,
          estimatedWaterLiters: liters,
          dataSource: 'demo',
          events: [
            {
              eventType: 'START',
              timestamp: startTime.toISOString(),
              reason: `Pump started (${reason}) at ${triggerVal}%`,
              dataSource: 'demo',
            },
            {
              eventType: 'STOP',
              timestamp: stopTime.toISOString(),
              reason: `Pump stopped at ${endVal}%`,
              dataSource: 'demo',
            },
          ],
        });

        val = endVal;
      }

      const pct = Number(
        Math.max(14, Math.min(92, val + (n2 - 0.5) * 3.2)).toFixed(1)
      );

      moistureReadings.push({
        id: readingSeq++,
        userId: 1,
        farmId: field.farmId,
        fieldId: field.id,
        sensorId: smByField[field.id],
        moisturePercentage: pct,
        status: classifyMoistureStatus(
          pct,
          field.minMoistureThreshold,
          field.maxMoistureThreshold
        ),
        dataSource: 'demo',
        timestamp: ts.toISOString(),
      });
    }

    // Final current reading matching initial Dashboard snapshot (avg = 34.0%)
    moistureReadings.push({
      id: readingSeq++,
      userId: 1,
      farmId: field.farmId,
      fieldId: field.id,
      sensorId: smByField[field.id],
      moisturePercentage: field.currentMoisture,
      status: classifyMoistureStatus(
        field.currentMoisture,
        field.minMoistureThreshold,
        field.maxMoistureThreshold
      ),
      dataSource: 'demo',
      timestamp: new Date(now.getTime() - (idx + 1) * 60000).toISOString(),
    });
  });

  // Today's 09:30 AM pump cycle: 25 min * 50 L/min = 1,250 L (exact Dashboard KPI match)
  const todayStart = todayAt(9, 30);
  const todayStop = todayAt(9, 55);
  pumpLogs.push({
    id: pumpSeq++,
    userId: 1,
    farmId: 1,
    fieldId: 1,
    deviceId: 'PUMP-DEMO-01',
    status: 'completed',
    startTime: todayStart.toISOString(),
    stopTime: todayStop.toISOString(),
    durationSeconds: 1500,
    activationReason: 'automatic',
    stopReason: 'target_moisture_reached',
    triggerMoisture: 28.4,
    endMoisture: 68.0,
    estimatedWaterLiters: 1250,
    dataSource: 'demo',
    events: [
      {
        eventType: 'START',
        timestamp: todayStart.toISOString(),
        reason: 'Automatic irrigation triggered below 30% threshold',
        dataSource: 'demo',
      },
      {
        eventType: 'STOP',
        timestamp: todayStop.toISOString(),
        reason: 'Target moisture reached (1,250 L delivered)',
        dataSource: 'demo',
      },
    ],
  });

  // 14 Animal Detection events (3 today + 11 historical across 14 days, PIR/IR/Laser)
  const detectionSpecs = [
    { d: 0, h: 6, m: 5, fieldId: 1, type: 'PIR', sensorId: 'PIR-DEMO-01', ack: false },
    { d: 0, h: 4, m: 15, fieldId: 3, type: 'PIR', sensorId: 'PIR-DEMO-03', ack: false },
    { d: 0, h: 1, m: 40, fieldId: 2, type: 'Laser', sensorId: 'IR-DEMO-02', ack: true },
    { d: 1, h: 23, m: 12, fieldId: 4, type: 'IR', sensorId: 'LASER-DEMO-04', ack: true },
    { d: 2, h: 3, m: 28, fieldId: 1, type: 'PIR', sensorId: 'PIR-DEMO-01', ack: true },
    { d: 3, h: 21, m: 45, fieldId: 2, type: 'IR', sensorId: 'IR-DEMO-02', ack: true },
    { d: 4, h: 2, m: 18, fieldId: 4, type: 'Laser', sensorId: 'LASER-DEMO-04', ack: true },
    { d: 6, h: 5, m: 10, fieldId: 3, type: 'PIR', sensorId: 'PIR-DEMO-03', ack: true },
    { d: 7, h: 22, m: 33, fieldId: 1, type: 'PIR', sensorId: 'PIR-DEMO-01', ack: true },
    { d: 9, h: 0, m: 50, fieldId: 2, type: 'Laser', sensorId: 'IR-DEMO-02', ack: true },
    { d: 10, h: 4, m: 5, fieldId: 4, type: 'IR', sensorId: 'LASER-DEMO-04', ack: true },
    { d: 11, h: 23, m: 40, fieldId: 3, type: 'PIR', sensorId: 'PIR-DEMO-03', ack: true },
    { d: 12, h: 3, m: 14, fieldId: 1, type: 'PIR', sensorId: 'PIR-DEMO-01', ack: true },
    { d: 13, h: 1, m: 55, fieldId: 2, type: 'Laser', sensorId: 'IR-DEMO-02', ack: true },
  ];

  const animalDetections = detectionSpecs.map((spec, i) => {
    const f = fieldDefs.find((x) => x.id === spec.fieldId);
    const dt = daysAgoAt(spec.d, spec.h, spec.m);
    const datePart = dt.toISOString().slice(0, 10).replace(/-/g, '');
    return {
      id: i + 1,
      userId: 1,
      farmId: f.farmId,
      fieldId: f.id,
      eventId: `DET-${datePart}-${String(1000 + i).padStart(6, 'A')}`,
      sensorId: spec.sensorId,
      sensorType: spec.type,
      farmZone: f.zoneName,
      detectionStatus: spec.ack ? 'Acknowledged' : 'Detected',
      alarmStatus: spec.ack ? 'OFF' : 'ON',
      notificationDeliveryStatus: 'Delivered',
      acknowledged: spec.ack,
      acknowledgedAt: spec.ack ? new Date(dt.getTime() + 540000).toISOString() : null,
      notes: `${spec.type} perimeter sensor triggered in ${f.zoneName}. Hardware detects motion/beam break only; animal species cannot be identified.`,
      dataSource: 'demo',
      detectedAt: dt.toISOString(),
    };
  });

  // Notifications covering all 7 required types
  const notifications = [
    {
      id: 1,
      userId: 1,
      farmId: 1,
      fieldId: 1,
      type: 'animal_intrusion',
      title: 'Animal Intrusion Detected – Zone A - North Perimeter',
      message: 'PIR sensor (PIR-DEMO-01) detected perimeter movement at 06:05 AM.',
      severity: 'critical',
      read: false,
      acknowledged: false,
      dataSource: 'demo',
      channels: { inApp: 'delivered', push: 'disabled', telegram: 'disabled', sms: 'disabled' },
      createdAt: todayAt(6, 5).toISOString(),
    },
    {
      id: 2,
      userId: 1,
      farmId: 1,
      fieldId: 1,
      type: 'alarm_activated',
      title: 'Deterrent Alarm Activated – Zone A - North Perimeter',
      message: 'Simulated perimeter alarm turned ON following PIR motion alert.',
      severity: 'warning',
      read: false,
      acknowledged: false,
      dataSource: 'demo',
      channels: { inApp: 'delivered', push: 'disabled', telegram: 'disabled', sms: 'disabled' },
      createdAt: todayAt(6, 6).toISOString(),
    },
    {
      id: 3,
      userId: 1,
      farmId: 1,
      fieldId: 2,
      type: 'low_moisture',
      title: 'Low Soil Moisture – South Tomato Block',
      message: 'Soil moisture dropped to 32.4% (below 35% minimum threshold).',
      severity: 'warning',
      read: false,
      acknowledged: false,
      dataSource: 'demo',
      channels: { inApp: 'delivered', push: 'disabled', telegram: 'disabled', sms: 'disabled' },
      createdAt: todayAt(10, 40).toISOString(),
    },
    {
      id: 4,
      userId: 1,
      farmId: 1,
      fieldId: 1,
      type: 'pump_stopped',
      title: 'Pump Stopped – North Wheat Plot',
      message: 'Automatic irrigation completed (25 min). Estimated water used: 1,250 L.',
      severity: 'info',
      read: false,
      acknowledged: false,
      dataSource: 'demo',
      channels: { inApp: 'delivered', push: 'disabled', telegram: 'disabled', sms: 'disabled' },
      createdAt: todayAt(9, 55).toISOString(),
    },
    {
      id: 5,
      userId: 1,
      farmId: 1,
      fieldId: 1,
      type: 'pump_started',
      title: 'Pump Started – North Wheat Plot',
      message: 'Automatic irrigation cycle started at 09:30 AM (moisture 28.4%).',
      severity: 'info',
      read: true,
      acknowledged: true,
      acknowledgedAt: todayAt(9, 32).toISOString(),
      dataSource: 'demo',
      channels: { inApp: 'delivered', push: 'disabled', telegram: 'disabled', sms: 'disabled' },
      createdAt: todayAt(9, 30).toISOString(),
    },
    {
      id: 6,
      userId: 1,
      farmId: 2,
      fieldId: 3,
      type: 'animal_intrusion',
      title: 'Animal Intrusion Detected – Zone C - East Gate',
      message: 'PIR sensor (PIR-DEMO-03) triggered in East Sugarcane Strip at 04:15 AM.',
      severity: 'critical',
      read: false,
      acknowledged: false,
      dataSource: 'demo',
      channels: { inApp: 'delivered', push: 'disabled', telegram: 'disabled', sms: 'disabled' },
      createdAt: todayAt(4, 15).toISOString(),
    },
    {
      id: 7,
      userId: 1,
      farmId: 2,
      fieldId: 3,
      type: 'sensor_disconnected',
      title: 'Sensor Disconnected – PIR-DEMO-03',
      message: 'East Gate PIR Motion Sensor missed scheduled heartbeat check.',
      severity: 'warning',
      read: true,
      acknowledged: true,
      acknowledgedAt: daysAgoAt(1, 15, 0).toISOString(),
      dataSource: 'demo',
      channels: { inApp: 'delivered', push: 'disabled', telegram: 'disabled', sms: 'disabled' },
      createdAt: daysAgoAt(1, 14, 20).toISOString(),
    },
    {
      id: 8,
      userId: 1,
      farmId: 1,
      fieldId: null,
      type: 'weather_warning',
      title: 'Rain Forecast Advisory (Simulated)',
      message: '72% rainfall probability projected in 3 days. Plan irrigation schedules accordingly.',
      severity: 'info',
      read: true,
      acknowledged: true,
      acknowledgedAt: daysAgoAt(1, 9, 0).toISOString(),
      dataSource: 'demo',
      channels: { inApp: 'delivered', push: 'disabled', telegram: 'disabled', sms: 'disabled' },
      createdAt: daysAgoAt(1, 8, 30).toISOString(),
    },
  ];

  const weather = buildSimulatedWeather(user.location, fieldDefs, now);
  const weatherHistory = [1, 2, 3, 4].map((d) => {
    const dt = daysAgoAt(d, 9, 0);
    return {
      id: d + 1,
      locationName: weather.locationName,
      current: {
        temperature: 27 + (d % 3),
        humidity: 64 + d * 2,
        rainfallProbability: d === 2 ? 40 : 20,
      },
      source: 'fallback_estimate',
      fetchedAt: dt.toISOString(),
    };
  });

  return {
    user,
    farms,
    fields: fieldDefs,
    sensors,
    moistureReadings,
    pumpLogs,
    animalDetections,
    notifications,
    weather,
    weatherHistory,
    nextIds: {
      farm: 3,
      field: 5,
      sensor: 14,
      reading: readingSeq,
      pumpLog: pumpSeq,
      detection: animalDetections.length + 1,
      notification: notifications.length + 1,
    },
  };
}
