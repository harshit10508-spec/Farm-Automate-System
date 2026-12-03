import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

// Minimal browser localStorage + window mock for Node ESM testing
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
  clear: () => store.clear(),
};

const listeners = new Map();
globalThis.window = {
  addEventListener: (type, fn) => {
    if (!listeners.has(type)) listeners.set(type, new Set());
    listeners.get(type).add(fn);
  },
  removeEventListener: (type, fn) => {
    listeners.get(type)?.delete(fn);
  },
  dispatchEvent: (evt) => {
    listeners.get(evt.type)?.forEach((fn) => fn(evt));
  },
};
globalThis.CustomEvent = class CustomEvent {
  constructor(type) {
    this.type = type;
  }
};

const { handleDemoRequest, runFrontendSimulatorTick } = await import(
  '../src/demo/demoService.js'
);

const req = (method, url, data = undefined, params = undefined) =>
  handleDemoRequest({ method, url, data, params });

describe('SmartFarm Frontend-Only Demo Mode Verification', () => {
  beforeEach(() => {
    globalThis.localStorage.clear();
  });

  it('loads initial Dashboard with exact faculty demo metrics and 4 crops', async () => {
    const res = await req('get', '/dashboard');
    assert.equal(res.success, true);
    const ov = res.data.overview;
    assert.equal(ov.currentMoisture, 34);
    assert.equal(ov.temperature, 29);
    assert.equal(ov.humidity, 68);
    assert.equal(ov.pumpStatus, 'OFF');
    assert.equal(ov.irrigationMode, 'automatic');
    assert.equal(ov.waterUsageTodayLiters, 1250);
    assert.equal(ov.animalIntrusionToday, 3);
    assert.equal(ov.securityStatus, 'Active');
    assert.equal(ov.totalFarms, 2);
    assert.equal(ov.totalFields, 4);

    const lastIrrig = new Date(ov.lastIrrigationTime);
    assert.equal(lastIrrig.getHours(), 9);
    assert.equal(lastIrrig.getMinutes(), 30);

    const crops = res.data.fields.map((f) => f.cropName);
    assert.deepEqual(crops, ['Wheat', 'Tomato', 'Sugarcane', 'Cotton']);
  });

  it('provides 14 days of hourly moisture history, chart periods, filters, and auto-irrigation trigger', async () => {
    const all = await req('get', '/moisture', undefined, { page: 1, limit: 15 });
    assert.ok(all.pagination.total >= 1344);
    assert.equal(all.fieldComparison.length, 4);

    for (const period of ['hourly', 'daily', 'weekly', 'monthly']) {
      const chart = await req('get', '/moisture/charts', undefined, { period });
      assert.ok(chart.data.length > 0, `Expected ${period} chart points`);
    }

    const wheatOnly = await req('get', '/moisture', undefined, { fieldId: 1 });
    assert.ok(wheatOnly.data.every((r) => r.fieldId === 1));

    // Triggering low moisture (20%) on Field 1 (min 30%, auto) starts pump automatically
    const sample = await req('post', '/moisture/sample', {
      fieldId: 1,
      moisturePercentage: 20,
    });
    assert.equal(sample.data.status, 'Dry');

    const irr = await req('get', '/irrigation');
    const wheatField = irr.fields.find((f) => f.id === 1);
    assert.equal(wheatField.pumpStatus, 'ON');
  });

  it('supports manual pump ON/OFF with safety check, cycle history, and running hours', async () => {
    await assert.rejects(
      () => req('post', '/irrigation/pump', { fieldId: 2, action: 'ON', confirmed: false }),
      (err) => err.response.status === 400
    );

    const onRes = await req('post', '/irrigation/pump', {
      fieldId: 2,
      action: 'ON',
      confirmed: true,
    });
    assert.equal(onRes.success, true);

    const offRes = await req('post', '/irrigation/pump', {
      fieldId: 2,
      action: 'OFF',
    });
    assert.equal(offRes.success, true);
    assert.equal(offRes.data.pumpLog.status, 'completed');
    assert.ok(offRes.data.pumpLog.durationSeconds >= 1);

    const irr = await req('get', '/irrigation');
    assert.ok(irr.summary.daily.runningHours >= 0);
    assert.ok(irr.summary.weekly.cycles >= 2);
  });

  it('simulates animal intrusion, activates alarm, creates notifications, and acknowledges alert', async () => {
    const before = await req('get', '/intrusions');
    assert.ok(before.stats.totalDetections >= 14);

    const sim = await req('post', '/intrusions/sample', {
      fieldId: 2,
      sensorType: 'Laser',
      activateAlarm: true,
    });
    assert.match(sim.data.eventId, /^DET-/);
    assert.equal(sim.data.alarmStatus, 'ON');

    const ack = await req('put', `/intrusions/${sim.data.id}/acknowledge`);
    assert.equal(ack.data.acknowledged, true);

    const notifs = await req('get', '/notifications');
    assert.ok(notifs.data.some((n) => n.type === 'animal_intrusion'));
    assert.ok(notifs.data.some((n) => n.type === 'alarm_activated'));
  });

  it('supports weather, notification actions, analytics, farm/field CRUD, device toggle, persistence & reset', async () => {
    const weather = await req('get', '/weather');
    assert.equal(weather.data.current.temperature, 29);
    assert.equal(weather.data.current.humidity, 68);
    assert.equal(weather.data.forecast.length, 7);
    assert.equal(weather.data.source, 'fallback_estimate');

    const notifList = await req('get', '/notifications');
    const unreadNotif = notifList.data.find((n) => !n.read);
    await req('put', `/notifications/${unreadNotif.id}/acknowledge`);

    const analytics = await req('get', '/analytics', undefined, { period: 'daily' });
    assert.ok(analytics.charts.moistureSeries.length > 0);
    assert.ok(analytics.charts.pumpSeries.length > 0);
    assert.ok(analytics.charts.intrusionSeries.length > 0);

    // Farm CRUD persists in localStorage
    const createdFarm = await req('post', '/farms', {
      name: 'Faculty Demo Farm',
      location: 'Satara, IN',
      landArea: 4.2,
    });
    assert.equal(createdFarm.data.name, 'Faculty Demo Farm');

    const farmsAfter = await req('get', '/farms');
    assert.equal(farmsAfter.farms.length, 3);

    // Device status toggle
    const sensors = await req('get', '/sensors');
    assert.equal(sensors.data.length, 13);
    const toggled = await req('put', `/sensors/${sensors.data[0].id}/status`, {});
    assert.equal(toggled.data.status, 'offline');

    // Simulator tick runs cleanly
    runFrontendSimulatorTick();

    // Reset Demo Data restores original 2 farms, 4 fields, 34% avg moisture
    const resetRes = await req('post', '/demo/reset');
    assert.equal(resetRes.success, true);

    const dashAfterReset = await req('get', '/dashboard');
    assert.equal(dashAfterReset.data.overview.totalFarms, 2);
    assert.equal(dashAfterReset.data.overview.totalFields, 4);
    assert.equal(dashAfterReset.data.overview.currentMoisture, 34);
  });
});
