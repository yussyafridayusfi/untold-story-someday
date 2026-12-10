import { Router } from 'express';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db, isUniqueViolation } from '../db/index.js';
import { moods } from '../db/schema.js';
import { badRequest, conflict, notFound } from '../lib/http-error.js';
import { recordProgress, userTodaySql } from '../lib/progress.js';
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

/**
 * All moods, archived included (the page lists those separately), each with:
 * - entryCount: entries that use it, ever;
 * - last30Count: times it was felt in the last 30 days (today and the 29 before, in the user's time
 *   zone), counting entries and check-ins together;
 * - lastUsedAt: the last day (YYYY-MM-DD) an entry or check-in used it, or null. Entries dated in the
 *   future don't count as felt yet.
 */
router.get('/', async (req, res) => {
  const userId = req.userId;
  const { rows } = await db.execute(sql`
    with today as (select ${userTodaySql(userId)} as d),
    uses as (
      select mood_id, entry_date as day, true as is_entry
      from journal_entries
      where user_id = ${userId} and mood_id is not null
      union all
      select mood_id, checkin_date, false
      from mood_checkins
      where user_id = ${userId} and mood_id is not null
    )
    select
      m.id,
      m.name,
      m.emoji,
      m.color,
      m.is_default as "isDefault",
      m.is_archived as "isArchived",
      m.sort_order as "sortOrder",
      count(*) filter (where u.is_entry)::int as "entryCount",
      count(*) filter (where u.day between (select d from today) - 29 and (select d from today))::int as "last30Count",
      to_char(max(u.day) filter (where u.day <= (select d from today)), 'YYYY-MM-DD') as "lastUsedAt"
    from moods m
    left join uses u on u.mood_id = m.id
    where m.user_id = ${userId}
    group by m.id
    order by m.sort_order, m.name
  `);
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
    res.status(201).json({ ...mood, entryCount: 0, last30Count: 0, lastUsedAt: null });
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
