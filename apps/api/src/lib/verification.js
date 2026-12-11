import { createHash, randomBytes } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { env } from '../config.js';
import { users } from '../db/schema.js';
import { sendMail } from './mailer.js';

const LINK_HOURS = 48;

const hashToken = (token) => createHash('sha256').update(token).digest('hex');

/**
 * Give the account a fresh verification token (replacing any older one) and email its link.
 * Only the token's hash is stored. Mail failures are logged, not thrown: the account still works,
 * and the person can ask for the link again from the reminder.
 */
export async function sendVerificationEmail(executor, { id, email, displayName }, { changed = false } = {}) {
  const token = randomBytes(32).toString('base64url');
  await executor
    .update(users)
    .set({
      emailVerifyTokenHash: hashToken(token),
      emailVerifyExpiresAt: new Date(Date.now() + LINK_HOURS * 3600_000),
    })
    .where(eq(users.id, id));

  const link = `${env.appUrl}/verify-email?token=${token}`;
  try {
    await sendMail({
      to: email,
      subject: 'Please confirm your email',
      text: [
        `Hi ${displayName},`,
        '',
        changed
          ? 'You changed the email on your untold story, someday account. Please confirm this new address by opening this link:'
          : 'Welcome to untold story, someday. Please confirm this is your email by opening this link:',
        '',
        link,
        '',
        `The link works for ${LINK_HOURS} hours. If you didn't create an account, you can ignore this email.`,
      ].join('\n'),
    });
  } catch (err) {
    console.error('Could not send the verification email:', err.message);
  }
}

/** Mark the account with this token as verified. Returns false for an unknown or expired token. */
export async function verifyEmailToken(executor, token) {
  const [row] = await executor
    .select({ id: users.id, expiresAt: users.emailVerifyExpiresAt })
    .from(users)
    .where(eq(users.emailVerifyTokenHash, hashToken(token)))
    .limit(1);
  if (!row || !row.expiresAt || row.expiresAt < new Date()) return false;
  await executor
    .update(users)
    .set({ emailVerifiedAt: new Date(), emailVerifyTokenHash: null, emailVerifyExpiresAt: null })
    .where(eq(users.id, row.id));
  return true;
}
