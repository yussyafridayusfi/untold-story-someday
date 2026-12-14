import { createApp } from './app.js';
import { env } from './config.js';
import { db, pool } from './db/index.js';
import { seedJarNotes } from './db/jarNotes.js';

// The jar's curated notes are kept in code; make sure the database has the latest before serving.
try {
  await seedJarNotes(db);
} catch (err) {
  console.error('Could not seed the jar notes (have the migrations run?):', err.message);
}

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
