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
import checkinsRouter from './routes/checkins.js';
import homeRouter from './routes/home.js';
import progressRouter from './routes/progress.js';
import lettersRouter from './routes/letters.js';
import entriesRouter from './routes/entries.js';
import exportRouter from './routes/export.js';
import moodsRouter from './routes/moods.js';
import settingsRouter from './routes/settings.js';
import tagsRouter from './routes/tags.js';

export function createApp() {
  const app = express();

  if (env.trustProxy !== undefined) app.set('trust proxy', env.trustProxy);

  app.use(helmet());
  app.use(
    cors({
      origin: env.webOrigins,
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    }),
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  app.get('/health', async (_req, res) => {
    await db.execute(sql`select 1`);
    res.json({ ok: true });
  });

  app.use('/auth', authRouter);
  app.use('/moods', moodsRouter);
  app.use('/entries', entriesRouter);
  app.use('/tags', tagsRouter);
  app.use('/calendar', calendarRouter);
  app.use('/letters', lettersRouter);
  app.use('/settings', settingsRouter);
  app.use('/export', exportRouter);
  app.use('/checkins', checkinsRouter);
  app.use('/progress', progressRouter);
  app.use('/home', homeRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
