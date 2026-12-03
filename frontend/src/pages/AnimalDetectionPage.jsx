import { useState, useEffect, useCallback } from 'react';
import {
  ShieldAlert,
  BellRing,
  CheckCircle2,
  MapPin,
  Radio,
  Info,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import api, { getApiErrorMessage } from '../api/client';
import { StatusBadge } from '../components/StatusBadge';
import { LocalizedContent } from '../context/LanguageContext';

export default function AnimalDetectionPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState({
    farmZone: '',
    sensorType: '',
    startDate: '',
    endDate: '',
  });
  const [sampleSensorType, setSampleSensorType] = useState('PIR');
  const [sampleFieldId, setSampleFieldId] = useState('');
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');

  const loadDetections = useCallback(async () => {
    try {
      const res = await api.get('/intrusions', {
        params: {
          page,
          limit: 12,
          farmZone: filters.farmZone || undefined,
          sensorType: filters.sensorType || undefined,
          startDate: filters.startDate || undefined,
          endDate: filters.endDate || undefined,
        },
      });
      setData(res.data);
      if (res.data.zones?.length > 0 && !sampleFieldId) {
        setSampleFieldId(String(res.data.zones[0].id));
      }
      setError('');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to fetch intrusion records.'));
    } finally {
      setLoading(false);
    }
  }, [filters, page, sampleFieldId]);

  useEffect(() => {
    loadDetections();
    const onUpdated = () => loadDetections();
    window.addEventListener('smartfarm:state-updated', onUpdated);
    return () => window.removeEventListener('smartfarm:state-updated', onUpdated);
  }, [loadDetections]);

  const handleAcknowledge = async (id) => {
    setError('');
    setMsg('');
    try {
      const res = await api.put(`/intrusions/${id}/acknowledge`);
      setMsg(res.data.message);
      await loadDetections();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  const handleToggleAlarm = async (fieldId, currentStatus) => {
    setError('');
    setMsg('');
    try {
      const next = currentStatus === 'ON' ? 'OFF' : 'ON';
      const res = await api.put(`/intrusions/zones/${fieldId}/alarm`, {
        alarmStatus: next,
      });
      setMsg(res.data.message);
      await loadDetections();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  const handleTriggerSample = async (e) => {
    e.preventDefault();
    setError('');
    setMsg('');
    try {
      const res = await api.post('/intrusions/sample', {
        fieldId: sampleFieldId || undefined,
        sensorType: sampleSensorType,
        activateAlarm: true,
      });
      setMsg(res.data.message);
      await loadDetections();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  if (loading) {
    return (
      <LocalizedContent>
        <div className="card p-8 text-center text-sm text-slate-500">
          Loading perimeter security logs...
        </div>
      </LocalizedContent>
    );
  }

  const stats = data?.stats || {};
  const detections = data?.data || [];
  const zones = data?.zones || [];
  const alarmHistory = data?.alarmHistory || [];
  const pagination = data?.pagination || { total: 0, totalPages: 1 };

  return (
    <LocalizedContent>
      <div className="space-y-6">
        {/* Hardware Capabilities Disclaimer */}
        <div className="p-3.5 rounded-xl bg-slate-100 border border-slate-200 text-xs text-slate-700 flex items-start gap-2.5">
          <Info className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
          <div>
            <strong>Perimeter Sensor Scope:</strong> Farm Automate System uses PIR
            (Passive Infrared), IR, and Laser beam interruption sensors to
            detect perimeter movement. These sensors trigger deterrent alarms
            and alerts, and{' '}
            <strong>do not claim animal species identification</strong>.
          </div>
        </div>

        {/* Statistics Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="card p-4">
            <div className="text-xs font-medium text-slate-500">
              Total Detections
            </div>
            <div className="mt-1 text-2xl font-bold text-slate-900">
              {stats.totalDetections || 0}
            </div>
            <div className="text-xs text-slate-500 mt-1">
              {stats.unacknowledgedCount || 0} unacknowledged alert(s)
            </div>
          </div>
          <div className="card p-4">
            <div className="text-xs font-medium text-slate-500">
              Daily / Weekly / Monthly
            </div>
            <div className="mt-1 text-xl font-bold text-slate-900">
              {stats.dailyCount || 0} / {stats.weeklyCount || 0} /{' '}
              {stats.monthlyCount || 0}
            </div>
            <div className="text-xs text-slate-500 mt-1">
              Intrusion frequency
            </div>
          </div>
          <div className="card p-4">
            <div className="text-xs font-medium text-slate-500">
              Most Active Zone
            </div>
            <div className="mt-1 text-base font-bold text-slate-900 truncate">
              {stats.mostActiveZone?.zone || 'None'}
            </div>
            <div className="text-xs text-slate-500 mt-1">
              {stats.mostActiveZone?.count || 0} detection(s)
            </div>
          </div>

          {/* Manual Demo Trigger */}
          <form onSubmit={handleTriggerSample} className="card p-4 space-y-2">
            <div className="text-xs font-semibold text-slate-800">
              Trigger Sample Detection
            </div>
            <div className="flex gap-2">
              <select
                value={sampleFieldId}
                onChange={(e) => setSampleFieldId(e.target.value)}
                className="input-field text-xs py-1.5"
              >
                {zones.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.zoneName || z.name}
                  </option>
                ))}
              </select>
              <select
                value={sampleSensorType}
                onChange={(e) => setSampleSensorType(e.target.value)}
                className="input-field w-24 text-xs py-1.5"
              >
                <option value="PIR">PIR</option>
                <option value="IR">IR</option>
                <option value="Laser">Laser</option>
              </select>
            </div>
            <button type="submit" className="btn-primary w-full text-xs py-1.5">
              <Radio className="w-3.5 h-3.5" />
              Simulate Animal Intrusion
            </button>
          </form>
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

        {/* Zone & Trend Charts */}
        {(stats.zoneBreakdown?.length > 0 || stats.dailyTrend?.length > 0) && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="card p-5">
              <h2 className="text-sm font-semibold text-slate-900 mb-3">
                Detections by Farm Zone
              </h2>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stats.zoneBreakdown || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis
                      dataKey="zone"
                      tick={{ fontSize: 10, fill: '#64748b' }}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 11, fill: '#64748b' }}
                    />
                    <Tooltip />
                    <Bar
                      dataKey="count"
                      name="Detections"
                      fill="#16a34a"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="card p-5">
              <h2 className="text-sm font-semibold text-slate-900 mb-3">
                30-Day Intrusion Activity
              </h2>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stats.dailyTrend || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 10, fill: '#64748b' }}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 11, fill: '#64748b' }}
                    />
                    <Tooltip />
                    <Bar
                      dataKey="detections"
                      name="Events"
                      fill="#dc2626"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        )}

        {/* Farm Zone Monitoring & Alarm Controls */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="card p-5 lg:col-span-2 space-y-3">
            <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <MapPin className="w-4 h-4 text-emerald-600" />
              Farm Zone Monitoring &amp; Deterrent Alarms
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {zones.map((z) => {
                const zoneCount =
                  stats.zoneBreakdown?.find(
                    (b) => b.zone === (z.zoneName || z.name)
                  )?.count || 0;
                return (
                  <div
                    key={z.id}
                    className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 truncate">
                        {z.zoneName || z.name}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {z.farm?.name} • {zoneCount} total event(s)
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <StatusBadge
                        label={`Alarm ${z.alarmStatus}`}
                        variant={z.alarmStatus === 'ON' ? 'danger' : 'success'}
                      />
                      <button
                        type="button"
                        onClick={() => handleToggleAlarm(z.id, z.alarmStatus)}
                        className="btn-secondary text-xs py-1 px-2.5"
                      >
                        Turn {z.alarmStatus === 'ON' ? 'OFF' : 'ON'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="card p-5 space-y-3">
            <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <BellRing className="w-4 h-4 text-amber-600" />
              Alarm Activation History
            </h2>
            <div className="divide-y divide-slate-100 max-h-56 overflow-y-auto">
              {alarmHistory.length === 0 ? (
                <p className="text-xs text-slate-500 py-4">
                  No alarm activations.
                </p>
              ) : (
                alarmHistory.map((item) => (
                  <div
                    key={item.id}
                    className="py-2 flex items-center justify-between text-xs"
                  >
                    <div>
                      <div className="font-medium text-slate-800">
                        {item.farmZone}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {item.sensorType} •{' '}
                        {new Date(item.detectedAt).toLocaleString()}
                      </div>
                    </div>
                    <StatusBadge
                      label={item.acknowledged ? 'Cleared' : 'Active'}
                      variant={item.acknowledged ? 'neutral' : 'danger'}
                    />
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Detection History Table */}
        <div className="card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-red-600" />
              Detection Event History
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="label-text">Farm Zone</label>
              <select
                value={filters.farmZone}
                onChange={(e) => {
                  setPage(1);
                  setFilters((f) => ({ ...f, farmZone: e.target.value }));
                }}
                className="input-field text-xs"
              >
                <option value="">All Zones</option>
                {[...new Set(zones.map((z) => z.zoneName || z.name))].map(
                  (zn) => (
                    <option key={zn} value={zn}>
                      {zn}
                    </option>
                  )
                )}
              </select>
            </div>
            <div>
              <label className="label-text">Sensor Type</label>
              <select
                value={filters.sensorType}
                onChange={(e) => {
                  setPage(1);
                  setFilters((f) => ({ ...f, sensorType: e.target.value }));
                }}
                className="input-field text-xs"
              >
                <option value="">All Sensors</option>
                <option value="PIR">PIR</option>
                <option value="IR">IR</option>
                <option value="Laser">Laser</option>
              </select>
            </div>
            <div>
              <label className="label-text">Start Date</label>
              <input
                type="date"
                value={filters.startDate}
                onChange={(e) => {
                  setPage(1);
                  setFilters((f) => ({ ...f, startDate: e.target.value }));
                }}
                className="input-field text-xs"
              />
            </div>
            <div>
              <label className="label-text">End Date</label>
              <input
                type="date"
                value={filters.endDate}
                onChange={(e) => {
                  setPage(1);
                  setFilters((f) => ({ ...f, endDate: e.target.value }));
                }}
                className="input-field text-xs"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 border-y border-slate-200">
                <tr>
                  <th className="py-2.5 px-3 font-medium">Event ID</th>
                  <th className="py-2.5 px-3 font-medium">Date &amp; Time</th>
                  <th className="py-2.5 px-3 font-medium">Farm Zone</th>
                  <th className="py-2.5 px-3 font-medium">Sensor</th>
                  <th className="py-2.5 px-3 font-medium">Status</th>
                  <th className="py-2.5 px-3 font-medium">Alarm</th>
                  <th className="py-2.5 px-3 font-medium">Notification</th>
                  <th className="py-2.5 px-3 font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {detections.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-6 text-center text-slate-500">
                      No detection events match these filters.
                    </td>
                  </tr>
                ) : (
                  detections.map((d) => (
                    <tr key={d.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-3 font-mono font-medium text-slate-800">
                        {d.eventId}
                      </td>
                      <td className="py-2.5 px-3 text-slate-700 whitespace-nowrap">
                        {new Date(d.detectedAt).toLocaleString()}
                      </td>
                      <td className="py-2.5 px-3 text-slate-800">
                        {d.farmZone}
                      </td>
                      <td className="py-2.5 px-3">
                        <StatusBadge label={d.sensorType} variant="neutral" />
                      </td>
                      <td className="py-2.5 px-3">
                        <StatusBadge
                          label={d.detectionStatus}
                          variant={d.acknowledged ? 'success' : 'danger'}
                        />
                      </td>
                      <td className="py-2.5 px-3">
                        <StatusBadge
                          label={d.alarmStatus}
                          variant={
                            d.alarmStatus === 'ON' ? 'warning' : 'neutral'
                          }
                        />
                      </td>
                      <td className="py-2.5 px-3 text-slate-600">
                        {d.notificationDeliveryStatus}
                      </td>
                      <td className="py-2.5 px-3">
                        {d.acknowledged ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Acked
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleAcknowledge(d.id)}
                            className="btn-secondary text-xs py-1 px-2.5"
                          >
                            Acknowledge
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between pt-2 text-xs text-slate-600">
            <span>
              Page {page} of {pagination.totalPages} ({pagination.total} events)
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
      </div>
    </LocalizedContent>
  );
}
