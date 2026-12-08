import { Router } from 'express';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { env } from '../config.js';
import { db, isUniqueViolation } from '../db/index.js';
import { settings, users } from '../db/schema.js';
import { createUserWithDefaults, publicUserColumns } from '../db/seed.js';
import { conflict, unauthorized } from '../lib/http-error.js';
import { hashPassword, verifyPassword } from '../lib/password.js';
import { clearSessionCookie, setSessionCookie } from '../lib/session.js';
import { displayNameSchema, emailSchema, newPasswordSchema, timezoneSchema } from '../lib/validators.js';
import { authRouteLimiter, loginLimiter, registerLimiter } from '../middleware/rate-limit.js';
import { requireAuth } from '../middleware/require-auth.js';
import { validate } from '../middleware/validate.js';

const router = Router();
router.use(authRouteLimiter);

const registerBody = z.object({
  email: emailSchema,
  password: newPasswordSchema,
  displayName: displayNameSchema,
  // The browser's zone (Intl) so the calendar is right from day one; settings can change it later.
  timezone: timezoneSchema.optional(),
});

const loginBody = z.object({
  email: emailSchema,
  password: z.string({ error: 'Password is required' }).min(1, 'Password is required').max(1024),
});

const publicSettingsColumns = {
  timezone: settings.timezone,
  defaultLetterEmail: settings.defaultLetterEmail,
  theme: settings.theme,
};

async function authPayload(user) {
  const [userSettings] = await db.select(publicSettingsColumns).from(settings).where(eq(settings.userId, user.id));
  // The client uses idleMinutes to sign out on its own once the cookie would have expired.
  return { user, settings: userSettings ?? null, session: { idleMinutes: env.SESSION_MINUTES } };
}

router.post('/register', registerLimiter, validate({ body: registerBody }), async (req, res) => {
  const { email, password, displayName, timezone } = req.valid.body;
  const passwordHash = await hashPassword(password);

  let user;
  try {
    user = await createUserWithDefaults(db, { email, passwordHash, displayName, timezone });
  } catch (err) {
    if (isUniqueViolation(err, 'users_email_unique')) {
      throw conflict('An account with this email already exists');
    }
    throw err;
  }

  setSessionCookie(res, user.id);
  res.status(201).json(await authPayload(user));
});

router.post('/login', loginLimiter, validate({ body: loginBody }), async (req, res) => {
  const { email, password } = req.valid.body;

  const [row] = await db
    .select({ ...publicUserColumns, passwordHash: users.passwordHash })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);

  const ok = await verifyPassword(password, row?.passwordHash);
  if (!row || !ok) throw unauthorized('Email or password is incorrect');

  const { passwordHash: _omit, ...user } = row;
  setSessionCookie(res, user.id);
  res.json(await authPayload(user));
});

router.post('/logout', (_req, res) => {
  clearSessionCookie(res);
  res.status(204).end();
});

router.get('/me', requireAuth, async (req, res) => {
  const [user] = await db.select(publicUserColumns).from(users).where(eq(users.id, req.userId)).limit(1);
  if (!user) {
    // Valid token for an account that no longer exists.
    clearSessionCookie(res);
    throw unauthorized();
  }
  res.json(await authPayload(user));
});

export default router;
