import { WeatherRecord } from '../models/index.js';
import { fetchAndStoreWeatherForUser } from '../services/weatherService.js';

export async function getWeather(req, res, next) {
  try {
    const forceRefresh = req.query.refresh === 'true';
    const record = await fetchAndStoreWeatherForUser(req.user, forceRefresh);
    const history = await WeatherRecord.findAll({
      where: { userId: req.user.id },
      order: [['fetchedAt', 'DESC']],
      limit: 7,
      attributes: ['id', 'locationName', 'current', 'source', 'fetchedAt'],
      raw: true,
    });

    res.json({
      success: true,
      data: record,
      history,
    });
  } catch (err) {
    next(err);
  }
}

export async function updateWeatherLocation(req, res, next) {
  try {
    const { city, state, country, lat, lon } = req.body;
    const prev = req.user.location || {};
    req.user.location = {
      city: city || prev.city || 'Pune',
      state: state !== undefined ? state : prev.state || '',
      country: country || prev.country || 'IN',
      lat: lat !== undefined ? Number(lat) : prev.lat ?? 18.5204,
      lon: lon !== undefined ? Number(lon) : prev.lon ?? 73.8567,
    };
    await req.user.save();

    const record = await fetchAndStoreWeatherForUser(req.user, true);

    res.json({
      success: true,
      message: `Weather location updated to ${record.locationName}.`,
      data: record,
      location: req.user.location,
    });
  } catch (err) {
    next(err);
  }
}
