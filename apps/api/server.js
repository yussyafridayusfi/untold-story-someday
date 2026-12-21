// Vercel's entry point for the API. It looks for an Express app in a few fixed places (app.js,
// index.js, server.js, then src/app.js) and serves the default export. src/app.js only exports the
// createApp function, so this file builds the app and exports it. Local dev still uses src/index.js.
import 'express';
import { createApp } from './src/app.js';
import { db } from './src/db/index.js';
import { seedJarNotes } from './src/db/jarNotes.js';

// Same as src/index.js: keep the jar's curated notes in step with the code, once per cold start.
try {
  await seedJarNotes(db);
} catch (err) {
  console.error('Could not seed the jar notes (have the migrations run?):', err.message);
}

export default createApp();
