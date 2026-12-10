import { Router } from 'express';
import { and, desc, eq, gte, ilike, inArray, lte, or, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/index.js';
import { entryTags, journalEntries, moods, tags } from '../db/schema.js';
import { HttpError, notFound } from '../lib/http-error.js';
import { recordProgress } from '../lib/progress.js';
import { dateSchema, escapeLike, tagNameSchema, uuidParam } from '../lib/validators.js';
import { requireAuth } from '../middleware/require-auth.js';
import { validate } from '../middleware/validate.js';

const router = Router();
router.use(requireAuth);

const MAX_CONTENT = 100_000;
const EXCERPT_LENGTH = 220;

// ---------- Validation ----------

const titleSchema = z
  .string()
  .trim()
  .max(200, 'Title must be at most 200 characters')
  .nullable()
  .transform((value) => value || null);

const tagListSchema = z
  .array(tagNameSchema)
  .max(10, 'Use at most 10 tags')
  .transform((names) => [...new Set(names)]);

const level = (label) => z.int(`${label} must be a whole number`).min(1, `${label} is 1 to 5`).max(5, `${label} is 1 to 5`);

const entryFields = {
  entryDate: dateSchema,
  title: titleSchema,
  content: z.string().max(MAX_CONTENT, 'This entry is too long'),
  moodId: z.uuid('Choose a mood from your list').nullable(),
  moodIntensity: level('Intensity'),
  energyLevel: level('Energy').nullable(),
  tags: tagListSchema,
  // Which reflection prompt the entry started from (the web app's own list); only its key is kept.
  promptKey: z
    .string()
    .regex(/^[a-z0-9_]{1,40}$/, 'Unknown prompt')
    .nullable(),
};

const createBody = z.object({
  ...entryFields,
  title: entryFields.title.optional(),
  content: entryFields.content.default(''),
  moodId: entryFields.moodId.optional(),
  moodIntensity: entryFields.moodIntensity.optional(),
  energyLevel: entryFields.energyLevel.optional(),
  promptKey: entryFields.promptKey.optional(),
  tags: entryFields.tags.default([]),
});

const updateBody = z
  .object(entryFields)
  .partial()
  .refine((body) => Object.keys(body).length > 0, 'Nothing to update');

const listQuery = z
  .object({
    from: dateSchema.optional(),
    to: dateSchema.optional(),
    moodId: z.uuid('Invalid mood').optional(),
    tag: tagNameSchema.optional(),
    q: z.string().trim().max(200).optional(),
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(50).default(20),
  })
  .refine((q) => !q.from || !q.to || q.from <= q.to, { message: '"From" must be on or before "To"', path: ['to'] });

// ---------- Queries ----------

// Tag names for an entry, as one array column (used by both the list and the single-entry read).
const tagNamesColumn = sql`coalesce((
  select array_agg(${tags.name} order by ${tags.name})
  from ${entryTags} join ${tags} on ${tags.id} = ${entryTags.tagId}
  where ${entryTags.entryId} = ${journalEntries.id}
), '{}')`.mapWith((value) => value ?? []);

const entryColumns = {
  id: journalEntries.id,
  entryDate: journalEntries.entryDate,
  title: journalEntries.title,
  moodId: journalEntries.moodId,
  moodIntensity: journalEntries.moodIntensity,
  energyLevel: journalEntries.energyLevel,
  promptKey: journalEntries.promptKey,
  createdAt: journalEntries.createdAt,
  updatedAt: journalEntries.updatedAt,
  mood: {
    id: moods.id,
    name: moods.name,
    emoji: moods.emoji,
    color: moods.color,
    isArchived: moods.isArchived,
  },
  tags: tagNamesColumn,
};

// Drizzle returns the joined object with all-null fields when there is no mood; collapse it.
const shape = (row) => ({ ...row, mood: row.mood?.id ? row.mood : null });

async function readEntry(executor, userId, id) {
  const [row] = await executor
    .select({ ...entryColumns, content: journalEntries.content })
    .from(journalEntries)
    .leftJoin(moods, eq(moods.id, journalEntries.moodId))
    .where(and(eq(journalEntries.id, id), eq(journalEntries.userId, userId)));
  return row ? shape(row) : null;
}

const invalidField = (path, message) =>
  new HttpError(400, 'Please check the highlighted fields', undefined, [{ path, message }]);

/**
 * The mood must be one of the user's own. An archived mood can stay on an entry that already has it,
 * but can't be newly picked.
 */
async function assertUsableMood(executor, userId, moodId, currentMoodId) {
  if (!moodId) return;
  const [mood] = await executor
    .select({ isArchived: moods.isArchived })
    .from(moods)
    .where(and(eq(moods.id, moodId), eq(moods.userId, userId)));
  if (!mood) throw invalidField('moodId', 'Choose a mood from your list');
  if (mood.isArchived && moodId !== currentMoodId) {
    throw invalidField('moodId', 'This mood is archived. Restore it on the moods page to use it again.');
  }
}

/** Replace an entry's tags. The caller has already checked the entry belongs to userId. */
async function setEntryTags(tx, userId, entryId, names) {
  await tx.delete(entryTags).where(eq(entryTags.entryId, entryId));
  if (names.length === 0) return;
  await tx
    .insert(tags)
    .values(names.map((name) => ({ userId, name })))
    .onConflictDoNothing({ target: [tags.userId, tags.name] });
  const rows = await tx
    .select({ id: tags.id })
    .from(tags)
    .where(and(eq(tags.userId, userId), inArray(tags.name, names)));
  await tx.insert(entryTags).values(rows.map((row) => ({ entryId, tagId: row.id })));
}

/** Today's quests an entry write completes. Editing an old entry still counts as reflecting today. */
function entryQuests(fields, { created }) {
  const quests = [];
  if (created) quests.push('write_memory');
  if (fields.moodId) quests.push('check_mood');
  if (fields.promptKey) quests.push('reflect');
  return quests;
}

// ---------- Routes ----------

router.get('/', validate({ query: listQuery }), async (req, res) => {
  const { from, to, moodId, tag, q, page, pageSize } = req.valid.query;

  const filters = [eq(journalEntries.userId, req.userId)];
  if (from) filters.push(gte(journalEntries.entryDate, from));
  if (to) filters.push(lte(journalEntries.entryDate, to));
  if (moodId) filters.push(eq(journalEntries.moodId, moodId));
  if (q) {
    const pattern = `%${escapeLike(q)}%`;
    filters.push(or(ilike(journalEntries.title, pattern), ilike(journalEntries.content, pattern)));
  }
  if (tag) {
    filters.push(sql`exists (
      select 1 from ${entryTags} join ${tags} on ${tags.id} = ${entryTags.tagId}
      where ${entryTags.entryId} = ${journalEntries.id} and ${tags.userId} = ${req.userId} and ${tags.name} = ${tag}
    )`);
  }

  const rows = await db
    .select({
      ...entryColumns,
      excerpt: sql`left(${journalEntries.content}, ${EXCERPT_LENGTH})`.mapWith(String),
      hasMore: sql`length(${journalEntries.content}) > ${EXCERPT_LENGTH}`.mapWith(Boolean),
      total: sql`count(*) over ()`.mapWith(Number),
    })
    .from(journalEntries)
    .leftJoin(moods, eq(moods.id, journalEntries.moodId))
    .where(and(...filters))
    .orderBy(desc(journalEntries.entryDate), desc(journalEntries.createdAt))
    .limit(pageSize)
    .offset((page - 1) * pageSize);

  // A page past the end has no rows to carry the window count, so count separately in that case.
  let total = rows[0]?.total ?? 0;
  if (rows.length === 0 && page > 1) {
    const [{ value }] = await db
      .select({ value: sql`count(*)`.mapWith(Number) })
      .from(journalEntries)
      .where(and(...filters));
    total = value;
  }

  res.json({
    items: rows.map(({ total: _total, ...row }) => shape(row)),
    page,
    pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  });
});

router.get('/:id', validate({ params: uuidParam }), async (req, res) => {
  const entry = await readEntry(db, req.userId, req.valid.params.id);
  if (!entry) throw notFound('Entry');
  res.json(entry);
});

router.post('/', validate({ body: createBody }), async (req, res) => {
  const { tags: tagNames, ...fields } = req.valid.body;
  const entry = await db.transaction(async (tx) => {
    await assertUsableMood(tx, req.userId, fields.moodId, null);
    const [{ id }] = await tx
      .insert(journalEntries)
      .values({ ...fields, userId: req.userId })
      .returning({ id: journalEntries.id });
    await setEntryTags(tx, req.userId, id, tagNames);
    await recordProgress(tx, req.userId, { quests: entryQuests(fields, { created: true }) });
    return readEntry(tx, req.userId, id);
  });
  res.status(201).json(entry);
});

router.patch('/:id', validate({ params: uuidParam, body: updateBody }), async (req, res) => {
  const { tags: tagNames, ...fields } = req.valid.body;
  const { id } = req.valid.params;

  const entry = await db.transaction(async (tx) => {
    const [current] = await tx
      .select({ moodId: journalEntries.moodId })
      .from(journalEntries)
      .where(and(eq(journalEntries.id, id), eq(journalEntries.userId, req.userId)))
      .for('update');
    if (!current) throw notFound('Entry');

    if ('moodId' in fields) await assertUsableMood(tx, req.userId, fields.moodId, current.moodId);

    // Always touch the row so updatedAt moves even when only tags changed. The database clock, like
    // created_at's default: Node's millisecond Date could land just before a microsecond created_at.
    await tx
      .update(journalEntries)
      .set({ ...fields, updatedAt: sql`now()` })
      .where(and(eq(journalEntries.id, id), eq(journalEntries.userId, req.userId)));
    if (tagNames) await setEntryTags(tx, req.userId, id, tagNames);
    await recordProgress(tx, req.userId, { quests: entryQuests(fields, { created: false }) });
    return readEntry(tx, req.userId, id);
  });
  res.json(entry);
});

router.delete('/:id', validate({ params: uuidParam }), async (req, res) => {
  const deleted = await db
    .delete(journalEntries)
    .where(and(eq(journalEntries.id, req.valid.params.id), eq(journalEntries.userId, req.userId)))
    .returning({ id: journalEntries.id });
  if (deleted.length === 0) throw notFound('Entry');
  res.status(204).end();
});

export default router;
