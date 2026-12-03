import { useState, useEffect, useCallback } from 'react';
import { Download, FileText } from 'lucide-react';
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
import { downloadCsvFromRows, downloadPdfReport } from '../utils/exportReports';
import { LocalizedContent } from '../context/LanguageContext';

export default function AnalyticsPage() {
  const [period, setPeriod] = useState('daily');
  const [fieldId, setFieldId] = useState('');
  const [fields, setFields] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadFields = useCallback(async () => {
    try {
      const res = await api.get('/farms');
      setFields(res.data.fields || []);
    } catch {
      // Ignore
    }
  }, []);

  const loadAnalytics = useCallback(async () => {
    try {
      const res = await api.get('/analytics', {
        params: { period, fieldId: fieldId || undefined },
      });
      setAnalytics(res.data);
      setError('');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load analytics.'));
    } finally {
      setLoading(false);
    }
  }, [period, fieldId]);

  useEffect(() => {
    loadFields();
  }, [loadFields]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const summary = analytics?.summary || {};
  const charts = analytics?.charts || {};

  const buildUnifiedRows = () => {
    const mMap = Object.fromEntries(
      (charts.moistureSeries || []).map((m) => [m.label, m])
    );
    const pMap = Object.fromEntries(
      (charts.pumpSeries || []).map((p) => [p.label, p])
    );
    const iMap = Object.fromEntries(
      (charts.intrusionSeries || []).map((i) => [i.label, i])
    );
    const labels = [
      ...new Set([
        ...Object.keys(mMap),
        ...Object.keys(pMap),
        ...Object.keys(iMap),
      ]),
    ].sort();

    return labels.map((label) => {
      const m = mMap[label] || {};
      const p = pMap[label] || {};
      const i = iMap[label] || {};
      return [
        label,
        m.min ?? 0,
        m.max ?? 0,
        m.avg ?? 0,
        p.cycles ?? 0,
        p.runningHours ?? 0,
        p.waterLiters ?? 0,
        i.detections ?? 0,
      ];
    });
  };

  const handleExportCsv = () => {
    downloadCsvFromRows(
      `smartfarm-analytics-${period}.csv`,
      [
        'Period',
        'Min Moisture (%)',
        'Max Moisture (%)',
        'Avg Moisture (%)',
        'Irrigation Cycles',
        'Pump Hours',
        'Water (L)',
        'Animal Intrusions',
      ],
      buildUnifiedRows()
    );
  };

  const handleExportPdf = () => {
    downloadPdfReport({
      filename: `smartfarm-analytics-${period}.pdf`,
      title: `Farm Analytics Report (${period.toUpperCase()})`,
      subtitle: `Generated on ${new Date().toLocaleString()}`,
      summaryItems: [
        { label: 'Min Soil Moisture', value: `${summary.minMoisture || 0}%` },
        { label: 'Max Soil Moisture', value: `${summary.maxMoisture || 0}%` },
        { label: 'Avg Soil Moisture', value: `${summary.avgMoisture || 0}%` },
        { label: 'Total Water Usage', value: `${summary.totalWaterLiters || 0} L` },
        { label: 'Total Pump Hours', value: `${summary.totalRunningHours || 0} hrs` },
        { label: 'Total Intrusion Events', value: summary.totalIntrusions || 0 },
      ],
      columns: [
        'Period',
        'Min %',
        'Max %',
        'Avg %',
        'Cycles',
        'Pump Hrs',
        'Water (L)',
        'Intrusions',
      ],
      rows: buildUnifiedRows(),
    });
  };

  return (
    <LocalizedContent><div className="space-y-6">
      {/* Controls & Exports */}
      <div className="card p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex rounded-lg border border-slate-200 p-1 bg-slate-50">
            {['daily', 'weekly', 'monthly'].map((p) => (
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

          <select
            value={fieldId}
            onChange={(e) => setFieldId(e.target.value)}
            className="input-field w-48 text-xs py-1.5"
          >
            <option value="">All Fields</option>
            {fields.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex gap-2">
          <button type="button" onClick={handleExportCsv} className="btn-secondary text-xs">
            <Download className="w-3.5 h-3.5" />
            Download CSV
          </button>
          <button type="button" onClick={handleExportPdf} className="btn-primary text-xs">
            <FileText className="w-3.5 h-3.5" />
            Download PDF
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
        <div className="card p-4">
          <div className="text-xs text-slate-500">Min Moisture</div>
          <div className="mt-1 text-xl font-bold text-red-600">
            {summary.minMoisture || 0}%
          </div>
        </div>
        <div className="card p-4">
          <div className="text-xs text-slate-500">Max Moisture</div>
          <div className="mt-1 text-xl font-bold text-sky-600">
            {summary.maxMoisture || 0}%
          </div>
        </div>
        <div className="card p-4">
          <div className="text-xs text-slate-500">Avg Moisture</div>
          <div className="mt-1 text-xl font-bold text-emerald-700">
            {summary.avgMoisture || 0}%
          </div>
        </div>
        <div className="card p-4">
          <div className="text-xs text-slate-500">Water Consumed</div>
          <div className="mt-1 text-xl font-bold text-slate-900">
            {summary.totalWaterLiters || 0} L
          </div>
        </div>
        <div className="card p-4">
          <div className="text-xs text-slate-500">Pump Hours / Cycles</div>
          <div className="mt-1 text-xl font-bold text-slate-900">
            {summary.totalRunningHours || 0}h / {summary.totalCycles || 0}
          </div>
        </div>
        <div className="card p-4">
          <div className="text-xs text-slate-500">Animal Intrusions</div>
          <div className="mt-1 text-xl font-bold text-amber-600">
            {summary.totalIntrusions || 0}
          </div>
        </div>
      </div>

      {loading ? (
        <div className="card p-8 text-center text-sm text-slate-500">
          Generating analytics charts...
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Moisture History */}
          <div className="card p-5">
            <h3 className="text-sm font-semibold text-slate-900 mb-4">
              Historical Soil Moisture (Min / Avg / Max)
            </h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={charts.moistureSeries || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="avg" name="Avg %" stroke="#16a34a" strokeWidth={2} />
                  <Line type="monotone" dataKey="min" name="Min %" stroke="#f59e0b" />
                  <Line type="monotone" dataKey="max" name="Max %" stroke="#0284c7" />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Water Consumption */}
          <div className="card p-5">
            <h3 className="text-sm font-semibold text-slate-900 mb-4">
              Water Consumption (Liters)
            </h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={charts.pumpSeries || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip />
                  <Bar dataKey="waterLiters" name="Water (L)" fill="#0284c7" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Pump Running Hours & Irrigation Cycles */}
          <div className="card p-5">
            <h3 className="text-sm font-semibold text-slate-900 mb-4">
              Pump Running Hours &amp; Irrigation Cycles
            </h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={charts.pumpSeries || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="runningHours" name="Hours" fill="#16a34a" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="cycles" name="Cycles" fill="#86efac" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Animal Intrusion Frequency */}
          <div className="card p-5">
            <h3 className="text-sm font-semibold text-slate-900 mb-4">
              Animal Intrusion Frequency
            </h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={charts.intrusionSeries || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip />
                  <Bar dataKey="detections" name="Detections" fill="#dc2626" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}
    </div></LocalizedContent>
  );
}
