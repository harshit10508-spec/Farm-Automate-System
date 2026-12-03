import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Sprout, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getApiErrorMessage } from '../api/client';
import { LANGUAGE_OPTIONS, LocalizedContent, useLanguage } from '../context/LanguageContext';

export default function LoginPage() {
  const { login } = useAuth();
  const { language, setLanguage, t } = useLanguage();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(email, password);
      navigate('/');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Invalid credentials.'));
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemoAccount = () => {
    setEmail('demo@smartfarm.io');
    setPassword('SmartFarm123!');
  };

  return (
    <LocalizedContent><div className="relative min-h-screen bg-slate-50 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      <label className="absolute top-4 right-4 flex items-center gap-2 text-xs font-medium text-slate-600">
        {t('language')}
        <select value={language} onChange={(e) => setLanguage(e.target.value)} aria-label={t('language')} className="input-field w-auto py-1.5">
          {LANGUAGE_OPTIONS.map((option) => <option key={option.code} value={option.code}>{option.name}</option>)}
        </select>
      </label>
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-emerald-600 text-white mb-4">
          <Sprout className="w-6 h-6" />
        </div>
        <h2 className="text-2xl font-bold text-slate-900">
          {t('signIn')}
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          {t('signInSubtitle')}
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
              <label className="label-text" htmlFor="login-email">
                {t('email')}
              </label>
              <input
                id="login-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input-field"
                placeholder="farmer@example.com"
              />
            </div>

            <div>
              <label className="label-text" htmlFor="login-password">
                {t('password')}
              </label>
              <input
                id="login-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="input-field"
                placeholder="Enter your password"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="btn-primary w-full py-2.5"
            >
              {submitting ? t('signingIn') : t('signIn')}
            </button>
          </form>

          <div className="mt-5 pt-5 border-t border-slate-200">
            <div className="flex items-center justify-between text-xs text-slate-600 mb-2">
              <span>{t('demoAccount')}</span>
              <button
                type="button"
                onClick={fillDemoAccount}
                className="text-emerald-700 font-medium hover:underline cursor-pointer"
              >
                {t('useDemo')}
              </button>
            </div>
            <div className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
              Email: <span className="font-mono text-slate-700">demo@smartfarm.io</span>
              <br />
              Password: <span className="font-mono text-slate-700">SmartFarm123!</span>
            </div>
          </div>

          <p className="mt-5 text-center text-sm text-slate-600">
            {t('newFarmer')}{' '}
            <Link to="/register" className="text-emerald-700 font-medium hover:underline">
              {t('createAccount')}
            </Link>
          </p>
        </div>
      </div>
    </div></LocalizedContent>
  );
}
