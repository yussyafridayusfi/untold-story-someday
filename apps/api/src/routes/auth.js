import { Router } from 'express';
import { eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { env } from '../config.js';
import { db, isUniqueViolation } from '../db/index.js';
import { settings, users } from '../db/schema.js';
import { createUserWithDefaults, publicSettingsColumns, publicUserColumns } from '../db/seed.js';
import { HttpError, conflict, unauthorized, usernameTaken } from '../lib/http-error.js';
import { hashPassword, verifyPassword } from '../lib/password.js';
import { sendVerificationEmail, verifyEmailToken } from '../lib/verification.js';
import { clearSessionCookie, setSessionCookie } from '../lib/session.js';
import { displayNameSchema, emailSchema, newPasswordSchema, timezoneSchema, usernameSchema } from '../lib/validators.js';
import {
  authRouteLimiter,
  loginLimiter,
  passwordChangeLimiter,
  registerLimiter,
  verifyResendLimiter,
} from '../middleware/rate-limit.js';
import { requireAuth } from '../middleware/require-auth.js';
import { validate } from '../middleware/validate.js';

const router = Router();
router.use(authRouteLimiter);

const registerBody = z.object({
  email: emailSchema,
  username: usernameSchema,
  password: newPasswordSchema,
  displayName: displayNameSchema,
  // The browser's zone (Intl) so the calendar is right from day one; settings can change it later.
  timezone: timezoneSchema.optional(),
});

// One box for either: anything with an @ is looked up as an email, anything else as a username.
const loginBody = z.object({
  login: z
    .string({ error: 'Enter your username or email' })
    .trim()
    .toLowerCase()
    .min(1, 'Enter your username or email')
    .max(254, 'That is too long'),
  password: z.string({ error: 'Password is required' }).min(1, 'Password is required').max(1024),
});

const changePasswordBody = z.object({
  currentPassword: z.string({ error: 'Enter your current password' }).min(1, 'Enter your current password').max(1024),
  newPassword: newPasswordSchema,
});

const changeEmailBody = z.object({
  currentPassword: z.string({ error: 'Enter your current password' }).min(1, 'Enter your current password').max(1024),
  email: emailSchema,
});

async function authPayload(user) {
  const [userSettings] = await db.select(publicSettingsColumns).from(settings).where(eq(settings.userId, user.id));
  // The client uses idleMinutes to sign out on its own once the cookie would have expired.
  return { user, settings: userSettings ?? null, session: { idleMinutes: env.SESSION_MINUTES } };
}

router.post('/register', registerLimiter, validate({ body: registerBody }), async (req, res) => {
  const { email, username, password, displayName, timezone } = req.valid.body;
  const passwordHash = await hashPassword(password);

  let user;
  try {
    user = await createUserWithDefaults(db, { email, username, passwordHash, displayName, timezone });
  } catch (err) {
    if (isUniqueViolation(err, 'users_email_unique')) {
      throw conflict('An account with this email already exists');
    }
    if (isUniqueViolation(err, 'users_username_unique')) throw usernameTaken();
    throw err;
  }

  // No confirmation email: any address works, even a made-up one. Confirming is optional, from
  // Settings, and only matters for getting letters by email.
  setSessionCookie(res, user.id, 0);
  res.status(201).json(await authPayload(user));
});

router.post('/login', loginLimiter, validate({ body: loginBody }), async (req, res) => {
  const { login, password } = req.valid.body;

  const [row] = await db
    .select({ ...publicUserColumns, passwordHash: users.passwordHash, sessionVersion: users.sessionVersion })
    .from(users)
    .where(login.includes('@') ? eq(users.email, login) : eq(users.username, login))
    .limit(1);

  const ok = await verifyPassword(password, row?.passwordHash);
  if (!row || !ok) throw unauthorized('Username, email or password is incorrect');

  const { passwordHash: _omit, sessionVersion, ...user } = row;
  setSessionCookie(res, user.id, sessionVersion);
  res.json(await authPayload(user));
});

router.post('/logout', (_req, res) => {
  clearSessionCookie(res);
  res.status(204).end();
});

/**
 * Change password. Needs the current one, then bumps the session version so every other signed-in
 * browser is signed out on its next request. This browser gets a fresh cookie and stays signed in.
 */
router.post(
  '/password',
  passwordChangeLimiter,
  requireAuth,
  validate({ body: changePasswordBody }),
  async (req, res) => {
    const { currentPassword, newPassword } = req.valid.body;

    const sessionVersion = await db.transaction(async (tx) => {
      const [row] = await tx
        .select({ passwordHash: users.passwordHash })
        .from(users)
        .where(eq(users.id, req.userId))
        .for('update');
      if (!row) throw unauthorized();

      if (!(await verifyPassword(currentPassword, row.passwordHash))) {
        throw new HttpError(400, 'Check the highlighted field', undefined, [
          { path: 'currentPassword', message: 'That is not your current password' },
        ]);
      }
      if (await verifyPassword(newPassword, row.passwordHash)) {
        throw new HttpError(400, 'Check the highlighted field', undefined, [
          { path: 'newPassword', message: 'Choose a password different from your current one' },
        ]);
      }

      const [updated] = await tx
        .update(users)
        .set({ passwordHash: await hashPassword(newPassword), sessionVersion: sql`${users.sessionVersion} + 1` })
        .where(eq(users.id, req.userId))
        .returning({ sessionVersion: users.sessionVersion });
      return updated.sessionVersion;
    });

    setSessionCookie(res, req.userId, sessionVersion);
    res.status(204).end();
  },
);

/**
 * Change the sign-in email. Needs the current password. The new address starts unconfirmed and
 * nothing is sent to it; confirming stays optional, like after sign-up.
 */
router.post(
  '/email',
  passwordChangeLimiter,
  requireAuth,
  validate({ body: changeEmailBody }),
  async (req, res) => {
    const { currentPassword, email } = req.valid.body;

    const user = await db.transaction(async (tx) => {
      const [row] = await tx
        .select({ email: users.email, passwordHash: users.passwordHash })
        .from(users)
        .where(eq(users.id, req.userId))
        .for('update');
      if (!row) throw unauthorized();

      if (!(await verifyPassword(currentPassword, row.passwordHash))) {
        throw new HttpError(400, 'Check the highlighted field', undefined, [
          { path: 'currentPassword', message: 'That is not your current password' },
        ]);
      }
      if (row.email === email) {
        throw new HttpError(400, 'Check the highlighted field', undefined, [
          { path: 'email', message: 'That is already your email' },
        ]);
      }

      try {
        const [updated] = await tx
          .update(users)
          .set({ email, emailVerifiedAt: null, emailVerifyTokenHash: null, emailVerifyExpiresAt: null })
          .where(eq(users.id, req.userId))
          .returning(publicUserColumns);
        return updated;
      } catch (err) {
        if (isUniqueViolation(err, 'users_email_unique')) {
          throw new HttpError(409, 'An account with this email already exists', undefined, [
            { path: 'email', message: 'An account with this email already exists' },
          ]);
        }
        throw err;
      }
    });

    res.json(await authPayload(user));
  },
);

// Optional: only for getting letters by email. Opened from the emailed link. No sign-in needed: the link may be opened on another device.
router.post(
  '/verify-email',
  validate({ body: z.object({ token: z.string().trim().min(16).max(200) }) }),
  async (req, res) => {
    const verified = await verifyEmailToken(db, req.valid.body.token);
    if (!verified) throw new HttpError(400, 'This link has expired or was already used. Send a new one from the app.');
    res.json({ verified: true });
  },
);

// Sends the confirmation link, only when asked from Settings.
router.post('/verify-email/resend', verifyResendLimiter, requireAuth, async (req, res) => {
  const [user] = await db.select(publicUserColumns).from(users).where(eq(users.id, req.userId)).limit(1);
  if (!user) throw unauthorized();
  if (user.emailVerifiedAt) throw conflict('Your email is already confirmed');
  await sendVerificationEmail(db, user);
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
