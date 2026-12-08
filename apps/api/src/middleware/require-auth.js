import { unauthorized } from '../lib/http-error.js';
import { SESSION_COOKIE, readSessionToken, refreshSessionIfStale } from '../lib/session.js';

/**
 * Sets req.userId from the session cookie, or responds 401. Every user-data query must filter by it.
 * Each authenticated request slides the idle timeout (SESSION_MINUTES) forward.
 */
export function requireAuth(req, res, next) {
  const session = readSessionToken(req.cookies?.[SESSION_COOKIE]);
  if (!session) throw unauthorized('Your session has ended. Please sign in again.');
  req.userId = session.userId;
  refreshSessionIfStale(res, session);
  next();
}
