// Vercel runs this file as one serverless function. vercel.json sends /api/* and /health here; the
// built web app (apps/web/dist) is served by Vercel's CDN, so the site and its API share one address.
import { createApp } from '../apps/api/src/app.js';
import { db } from '../apps/api/src/db/index.js';
import { seedJarNotes } from '../apps/api/src/db/jarNotes.js';

const app = createApp();

// Same as apps/api/src/index.js: keep the jar's curated notes in step with the code, once per cold start.
const seeded = seedJarNotes(db).catch((err) => {
  console.error('Could not seed the jar notes (have the migrations run?):', err.message);
});

export default async function handler(req, res) {
  await seeded;
  return app(req, res);
}
