import { createApp } from './app.js';
import { env } from './config.js';
import { pool } from './db/index.js';

const app = createApp();

const server = app.listen(env.API_PORT, (err) => {
  if (err) {
    console.error(`Could not start the API on port ${env.API_PORT}:`, err.message);
    process.exit(1);
  }
  console.log(`API listening on http://localhost:${env.API_PORT} (web origin: ${env.webOrigins.join(', ')})`);
});

function shutdown(signal) {
  console.log(`${signal} received, shutting down`);
  server.close(() => {
    pool.end().finally(() => process.exit(0));
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
