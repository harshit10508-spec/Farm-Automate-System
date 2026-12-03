import { useState } from 'react';
import {
  Save,
  Lock,
  Bell,
  Sliders,
  User as UserIcon,
  Database,
  RotateCcw,
  PlusCircle,
} from 'lucide-react';
import api, { getApiErrorMessage } from '../api/client';
import { Modal } from '../components/Modal';
import { useAuth } from '../context/AuthContext';
import {
  LANGUAGE_OPTIONS,
  LocalizedContent,
  useLanguage,
} from '../context/LanguageContext';

export default function SettingsPage() {
  const { user, updateUserLocal, refreshUser } = useAuth();
  const { language, setLanguage, t } = useLanguage();

  const [profile, setProfile] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
    city: user?.location?.city || 'Pune',
    state: user?.location?.state || '',
    country: user?.location?.country || 'IN',
    demoModeEnabled: user?.demoModeEnabled ?? true,
  });

  const [irrigation, setIrrigation] = useState({
    defaultMinMoisture: user?.irrigationSettings?.defaultMinMoisture ?? 30,
    defaultMaxMoisture: user?.irrigationSettings?.defaultMaxMoisture ?? 70,
    autoIrrigationEnabled:
      user?.irrigationSettings?.autoIrrigationEnabled ?? true,
    pumpFlowRateLpm: user?.irrigationSettings?.pumpFlowRateLpm ?? 45,
  });

  const [notifications, setNotifications] = useState({
    lowMoisture: user?.notificationPreferences?.lowMoisture ?? true,
    pumpEvents: user?.notificationPreferences?.pumpEvents ?? true,
    animalIntrusion: user?.notificationPreferences?.animalIntrusion ?? true,
    weatherWarnings: user?.notificationPreferences?.weatherWarnings ?? true,
    sensorDisconnected:
      user?.notificationPreferences?.sensorDisconnected ?? true,
    pushEnabled: user?.notificationPreferences?.pushEnabled ?? false,
    smsEnabled: user?.notificationPreferences?.smsEnabled ?? false,
    telegramEnabled: user?.notificationPreferences?.telegramEnabled ?? false,
    telegramChatId: user?.notificationPreferences?.telegramChatId || '',
  });

  const [passwords, setPasswords] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });

  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [demoBusy, setDemoBusy] = useState(false);
  const [resetModalOpen, setResetModalOpen] = useState(false);

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setError('');
    setMsg('');

    if (irrigation.defaultMinMoisture >= irrigation.defaultMaxMoisture) {
      setError(
        'Default minimum moisture must be less than maximum moisture.'
      );
      return;
    }

    setSaving(true);
    try {
      const res = await api.put('/auth/profile', {
        name: profile.name,
        phone: profile.phone,
        demoModeEnabled: profile.demoModeEnabled,
        location: {
          city: profile.city,
          state: profile.state,
          country: profile.country,
        },
        irrigationSettings: irrigation,
        notificationPreferences: notifications,
      });
      updateUserLocal(res.data.user);
      setMsg(res.data.message);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleGenerateSample = async () => {
    setError('');
    setMsg('');
    setDemoBusy(true);
    try {
      const res = await api.post('/demo/generate');
      setMsg(res.data.message);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setDemoBusy(false);
    }
  };

  const handleResetDemo = async () => {
    setError('');
    setMsg('');
    setDemoBusy(true);
    try {
      const res = await api.post('/demo/reset');
      await refreshUser();
      setMsg(res.data.message);
      setResetModalOpen(false);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setDemoBusy(false);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setError('');
    setMsg('');

    if (passwords.newPassword !== passwords.confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }

    try {
      const res = await api.put('/auth/password', {
        currentPassword: passwords.currentPassword,
        newPassword: passwords.newPassword,
      });
      setMsg(res.data.message);
      setPasswords({
        currentPassword: '',
        newPassword: '',
        confirmPassword: '',
      });
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  return (
    <LocalizedContent>
      <div className="space-y-6 max-w-4xl">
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

        {/* Demo Data Management Card */}
        <div className="card p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
            <Database className="w-4 h-4 text-emerald-600" />
            Demo Data Management
          </h2>
          <p className="text-xs text-slate-600">
            Generate additional simulated sensor readings or reset your demo
            workspace to a clean 14-day dataset. Resetting affects only your
            account&apos;s simulated demo records and preserves hardware devices
            and other farmers&apos; accounts.
          </p>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              disabled={demoBusy}
              onClick={handleGenerateSample}
              className="btn-secondary text-xs"
            >
              <PlusCircle className="w-3.5 h-3.5 text-emerald-600" />
              Generate Sample Data
            </button>
            <button
              type="button"
              disabled={demoBusy}
              onClick={() => setResetModalOpen(true)}
              className="btn-secondary text-xs text-red-600 hover:bg-red-50"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Demo Data
            </button>
          </div>
        </div>

        <form onSubmit={handleSaveSettings} className="space-y-6">
          <div className="card p-5">
            <h2 className="text-sm font-semibold text-slate-900 mb-3">
              {t('language')}
            </h2>
            <div className="max-w-xs">
              <label className="label-text" htmlFor="website-language">
                {t('selectLanguage')}
              </label>
              <select
                id="website-language"
                value={language}
                onChange={(event) => setLanguage(event.target.value)}
                className="input-field"
              >
                {LANGUAGE_OPTIONS.map((option) => (
                  <option key={option.code} value={option.code}>
                    {option.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Farmer Profile & Location */}
          <div className="card p-5 space-y-4">
            <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <UserIcon className="w-4 h-4 text-emerald-600" />
              Farmer Profile, Location &amp; Simulation Mode
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="label-text">Full Name</label>
                <input
                  type="text"
                  required
                  value={profile.name}
                  onChange={(e) =>
                    setProfile((p) => ({ ...p, name: e.target.value }))
                  }
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-text">
                  Phone Number (for future SMS alerts)
                </label>
                <input
                  type="text"
                  value={profile.phone}
                  onChange={(e) =>
                    setProfile((p) => ({ ...p, phone: e.target.value }))
                  }
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-text">City / Weather Location</label>
                <input
                  type="text"
                  value={profile.city}
                  onChange={(e) =>
                    setProfile((p) => ({ ...p, city: e.target.value }))
                  }
                  className="input-field"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label-text">State</label>
                  <input
                    type="text"
                    value={profile.state}
                    onChange={(e) =>
                      setProfile((p) => ({ ...p, state: e.target.value }))
                    }
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="label-text">Country Code</label>
                  <input
                    type="text"
                    value={profile.country}
                    onChange={(e) =>
                      setProfile((p) => ({ ...p, country: e.target.value }))
                    }
                    className="input-field"
                  />
                </div>
              </div>
            </div>

            <label className="flex items-center gap-2.5 pt-1 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={profile.demoModeEnabled}
                onChange={(e) =>
                  setProfile((p) => ({
                    ...p,
                    demoModeEnabled: e.target.checked,
                  }))
                }
                className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
              />
              <span>
                <strong>Enable Demo Mode Simulation</strong> (generate periodic
                simulated sensor readings in MySQL when ESP8266 hardware is not
                connected)
              </span>
            </label>
          </div>

          {/* Default Irrigation & Moisture Thresholds */}
          <div className="card p-5 space-y-4">
            <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <Sliders className="w-4 h-4 text-emerald-600" />
              Default Irrigation &amp; Moisture Thresholds
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="label-text">Default Min Moisture (%)</label>
                <input
                  type="number"
                  min="5"
                  max="80"
                  value={irrigation.defaultMinMoisture}
                  onChange={(e) =>
                    setIrrigation((p) => ({
                      ...p,
                      defaultMinMoisture: Number(e.target.value),
                    }))
                  }
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-text">Default Max Moisture (%)</label>
                <input
                  type="number"
                  min="15"
                  max="95"
                  value={irrigation.defaultMaxMoisture}
                  onChange={(e) =>
                    setIrrigation((p) => ({
                      ...p,
                      defaultMaxMoisture: Number(e.target.value),
                    }))
                  }
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-text">Default Pump Flow (L/min)</label>
                <input
                  type="number"
                  min="1"
                  max="1000"
                  value={irrigation.pumpFlowRateLpm}
                  onChange={(e) =>
                    setIrrigation((p) => ({
                      ...p,
                      pumpFlowRateLpm: Number(e.target.value),
                    }))
                  }
                  className="input-field"
                />
              </div>
            </div>
            <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={irrigation.autoIrrigationEnabled}
                onChange={(e) =>
                  setIrrigation((p) => ({
                    ...p,
                    autoIrrigationEnabled: e.target.checked,
                  }))
                }
                className="rounded border-slate-300 text-emerald-600"
              />
              <span>
                Enable automatic threshold irrigation by default on new fields
              </span>
            </label>
          </div>

          {/* Notification Preferences */}
          <div className="card p-5 space-y-4">
            <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <Bell className="w-4 h-4 text-emerald-600" />
              Notification &amp; Channel Preferences
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-700">
              {[
                ['lowMoisture', 'Low soil moisture warnings'],
                ['pumpEvents', 'Pump start and stop notifications'],
                ['animalIntrusion', 'Animal intrusion & alarm alerts'],
                ['weatherWarnings', 'Severe rainfall / weather warnings'],
                ['sensorDisconnected', 'Sensor offline / disconnected alerts'],
                ['pushEnabled', 'Browser / Mobile Push (Future Hook)'],
                ['smsEnabled', 'SMS Gateway Alerts (Future Hook)'],
                ['telegramEnabled', 'Telegram Bot Alerts (Future Hook)'],
              ].map(([key, label]) => (
                <label
                  key={key}
                  className="flex items-center gap-2 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={Boolean(notifications[key])}
                    onChange={(e) =>
                      setNotifications((p) => ({
                        ...p,
                        [key]: e.target.checked,
                      }))
                    }
                    className="rounded border-slate-300 text-emerald-600"
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
            {notifications.telegramEnabled && (
              <div className="max-w-xs">
                <label className="label-text">Telegram Chat ID</label>
                <input
                  type="text"
                  value={notifications.telegramChatId}
                  onChange={(e) =>
                    setNotifications((p) => ({
                      ...p,
                      telegramChatId: e.target.value,
                    }))
                  }
                  className="input-field"
                  placeholder="e.g., 123456789"
                />
              </div>
            )}

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={saving}
                className="btn-primary text-xs"
              >
                <Save className="w-3.5 h-3.5" />
                {saving ? 'Saving...' : 'Save All Preferences'}
              </button>
            </div>
          </div>
        </form>

        {/* Password Change */}
        <form onSubmit={handlePasswordChange} className="card p-5 space-y-4">
          <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
            <Lock className="w-4 h-4 text-emerald-600" />
            Change Account Password
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="label-text">Current Password</label>
              <input
                type="password"
                required
                value={passwords.currentPassword}
                onChange={(e) =>
                  setPasswords((p) => ({
                    ...p,
                    currentPassword: e.target.value,
                  }))
                }
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">New Password</label>
              <input
                type="password"
                minLength={6}
                required
                value={passwords.newPassword}
                onChange={(e) =>
                  setPasswords((p) => ({ ...p, newPassword: e.target.value }))
                }
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Confirm New Password</label>
              <input
                type="password"
                minLength={6}
                required
                value={passwords.confirmPassword}
                onChange={(e) =>
                  setPasswords((p) => ({
                    ...p,
                    confirmPassword: e.target.value,
                  }))
                }
                className="input-field"
              />
            </div>
          </div>
          <div className="flex justify-end">
            <button type="submit" className="btn-secondary text-xs">
              Update Password
            </button>
          </div>
        </form>

        {/* Reset Demo Data Modal */}
        <Modal
          open={resetModalOpen}
          onClose={() => setResetModalOpen(false)}
          title="Confirm Demo Data Reset"
        >
          <div className="space-y-4">
            <p className="text-xs text-slate-600 leading-relaxed">
              This clears only your simulated demo farms, readings, pump logs,
              detections, and notifications and generates a fresh 14-day demo
              dataset. Other accounts and registered hardware devices are
              preserved.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setResetModalOpen(false)}
                className="btn-secondary text-xs"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={demoBusy}
                onClick={handleResetDemo}
                className="btn-danger text-xs"
              >
                {demoBusy ? 'Resetting...' : 'Confirm Reset'}
              </button>
            </div>
          </div>
        </Modal>
      </div>
    </LocalizedContent>
  );
}
