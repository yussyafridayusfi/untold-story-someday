import { fileURLToPath } from 'node:url';
import { config as loadEnv } from 'dotenv';
import { z } from 'zod';

// One .env at the repo root is shared by docker compose, the API and Vite.
loadEnv({ path: fileURLToPath(new URL('../../../.env', import.meta.url)), quiet: true });

const EXAMPLE_SECRET = 'replace-me-with-a-long-random-string-of-48-bytes';

const EnvSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    API_PORT: z.coerce.number().int().positive().default(4000),
    DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
    WEB_ORIGIN: z.string().min(1).default('http://localhost:5173'),
    JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
    // Idle timeout: every authenticated request pushes the expiry forward by this much.
    SESSION_MINUTES: z.coerce.number().int().min(1).max(60 * 24 * 30).default(5),
    // Absolute limit from sign-in, however active the user is, so a stolen cookie can't live forever.
    SESSION_MAX_HOURS: z.coerce.number().int().min(1).max(24 * 30).default(12),
    TRUST_PROXY: z.string().optional(),
    // Email. With no SMTP_HOST, emails are printed to the console (development) or kept in memory (tests).
    APP_URL: z.string().url().default('http://localhost:5173'),
    SMTP_HOST: z.string().trim().optional(),
    SMTP_PORT: z.coerce.number().int().positive().default(587),
    SMTP_USER: z.string().optional(),
    SMTP_PASS: z.string().optional(),
    SMTP_SECURE: z
      .enum(['true', 'false'])
      .default('false')
      .transform((v) => v === 'true'),
    MAIL_FROM: z.string().min(3).default('untold story, someday <no-reply@localhost>'),
    // Shared with the scheduler (cron-job.org) that calls POST /api/internal/letters/deliver.
    // Unset: that route is a 404 for everyone, so letters only open in the app.
    CRON_SECRET: z.preprocess(
      (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v),
      z.string().trim().min(32, 'CRON_SECRET must be at least 32 characters').optional(),
    ),
    // The shared Google Drive folder the ready-made "Calls you may need" recordings come from (its
    // link or id). It must be shared as "Anyone with the link"; npm run calls:check -w apps/api checks it.
    CALLS_DRIVE_FOLDER: z.string().trim().min(1).default('https://drive.google.com/drive/folders/1WxzJQ7WijA-gVP_t3kIE0bULrsTgnD1L'),
  })
  .refine((env) => env.NODE_ENV !== 'production' || env.JWT_SECRET !== EXAMPLE_SECRET, {
    message: 'JWT_SECRET is still the example value; generate a real one for production',
    path: ['JWT_SECRET'],
  })
  .refine((env) => env.NODE_ENV !== 'production' || env.SMTP_HOST, {
    message: 'SMTP_HOST is required in production, or verification emails would never be sent',
    path: ['SMTP_HOST'],
  })
  .refine((env) => env.NODE_ENV !== 'production' || env.CRON_SECRET, {
    message: 'CRON_SECRET is required in production, or letters would never be emailed',
    path: ['CRON_SECRET'],
  });

const parsed = EnvSchema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment configuration:');
  for (const issue of parsed.error.issues) console.error(`  ${issue.path.join('.')}: ${issue.message}`);
  process.exit(1);
}

const raw = parsed.data;

export const env = {
  ...raw,
  isProd: raw.NODE_ENV === 'production',
  webOrigins: raw.WEB_ORIGIN.split(',')
    .map((o) => o.trim().replace(/\/$/, ''))
    .filter(Boolean),
  appUrl: raw.APP_URL.replace(/\/$/, ''),
  sessionMaxAgeMs: raw.SESSION_MINUTES * 60 * 1000,
  sessionAbsoluteSeconds: raw.SESSION_MAX_HOURS * 60 * 60,
  // "1" -> 1 hop; "true"/"false" -> boolean; anything else is passed to Express as-is (e.g. "loopback").
  // Production runs behind Render's proxy, so one hop is trusted unless TRUST_PROXY says otherwise.
  trustProxy: (() => {
    const v = raw.TRUST_PROXY?.trim();
    if (!v) return raw.NODE_ENV === 'production' ? 1 : undefined;
    if (/^\d+$/.test(v)) return Number(v);
    if (v === 'true' || v === 'false') return v === 'true';
    return v;
  })(),
};
