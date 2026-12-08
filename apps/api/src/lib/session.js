import jwt from 'jsonwebtoken';
import { env } from '../config.js';

export const SESSION_COOKIE = 'uss_session';

// Re-issue the token at most this often, so rapid requests don't each mint a new cookie.
const REFRESH_AFTER_SECONDS = 30;

const cookieOptions = () => ({
  httpOnly: true,
  sameSite: 'lax',
  secure: env.isProd,
  path: '/',
});

const nowSeconds = () => Math.floor(Date.now() / 1000);

/**
 * The token also carries the account's session version (`sv`). Changing the password bumps it in
 * the database, which makes every token issued before that stop working (see requireAuth).
 *
 * Two limits: the token expires SESSION_MINUTES after the last activity (sliding), and never later
 * than SESSION_MAX_HOURS after sign-in (`auth_time`, carried unchanged through every refresh).
 * Returns null once the absolute limit has passed.
 */
function lifetimeSeconds(authTime) {
  const idle = env.SESSION_MINUTES * 60;
  const remaining = authTime + env.sessionAbsoluteSeconds - nowSeconds();
  if (remaining <= 0) return null;
  return Math.min(idle, remaining);
}

export function signSessionToken(userId, sessionVersion, authTime = nowSeconds()) {
  const lifetime = lifetimeSeconds(authTime);
  if (lifetime === null) return null;
  const token = jwt.sign({ auth_time: authTime, sv: sessionVersion }, env.JWT_SECRET, {
    subject: userId,
    expiresIn: lifetime,
    algorithm: 'HS256',
  });
  return { token, lifetime };
}

/** Returns { userId, sessionVersion, issuedAt, authTime } or null if the token is missing, invalid or expired. */
export function readSessionToken(token) {
  if (!token) return null;
  try {
    const payload = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] });
    if (typeof payload.sub !== 'string' || !Number.isInteger(payload.auth_time) || !Number.isInteger(payload.sv)) {
      return null;
    }
    if (lifetimeSeconds(payload.auth_time) === null) return null;
    return { userId: payload.sub, sessionVersion: payload.sv, issuedAt: payload.iat, authTime: payload.auth_time };
  } catch {
    return null;
  }
}

/** Starts a session (sign-in) or extends one (pass the original authTime). */
export function setSessionCookie(res, userId, sessionVersion, authTime) {
  const signed = signSessionToken(userId, sessionVersion, authTime);
  if (!signed) return clearSessionCookie(res);
  res.cookie(SESSION_COOKIE, signed.token, { ...cookieOptions(), maxAge: signed.lifetime * 1000 });
}

/** Sliding expiry: activity pushes the idle timeout forward, up to the absolute limit. */
export function refreshSessionIfStale(res, session) {
  if (nowSeconds() - session.issuedAt >= REFRESH_AFTER_SECONDS) {
    setSessionCookie(res, session.userId, session.sessionVersion, session.authTime);
  }
}

export function clearSessionCookie(res) {
  res.clearCookie(SESSION_COOKIE, cookieOptions());
}
