import { useState, useEffect, useCallback } from 'react';
import {
  Cpu,
  Plus,
  Wifi,
  WifiOff,
  KeyRound,
  Trash2,
  Code2,
} from 'lucide-react';
import api, { getApiErrorMessage } from '../api/client';
import { StatusBadge } from '../components/StatusBadge';
import { Modal } from '../components/Modal';
import { LocalizedContent } from '../context/LanguageContext';

const DEVICE_TYPES = [
  { value: 'soil_moisture', label: 'Soil Moisture Sensor' },
  { value: 'pir', label: 'PIR Motion Sensor' },
  { value: 'ir_laser', label: 'IR / Laser Perimeter Sensor' },
  { value: 'arduino_esp8266', label: 'Arduino / ESP8266 Controller' },
  { value: 'pump_controller', label: 'Pump Relay Controller' },
];

export default function DevicesPage() {
  const [sensors, setSensors] = useState([]);
  const [farms, setFarms] = useState([]);
  const [fields, setFields] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [generatedKeyInfo, setGeneratedKeyInfo] = useState(null);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [form, setForm] = useState({
    farmId: '',
    fieldId: '',
    deviceId: '',
    name: '',
    deviceType: 'soil_moisture',
    zone: '',
    dataSource: 'demo',
  });

  const loadAll = useCallback(async () => {
    try {
      const [sRes, fRes] = await Promise.all([
        api.get('/sensors'),
        api.get('/farms'),
      ]);
      setSensors(sRes.data.data || []);
      const farmList = fRes.data.farms || [];
      const fieldList = fRes.data.fields || [];
      setFarms(farmList);
      setFields(fieldList);
      if (farmList.length > 0 && !form.farmId) {
        const firstFarmId = String(farmList[0].id);
        const firstField = fieldList.find(
          (fl) => String(fl.farm?.id || fl.farmId) === firstFarmId
        );
        setForm((p) => ({
          ...p,
          farmId: firstFarmId,
          fieldId: firstField?.id ? String(firstField.id) : '',
          zone: firstField?.zoneName || '',
        }));
      }
      setError('');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load sensors and devices.'));
    } finally {
      setLoading(false);
    }
  }, [form.farmId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');
    setMsg('');
    try {
      const res = await api.post('/sensors', form);
      setModalOpen(false);
      setGeneratedKeyInfo({
        deviceId: res.data.data.deviceId,
        apiKey: res.data.deviceApiKey,
      });
      setMsg(res.data.message);
      await loadAll();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  const handleToggleStatus = async (sensor) => {
    try {
      const res = await api.put(`/sensors/${sensor.id}/status`, {});
      setMsg(res.data.message);
      await loadAll();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  const handleRotateKey = async (sensor) => {
    try {
      const res = await api.post(`/sensors/${sensor.id}/rotate-key`);
      setGeneratedKeyInfo({
        deviceId: sensor.deviceId,
        apiKey: res.data.deviceApiKey,
      });
      setMsg(res.data.message);
      await loadAll();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  const handleDelete = async (sensor) => {
    if (!window.confirm(`Remove device ${sensor.deviceId}?`)) return;
    try {
      const res = await api.delete(`/sensors/${sensor.id}`);
      setMsg(res.data.message);
      await loadAll();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  const fieldsForSelectedFarm = fields.filter(
    (f) => String(f.farm?.id || f.farmId) === String(form.farmId)
  );

  return (
    <LocalizedContent>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-600">
            Manage soil moisture sensors, PIR/IR/laser units, Arduino/ESP8266
            hubs, and pump relays.
          </div>
          <button
            type="button"
            disabled={fields.length === 0}
            onClick={() => setModalOpen(true)}
            className="btn-primary text-xs"
          >
            <Plus className="w-3.5 h-3.5" />
            Register Device / Sensor
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
            {error}
          </div>
        )}
        {msg && (
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800">
            {msg}
          </div>
        )}

        {generatedKeyInfo && (
          <div className="card p-4 border-emerald-300 bg-emerald-50/70 space-y-2">
            <div className="text-xs font-semibold text-emerald-900">
              Hardware API Credentials for {generatedKeyInfo.deviceId}
            </div>
            <p className="text-xs text-emerald-800">
              Store this key in your ESP8266/Arduino firmware headers (
              <code>x-device-id</code> &amp; <code>x-device-key</code>). It will
              not be displayed again.
            </p>
            <div className="p-2.5 rounded-lg bg-white border border-emerald-200 font-mono text-xs text-slate-900 select-all">
              {generatedKeyInfo.apiKey}
            </div>
            <button
              type="button"
              onClick={() => setGeneratedKeyInfo(null)}
              className="btn-secondary text-xs py-1"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Registered Devices Table */}
        <div className="card p-5 space-y-4">
          <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
            <Cpu className="w-4 h-4 text-emerald-600" />
            Registered Hardware &amp; Simulated Devices ({sensors.length})
          </h2>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 border-y border-slate-200">
                <tr>
                  <th className="py-2.5 px-3 font-medium">Device ID</th>
                  <th className="py-2.5 px-3 font-medium">Name &amp; Type</th>
                  <th className="py-2.5 px-3 font-medium">Farm / Field</th>
                  <th className="py-2.5 px-3 font-medium">Status</th>
                  <th className="py-2.5 px-3 font-medium">Source</th>
                  <th className="py-2.5 px-3 font-medium">Last Heartbeat</th>
                  <th className="py-2.5 px-3 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-slate-500">
                      Loading devices...
                    </td>
                  </tr>
                ) : sensors.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-slate-500">
                      No devices registered yet.
                    </td>
                  </tr>
                ) : (
                  sensors.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-3 font-mono font-medium text-slate-900">
                        {s.deviceId}
                        {s.apiKeyPrefix && (
                          <div className="text-[10px] text-slate-400">
                            Key: {s.apiKeyPrefix}...
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-medium text-slate-900">
                          {s.name}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {DEVICE_TYPES.find((t) => t.value === s.deviceType)
                            ?.label || s.deviceType}
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="text-slate-800">
                          {s.field?.name || 'Field'}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {s.farm?.name || ''} • {s.zone}
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        <StatusBadge
                          label={s.status}
                          variant={s.status === 'online' ? 'success' : 'danger'}
                        />
                      </td>
                      <td className="py-2.5 px-3">
                        <StatusBadge
                          label={s.dataSource.toUpperCase()}
                          variant={
                            s.dataSource === 'hardware' ? 'success' : 'warning'
                          }
                        />
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">
                        {s.lastCommunicationAt
                          ? new Date(s.lastCommunicationAt).toLocaleString()
                          : 'Never'}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleToggleStatus(s)}
                            className="btn-secondary text-xs py-1 px-2"
                            title="Toggle simulated online/offline status"
                          >
                            {s.status === 'online' ? (
                              <WifiOff className="w-3.5 h-3.5 text-amber-600" />
                            ) : (
                              <Wifi className="w-3.5 h-3.5 text-emerald-600" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRotateKey(s)}
                            className="btn-secondary text-xs py-1 px-2"
                            title="Generate hardware API key"
                          >
                            <KeyRound className="w-3.5 h-3.5 text-slate-600" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(s)}
                            className="btn-secondary text-xs py-1 px-2 text-red-600 hover:bg-red-50"
                            title="Delete device"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* ESP8266 / Arduino Hardware Integration Reference */}
        <div className="card p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
            <Code2 className="w-4 h-4 text-emerald-600" />
            Future ESP8266 / Arduino Hardware API Reference
          </h3>
          <p className="text-xs text-slate-600">
            Microcontrollers authenticate using headers{' '}
            <code className="px-1.5 py-0.5 bg-slate-100 rounded">
              x-device-id
            </code>{' '}
            and{' '}
            <code className="px-1.5 py-0.5 bg-slate-100 rounded">
              x-device-key
            </code>{' '}
            with ISO UTC timestamps. Local threshold safety shutoff runs
            on-device even when offline.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg p-4 text-slate-800">
            <div>
              <div className="font-semibold text-emerald-700 mb-1">
                Telemetry Ingestion
              </div>
              <div>POST /api/device/moisture</div>
              <div>POST /api/device/intrusion</div>
              <div>POST /api/device/pump-status</div>
              <div>POST /api/device/heartbeat</div>
            </div>
            <div>
              <div className="font-semibold text-emerald-700 mb-1">
                Authorized Commands
              </div>
              <div>GET /api/device/commands</div>
              <div>POST /api/device/commands/:id/ack</div>
              <div className="text-slate-500 mt-1">
                Payload:{' '}
                {'{ "moisturePercentage": 44.5, "timestamp": "2026-..." }'}
              </div>
            </div>
          </div>
        </div>

        {/* Register Modal */}
        <Modal
          open={modalOpen}
          onClose={() => setModalOpen(false)}
          title="Register New Sensor / Controller"
        >
          <form onSubmit={handleRegister} className="space-y-3">
            <div>
              <label className="label-text">Farm</label>
              <select
                required
                value={form.farmId}
                onChange={(e) => {
                  const nextFarmId = e.target.value;
                  const firstField = fields.find(
                    (f) => String(f.farm?.id || f.farmId) === String(nextFarmId)
                  );
                  setForm((p) => ({
                    ...p,
                    farmId: nextFarmId,
                    fieldId: firstField?.id ? String(firstField.id) : '',
                    zone: firstField?.zoneName || '',
                  }));
                }}
                className="input-field"
              >
                {farms.map((farm) => (
                  <option key={farm.id} value={farm.id}>
                    {farm.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-text">Field / Zone</label>
              <select
                required
                value={form.fieldId}
                onChange={(e) => {
                  const fl = fields.find(
                    (x) => String(x.id) === String(e.target.value)
                  );
                  setForm((p) => ({
                    ...p,
                    fieldId: e.target.value,
                    zone: fl?.zoneName || fl?.name || '',
                  }));
                }}
                className="input-field"
              >
                {fieldsForSelectedFarm.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label-text">Device ID</label>
                <input
                  type="text"
                  required
                  value={form.deviceId}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, deviceId: e.target.value }))
                  }
                  className="input-field"
                  placeholder="ESP-NORTH-02"
                />
              </div>
              <div>
                <label className="label-text">Device Type</label>
                <select
                  value={form.deviceType}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, deviceType: e.target.value }))
                  }
                  className="input-field"
                >
                  {DEVICE_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="label-text">Device Name</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) =>
                  setForm((p) => ({ ...p, name: e.target.value }))
                }
                className="input-field"
                placeholder="North Plot Soil Sensor"
              />
            </div>
            <div>
              <label className="label-text">Telemetry Source</label>
              <select
                value={form.dataSource}
                onChange={(e) =>
                  setForm((p) => ({ ...p, dataSource: e.target.value }))
                }
                className="input-field"
              >
                <option value="demo">Demo (Simulated)</option>
                <option value="hardware">Hardware (ESP8266 / Arduino)</option>
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="btn-secondary text-xs"
              >
                Cancel
              </button>
              <button type="submit" className="btn-primary text-xs">
                Register Device
              </button>
            </div>
          </form>
        </Modal>
      </div>
    </LocalizedContent>
  );
}
