import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import env from './config/env.js';
import { checkDBHealth } from './config/db.js';

import authRoutes from './routes/authRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import moistureRoutes from './routes/moistureRoutes.js';
import irrigationRoutes from './routes/irrigationRoutes.js';
import intrusionRoutes from './routes/intrusionRoutes.js';
import weatherRoutes from './routes/weatherRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import analyticsRoutes from './routes/analyticsRoutes.js';
import farmRoutes from './routes/farmRoutes.js';
import sensorRoutes from './routes/sensorRoutes.js';
import deviceRoutes from './routes/deviceRoutes.js';
import demoRoutes from './routes/demoRoutes.js';
import { notFoundHandler, errorHandler } from './middleware/errorMiddleware.js';

const app = express();

app.use(helmet());
app.use(
  cors({
    origin(origin, callback) {
      // Allow server-to-server requests, health checks, or hardware devices without Origin header
      if (!origin) return callback(null, true);
      if (env.allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      const err = new Error(`CORS origin not allowed: ${origin}`);
      err.statusCode = 403;
      return callback(err);
    },
    credentials: true,
  })
);
app.use(express.json({ limit: '1mb' }));
if (env.nodeEnv !== 'test') {
  app.use(morgan('dev'));
}

app.get('/api/health', async (_req, res) => {
  const dbHealth = await checkDBHealth();
  const statusCode = dbHealth.connected ? 200 : 503;
  res.status(statusCode).json({
    success: dbHealth.connected,
    service: 'SmartFarm API',
    database: dbHealth.connected ? 'connected' : 'disconnected',
    ...(dbHealth.error ? { error: dbHealth.error } : {}),
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/moisture', moistureRoutes);
app.use('/api/irrigation', irrigationRoutes);
app.use('/api/intrusions', intrusionRoutes);
app.use('/api/weather', weatherRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/farms', farmRoutes);
app.use('/api/sensors', sensorRoutes);
app.use('/api/device', deviceRoutes);
app.use('/api/demo', demoRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
