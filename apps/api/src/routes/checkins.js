import { Router } from 'express';
import { and, desc, eq, gte, lte } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/index.js';
import { moodCheckins, moods } from '../db/schema.js';
import { HttpError, notFound } from '../lib/http-error.js';
import { recordProgress, userToday } from '../lib/progress.js';
import { dateSchema, uuidParam } from '../lib/validators.js';
import { requireAuth } from '../middleware/require-auth.js';
import { validate } from '../middleware/validate.js';

const router = Router();
router.use(requireAuth);

const level = (label) => z.int(`${label} must be a whole number`).min(1, `${label} is 1 to 5`).max(5, `${label} is 1 to 5`);

// A check-in is a mood, the person's own words, or both.
const createBody = z
  .object({
    moodId: z.uuid('Choose a mood from your list').nullable().optional(),
    intensity: level('Intensity').default(3),
    energyLevel: level('Energy').nullable().optional(),
    note: z
      .string()
      .trim()
      .max(280, 'Keep the note under 280 characters')
      .nullable()
      .optional()
      .transform((value) => value || null),
  })
  .refine((body) => body.moodId || body.note, { message: 'Pick a mood or write a few words', path: ['note'] });

const listQuery = z
  .object({ from: dateSchema.optional(), to: dateSchema.optional() })
  .refine((q) => !q.from || !q.to || q.from <= q.to, { message: '"From" must be on or before "To"', path: ['to'] });

export const checkinColumns = {
  id: moodCheckins.id,
  checkinDate: moodCheckins.checkinDate,
  intensity: moodCheckins.intensity,
  energyLevel: moodCheckins.energyLevel,
  note: moodCheckins.note,
  createdAt: moodCheckins.createdAt,
  mood: { id: moods.id, name: moods.name, emoji: moods.emoji, color: moods.color },
};

const shape = (row) => ({ ...row, mood: row.mood?.id ? row.mood : null });

router.get('/', validate({ query: listQuery }), async (req, res) => {
  const { from, to } = req.valid.query;
  const filters = [eq(moodCheckins.userId, req.userId)];
  if (from) filters.push(gte(moodCheckins.checkinDate, from));
  if (to) filters.push(lte(moodCheckins.checkinDate, to));
  const rows = await db
    .select(checkinColumns)
    .from(moodCheckins)
    .leftJoin(moods, eq(moods.id, moodCheckins.moodId))
    .where(and(...filters))
    .orderBy(desc(moodCheckins.createdAt))
    .limit(500);
  res.json({ items: rows.map(shape) });
});

// The check-in always lands on the user's own today, so the client can't put one in the past.
router.post('/', validate({ body: createBody }), async (req, res) => {
  const { moodId, ...fields } = req.valid.body;
  const result = await db.transaction(async (tx) => {
    if (moodId) {
      const [mood] = await tx
        .select({ isArchived: moods.isArchived })
        .from(moods)
        .where(and(eq(moods.id, moodId), eq(moods.userId, req.userId)));
      if (!mood || mood.isArchived) {
        throw new HttpError(400, 'Please check the highlighted fields', undefined, [
          { path: 'moodId', message: 'Choose a mood from your list' },
        ]);
      }
    }
    const checkinDate = await userToday(tx, req.userId);
    const [{ id }] = await tx
      .insert(moodCheckins)
      .values({ ...fields, moodId: moodId ?? null, checkinDate, userId: req.userId })
      .returning({ id: moodCheckins.id });
    const earned = await recordProgress(tx, req.userId, { quests: ['check_mood'] });
    const [row] = await tx
      .select(checkinColumns)
      .from(moodCheckins)
      .leftJoin(moods, eq(moods.id, moodCheckins.moodId))
      .where(eq(moodCheckins.id, id));
    return { checkin: shape(row), earned };
  });
  res.status(201).json(result);
});

router.delete('/:id', validate({ params: uuidParam }), async (req, res) => {
  const deleted = await db
    .delete(moodCheckins)
    .where(and(eq(moodCheckins.id, req.valid.params.id), eq(moodCheckins.userId, req.userId)))
    .returning({ id: moodCheckins.id });
  if (deleted.length === 0) throw notFound('Check-in');
  res.status(204).end();
});

export default router;
