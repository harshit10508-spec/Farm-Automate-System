import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

function parseAllowedOrigins(rawClientUrl, rawExtraOrigins) {
  const rawList = [rawClientUrl, rawExtraOrigins]
    .filter(Boolean)
    .join(',')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const origins = new Set();

  for (const item of rawList) {
    try {
      const parsed = new URL(item);
      origins.add(parsed.origin);

      if (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') {
        const alias = new URL(parsed.origin);
        alias.hostname = parsed.hostname === 'localhost' ? '127.0.0.1' : 'localhost';
        origins.add(alias.origin);
      }
    } catch {
      // Allow plain origin strings without crashing on startup
      origins.add(item.replace(/\/+$/, ''));
    }
  }

  if (origins.size === 0) {
    origins.add('http://localhost:5173');
    origins.add('http://127.0.0.1:5173');
  }

  return Array.from(origins);
}

const nodeEnv = process.env.NODE_ENV || 'development';
const mysqlUrl = (process.env.MYSQL_URL || '').trim();

const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv,
  clientUrl: (process.env.CLIENT_URL || 'http://localhost:5173').trim(),
  allowedOrigins: parseAllowedOrigins(
    process.env.CLIENT_URL || 'http://localhost:5173',
    process.env.CORS_ORIGINS || ''
  ),

  // MySQL configuration (supports MYSQL_URL or individual MYSQL_* variables)
  mysqlUrl,
  mysqlHost: (process.env.MYSQL_HOST || '127.0.0.1').trim(),
  mysqlPort: Number(process.env.MYSQL_PORT) || 3306,
  mysqlUser: (process.env.MYSQL_USER || 'root').trim(),
  mysqlPassword: process.env.MYSQL_PASSWORD ?? '',
  mysqlDatabase: (process.env.MYSQL_DATABASE || 'smartfarm').trim(),
  mysqlSsl:
    process.env.MYSQL_SSL === 'true' ||
    mysqlUrl.toLowerCase().includes('ssl-mode=required') ||
    mysqlUrl.toLowerCase().includes('ssl=true'),
  mysqlSslRejectUnauthorized:
    process.env.MYSQL_SSL_REJECT_UNAUTHORIZED === 'true',
  mysqlPoolMax: Math.max(1, Number(process.env.MYSQL_POOL_MAX) || 10),
  mysqlPoolMin: Math.max(0, Number(process.env.MYSQL_POOL_MIN) || 0),
  autoMigrate: process.env.AUTO_MIGRATE !== 'false',

  // Auth
  jwtSecret:
    process.env.JWT_SECRET ||
    (nodeEnv === 'production'
      ? ''
      : 'smartfarm-dev-secret-change-in-production-min-32-chars'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',

  // Weather
  openWeatherApiKey: (process.env.OPENWEATHER_API_KEY || '').trim(),

  // Demo Simulator
  demoSimulatorEnabled: process.env.DEMO_SIMULATOR_ENABLED !== 'false',
  demoSimulatorIntervalMs: Math.max(
    5000,
    Number(process.env.DEMO_SIMULATOR_INTERVAL_MS) || 15000
  ),
  demoIntrusionProbability: Math.min(
    1,
    Math.max(0, Number(process.env.DEMO_INTRUSION_PROBABILITY) || 0.12)
  ),

  // Hardware Device API
  deviceTimestampToleranceSeconds:
    Number(process.env.DEVICE_TIMESTAMP_TOLERANCE_SECONDS) || 300,
};

if (env.nodeEnv === 'production' && !env.jwtSecret) {
  throw new Error('JWT_SECRET environment variable must be set in production.');
}

export default env;
