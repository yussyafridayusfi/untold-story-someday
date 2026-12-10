import { Router } from 'express';
import { and, asc, count, eq, inArray, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db, isUniqueViolation } from '../db/index.js';
import { journalEntries, moods } from '../db/schema.js';
import { badRequest, conflict, notFound } from '../lib/http-error.js';
import { recordProgress } from '../lib/progress.js';
import { emojiSchema, hexColorSchema, moodNameSchema, uuidParam } from '../lib/validators.js';
import { requireAuth } from '../middleware/require-auth.js';
import { validate } from '../middleware/validate.js';

// Moods are never hard-deleted: entries keep pointing at them, so retiring one means archiving it.
const router = Router();
router.use(requireAuth);

export const moodColumns = {
  id: moods.id,
  name: moods.name,
  emoji: moods.emoji,
  color: moods.color,
  isDefault: moods.isDefault,
  isArchived: moods.isArchived,
  sortOrder: moods.sortOrder,
};

const createBody = z.object({ name: moodNameSchema, emoji: emojiSchema, color: hexColorSchema });

const updateBody = z
  .object({
    name: moodNameSchema,
    emoji: emojiSchema,
    color: hexColorSchema,
    isArchived: z.boolean(),
  })
  .partial()
  .refine((body) => Object.keys(body).length > 0, 'Nothing to update');

const orderBody = z.object({
  ids: z
    .array(z.uuid('Invalid id'))
    .min(1)
    .max(500)
    .refine((ids) => new Set(ids).size === ids.length, 'Each mood can appear only once'),
});

const duplicateName = () => conflict('You already have a mood with this name');

// All moods, archived included (the page lists those separately), with how many entries use each.
router.get('/', async (req, res) => {
  const rows = await db
    .select({ ...moodColumns, entryCount: count(journalEntries.id) })
    .from(moods)
    .leftJoin(journalEntries, and(eq(journalEntries.moodId, moods.id), eq(journalEntries.userId, req.userId)))
    .where(eq(moods.userId, req.userId))
    .groupBy(moods.id)
    .orderBy(asc(moods.sortOrder), asc(moods.name));
  res.json({ items: rows });
});

router.post('/', validate({ body: createBody }), async (req, res) => {
  const { name, emoji, color } = req.valid.body;
  try {
    const mood = await db.transaction(async (tx) => {
      const [row] = await tx
        .insert(moods)
        .values({
          userId: req.userId,
          name,
          emoji,
          color,
          // New moods go to the end of the user's list.
          sortOrder: sql`(select coalesce(max(${moods.sortOrder}), -1) + 1 from ${moods} where ${moods.userId} = ${req.userId})`,
        })
        .returning(moodColumns);
      await recordProgress(tx, req.userId);
      return row;
    });
    res.status(201).json({ ...mood, entryCount: 0 });
  } catch (err) {
    if (isUniqueViolation(err, 'moods_user_id_name_unique')) throw duplicateName();
    throw err;
  }
});

// Declared before '/:id' so "order" is never parsed as an id.
router.put('/order', validate({ body: orderBody }), async (req, res) => {
  const { ids } = req.valid.body;
  await db.transaction(async (tx) => {
    const owned = await tx
      .select({ id: moods.id })
      .from(moods)
      .where(and(eq(moods.userId, req.userId), inArray(moods.id, ids)));
    if (owned.length !== ids.length) throw notFound('Mood');

    for (const [index, id] of ids.entries()) {
      await tx
        .update(moods)
        .set({ sortOrder: index })
        .where(and(eq(moods.id, id), eq(moods.userId, req.userId)));
    }
  });
  res.status(204).end();
});

router.patch('/:id', validate({ params: uuidParam, body: updateBody }), async (req, res) => {
  const changes = req.valid.body;
  try {
    const [mood] = await db
      .update(moods)
      .set(changes)
      .where(and(eq(moods.id, req.valid.params.id), eq(moods.userId, req.userId)))
      .returning(moodColumns);
    if (!mood) throw notFound('Mood');
    res.json(mood);
  } catch (err) {
    if (isUniqueViolation(err, 'moods_user_id_name_unique')) throw duplicateName();
    throw err;
  }
});

router.delete('/:id', () => {
  throw badRequest('Moods cannot be deleted. Archive it instead, so past entries keep their mood.');
});

export default router;
