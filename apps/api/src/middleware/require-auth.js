import { eq } from 'drizzle-orm';
import { db } from '../db/index.js';
import { users } from '../db/schema.js';
import { unauthorized } from '../lib/http-error.js';
import { SESSION_COOKIE, clearSessionCookie, readSessionToken, refreshSessionIfStale } from '../lib/session.js';

/**
 * Sets req.userId from the session cookie, or responds 401. Every user-data query must filter by it.
 * Each authenticated request slides the idle timeout (SESSION_MINUTES) forward.
 *
 * The token's session version must match the account's, so a password change (which bumps it)
 * signs out every other browser on its next request. A deleted account fails the same check.
 */
export async function requireAuth(req, res, next) {
  const session = readSessionToken(req.cookies?.[SESSION_COOKIE]);
  if (!session) throw unauthorized('Your session has ended. Please sign in again.');

  const [account] = await db
    .select({ sessionVersion: users.sessionVersion })
    .from(users)
    .where(eq(users.id, session.userId))
    .limit(1);
  if (!account || account.sessionVersion !== session.sessionVersion) {
    clearSessionCookie(res);
    throw unauthorized('Your session has ended. Please sign in again.');
  }

  req.userId = session.userId;
  refreshSessionIfStale(res, session);
  next();
}
