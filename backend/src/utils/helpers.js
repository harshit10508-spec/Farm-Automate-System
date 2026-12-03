import { Op } from 'sequelize';
import { validationResult } from 'express-validator';
import { AppError } from '../middleware/errorMiddleware.js';

export function validateRequest(req, _res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const details = errors.array().map((e) => ({
      field: e.path,
      message: e.msg,
    }));
    return next(new AppError(details[0].message, 400, details));
  }
  next();
}

export function parsePositiveInt(value) {
  if (value === undefined || value === null || value === '') return null;
  const num = Number(value);
  if (!Number.isInteger(num) || num <= 0) return null;
  return num;
}

export function classifyMoistureStatus(moisture, minThreshold = 30, maxThreshold = 70) {
  if (moisture < minThreshold) return 'Dry';
  if (moisture > maxThreshold) return 'Wet';
  return 'Normal';
}

export function parseDateRangeQuery(query) {
  const filter = {};
  if (query.startDate) {
    const start = new Date(query.startDate);
    if (Number.isNaN(start.getTime())) {
      throw new AppError('Invalid startDate format. Use YYYY-MM-DD or ISO 8601.', 400);
    }
    filter[Op.gte] = start;
  }
  if (query.endDate) {
    const end = new Date(query.endDate);
    if (Number.isNaN(end.getTime())) {
      throw new AppError('Invalid endDate format. Use YYYY-MM-DD or ISO 8601.', 400);
    }
    if (String(query.endDate).length <= 10) {
      end.setHours(23, 59, 59, 999);
    }
    filter[Op.lte] = end;
  }
  if (filter[Op.gte] && filter[Op.lte] && filter[Op.gte] > filter[Op.lte]) {
    throw new AppError('startDate cannot be after endDate.', 400);
  }
  return Reflect.ownKeys(filter).length > 0 ? filter : null;
}

export function getPeriodBucketKey(dateInput, period = 'daily') {
  const dt = new Date(dateInput);
  const year = dt.getFullYear();
  const month = String(dt.getMonth() + 1).padStart(2, '0');
  const day = String(dt.getDate()).padStart(2, '0');
  const hour = String(dt.getHours()).padStart(2, '0');

  if (period === 'hourly') {
    return `${year}-${month}-${day} ${hour}:00`;
  }
  if (period === 'monthly') {
    return `${year}-${month}`;
  }
  if (period === 'weekly') {
    // ISO week calculation
    const target = new Date(Date.UTC(dt.getFullYear(), dt.getMonth(), dt.getDate()));
    const dayNr = (target.getUTCDay() + 6) % 7;
    target.setUTCDate(target.getUTCDate() - dayNr + 3);
    const firstThursday = new Date(Date.UTC(target.getUTCFullYear(), 0, 4));
    const weekNo =
      1 +
      Math.round(
        ((target - firstThursday) / 86400000 -
          3 +
          ((firstThursday.getUTCDay() + 6) % 7)) /
          7
      );
    return `${target.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
  }
  return `${year}-${month}-${day}`;
}
