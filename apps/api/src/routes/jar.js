import { Router } from 'express';
import { and, asc, count, eq, isNull, or, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/index.js';
import { jarNotes, users } from '../db/schema.js';
import { conflict, notFound } from '../lib/http-error.js';
import { uuidParam } from '../lib/validators.js';
import { requireAuth } from '../middleware/require-auth.js';
import { validate } from '../middleware/validate.js';

// The jar house: pick a note at random from the curated ones (db/jarNotes.js) and your own.
// Nobody ever picks, sees or counts another person's notes.

export const MAX_OWN_NOTES = 50;

const ownColumns = {
  id: jarNotes.id,
  body: jarNotes.body,
  source: jarNotes.source,
  createdAt: jarNotes.createdAt,
};

// What one person can pick from: every curated note, and their own.
const pickable = (userId) => or(isNull(jarNotes.userId), eq(jarNotes.userId, userId));

const createBody = z
  .object({
    body: z
      .string({ error: 'Write the note' })
      .trim()
      .min(1, 'Write the note')
      .max(400, 'Keep the note to 400 characters'),
    source: z
      .string()
      .trim()
      .max(120, 'Keep it to 120 characters')
      .nullish()
      .transform((v) => v || null),
  })
  .strict();

const pickQuery = z.object({ avoid: z.uuid().optional().catch(undefined) });

const router = Router();
router.use(requireAuth);

/** How full the jar is (curated + yours), and your own notes. */
router.get('/', async (req, res) => {
  const [[{ total }], mine] = await Promise.all([
    db.select({ total: count() }).from(jarNotes).where(pickable(req.userId)),
    db.select(ownColumns).from(jarNotes).where(eq(jarNotes.userId, req.userId)).orderBy(asc(jarNotes.createdAt)),
  ]);
  res.json({ total, mine, limit: MAX_OWN_NOTES });
});

/** One note at random. `avoid` (the note just read) is skipped while there's another to pick. */
router.get('/pick', validate({ query: pickQuery }), async (req, res) => {
  const { avoid } = req.valid.query;
  const pick = (where) =>
    db
      .select({ id: jarNotes.id, body: jarNotes.body, source: jarNotes.source, userId: jarNotes.userId })
      .from(jarNotes)
      .where(where)
      .orderBy(sql`random()`)
      .limit(1);

  let [note] = avoid ? await pick(and(pickable(req.userId), sql`${jarNotes.id} <> ${avoid}`)) : [];
  if (!note) [note] = await pick(pickable(req.userId));
  if (!note) throw notFound('Note');

  const { userId, ...rest } = note;
  res.json({ ...rest, mine: userId === req.userId });
});

router.post('/', validate({ body: createBody }), async (req, res) => {
  const { body, source } = req.valid.body;
  const note = await db.transaction(async (tx) => {
    // Lock the account row so two quick adds can't both slip under the limit.
    await tx.select({ id: users.id }).from(users).where(eq(users.id, req.userId)).for('update');
    const [{ n }] = await tx.select({ n: count() }).from(jarNotes).where(eq(jarNotes.userId, req.userId));
    if (n >= MAX_OWN_NOTES) throw conflict(`You can keep up to ${MAX_OWN_NOTES} notes of your own. Remove one to add another.`);
    const [row] = await tx.insert(jarNotes).values({ userId: req.userId, body, source }).returning(ownColumns);
    return row;
  });
  res.status(201).json(note);
});

/** Only your own notes can be taken out of the jar; curated ones and other people's are a 404. */
router.delete('/:id', validate({ params: uuidParam }), async (req, res) => {
  const rows = await db
    .delete(jarNotes)
    .where(and(eq(jarNotes.id, req.valid.params.id), eq(jarNotes.userId, req.userId)))
    .returning({ id: jarNotes.id });
  if (!rows.length) throw notFound('Note');
  res.status(204).end();
});

export default router;
