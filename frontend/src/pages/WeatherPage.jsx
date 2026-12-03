import { useState, useEffect, useCallback } from 'react';
import {
  CloudSun,
  Wind,
  Droplets,
  CloudRain,
  MapPin,
  RefreshCw,
  Info,
  History,
} from 'lucide-react';
import api, { getApiErrorMessage } from '../api/client';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { LocalizedContent } from '../context/LanguageContext';

export default function WeatherPage() {
  const { user, refreshUser } = useAuth();
  const [weather, setWeather] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [city, setCity] = useState(user?.location?.city || 'Pune');
  const [country, setCountry] = useState(user?.location?.country || 'IN');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const loadWeather = useCallback(async (force = false) => {
    try {
      if (force) setRefreshing(true);
      const res = await api.get(`/weather${force ? '?refresh=true' : ''}`);
      setWeather(res.data.data);
      setHistory(res.data.history || []);
      setError('');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load weather data.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadWeather(false);
  }, [loadWeather]);

  const handleUpdateLocation = async (e) => {
    e.preventDefault();
    setMsg('');
    setError('');
    try {
      const res = await api.put('/weather/location', { city, country });
      setWeather(res.data.data);
      setMsg(res.data.message);
      await refreshUser();
      await loadWeather(false);
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  if (loading) {
    return (
      <LocalizedContent>
        <div className="card p-8 text-center text-sm text-slate-500">
          Fetching farm weather forecast...
        </div>
      </LocalizedContent>
    );
  }

  const curr = weather?.current || {};
  const forecast = weather?.forecast || [];

  return (
    <LocalizedContent>
      <div className="space-y-6">
        {weather?.apiNotice && (
          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2.5">
            <Info className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
            <div>{weather.apiNotice}</div>
          </div>
        )}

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

        {/* Current Weather & Location Form */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="card p-5 lg:col-span-2 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-semibold text-slate-900">
                    {weather?.locationName || 'Farm Location'}
                  </h2>
                  <StatusBadge
                    label={
                      weather?.source === 'openweather'
                        ? 'OpenWeather Live'
                        : 'DEMO WEATHER'
                    }
                    variant={
                      weather?.source === 'openweather' ? 'success' : 'warning'
                    }
                  />
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Last updated:{' '}
                  {weather?.fetchedAt
                    ? new Date(weather.fetchedAt).toLocaleString()
                    : 'Just now'}
                </p>
              </div>
              <button
                type="button"
                disabled={refreshing}
                onClick={() => loadWeather(true)}
                className="btn-secondary text-xs"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`}
                />
                Refresh Forecast
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2">
              <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-xs text-slate-500 flex items-center gap-1">
                  <CloudSun className="w-3.5 h-3.5 text-amber-600" />
                  Temperature
                </div>
                <div className="mt-1 text-2xl font-bold text-slate-900">
                  {curr.temperature ?? '--'}°C
                </div>
                <div className="text-[11px] text-slate-500 capitalize">
                  {curr.description || curr.condition}
                </div>
              </div>

              <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-xs text-slate-500 flex items-center gap-1">
                  <Droplets className="w-3.5 h-3.5 text-sky-600" />
                  Humidity
                </div>
                <div className="mt-1 text-2xl font-bold text-slate-900">
                  {curr.humidity ?? '--'}%
                </div>
                <div className="text-[11px] text-slate-500">
                  Feels like {curr.feelsLike ?? '--'}°C
                </div>
              </div>

              <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-xs text-slate-500 flex items-center gap-1">
                  <Wind className="w-3.5 h-3.5 text-slate-600" />
                  Wind Speed
                </div>
                <div className="mt-1 text-2xl font-bold text-slate-900">
                  {curr.windSpeed ?? '--'} km/h
                </div>
                <div className="text-[11px] text-slate-500">Surface wind</div>
              </div>

              <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-xs text-slate-500 flex items-center gap-1">
                  <CloudRain className="w-3.5 h-3.5 text-emerald-600" />
                  Rain Probability
                </div>
                <div className="mt-1 text-2xl font-bold text-slate-900">
                  {curr.rainfallProbability ?? 0}%
                </div>
                <div className="text-[11px] text-slate-500">
                  Next 24h outlook
                </div>
              </div>
            </div>

            <div className="p-4 rounded-lg bg-emerald-50 border border-emerald-200">
              <div className="text-xs font-semibold text-emerald-900">
                Irrigation Recommendation (Weather + Soil Moisture)
              </div>
              <p className="text-xs text-emerald-800 mt-1 leading-relaxed">
                {weather?.irrigationSuggestion}
              </p>
            </div>
          </div>

          {/* Configure Farm Location */}
          <form onSubmit={handleUpdateLocation} className="card p-5 space-y-4">
            <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <MapPin className="w-4 h-4 text-emerald-600" />
              Configure Farm Location
            </h3>
            <div>
              <label className="label-text">City / District</label>
              <input
                type="text"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="input-field"
                placeholder="e.g., Pune, Nashik, Fresno"
              />
            </div>
            <div>
              <label className="label-text">Country Code (ISO)</label>
              <input
                type="text"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="input-field"
                placeholder="e.g., IN, US"
              />
            </div>
            <button type="submit" className="btn-primary w-full text-xs">
              Update Weather Location
            </button>
          </form>
        </div>

        {/* Multi-day Forecast */}
        <div className="card p-5 space-y-4">
          <h3 className="text-sm font-semibold text-slate-900">
            Extended Weather Forecast ({forecast.length}-Day)
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
            {forecast.map((day) => (
              <div
                key={day.date}
                className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1.5"
              >
                <div className="font-semibold text-slate-900">
                  {new Date(`${day.date}T00:00:00`).toLocaleDateString(
                    undefined,
                    {
                      weekday: 'short',
                      month: 'short',
                      day: 'numeric',
                    }
                  )}
                </div>
                <div className="text-slate-600">{day.condition}</div>
                <div className="text-sm font-bold text-slate-900">
                  {day.tempMax}° / {day.tempMin}°C
                </div>
                <div className="text-[11px] text-slate-500">
                  Rain: {day.rainfallProbability}% • Hum: {day.humidity}%
                </div>
                <div className="text-[11px] text-slate-500">
                  Wind: {day.windSpeed} km/h
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Historical Weather Records */}
        {history.length > 0 && (
          <div className="card p-5 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <History className="w-4 h-4 text-emerald-600" />
              Stored Weather History
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 border-y border-slate-200">
                  <tr>
                    <th className="py-2 px-3 font-medium">Recorded At</th>
                    <th className="py-2 px-3 font-medium">Location</th>
                    <th className="py-2 px-3 font-medium">Temp</th>
                    <th className="py-2 px-3 font-medium">Humidity</th>
                    <th className="py-2 px-3 font-medium">Rain Prob.</th>
                    <th className="py-2 px-3 font-medium">Source</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {history.map((h) => (
                    <tr key={h.id}>
                      <td className="py-2 px-3 text-slate-700 whitespace-nowrap">
                        {new Date(h.fetchedAt).toLocaleString()}
                      </td>
                      <td className="py-2 px-3 text-slate-800">
                        {h.locationName}
                      </td>
                      <td className="py-2 px-3 font-medium text-slate-900">
                        {h.current?.temperature ?? '--'}°C
                      </td>
                      <td className="py-2 px-3 text-slate-700">
                        {h.current?.humidity ?? '--'}%
                      </td>
                      <td className="py-2 px-3 text-slate-700">
                        {h.current?.rainfallProbability ?? 0}%
                      </td>
                      <td className="py-2 px-3">
                        <StatusBadge
                          label={
                            h.source === 'openweather'
                              ? 'OpenWeather'
                              : 'Simulated'
                          }
                          variant={
                            h.source === 'openweather' ? 'success' : 'warning'
                          }
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </LocalizedContent>
  );
}
