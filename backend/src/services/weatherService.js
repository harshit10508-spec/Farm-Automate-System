import env from '../config/env.js';
import { WeatherRecord, Field } from '../models/index.js';
import { createNotification } from './notificationService.js';

function buildIrrigationSuggestion(current, forecast, avgMoisture) {
  const rainProb = current.rainfallProbability || 0;
  const upcomingRain = forecast
    .slice(0, 2)
    .some((d) => (d.rainfallProbability || 0) >= 60);

  if (rainProb >= 60 || upcomingRain) {
    return 'High probability of rainfall detected. Delay scheduled irrigation and allow natural rainfall to replenish soil moisture.';
  }
  if (avgMoisture !== null && avgMoisture < 35 && current.temperature >= 30) {
    return 'Hot and dry conditions with low soil moisture. Recommend running irrigation early morning or late evening to minimize evaporation.';
  }
  if (avgMoisture !== null && avgMoisture > 70) {
    return 'Soil moisture is currently adequate/high. Keep water pump OFF to avoid waterlogging and conserve water.';
  }
  return 'Weather conditions are moderate. Maintain standard automatic moisture threshold monitoring.';
}

export function generateSimulatedWeather(
  locationName,
  lat,
  lon,
  avgMoisture,
  reason,
  referenceDate = new Date()
) {
  const hour = referenceDate.getHours();
  const dayOffset = referenceDate.getDate();
  const baseTemp = 26 + Math.sin(hour / 4 + dayOffset * 0.3) * 4.5;
  const humidity = Math.round(54 + Math.cos(hour / 5 + dayOffset) * 10);
  const rainProb = dayOffset % 4 === 0 ? 45 : 20;

  const current = {
    temperature: Number(baseTemp.toFixed(1)),
    feelsLike: Number((baseTemp + 1.1).toFixed(1)),
    humidity,
    windSpeed: Number((10.2 + (dayOffset % 5) * 1.3).toFixed(1)),
    rainfallProbability: rainProb,
    condition: rainProb >= 40 ? 'Scattered Clouds' : 'Partly Cloudy',
    description: 'Simulated weather estimate (not live OpenWeather telemetry)',
    icon: '02d',
  };

  const conditions = [
    { cond: 'Clear', desc: 'Clear sky (simulated)', rain: 10, icon: '01d' },
    { cond: 'Partly Cloudy', desc: 'Scattered clouds (simulated)', rain: 20, icon: '02d' },
    { cond: 'Clouds', desc: 'Overcast clouds (simulated)', rain: 35, icon: '04d' },
    { cond: 'Light Rain', desc: 'Light rain showers (simulated)', rain: 65, icon: '10d' },
    { cond: 'Clear', desc: 'Sunny and warm (simulated)', rain: 10, icon: '01d' },
    { cond: 'Partly Cloudy', desc: 'Mild breeze (simulated)', rain: 15, icon: '02d' },
    { cond: 'Clear', desc: 'Clear conditions (simulated)', rain: 5, icon: '01d' },
  ];

  const forecast = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(referenceDate);
    d.setDate(d.getDate() + i);
    const c = conditions[(i + dayOffset) % conditions.length];
    return {
      date: d.toISOString().slice(0, 10),
      tempMin: Number((18.5 + ((i + dayOffset) % 4)).toFixed(1)),
      tempMax: Number((28.5 + ((i + dayOffset) % 5)).toFixed(1)),
      humidity: 50 + (((i + dayOffset) * 5) % 28),
      windSpeed: Number((9 + ((i + dayOffset) % 6) * 1.4).toFixed(1)),
      rainfallProbability: c.rain,
      condition: c.cond,
      description: c.desc,
      icon: c.icon,
    };
  });

  return {
    locationName,
    lat,
    lon,
    current,
    forecast,
    irrigationSuggestion: buildIrrigationSuggestion(current, forecast, avgMoisture),
    source: 'fallback_estimate',
    apiNotice: reason,
  };
}

