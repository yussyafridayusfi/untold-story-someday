import { rateLimit } from 'express-rate-limit';

const FIFTEEN_MINUTES = 15 * 60 * 1000;
const ONE_HOUR = 60 * 60 * 1000;

const base = {
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many attempts. Please wait a bit and try again.' },
};

// Applies to every /auth route, including /auth/me which the web app calls on load.
export const authRouteLimiter = rateLimit({ ...base, windowMs: FIFTEEN_MINUTES, limit: 300 });

// Failed sign-ins only, so a legitimate user isn't locked out by their own successful logins.
export const loginLimiter = rateLimit({
  ...base,
  windowMs: FIFTEEN_MINUTES,
  limit: 10,
  skipSuccessfulRequests: true,
});

export const registerLimiter = rateLimit({ ...base, windowMs: ONE_HOUR, limit: 10 });

// Each resend is a real email, so keep it to a handful.
export const verifyResendLimiter = rateLimit({ ...base, windowMs: FIFTEEN_MINUTES, limit: 5 });

// Wrong current passwords only, same idea as loginLimiter: it stops guessing from a stolen session.
export const passwordChangeLimiter = rateLimit({
  ...base,
  windowMs: FIFTEEN_MINUTES,
  limit: 10,
  skipSuccessfulRequests: true,
});
