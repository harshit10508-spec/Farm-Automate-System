import mysql from 'mysql2/promise';
import { Sequelize } from 'sequelize';
import env from './env.js';

function resolveMysqlConfig() {
  let host = env.mysqlHost;
  let port = env.mysqlPort;
  let user = env.mysqlUser;
  let password = env.mysqlPassword;
  let database = env.mysqlDatabase;
  let sslEnabled = env.mysqlSsl;

  if (env.mysqlUrl) {
    let parsed;
    try {
      parsed = new URL(env.mysqlUrl);
    } catch {
      throw new Error('MYSQL_URL is not a valid URL. Expected format: mysql://user:pass@host:3306/dbname');
    }
    host = parsed.hostname || host;
    port = parsed.port ? Number(parsed.port) : 3306;
    user = decodeURIComponent(parsed.username || user);
    password = decodeURIComponent(parsed.password || password);
    const dbFromPath = parsed.pathname.replace(/^\/+/, '');
    if (dbFromPath) database = dbFromPath;

    const sslParam = (
      parsed.searchParams.get('ssl-mode') ||
      parsed.searchParams.get('sslmode') ||
      parsed.searchParams.get('ssl') ||
      ''
    ).toLowerCase();
    if (['required', 'true', '1', 'verify_ca', 'verify_identity'].includes(sslParam)) {
      sslEnabled = true;
    }
  }

  if (env.nodeEnv === 'production' && !env.mysqlUrl && !process.env.MYSQL_HOST) {
    throw new Error(
      'MySQL configuration missing in production. Set MYSQL_URL or MYSQL_HOST, MYSQL_PORT, MYSQL_USER, MYSQL_PASSWORD, and MYSQL_DATABASE.'
    );
  }

  if (!database) {
    throw new Error('MYSQL_DATABASE (or database name in MYSQL_URL) must be specified.');
  }

  const ssl = sslEnabled
    ? { rejectUnauthorized: env.mysqlSslRejectUnauthorized }
    : undefined;

  return { host, port, user, password, database, ssl };
}

const dbConfig = resolveMysqlConfig();

let pool = null;

export function getPool() {
  if (!pool) {
    pool = mysql.createPool({
      host: dbConfig.host,
      port: dbConfig.port,
      user: dbConfig.user,
      password: dbConfig.password,
      database: dbConfig.database,
      waitForConnections: true,
      connectionLimit: env.mysqlPoolMax,
      queueLimit: 0,
      enableKeepAlive: true,
      keepAliveInitialDelay: 0,
      ...(dbConfig.ssl ? { ssl: dbConfig.ssl } : {}),
    });
  }
  return pool;
}

export const sequelize = new Sequelize(
  dbConfig.database,
  dbConfig.user,
  dbConfig.password,
  {
    host: dbConfig.host,
    port: dbConfig.port,
    dialect: 'mysql',
    dialectModule: mysql,
    logging: false,
    pool: {
      max: env.mysqlPoolMax,
      min: env.mysqlPoolMin,
      acquire: 30000,
      idle: 10000,
    },
    dialectOptions: {
      decimalNumbers: true,
      connectTimeout: 15000,
      ...(dbConfig.ssl ? { ssl: dbConfig.ssl } : {}),
    },
    define: {
      underscored: true,
      timestamps: true,
    },
  }
);

async function ensureDatabaseExistsIfPermitted() {
  let adminConn;
  try {
    adminConn = await mysql.createConnection({
      host: dbConfig.host,
      port: dbConfig.port,
      user: dbConfig.user,
      password: dbConfig.password,
      connectTimeout: 10000,
      ...(dbConfig.ssl ? { ssl: dbConfig.ssl } : {}),
    });
    const safeDbName = dbConfig.database.replace(/`/g, '');
    await adminConn.query(
      `CREATE DATABASE IF NOT EXISTS \`${safeDbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
    );
  } catch (err) {
    // Managed cloud MySQL providers (Aiven, TiDB, etc.) often restrict CREATE DATABASE
    // because the database is already provisioned. Re-throw only network/auth errors.
    if (
      err.code === 'ECONNREFUSED' ||
      err.code === 'ENOTFOUND' ||
      err.code === 'ETIMEDOUT' ||
      err.code === 'ER_ACCESS_DENIED_ERROR'
    ) {
      throw err;
    }
  } finally {
    if (adminConn) {
      await adminConn.end().catch(() => {});
    }
  }
}

function formatConnectionError(err) {
  const target = `${dbConfig.host}:${dbConfig.port}/${dbConfig.database}`;
  if (err.code === 'ECONNREFUSED') {
    return `Cannot connect to MySQL at ${target} (connection refused). Ensure MySQL is running and MYSQL_HOST/MYSQL_PORT are correct.`;
  }
  if (err.code === 'ENOTFOUND') {
    return `MySQL host "${dbConfig.host}" could not be resolved. Check MYSQL_HOST or MYSQL_URL.`;
  }
  if (err.code === 'ER_ACCESS_DENIED_ERROR') {
    return `MySQL access denied for user "${dbConfig.user}" at ${dbConfig.host}:${dbConfig.port}. Verify MYSQL_USER and MYSQL_PASSWORD.`;
  }
  if (err.code === 'ER_BAD_DB_ERROR') {
    return `MySQL database "${dbConfig.database}" does not exist and could not be auto-created. Create it first on your MySQL host.`;
  }
  return `MySQL connection failed (${target}): ${err.message}`;
}

export async function connectDB() {
  try {
    await ensureDatabaseExistsIfPermitted();
    const activePool = getPool();
    const conn = await activePool.getConnection();
    await conn.ping();
    conn.release();

    await sequelize.authenticate();
    console.log(
      `[DB] Connected to MySQL (${dbConfig.host}:${dbConfig.port}/${dbConfig.database})`
    );
    return sequelize;
  } catch (err) {
    const friendly = formatConnectionError(err);
    console.error(`[DB] ${friendly}`);
    const wrapped = new Error(friendly);
    wrapped.cause = err;
    throw wrapped;
  }
}

export async function checkDBHealth() {
  try {
    await sequelize.query('SELECT 1 AS ok');
    return { connected: true, database: dbConfig.database };
  } catch (err) {
    return { connected: false, error: err.message };
  }
}

export async function disconnectDB() {
  await sequelize.close().catch(() => {});
  if (pool) {
    await pool.end().catch(() => {});
    pool = null;
  }
}
