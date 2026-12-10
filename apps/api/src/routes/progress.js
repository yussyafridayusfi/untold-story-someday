import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db/index.js';
import {
  ACHIEVEMENTS,
  awardAchievements,
  markSeen,
  readAchievements,
  readQuests,
  readStats,
} from '../lib/progress.js';
import { requireAuth } from '../middleware/require-auth.js';
import { validate } from '../middleware/validate.js';

const router = Router();
router.use(requireAuth);

const seenBody = z.object({
  keys: z
    .array(z.enum(ACHIEVEMENTS.map((a) => a.key)))
    .min(1)
    .max(ACHIEVEMENTS.length),
});

/**
 * Every event that earns something awards it in its own transaction, so anything still missing here
 * predates achievements: award it quietly (already seen) instead of throwing a pile of celebrations.
 */
export async function catchUpQuietly(userId) {
  await awardAchievements(db, userId, { seen: true });
}

router.get('/', async (req, res) => {
  await catchUpQuietly(req.userId);
  const [quests, achievements, stats] = await Promise.all([
    readQuests(db, req.userId),
    readAchievements(db, req.userId),
    readStats(db, req.userId),
  ]);
  res.json({
    quests,
    achievements,
    decorations: achievements.filter((a) => a.earned).map((a) => a.decoration),
    totals: {
      memories: stats.memories,
      daysWritten: stats.daysWritten,
      checkins: stats.checkins,
      moodsUsed: stats.moodsUsed,
      lettersSealed: stats.lettersSealed,
    },
  });
});

router.post('/achievements/seen', validate({ body: seenBody }), async (req, res) => {
  await markSeen(db, req.userId, req.valid.body.keys);
  res.status(204).end();
});

export default router;