export async function fetchAndStoreWeatherForUser(user, forceRefresh = false) {
  const location = user.location || {};
  const locationName =
    [location.city, location.country].filter(Boolean).join(', ') || 'Pune, IN';
  const lat = location.lat ?? 18.5204;
  const lon = location.lon ?? 73.8567;

  if (!forceRefresh) {
    const recent = await WeatherRecord.findOne({
      where: { userId: user.id },
      order: [['fetchedAt', 'DESC']],
    });
    if (
      recent &&
      Date.now() - new Date(recent.fetchedAt).getTime() < 20 * 60 * 1000 &&
      recent.locationName === locationName
    ) {
      return recent;
    }
  }

  const fields = await Field.findAll({
    where: { userId: user.id },
    raw: true,
  });
  const avgMoisture =
    fields.length > 0
      ? fields.reduce((acc, f) => acc + (f.currentMoisture ?? 50), 0) /
        fields.length
      : null;

  const apiKey = env.openWeatherApiKey;
  let weatherPayload = null;

  if (!apiKey) {
    weatherPayload = generateSimulatedWeather(
      locationName,
      lat,
      lon,
      avgMoisture,
      'Simulated Weather Mode: OPENWEATHER_API_KEY is not configured. Displaying clearly labelled simulated weather data (not live weather).'
    );
  } else {
    try {
      const queryParam = location.city
        ? `q=${encodeURIComponent(locationName)}`
        : `lat=${lat}&lon=${lon}`;

      const [currRes, forecastRes] = await Promise.all([
        fetch(
          `https://api.openweathermap.org/data/2.5/weather?${queryParam}&units=metric&appid=${apiKey}`
        ),
        fetch(
          `https://api.openweathermap.org/data/2.5/forecast?${queryParam}&units=metric&appid=${apiKey}`
        ),
      ]);

      if (!currRes.ok) {
        const errBody = await currRes.json().catch(() => ({}));
        throw new Error(errBody.message || `OpenWeather HTTP ${currRes.status}`);
      }

      const currData = await currRes.json();
      const forecastData = forecastRes.ok ? await forecastRes.json() : null;

      const dailyMap = new Map();
      if (forecastData?.list) {
        for (const item of forecastData.list) {
          const day = item.dt_txt.slice(0, 10);
          if (!dailyMap.has(day)) {
            dailyMap.set(day, {
              date: day,
              temps: [],
              humidities: [],
              winds: [],
              pops: [],
              condition: item.weather?.[0]?.main || 'Clear',
              description: item.weather?.[0]?.description || '',
              icon: item.weather?.[0]?.icon || '01d',
            });
          }
          const bucket = dailyMap.get(day);
          bucket.temps.push(item.main.temp);
          bucket.humidities.push(item.main.humidity);
          bucket.winds.push((item.wind?.speed || 0) * 3.6);
          bucket.pops.push(Math.round((item.pop || 0) * 100));
        }
      }

      const forecast = Array.from(dailyMap.values())
        .slice(0, 7)
        .map((d) => ({
          date: d.date,
          tempMin: Number(Math.min(...d.temps).toFixed(1)),
          tempMax: Number(Math.max(...d.temps).toFixed(1)),
          humidity: Math.round(
            d.humidities.reduce((a, b) => a + b, 0) / d.humidities.length
          ),
          windSpeed: Number(
            (d.winds.reduce((a, b) => a + b, 0) / d.winds.length).toFixed(1)
          ),
          rainfallProbability: Math.max(...d.pops),
          condition: d.condition,
          description: d.description,
          icon: d.icon,
        }));

      const current = {
        temperature: Number(currData.main.temp.toFixed(1)),
        feelsLike: Number(currData.main.feels_like.toFixed(1)),
        humidity: currData.main.humidity,
        windSpeed: Number(((currData.wind?.speed || 0) * 3.6).toFixed(1)),
        rainfallProbability:
          forecast[0]?.rainfallProbability ?? (currData.rain ? 80 : 10),
        condition: currData.weather?.[0]?.main || 'Clear',
        description: currData.weather?.[0]?.description || '',
        icon: currData.weather?.[0]?.icon || '01d',
      };

      weatherPayload = {
        locationName: currData.name
          ? `${currData.name}, ${currData.sys?.country || ''}`.trim()
          : locationName,
        lat: currData.coord?.lat ?? lat,
        lon: currData.coord?.lon ?? lon,
        current,
        forecast,
        irrigationSuggestion: buildIrrigationSuggestion(
          current,
          forecast,
          avgMoisture
        ),
        source: 'openweather',
        apiNotice:
          forecast.length < 7
            ? 'Showing 5-day forecast from OpenWeather standard 2.5 plan (7-day available on One Call 3.0).'
            : '',
      };
    } catch (err) {
      weatherPayload = generateSimulatedWeather(
        locationName,
        lat,
        lon,
        avgMoisture,
        `OpenWeather API unavailable (${err.message}). Displaying clearly labelled simulated fallback weather data.`
      );
    }
  }

  const record = await WeatherRecord.create({
    userId: user.id,
    ...weatherPayload,
    fetchedAt: new Date(),
  });

  if ((weatherPayload.current.rainfallProbability || 0) >= 70) {
    await createNotification({
      userId: user.id,
      type: 'weather_warning',
      title: 'Heavy Rainfall Probability Alert',
      message: `${weatherPayload.current.rainfallProbability}% rainfall probability forecasted for ${weatherPayload.locationName}. Consider pausing irrigation.`,
      severity: 'warning',
      dataSource: 'system',
    });
  }

  return record;
}
