import { createHash, timingSafeEqual } from 'node:crypto';
import { Router } from 'express';
import { env } from '../config.js';
import { deliverDueLetters } from '../lib/letterDelivery.js';

const digest = (value) => createHash('sha256').update(value).digest();

/** True only for `Authorization: Bearer <CRON_SECRET>`, compared in constant time. */
function hasCronSecret(req) {
  const secret = env.CRON_SECRET;
  const match = /^Bearer (.+)$/.exec(req.get('authorization') ?? '');
  if (!secret || !match) return false;
  return timingSafeEqual(digest(match[1]), digest(secret));
}

/**
 * Jobs a scheduler calls, not people. Not behind requireAuth: the shared secret is the check, and
 * anything without it gets the same 404 as a route that doesn't exist.
 */
export function internalRouter({ deliverLetters = deliverDueLetters } = {}) {
  const router = Router();

  router.use((req, res, next) => {
    if (!hasCronSecret(req)) return res.status(404).json({ error: 'Not found' });
    next();
  });

  // cron-job.org calls this every 15 minutes; the call also wakes a sleeping free server.
  router.post('/letters/deliver', async (_req, res) => {
    const { sent, retried, failed } = await deliverLetters();
    res.json({ sent, retried, failed });
  });

  return router;
}
