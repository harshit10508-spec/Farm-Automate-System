import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { connectDB, disconnectDB, sequelize } from '../src/config/db.js';
import { runMigrations } from '../src/db/migrate.js';
import app from '../src/app.js';
import simulatorManager from '../src/services/simulatorService.js';

let authToken;
let secondToken;
let farmId;
let fieldId;
let sensorId;
let deviceId;
let deviceApiKey;

async function resetTestTables() {
  await sequelize.query('SET FOREIGN_KEY_CHECKS = 0');
  const tables = [
    'device_commands',
    'weather_records',
    'notifications',
    'animal_detections',
    'pump_logs',
    'moisture_readings',
    'sensors',
    'fields',
    'farms',
    'users',
  ];
  for (const t of tables) {
    await sequelize.query(`TRUNCATE TABLE \`${t}\``);
  }
  await sequelize.query('SET FOREIGN_KEY_CHECKS = 1');
}

beforeAll(async () => {
  await connectDB();
  await runMigrations();
  await resetTestTables();
}, 60000);

afterAll(async () => {
  simulatorManager.stop();
  await disconnectDB();
});

describe('SmartFarm MySQL Full-Stack API Integration Tests', () => {
  it('GET /api/health reports connected MySQL database', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.database).toBe('connected');
  });

  it('registers, logs in, and enforces JWT protection', async () => {
    const unauth = await request(app).get('/api/dashboard');
    expect(unauth.status).toBe(401);

    const reg = await request(app).post('/api/auth/register').send({
      name: 'Test Farmer',
      email: 'testfarmer@smartfarm.io',
      password: 'Password123',
      phone: '+91 90000 00001',
      demoModeEnabled: true,
    });
    expect(reg.status).toBe(201);
    expect(reg.body.token).toBeTruthy();

    const login = await request(app).post('/api/auth/login').send({
      email: 'testfarmer@smartfarm.io',
      password: 'Password123',
    });
    expect(login.status).toBe(200);
    authToken = login.body.token;

    const me = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${authToken}`);
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe('testfarmer@smartfarm.io');
  });

  it('creates farm, field, and registers a hardware-ready sensor with API key', async () => {
    const farmRes = await request(app)
      .post('/api/farms')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        name: 'Test Valley Farm',
        location: 'Nashik, IN',
        landArea: 5.5,
      });
    expect(farmRes.status).toBe(201);
    farmId = farmRes.body.data.id;

    const fieldRes = await request(app)
      .post('/api/farms/fields')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        farmId,
        name: 'Plot Alpha',
        zoneName: 'Zone Alpha',
        cropName: 'Wheat',
        soilType: 'Loamy',
        minMoistureThreshold: 30,
        maxMoistureThreshold: 70,
        irrigationMode: 'automatic',
      });
    expect(fieldRes.status).toBe(201);
    fieldId = fieldRes.body.data.id;

    deviceId = 'ESP-TEST-01';
    const sensorRes = await request(app)
      .post('/api/sensors')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        farmId,
        fieldId,
        deviceId,
        name: 'Field Alpha Soil Sensor',
        deviceType: 'soil_moisture',
        zone: 'Zone Alpha',
        dataSource: 'hardware',
      });
    expect(sensorRes.status).toBe(201);
    sensorId = sensorRes.body.data.id;
    expect(sensorId).toBeGreaterThan(0);
    deviceApiKey = sensorRes.body.deviceApiKey;
    expect(deviceApiKey).toMatch(/^sf_dev_/);
  });

  it('enforces farmer-specific data isolation across accounts', async () => {
    const reg2 = await request(app).post('/api/auth/register').send({
      name: 'Other Farmer',
      email: 'other@smartfarm.io',
      password: 'Password123',
      loadDemoData: false,
    });
    expect(reg2.status).toBe(201);
    secondToken = reg2.body.token;

    const otherFarms = await request(app)
      .get('/api/farms')
      .set('Authorization', `Bearer ${secondToken}`);
    expect(otherFarms.status).toBe(200);
    expect(otherFarms.body.farms.length).toBe(0);

    const forbiddenUpdate = await request(app)
      .put(`/api/farms/${farmId}`)
      .set('Authorization', `Bearer ${secondToken}`)
      .send({ name: 'Hijacked Farm' });
    expect(forbiddenUpdate.status).toBe(404);
  });

  it('records persistent moisture readings, triggers auto irrigation, and supports manual pump with safety check', async () => {
    const r1 = await request(app)
      .post('/api/moisture/sample')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ fieldId, moisturePercentage: 22.5 });
    expect(r1.status).toBe(201);
    expect(r1.body.data.status).toBe('Dry');

    const r2 = await request(app)
      .post('/api/moisture/sample')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ fieldId, moisturePercentage: 74.0 });
    expect(r2.status).toBe(201);
    expect(r2.body.data.status).toBe('Wet');

    const hist = await request(app)
      .get('/api/moisture')
      .set('Authorization', `Bearer ${authToken}`);
    expect(hist.status).toBe(200);
    expect(hist.body.data.length).toBe(2);
    expect(hist.body.stats.min).toBe(22.5);
    expect(hist.body.stats.max).toBe(74);

    // Reject invalid date filters
    const badDate = await request(app)
      .get('/api/moisture?startDate=not-a-date')
      .set('Authorization', `Bearer ${authToken}`);
    expect(badDate.status).toBe(400);

    // Manual pump ON without confirmation fails
    const unsafe = await request(app)
      .post('/api/irrigation/pump')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ fieldId, action: 'ON', confirmed: false });
    expect(unsafe.status).toBe(400);

    // Manual pump ON with confirmation succeeds, then OFF succeeds
    const manualOn = await request(app)
      .post('/api/irrigation/pump')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ fieldId, action: 'ON', confirmed: true });
    expect(manualOn.status).toBe(200);

    const manualOff = await request(app)
      .post('/api/irrigation/pump')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ fieldId, action: 'OFF' });
    expect(manualOff.status).toBe(200);

    const irrOverview = await request(app)
      .get('/api/irrigation')
      .set('Authorization', `Bearer ${authToken}`);
    expect(irrOverview.status).toBe(200);
    expect(irrOverview.body.logs.length).toBeGreaterThanOrEqual(2);
  });

  it('triggers and acknowledges animal detection events without species claims', async () => {
    const trig = await request(app)
      .post('/api/intrusions/sample')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ fieldId, sensorType: 'Laser', activateAlarm: true });
    expect(trig.status).toBe(201);
    expect(trig.body.data.eventId).toMatch(/^DET-/);
    const detId = trig.body.data.id;

    const ack = await request(app)
      .put(`/api/intrusions/${detId}/acknowledge`)
      .set('Authorization', `Bearer ${authToken}`);
    expect(ack.status).toBe(200);
    expect(ack.body.data.acknowledged).toBe(true);
  });

  it('supports weather, notifications, analytics, CSV export, and hardware device ingestion', async () => {
    const weatherRes = await request(app)
      .get('/api/weather')
      .set('Authorization', `Bearer ${authToken}`);
    expect(weatherRes.status).toBe(200);
    expect(weatherRes.body.data.forecast.length).toBe(7);

    const notifRes = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${authToken}`);
    expect(notifRes.status).toBe(200);
    expect(notifRes.body.data.length).toBeGreaterThan(0);

    const analyticsRes = await request(app)
      .get('/api/analytics?period=daily')
      .set('Authorization', `Bearer ${authToken}`);
    expect(analyticsRes.status).toBe(200);
    expect(analyticsRes.body.summary.totalReadings).toBe(2);

    const csvRes = await request(app)
      .get('/api/moisture/export/csv')
      .set('Authorization', `Bearer ${authToken}`);
    expect(csvRes.status).toBe(200);
    expect(csvRes.text).toContain('Moisture (%)');

    // Hardware device endpoint test (ESP8266/Arduino layer)
    const hwMoisture = await request(app)
      .post('/api/device/moisture')
      .set('x-device-id', deviceId)
      .set('x-device-key', deviceApiKey)
      .send({
        moisturePercentage: 51.2,
        timestamp: new Date().toISOString(),
      });
    expect(hwMoisture.status).toBe(201);
    expect(hwMoisture.body.data.dataSource).toBe('hardware');

    const hb = await request(app)
      .post('/api/device/heartbeat')
      .set('x-device-id', deviceId)
      .set('x-device-key', deviceApiKey)
      .send({});
    expect(hb.status).toBe(200);
    expect(hb.body.offlineSafetyConfig.minMoistureThreshold).toBe(30);

    // Reject stale timestamp
    const stale = await request(app)
      .post('/api/device/moisture')
      .set('x-device-id', deviceId)
      .set('x-device-key', deviceApiKey)
      .send({
        moisturePercentage: 50,
        timestamp: new Date(Date.now() - 3600 * 1000).toISOString(),
      });
    expect(stale.status).toBe(400);
  });

  it('seeds 14-day demo data on registration/sample-setup, resets only demo user data, and runs simulator tick', async () => {
    const regDemo = await request(app).post('/api/auth/register').send({
      name: 'Seeded Demo Farmer',
      email: 'seeded@smartfarm.io',
      password: 'Password123',
      loadDemoData: true,
    });
    expect(regDemo.status).toBe(201);
    expect(regDemo.body.seeded.farms).toBe(2);
    expect(regDemo.body.seeded.fields).toBe(4);
    expect(regDemo.body.seeded.moistureReadings).toBeGreaterThanOrEqual(1300);

    const dash2 = await request(app)
      .get('/api/dashboard')
      .set('Authorization', `Bearer ${regDemo.body.token}`);
    expect(dash2.status).toBe(200);
    expect(dash2.body.data.overview.totalFarms).toBe(2);
    expect(dash2.body.data.overview.totalFields).toBe(4);

    await simulatorManager.runTick();

    const genRes = await request(app)
      .post('/api/demo/generate')
      .set('Authorization', `Bearer ${regDemo.body.token}`);
    expect(genRes.status).toBe(201);
    expect(genRes.body.data.readingsAdded).toBe(4);

    // Resetting demo user preserves first user's farms
    const resetRes = await request(app)
      .post('/api/demo/reset')
      .set('Authorization', `Bearer ${regDemo.body.token}`);
    expect(resetRes.status).toBe(200);

    const firstUserFarms = await request(app)
      .get('/api/farms')
      .set('Authorization', `Bearer ${authToken}`);
    expect(firstUserFarms.status).toBe(200);
    expect(firstUserFarms.body.farms.length).toBe(1);
  });
});
