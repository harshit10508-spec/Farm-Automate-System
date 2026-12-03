import jwt from 'jsonwebtoken';
import env from '../config/env.js';
import { User } from '../models/index.js';
import { AppError } from '../middleware/errorMiddleware.js';
import { seedSampleForUser } from '../seed/seedData.js';

function signToken(userId) {
  return jwt.sign({ id: userId }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });
}

export async function register(req, res, next) {
  try {
    const {
      name,
      email,
      password,
      phone,
      location,
      demoModeEnabled,
      loadDemoData,
    } = req.body;

    const normalizedEmail = email.trim().toLowerCase();
    const existing = await User.findOne({ where: { email: normalizedEmail } });
    if (existing) {
      throw new AppError('An account with this email already exists.', 409);
    }

    const user = await User.create({
      name,
      email: normalizedEmail,
      password,
      phone: phone || '',
      demoModeEnabled:
        demoModeEnabled !== undefined ? Boolean(demoModeEnabled) : true,
      ...(location ? { location } : {}),
    });

    let seeded = null;
    if (loadDemoData === true) {
      seeded = await seedSampleForUser(user);
    }

    const token = signToken(user.id);
    res.status(201).json({
      success: true,
      message: 'Farmer account registered successfully.',
      token,
      user: user.toSafeObject(),
      seeded,
    });
  } catch (err) {
    next(err);
  }
}

export async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.scope('withPassword').findOne({
      where: { email: normalizedEmail },
    });

    if (!user || !(await user.comparePassword(password))) {
      throw new AppError('Invalid email or password.', 401);
    }

    const token = signToken(user.id);
    res.json({
      success: true,
      message: 'Login successful.',
      token,
      user: user.toSafeObject(),
    });
  } catch (err) {
    next(err);
  }
}

export async function logout(_req, res) {
  res.json({
    success: true,
    message: 'Logged out successfully.',
  });
}

export async function getMe(req, res) {
  res.json({
    success: true,
    user: req.user.toSafeObject(),
  });
}

export async function updateProfile(req, res, next) {
  try {
    const allowedFields = [
      'name',
      'phone',
      'location',
      'irrigationSettings',
      'notificationPreferences',
      'demoModeEnabled',
    ];

    for (const key of allowedFields) {
      if (req.body[key] !== undefined) {
        if (
          typeof req.body[key] === 'object' &&
          !Array.isArray(req.body[key]) &&
          req.body[key] !== null
        ) {
          req.user[key] = {
            ...(req.user[key] || {}),
            ...req.body[key],
          };
        } else {
          req.user[key] = req.body[key];
        }
      }
    }

    await req.user.save();
    res.json({
      success: true,
      message: 'Settings and profile updated successfully.',
      user: req.user.toSafeObject(),
    });
  } catch (err) {
    next(err);
  }
}

export async function changePassword(req, res, next) {
  try {
    const { currentPassword, newPassword } = req.body;
    const user = await User.scope('withPassword').findByPk(req.user.id);

    if (!user || !(await user.comparePassword(currentPassword))) {
      throw new AppError('Current password is incorrect.', 400);
    }

    user.password = newPassword;
    await user.save();

    res.json({
      success: true,
      message: 'Password updated successfully.',
    });
  } catch (err) {
    next(err);
  }
}
