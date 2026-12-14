import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { sql } from 'drizzle-orm';
import { env } from './config.js';
import { db } from './db/index.js';
import { errorHandler, notFoundHandler } from './middleware/error-handler.js';
import authRouter from './routes/auth.js';
import calendarRouter from './routes/calendar.js';
import { callsRouter } from './routes/calls.js';
import checkinsRouter from './routes/checkins.js';
import homeRouter from './routes/home.js';
import jarRouter from './routes/jar.js';
import { internalRouter } from './routes/internal.js';
import progressRouter from './routes/progress.js';
import lettersRouter from './routes/letters.js';
import entriesRouter from './routes/entries.js';
import exportRouter from './routes/export.js';
import moodsRouter from './routes/moods.js';
import settingsRouter from './routes/settings.js';
import tagsRouter from './routes/tags.js';

// The built web app (npm run build -w apps/web). In production the API serves it, so the site and
// its API share one address and the session cookie stays first-party.
const WEB_DIST = fileURLToPath(new URL('../../web/dist', import.meta.url));

/**
 * `options.deliverLetters` replaces the letter delivery job (the tests scope it to their own accounts);
 * `options.folderAudio` and `options.checkFile` replace the Google Drive lookups for calls.
 */
export function createApp(options = {}) {
  const app = express();

  if (env.trustProxy !== undefined) app.set('trust proxy', env.trustProxy);

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          // "Calls you may need" plays Google Drive recordings: uc?export=download redirects to
          // drive.usercontent.google.com (or a googleusercontent host), and the fallback is Drive's own
          // player in a frame. Everything else stays 'self'.
          'media-src': ["'self'", 'https://drive.google.com', 'https://drive.usercontent.google.com', 'https://*.googleusercontent.com'],
          'frame-src': ['https://drive.google.com'],
        },
      },
    }),
  );
  app.use(
    cors({
      origin: env.webOrigins,
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    }),
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  const health = async (_req, res) => {
    await db.execute(sql`select 1`);
    res.json({ ok: true });
  };

  // Every API route lives under /api, so none can clash with a page of the web app (/letters/:id is both).
  const api = express.Router();
  api.get('/health', health);
  api.use('/auth', authRouter);
  api.use('/moods', moodsRouter);
  api.use('/entries', entriesRouter);
  api.use('/tags', tagsRouter);
  api.use('/calendar', calendarRouter);
  api.use('/letters', lettersRouter);
  api.use('/calls', callsRouter(options));
  api.use('/jar', jarRouter);
  api.use('/settings', settingsRouter);
  api.use('/export', exportRouter);
  api.use('/checkins', checkinsRouter);
  api.use('/progress', progressRouter);
  api.use('/home', homeRouter);
  api.use('/internal', internalRouter(options));
  api.use(notFoundHandler);

  app.get('/health', health);
  app.use('/api', api);

  if (env.isProd && existsSync(WEB_DIST)) {
    // File names under assets/ carry a content hash, so they can be cached for good; index.html never is.
    app.use(
      express.static(WEB_DIST, {
        index: false,
        setHeaders: (res, path) => {
          res.setHeader('Cache-Control', /[\\/]assets[\\/]/.test(path) ?'public, max-age=31536000, immutable' : 'no-cache');
        },
      }),
    );
    // Any other page (/letters/abc, /settings...) is the app's to route.
    app.get('/{*page}', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile('index.html', { root: WEB_DIST });
    });
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
