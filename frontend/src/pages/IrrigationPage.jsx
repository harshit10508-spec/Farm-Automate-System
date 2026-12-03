import { useState, useEffect, useCallback } from 'react';
import { Power, AlertTriangle, Sliders, Clock, Droplets } from 'lucide-react';
import api, { getApiErrorMessage } from '../api/client';
import { StatusBadge } from '../components/StatusBadge';
import { Modal } from '../components/Modal';
import { useAuth } from '../context/AuthContext';
import { LocalizedContent } from '../context/LanguageContext';

export default function IrrigationPage() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [fieldFilter, setFieldFilter] = useState('');
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [confirmPumpModal, setConfirmPumpModal] = useState(null);
  const [configEdits, setConfigEdits] = useState({});

  const loadIrrigation = useCallback(async () => {
    try {
      const res = await api.get('/irrigation', {
        params: { page, limit: 12, fieldId: fieldFilter || undefined },
      });
      setData(res.data);
      const initialEdits = {};
      (res.data.fields || []).forEach((f) => {
        initialEdits[f.id] = {
          irrigationMode: f.irrigationMode,
          minMoistureThreshold: f.minMoistureThreshold,
          maxMoistureThreshold: f.maxMoistureThreshold,
          pumpFlowRateLpm: f.pumpFlowRateLpm || 45,
        };
      });
      setConfigEdits((prev) => ({ ...initialEdits, ...prev }));
      setError('');
    } catch (err) {
      setError(
        getApiErrorMessage(err, 'Failed to load irrigation management.')
      );
    } finally {
      setLoading(false);
    }
  }, [page, fieldFilter]);

  useEffect(() => {
    loadIrrigation();
    const onUpdated = () => loadIrrigation();
    window.addEventListener('smartfarm:state-updated', onUpdated);
    return () => window.removeEventListener('smartfarm:state-updated', onUpdated);
  }, [loadIrrigation]);

  const handlePumpCommand = async (field, action, confirmed = false) => {
    setError('');
    setMsg('');
    try {
      const res = await api.post('/irrigation/pump', {
        fieldId: field.id,
        action,
        confirmed,
      });
      setMsg(res.data.message);
      setConfirmPumpModal(null);
      await loadIrrigation();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  const handleSaveFieldConfig = async (fieldId) => {
    setError('');
    setMsg('');
    try {
      const cfg = configEdits[fieldId];
      const res = await api.put(`/irrigation/fields/${fieldId}`, cfg);
      setMsg(res.data.message);
      await loadIrrigation();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  if (loading) {
    return (
      <LocalizedContent>
        <div className="card p-8 text-center text-sm text-slate-500">
          Loading irrigation controls...
        </div>
      </LocalizedContent>
    );
  }

  const summary = data?.summary || {};
  const fields = data?.fields || [];
  const logs = data?.logs || [];
  const pagination = data?.pagination || { total: 0, totalPages: 1 };

  return (
    <LocalizedContent>
      <div className="space-y-6">
        {/* Running Time & Water Summary */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            { title: 'Today', item: summary.daily },
            { title: 'Last 7 Days', item: summary.weekly },
            { title: 'Last 30 Days', item: summary.monthly },
          ].map((block) => (
            <div key={block.title} className="card p-4">
              <div className="text-xs font-medium text-slate-500">
                {block.title} Irrigation Summary
              </div>
              <div className="mt-2 flex items-baseline justify-between">
                <div className="text-xl font-bold text-slate-900">
                  {block.item?.runningHours || 0} hrs{' '}
                  <span className="text-xs font-normal text-slate-500">
                    ({block.item?.runningMinutes || 0} min)
                  </span>
                </div>
                <div className="text-xs font-medium text-emerald-700">
                  {block.item?.waterLiters || 0} L est.
                </div>
              </div>
              <div className="mt-1 text-xs text-slate-500">
                {block.item?.cycles || 0} pump cycle(s)
              </div>
            </div>
          ))}
        </div>

        {/* Hardware communication safety note */}
        <div className="p-3.5 rounded-xl bg-slate-100 border border-slate-200 text-xs text-slate-700 flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <strong>Simulated Pump Controls (Demo Mode):</strong> All water pump
            ON/OFF actions, cycle durations, and water consumption estimates are
            simulated locally in your browser. Automatic threshold protection
            starts/stops pumps when simulated moisture crosses configured limits.
          </div>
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

        {/* Per-Field Pump Controls & Thresholds */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {fields.map((field) => {
            const cfg = configEdits[field.id] || field;
            return (
              <div key={field.id} className="card p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      {field.name}
                    </h3>
                    <p className="text-xs text-slate-500">
                      {field.farm?.name} • {field.cropName} ({field.soilType})
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge
                      label={`Moisture: ${field.currentMoisture ?? 0}%`}
                      variant="info"
                    />
                    <StatusBadge
                      label={`Pump ${field.pumpStatus}`}
                      variant={field.pumpStatus === 'ON' ? 'success' : 'neutral'}
                    />
                  </div>
                </div>

                {/* Manual Pump Buttons */}
                <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <div className="text-xs text-slate-600 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" />
                    Last run:{' '}
                    {field.lastIrrigationAt
                      ? new Date(field.lastIrrigationAt).toLocaleString()
                      : 'Never'}
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={field.pumpStatus === 'ON'}
                      onClick={() => setConfirmPumpModal(field)}
                      className="btn-primary text-xs py-1.5 px-3"
                    >
                      <Power className="w-3.5 h-3.5" />
                      Start Pump
                    </button>
                    <button
                      type="button"
                      disabled={field.pumpStatus === 'OFF'}
                      onClick={() => handlePumpCommand(field, 'OFF', true)}
                      className="btn-danger text-xs py-1.5 px-3"
                    >
                      Stop Pump
                    </button>
                  </div>
                </div>

                {/* Threshold & Mode Configuration */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                  <div>
                    <label className="label-text">Mode</label>
                    <select
                      value={cfg.irrigationMode}
                      onChange={(e) =>
                        setConfigEdits((prev) => ({
                          ...prev,
                          [field.id]: {
                            ...prev[field.id],
                            irrigationMode: e.target.value,
                          },
                        }))
                      }
                      className="input-field text-xs py-1.5"
                    >
                      <option value="automatic">Automatic</option>
                      <option value="manual">Manual</option>
                    </select>
                  </div>
                  <div>
                    <label className="label-text">Min % (ON)</label>
                    <input
                      type="number"
                      min="5"
                      max="80"
                      value={cfg.minMoistureThreshold}
                      onChange={(e) =>
                        setConfigEdits((prev) => ({
                          ...prev,
                          [field.id]: {
                            ...prev[field.id],
                            minMoistureThreshold: Number(e.target.value),
                          },
                        }))
                      }
                      className="input-field text-xs py-1.5"
                    />
                  </div>
                  <div>
                    <label className="label-text">Max % (OFF)</label>
                    <input
                      type="number"
                      min="15"
                      max="95"
                      value={cfg.maxMoistureThreshold}
                      onChange={(e) =>
                        setConfigEdits((prev) => ({
                          ...prev,
                          [field.id]: {
                            ...prev[field.id],
                            maxMoistureThreshold: Number(e.target.value),
                          },
                        }))
                      }
                      className="input-field text-xs py-1.5"
                    />
                  </div>
                  <div>
                    <label className="label-text">Flow (L/min)</label>
                    <input
                      type="number"
                      min="1"
                      max="1000"
                      value={cfg.pumpFlowRateLpm}
                      onChange={(e) =>
                        setConfigEdits((prev) => ({
                          ...prev,
                          [field.id]: {
                            ...prev[field.id],
                            pumpFlowRateLpm: Number(e.target.value),
                          },
                        }))
                      }
                      className="input-field text-xs py-1.5"
                    />
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => handleSaveFieldConfig(field.id)}
                    className="btn-secondary text-xs py-1.5"
                  >
                    <Sliders className="w-3.5 h-3.5" />
                    Save Thresholds &amp; Mode
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Complete Pump History Table */}
        <div className="card p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <Droplets className="w-4 h-4 text-emerald-600" />
              Complete Pump Start / Stop History
            </h2>
            <select
              value={fieldFilter}
              onChange={(e) => {
                setPage(1);
                setFieldFilter(e.target.value);
              }}
              className="input-field sm:w-56 text-xs"
            >
              <option value="">All Fields</option>
              {fields.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 border-y border-slate-200">
                <tr>
                  <th className="py-2.5 px-3 font-medium">Field</th>
                  <th className="py-2.5 px-3 font-medium">Start Timestamp</th>
                  <th className="py-2.5 px-3 font-medium">Stop Timestamp</th>
                  <th className="py-2.5 px-3 font-medium">Duration</th>
                  <th className="py-2.5 px-3 font-medium">Activation</th>
                  <th className="py-2.5 px-3 font-medium">Est. Water</th>
                  <th className="py-2.5 px-3 font-medium">Status</th>
                  <th className="py-2.5 px-3 font-medium">Source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-6 text-center text-slate-500">
                      No pump cycles recorded yet.
                    </td>
                  </tr>
                ) : (
                  logs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-3 font-medium text-slate-900">
                        {log.field?.name || 'Field'}
                      </td>
                      <td className="py-2.5 px-3 text-slate-700 whitespace-nowrap">
                        {new Date(log.startTime).toLocaleString()}
                      </td>
                      <td className="py-2.5 px-3 text-slate-700 whitespace-nowrap">
                        {log.stopTime
                          ? new Date(log.stopTime).toLocaleString()
                          : 'Active'}
                      </td>
                      <td className="py-2.5 px-3 text-slate-700">
                        {log.status === 'running'
                          ? 'Running'
                          : `${log.durationSeconds}s (${(
                              log.durationSeconds / 60
                            ).toFixed(1)} min)`}
                      </td>
                      <td className="py-2.5 px-3 capitalize text-slate-700">
                        {log.activationReason.replace('_', ' ')}
                      </td>
                      <td className="py-2.5 px-3 font-medium text-slate-800">
                        {log.estimatedWaterLiters || 0} L
                      </td>
                      <td className="py-2.5 px-3">
                        <StatusBadge
                          label={log.status}
                          variant={log.status === 'running' ? 'success' : 'neutral'}
                        />
                      </td>
                      <td className="py-2.5 px-3">
                        <StatusBadge
                          label={log.dataSource.toUpperCase()}
                          variant={
                            log.dataSource === 'hardware' ? 'success' : 'warning'
                          }
                        />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between pt-2 text-xs text-slate-600">
            <span>
              Page {page} of {pagination.totalPages} ({pagination.total} cycles)
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="btn-secondary text-xs py-1 px-3"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page >= pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="btn-secondary text-xs py-1 px-3"
              >
                Next
              </button>
            </div>
          </div>
        </div>

        {/* Safety Confirmation Modal */}
        <Modal
          open={Boolean(confirmPumpModal)}
          onClose={() => setConfirmPumpModal(null)}
          title="Confirm Manual Pump Activation"
        >
          <div className="space-y-4">
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
              <div>
                You are about to manually activate the water pump for{' '}
                <strong>{confirmPumpModal?.name}</strong>. Verify that the water
                line and valves are clear before proceeding.
                {!user?.demoModeEnabled &&
                  ' A secure command will be queued for the field ESP8266 pump controller.'}
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmPumpModal(null)}
                className="btn-secondary text-xs"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handlePumpCommand(confirmPumpModal, 'ON', true)}
                className="btn-primary text-xs"
              >
                Confirm &amp; Start Pump
              </button>
            </div>
          </div>
        </Modal>
      </div>
    </LocalizedContent>
  );
}
