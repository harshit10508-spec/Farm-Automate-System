import { useState, useEffect, useCallback } from 'react';
import { Download, FileText, Plus, Filter, Clock, Droplets } from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import api, { getApiErrorMessage } from '../api/client';
import { StatusBadge, moistureVariant } from '../components/StatusBadge';
import { LocalizedContent } from '../context/LanguageContext';
import { downloadCsvFromRows, downloadPdfReport } from '../utils/exportReports';

export default function MoisturePage() {
  const [readings, setReadings] = useState([]);
  const [stats, setStats] = useState({ min: 0, max: 0, avg: 0 });
  const [currentMoisture, setCurrentMoisture] = useState(0);
  const [lastUpdatedAt, setLastUpdatedAt] = useState(null);
  const [fieldComparison, setFieldComparison] = useState([]);
  const [chartData, setChartData] = useState([]);
  const [fields, setFields] = useState([]);
  const [period, setPeriod] = useState('daily');
  const [filters, setFilters] = useState({
    fieldId: '',
    status: '',
    dataSource: '',
    startDate: '',
    endDate: '',
  });
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1 });
  const [sampleFieldId, setSampleFieldId] = useState('');
  const [sampleValue, setSampleValue] = useState('');
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const loadFields = useCallback(async () => {
    try {
      const res = await api.get('/farms');
      const list = res.data.fields || [];
      setFields(list);
      if (list.length > 0 && !sampleFieldId) {
        setSampleFieldId(String(list[0].id));
      }
    } catch {
      // Ignore
    }
  }, [sampleFieldId]);

  const loadMoisture = useCallback(async () => {
    try {
      const params = { page, limit: 15 };
      if (filters.fieldId) params.fieldId = filters.fieldId;
      if (filters.status) params.status = filters.status;
      if (filters.dataSource) params.dataSource = filters.dataSource;
      if (filters.startDate) params.startDate = filters.startDate;
      if (filters.endDate) params.endDate = filters.endDate;

      const chartParams = { period };
      if (filters.fieldId) chartParams.fieldId = filters.fieldId;
      if (filters.dataSource) chartParams.dataSource = filters.dataSource;
      if (filters.startDate) chartParams.startDate = filters.startDate;
      if (filters.endDate) chartParams.endDate = filters.endDate;

      const [tableRes, chartRes] = await Promise.all([
        api.get('/moisture', { params }),
        api.get('/moisture/charts', { params: chartParams }),
      ]);

      setReadings(tableRes.data.data || []);
      setStats(tableRes.data.stats || { min: 0, max: 0, avg: 0 });
      setCurrentMoisture(tableRes.data.currentMoisture ?? 0);
      setLastUpdatedAt(tableRes.data.lastUpdatedAt || null);
      setFieldComparison(tableRes.data.fieldComparison || []);
      setPagination(tableRes.data.pagination || { total: 0, totalPages: 1 });
      setChartData(chartRes.data.data || []);
      setError('');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to fetch moisture records.'));
    } finally {
      setLoading(false);
    }
  }, [filters, page, period]);

  useEffect(() => {
    loadFields();
  }, [loadFields]);

  useEffect(() => {
    loadMoisture();
    const onUpdated = () => loadMoisture();
    window.addEventListener('smartfarm:state-updated', onUpdated);
    return () => window.removeEventListener('smartfarm:state-updated', onUpdated);
  }, [loadMoisture]);

  const handleAddSample = async (e) => {
    e.preventDefault();
    setMessage('');
    setError('');
    try {
      const payload = {
        fieldId: sampleFieldId || undefined,
        ...(sampleValue !== '' ? { moisturePercentage: Number(sampleValue) } : {}),
      };
      const res = await api.post('/moisture/sample', payload);
      setMessage(res.data.message);
      setSampleValue('');
      await loadMoisture();
      await loadFields();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  const handleExportCsv = async () => {
    try {
      const res = await api.get('/moisture', {
        params: { ...filters, limit: 500, page: 1 },
      });
      const list = res.data.data || [];
      downloadCsvFromRows(
        'smartfarm-soil-moisture.csv',
        [
          'Timestamp',
          'Farm',
          'Field',
          'Sensor ID',
          'Moisture (%)',
          'Status',
          'Source',
        ],
        list.map((r) => [
          new Date(r.timestamp).toLocaleString(),
          r.farm?.name || 'N/A',
          r.field?.name || 'N/A',
          r.sensorId,
          r.moisturePercentage,
          r.status,
          r.dataSource,
        ])
      );
    } catch (err) {
      setError(getApiErrorMessage(err, 'CSV export failed.'));
    }
  };

  const handleExportPdf = async () => {
    try {
      const res = await api.get('/moisture', {
        params: { ...filters, limit: 500, page: 1 },
      });
      const list = res.data.data || [];
      downloadPdfReport({
        filename: 'smartfarm-soil-moisture-report.pdf',
        title: 'Soil Moisture Historical Report',
        subtitle: `Records included: ${list.length} | Generated: ${new Date().toLocaleString()}`,
        summaryItems: [
          { label: 'Current Moisture', value: `${currentMoisture}%` },
          { label: 'Minimum Moisture', value: `${stats.min}%` },
          { label: 'Maximum Moisture', value: `${stats.max}%` },
          { label: 'Average Moisture', value: `${stats.avg}%` },
          { label: 'Total Matching Records', value: pagination.total },
        ],
        columns: ['Timestamp', 'Field', 'Sensor', 'Moisture %', 'Status', 'Source'],
        rows: list.map((r) => [
          new Date(r.timestamp).toLocaleString(),
          r.field?.name || 'N/A',
          r.sensorId,
          `${r.moisturePercentage}%`,
          r.status,
          r.dataSource.toUpperCase(),
        ]),
      });
    } catch (err) {
      setError(getApiErrorMessage(err, 'PDF export failed.'));
    }
  };

  const currentStatus =
    currentMoisture < 30 ? 'Dry' : currentMoisture > 70 ? 'Wet' : 'Normal';

  return (
    <LocalizedContent>
      <div className="space-y-6">
        {/* Current Snapshot, Summary KPIs & Quick Sample Trigger */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="card p-4">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Current Moisture</span>
              <Droplets className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="mt-1 flex items-center gap-2">
              <span className="text-2xl font-bold text-slate-900">
                {currentMoisture}%
              </span>
              <StatusBadge
                label={currentStatus}
                variant={moistureVariant(currentStatus)}
              />
            </div>
            <div className="text-[11px] text-slate-500 mt-1 flex items-center gap-1">
              <Clock className="w-3 h-3" />
              {lastUpdatedAt
                ? new Date(lastUpdatedAt).toLocaleString()
                : 'No updates yet'}
            </div>
          </div>

          <div className="card p-4">
            <div className="text-xs font-medium text-slate-500">
              Average Moisture
            </div>
            <div className="mt-1 text-2xl font-bold text-slate-900">
              {stats.avg}%
            </div>
            <div className="text-xs text-slate-500 mt-1">
              From {pagination.total} simulated readings
            </div>
          </div>

          <div className="card p-4">
            <div className="text-xs font-medium text-slate-500">
              Minimum Recorded
            </div>
            <div className="mt-1 text-2xl font-bold text-red-600">
              {stats.min}%
            </div>
            <div className="text-xs text-slate-500 mt-1">
              Lowest in selected filter
            </div>
          </div>

          <div className="card p-4">
            <div className="text-xs font-medium text-slate-500">
              Maximum Recorded
            </div>
            <div className="mt-1 text-2xl font-bold text-sky-600">
              {stats.max}%
            </div>
            <div className="text-xs text-slate-500 mt-1">
              Highest in selected filter
            </div>
          </div>

          <form onSubmit={handleAddSample} className="card p-4 space-y-2">
            <div className="text-xs font-semibold text-slate-800">
              Trigger Sample Reading
            </div>
            <div className="flex gap-2">
              <select
                value={sampleFieldId}
                onChange={(e) => setSampleFieldId(e.target.value)}
                className="input-field text-xs py-1.5"
              >
                {fields.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min="0"
                max="100"
                step="0.1"
                placeholder="Auto"
                value={sampleValue}
                onChange={(e) => setSampleValue(e.target.value)}
                className="input-field w-20 text-xs py-1.5"
              />
            </div>
            <button type="submit" className="btn-primary w-full text-xs py-1.5">
              <Plus className="w-3.5 h-3.5" />
              Record Reading
            </button>
          </form>
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
            {error}
          </div>
        )}
        {message && (
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800">
            {message}
          </div>
        )}

        {/* Hourly / Daily / Weekly / Monthly Graph */}
        <div className="card p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Historical Soil Moisture Graph
              </h2>
              <p className="text-xs text-slate-500">
                Chronological readings preserved with timestamp, field, sensor ID,
                and source
              </p>
            </div>
            <div className="inline-flex rounded-lg border border-slate-200 p-1 bg-slate-50">
              {['hourly', 'daily', 'weekly', 'monthly'].map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPeriod(p)}
                  className={`px-3 py-1 text-xs font-medium rounded-md capitalize cursor-pointer ${
                    period === p
                      ? 'bg-white text-emerald-700 shadow-xs border border-slate-200'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          <div className="h-72">
            {chartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: '#64748b' }}
                  />
                  <YAxis
                    domain={[0, 100]}
                    tick={{ fontSize: 11, fill: '#64748b' }}
                  />
                  <Tooltip />
                  <Legend />
                  <Line
                    type="monotone"
                    dataKey="avg"
                    name="Avg Moisture (%)"
                    stroke="#16a34a"
                    strokeWidth={2}
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="min"
                    name="Min (%)"
                    stroke="#f59e0b"
                    strokeWidth={1.5}
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="max"
                    name="Max (%)"
                    stroke="#0284c7"
                    strokeWidth={1.5}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-lg">
                No readings in this period.
              </div>
            )}
          </div>
        </div>

        {/* Field-wise Comparison */}
        {fieldComparison.length > 0 && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="card p-5 space-y-3">
              <h2 className="text-sm font-semibold text-slate-900">
                Field-wise Moisture Comparison
              </h2>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={fieldComparison}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis
                      dataKey="fieldName"
                      tick={{ fontSize: 11, fill: '#64748b' }}
                    />
                    <YAxis
                      domain={[0, 100]}
                      tick={{ fontSize: 11, fill: '#64748b' }}
                    />
                    <Tooltip />
                    <Legend />
                    <Bar
                      dataKey="currentMoisture"
                      name="Current %"
                      fill="#16a34a"
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      dataKey="avgMoisture"
                      name="Avg %"
                      fill="#0284c7"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="card p-5 space-y-3">
              <h2 className="text-sm font-semibold text-slate-900">
                Per-Field Moisture &amp; Last Sensor Update
              </h2>
              <div className="space-y-2.5">
                {fieldComparison.map((fc) => (
                  <div
                    key={fc.fieldId}
                    className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900 truncate">
                        {fc.fieldName} ({fc.cropName})
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Range: {fc.minMoisture}% – {fc.maxMoisture}% (Avg{' '}
                        {fc.avgMoisture}%) • Thresholds: {fc.minThreshold}–
                        {fc.maxThreshold}%
                      </div>
                      <div className="text-[11px] text-slate-400">
                        Last update:{' '}
                        {fc.lastUpdatedAt
                          ? new Date(fc.lastUpdatedAt).toLocaleString()
                          : 'N/A'}
                      </div>
                    </div>
                    <div className="text-right shrink-0 flex items-center gap-2">
                      <span className="font-bold text-slate-900">
                        {fc.currentMoisture}%
                      </span>
                      <StatusBadge
                        label={fc.status}
                        variant={moistureVariant(fc.status)}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Filters + Export + Detailed Table */}
        <div className="card p-5 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Filter className="w-4 h-4 text-slate-500" />
              Moisture History Log
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleExportCsv}
                className="btn-secondary text-xs"
              >
                <Download className="w-3.5 h-3.5" />
                Export CSV
              </button>
              <button
                type="button"
                onClick={handleExportPdf}
                className="btn-secondary text-xs"
              >
                <FileText className="w-3.5 h-3.5" />
                Export PDF
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div>
              <label className="label-text">Field</label>
              <select
                value={filters.fieldId}
                onChange={(e) => {
                  setPage(1);
                  setFilters((f) => ({ ...f, fieldId: e.target.value }));
                }}
                className="input-field text-xs"
              >
                <option value="">All Fields</option>
                {fields.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-text">Status</label>
              <select
                value={filters.status}
                onChange={(e) => {
                  setPage(1);
                  setFilters((f) => ({ ...f, status: e.target.value }));
                }}
                className="input-field text-xs"
              >
                <option value="">All Statuses</option>
                <option value="Dry">Dry</option>
                <option value="Normal">Normal</option>
                <option value="Wet">Wet</option>
              </select>
            </div>
            <div>
              <label className="label-text">Data Source</label>
              <select
                value={filters.dataSource}
                onChange={(e) => {
                  setPage(1);
                  setFilters((f) => ({ ...f, dataSource: e.target.value }));
                }}
                className="input-field text-xs"
              >
                <option value="">All Sources</option>
                <option value="demo">Demo (Simulated)</option>
                <option value="hardware">Hardware (ESP8266)</option>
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
                  <th className="py-2.5 px-3 font-medium">Timestamp</th>
                  <th className="py-2.5 px-3 font-medium">Farm / Field</th>
                  <th className="py-2.5 px-3 font-medium">Sensor ID</th>
                  <th className="py-2.5 px-3 font-medium">Moisture %</th>
                  <th className="py-2.5 px-3 font-medium">Status</th>
                  <th className="py-2.5 px-3 font-medium">Source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-slate-500">
                      Loading records...
                    </td>
                  </tr>
                ) : readings.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-slate-500">
                      No moisture readings match the selected filters.
                    </td>
                  </tr>
                ) : (
                  readings.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-3 text-slate-700 whitespace-nowrap">
                        {new Date(r.timestamp).toLocaleString()}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-medium text-slate-900">
                          {r.field?.name || 'Field'}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {r.farm?.name || ''}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-700">
                        {r.sensorId}
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-slate-900">
                        {r.moisturePercentage}%
                      </td>
                      <td className="py-2.5 px-3">
                        <StatusBadge
                          label={r.status}
                          variant={moistureVariant(r.status)}
                        />
                      </td>
                      <td className="py-2.5 px-3">
                        <StatusBadge
                          label={r.dataSource.toUpperCase()}
                          variant={
                            r.dataSource === 'hardware' ? 'success' : 'warning'
                          }
                        />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="flex items-center justify-between pt-2 text-xs text-slate-600">
            <span>
              Page {page} of {pagination.totalPages} ({pagination.total} records)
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
