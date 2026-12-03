import env from './config/env.js';
import { connectDB, disconnectDB } from './config/db.js';
import { runMigrations } from './db/migrate.js';
import app from './app.js';
import simulatorManager from './services/simulatorService.js';
import { seedIfEmpty } from './seed/seedData.js';

let server = null;

async function startServer() {
  try {
    await connectDB();

    if (env.autoMigrate) {
      await runMigrations();
    }

    if (env.nodeEnv !== 'test') {
      await seedIfEmpty();
    }

    server = app.listen(env.port, '0.0.0.0', () => {
      console.log(
        `[Server] SmartFarm API listening on http://0.0.0.0:${env.port} (${env.nodeEnv})`
      );
      simulatorManager.start();
    });
  } catch (err) {
    console.error('[Server] Startup failed:', err.message);
    await disconnectDB().catch(() => {});
    process.exit(1);
  }
}

async function shutdown(signal) {
  console.log(`\n[Server] Received ${signal}. Shutting down cleanly...`);
  simulatorManager.stop();
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await disconnectDB();
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

startServer();
