import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Sprout, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getApiErrorMessage } from '../api/client';
import {
  LANGUAGE_OPTIONS,
  LocalizedContent,
  useLanguage,
} from '../context/LanguageContext';

export default function RegisterPage() {
  const { register } = useAuth();
  const { language, setLanguage, t } = useLanguage();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    city: 'Pune',
    country: 'IN',
    loadDemoData: true,
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (e) => {
    const value =
      e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setForm((prev) => ({ ...prev, [e.target.name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await register({
        name: form.name,
        email: form.email,
        password: form.password,
        phone: form.phone,
        demoModeEnabled: form.loadDemoData,
        loadDemoData: form.loadDemoData,
        location: {
          city: form.city,
          country: form.country,
        },
      });
      navigate('/');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Registration failed.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <LocalizedContent>
      <div className="relative min-h-screen bg-slate-50 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
        <label className="absolute top-4 right-4 flex items-center gap-2 text-xs font-medium text-slate-600">
          {t('language')}
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            aria-label={t('language')}
            className="input-field w-auto py-1.5"
          >
            {LANGUAGE_OPTIONS.map((option) => (
              <option key={option.code} value={option.code}>
                {option.name}
              </option>
            ))}
          </select>
        </label>
        <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-emerald-600 text-white mb-4">
            <Sprout className="w-6 h-6" />
          </div>
          <h2 className="text-2xl font-bold text-slate-900">
            {t('createFarmer')}
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            {t('registerSubtitle')}
          </p>
        </div>

        <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
          <div className="card p-6 sm:p-8">
            {error && (
              <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 flex items-start gap-2 text-sm text-red-700">
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="label-text">{t('fullName')}</label>
                <input
                  name="name"
                  type="text"
                  required
                  value={form.name}
                  onChange={handleChange}
                  className="input-field"
                  placeholder="Rajesh Patil"
                />
              </div>

              <div>
                <label className="label-text">{t('email')}</label>
                <input
                  name="email"
                  type="email"
                  required
                  value={form.email}
                  onChange={handleChange}
                  className="input-field"
                  placeholder="farmer@example.com"
                />
              </div>

              <div>
                <label className="label-text">{t('passwordHint')}</label>
                <input
                  name="password"
                  type="password"
                  minLength={6}
                  required
                  value={form.password}
                  onChange={handleChange}
                  className="input-field"
                  placeholder="Create a secure password"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label-text">{t('city')}</label>
                  <input
                    name="city"
                    type="text"
                    value={form.city}
                    onChange={handleChange}
                    className="input-field"
                    placeholder="Pune"
                  />
                </div>
                <div>
                  <label className="label-text">{t('countryCode')}</label>
                  <input
                    name="country"
                    type="text"
                    value={form.country}
                    onChange={handleChange}
                    className="input-field"
                    placeholder="IN"
                  />
                </div>
              </div>

              <div>
                <label className="label-text">{t('phone')}</label>
                <input
                  name="phone"
                  type="text"
                  value={form.phone}
                  onChange={handleChange}
                  className="input-field"
                  placeholder="+91 98765 43210"
                />
              </div>

              <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer pt-1">
                <input
                  name="loadDemoData"
                  type="checkbox"
                  checked={form.loadDemoData}
                  onChange={handleChange}
                  className="mt-0.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                />
                <span>
                  <strong>Start with Demo Mode &amp; Sample Farm Data</strong>{' '}
                  (automatically loads 2 farms, 4 fields, sensors, and 14 days
                  of simulated telemetry)
                </span>
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="btn-primary w-full py-2.5"
              >
                {submitting ? t('creatingAccount') : t('createAccount')}
              </button>
            </form>

            <p className="mt-5 text-center text-sm text-slate-600">
              {t('alreadyRegistered')}{' '}
              <Link
                to="/login"
                className="text-emerald-700 font-medium hover:underline"
              >
                {t('signIn')}
              </Link>
            </p>
          </div>
        </div>
      </div>
    </LocalizedContent>
  );
}
