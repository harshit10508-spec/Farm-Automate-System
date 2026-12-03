import { useState, useEffect, useCallback } from 'react';
import { Bell, Check, CheckCheck, Send } from 'lucide-react';
import api, { getApiErrorMessage } from '../api/client';
import { StatusBadge, severityVariant } from '../components/StatusBadge';
import { LocalizedContent } from '../context/LanguageContext';

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [filters, setFilters] = useState({ type: '', severity: '', read: '' });
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadNotifications = useCallback(async () => {
    try {
      const res = await api.get('/notifications', {
        params: {
          page,
          limit: 15,
          type: filters.type || undefined,
          severity: filters.severity || undefined,
          read: filters.read || undefined,
        },
      });
      setNotifications(res.data.data || []);
      setUnreadCount(res.data.unreadCount || 0);
      setPagination(res.data.pagination || { total: 0, totalPages: 1 });
      setError('');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load notifications.'));
    } finally {
      setLoading(false);
    }
  }, [filters, page]);

  useEffect(() => {
    loadNotifications();
    const onUpdated = () => loadNotifications();
    window.addEventListener('smartfarm:state-updated', onUpdated);
    return () => window.removeEventListener('smartfarm:state-updated', onUpdated);
  }, [loadNotifications]);

  const handleAcknowledge = async (id) => {
    try {
      await api.put(`/notifications/${id}/acknowledge`);
      await loadNotifications();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  const handleMarkRead = async (id) => {
    try {
      await api.put(`/notifications/${id}/read`);
      await loadNotifications();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await api.put('/notifications/read-all');
      await loadNotifications();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  return (
    <LocalizedContent>
      <div className="space-y-6">
        <div className="card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700">
              <Bell className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Notification Centre ({unreadCount} unread)
              </h2>
              <p className="text-xs text-slate-500">
                In-app alerts active; Push, Telegram &amp; SMS delivery hooks
                ready in Settings
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={unreadCount === 0}
            onClick={handleMarkAllRead}
            className="btn-secondary text-xs"
          >
            <CheckCheck className="w-3.5 h-3.5" />
            Mark All Read
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
            {error}
          </div>
        )}

        {/* Filters */}
        <div className="card p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="label-text">Alert Type</label>
            <select
              value={filters.type}
              onChange={(e) => {
                setPage(1);
                setFilters((f) => ({ ...f, type: e.target.value }));
              }}
              className="input-field text-xs"
            >
              <option value="">All Types</option>
              <option value="low_moisture">Low Moisture</option>
              <option value="pump_started">Pump Started</option>
              <option value="pump_stopped">Pump Stopped</option>
              <option value="animal_intrusion">Animal Intrusion</option>
              <option value="alarm_activated">Alarm Activated</option>
              <option value="sensor_disconnected">Sensor Disconnected</option>
              <option value="weather_warning">Weather Warning</option>
            </select>
          </div>

          <div>
            <label className="label-text">Severity</label>
            <select
              value={filters.severity}
              onChange={(e) => {
                setPage(1);
                setFilters((f) => ({ ...f, severity: e.target.value }));
              }}
              className="input-field text-xs"
            >
              <option value="">All Severities</option>
              <option value="critical">Critical</option>
              <option value="warning">Warning</option>
              <option value="info">Info</option>
            </select>
          </div>

          <div>
            <label className="label-text">Read Status</label>
            <select
              value={filters.read}
              onChange={(e) => {
                setPage(1);
                setFilters((f) => ({ ...f, read: e.target.value }));
              }}
              className="input-field text-xs"
            >
              <option value="">All</option>
              <option value="false">Unread Only</option>
              <option value="true">Read Only</option>
            </select>
          </div>
        </div>

        {/* Notification Feed */}
        <div className="card divide-y divide-slate-200">
          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Loading notifications...
            </div>
          ) : notifications.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No notifications match the selected filters.
            </div>
          ) : (
            notifications.map((n) => (
              <div
                key={n.id}
                className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                  n.read ? 'bg-white' : 'bg-emerald-50/40'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    {!n.read && (
                      <span className="w-2 h-2 rounded-full bg-emerald-600" />
                    )}
                    <span className="text-sm font-semibold text-slate-900">
                      {n.title}
                    </span>
                    <StatusBadge
                      label={n.severity}
                      variant={severityVariant(n.severity)}
                    />
                    <StatusBadge
                      label={n.type.replace(/_/g, ' ')}
                      variant="neutral"
                    />
                  </div>
                  <p className="text-xs text-slate-600">{n.message}</p>
                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
                    <span>{new Date(n.createdAt).toLocaleString()}</span>
                    <span className="inline-flex items-center gap-1">
                      <Send className="w-3 h-3" />
                      In-App: {n.channels?.inApp || 'delivered'} | Push:{' '}
                      {n.channels?.push || 'disabled'} | Telegram:{' '}
                      {n.channels?.telegram || 'disabled'} | SMS:{' '}
                      {n.channels?.sms || 'disabled'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {!n.read && (
                    <button
                      type="button"
                      onClick={() => handleMarkRead(n.id)}
                      className="btn-secondary text-xs py-1 px-2.5"
                    >
                      Mark Read
                    </button>
                  )}
                  {n.acknowledged ? (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                      <Check className="w-3.5 h-3.5" />
                      Acknowledged
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleAcknowledge(n.id)}
                      className="btn-primary text-xs py-1 px-2.5"
                    >
                      Acknowledge
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between text-xs text-slate-600">
          <span>
            Page {page} of {pagination.totalPages} ({pagination.total}{' '}
            notifications)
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
    </LocalizedContent>
  );
}
