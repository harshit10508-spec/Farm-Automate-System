import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import { connectDB, disconnectDB, sequelize } from '../config/db.js';
import '../models/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const MIGRATIONS_DIR = path.join(__dirname, 'migrations');

async function ensureMetaTable() {
  await sequelize.query(`
    CREATE TABLE IF NOT EXISTS \`SequelizeMeta\` (
      \`name\` VARCHAR(255) NOT NULL PRIMARY KEY
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);
}

export async function runMigrations() {
  await ensureMetaTable();
  const [appliedRows] = await sequelize.query('SELECT name FROM `SequelizeMeta`');
  const applied = new Set(appliedRows.map((r) => r.name));

  const files = fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith('.js'))
    .sort();

  const queryInterface = sequelize.getQueryInterface();
  const executed = [];

  for (const file of files) {
    if (applied.has(file)) continue;

    const modUrl = pathToFileURL(path.join(MIGRATIONS_DIR, file)).href;
    const migration = await import(modUrl);
    if (typeof migration.up !== 'function') {
      throw new Error(`Migration ${file} must export an "up(queryInterface)" function.`);
    }

    await migration.up(queryInterface);
    await sequelize.query('INSERT INTO `SequelizeMeta` (name) VALUES (?)', {
      replacements: [file],
    });
    executed.push(file);
    console.log(`[Migrate] Applied migration: ${file}`);
  }

  if (executed.length === 0) {
    console.log('[Migrate] Database schema is up to date.');
  }

  return executed;
}

const isDirectExecution =
  process.argv[1] &&
  (process.argv[1].endsWith('migrate.js') || process.argv[1].endsWith('migrate.mjs'));

if (isDirectExecution) {
  (async () => {
    try {
      await connectDB();
      await runMigrations();
      await disconnectDB();
      process.exit(0);
    } catch (err) {
      console.error('[Migrate] Migration failed:', err.message);
      await disconnectDB().catch(() => {});
      process.exit(1);
    }
  })();
}
