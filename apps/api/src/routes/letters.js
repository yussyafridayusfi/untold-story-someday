import { Router } from 'express';
import { and, desc, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/index.js';
import { letters } from '../db/schema.js';
import { HttpError, conflict, notFound } from '../lib/http-error.js';
import { recordProgress } from '../lib/progress.js';
import { emailSchema, uuidParam } from '../lib/validators.js';
import { requireAuth } from '../middleware/require-auth.js';
import { validate } from '../middleware/validate.js';

// TODO(email delivery): nothing sends these. A future worker would pick
// `status = 'scheduled' AND deliver_at <= now()` (index letters_status_deliver_at_idx), set `sending`,
// send, then set `sent` (sent_at) or `failed` (attempts, last_error). Only letters with a recipient
// would be emailed: every scheduled letter unlocks here in the app (the time capsule) once its time
// has passed, and POST /:id/open records the first opening.

const router = Router();
router.use(requireAuth);

/** A scheduled letter can be changed until this long before delivery; after that it is sealed. */
export const LOCK_MS = 24 * 60 * 60 * 1000;
const MAX_YEARS_AHEAD = 50;

// ---------- Rules ----------

/**
 * Everything the client may do with a letter, decided here so the UI and API never disagree.
 * - draft / failed: fully editable.
 * - scheduled, more than 24h before delivery: editable ("still open").
 * - scheduled, within 24h: sealed, body hidden, read-only. Cancelling is still allowed.
 * - scheduled, delivery time passed: "due". No email goes out yet, so it opens here, read-only.
 * - sending / sent: read-only (only reachable once a delivery worker exists).
 */
export function letterRules(row, now = new Date()) {
  const deliverAt = row.deliverAt ? new Date(row.deliverAt) : null;
  const lockAt = deliverAt ? new Date(deliverAt.getTime() - LOCK_MS) : null;
  const scheduled = row.status === 'scheduled';

  let phase = row.status;
  if (scheduled && deliverAt <= now) phase = 'due';
  else if (scheduled && now >= lockAt) phase = 'sealed';

  const canEdit = row.status === 'draft' || row.status === 'failed' || phase === 'scheduled';
  const bodyVisible = phase !== 'sealed' && phase !== 'sending';
  return {
    phase,
    lockAt: scheduled ? lockAt : null,
    canEdit,
    canSchedule: row.status === 'draft' || row.status === 'failed',
    canCancel: scheduled,
    canDelete: row.status !== 'sending',
    bodyVisible,
  };
}

const columns = {
  id: letters.id,
  subject: letters.subject,
  body: letters.body,
  recipientEmail: letters.recipientEmail,
  deliverAt: letters.deliverAt,
  status: letters.status,
  sentAt: letters.sentAt,
  openedAt: letters.openedAt,
  createdAt: letters.createdAt,
};

function present(row, { withBody = true } = {}) {
  const { bodyVisible, ...rules } = letterRules(row);
  const { body, ...rest } = row;
  return {
    ...rest,
    ...rules,
    sealed: !bodyVisible,
    ...(withBody && { body: bodyVisible ? body : null }),
  };
}

const invalid = (issues) => new HttpError(400, 'Please check the highlighted fields', undefined, issues);

// ---------- Validation ----------

const deliverAtSchema = z.iso
  .datetime({ offset: true, error: 'Pick a delivery date and time' })
  .transform((value) => new Date(value))
  .refine(
    (date) => date.getTime() < Date.now() + MAX_YEARS_AHEAD * 365.25 * 24 * 60 * 60 * 1000,
    `Pick a date within ${MAX_YEARS_AHEAD} years`,
  );

const fields = {
  subject: z.string().trim().max(200, 'Subject must be at most 200 characters'),
  body: z.string().max(50_000, 'This letter is too long'),
  recipientEmail: emailSchema.nullable(),
  deliverAt: deliverAtSchema.nullable(),
};

const createBody = z.object(fields).partial();
const updateBody = z
  .object(fields)
  .partial()
  .refine((body) => Object.keys(body).length > 0, 'Nothing to update');
const scheduleBody = z.object(fields).partial();

/** What a scheduled letter needs: a body and an opening time in the future. The email is optional. */
function scheduleProblems(letter, now = new Date()) {
  const issues = [];
  if (!letter.body?.trim()) issues.push({ path: 'body', message: 'Write something before sealing the letter' });
  if (!letter.deliverAt) issues.push({ path: 'deliverAt', message: 'Pick a delivery date and time' });
  else if (new Date(letter.deliverAt) <= now) issues.push({ path: 'deliverAt', message: 'Pick a time in the future' });
  return issues;
}

/** Load the user's letter for a write, locked against concurrent changes; 404 if it isn't theirs. */
async function lockOwnLetter(tx, userId, id) {
  const [row] = await tx
    .select(columns)
    .from(letters)
    .where(and(eq(letters.id, id), eq(letters.userId, userId)))
    .for('update');
  if (!row) throw notFound('Letter');
  return row;
}

async function updateOwn(tx, userId, id, values) {
  const [row] = await tx
    .update(letters)
    .set(values)
    .where(and(eq(letters.id, id), eq(letters.userId, userId)))
    .returning(columns);
  return row;
}

// ---------- Routes ----------

router.get('/', async (req, res) => {
  const rows = await db
    .select(columns)
    .from(letters)
    .where(eq(letters.userId, req.userId))
    .orderBy(sql`${letters.deliverAt} asc nulls last`, desc(letters.createdAt));
  // Lists never carry bodies; open a letter to read it (if it isn't sealed).
  res.json({ items: rows.map((row) => present(row, { withBody: false })) });
});

router.get('/:id', validate({ params: uuidParam }), async (req, res) => {
  const [row] = await db
    .select(columns)
    .from(letters)
    .where(and(eq(letters.id, req.valid.params.id), eq(letters.userId, req.userId)));
  if (!row) throw notFound('Letter');
  res.json(present(row));
});

router.post('/', validate({ body: createBody }), async (req, res) => {
  const [row] = await db
    .insert(letters)
    .values({ ...req.valid.body, userId: req.userId, status: 'draft' })
    .returning(columns);
  res.status(201).json(present(row));
});

router.patch('/:id', validate({ params: uuidParam, body: updateBody }), async (req, res) => {
  const changes = req.valid.body;
  const letter = await db.transaction(async (tx) => {
    const current = await lockOwnLetter(tx, req.userId, req.valid.params.id);
    const rules = letterRules(current);
    if (!rules.canEdit) {
      throw conflict(
        rules.phase === 'sealed'
          ? 'This letter is sealed: it can no longer be changed in the 24 hours before delivery.'
          : 'This letter can no longer be changed.',
      );
    }
    // A scheduled letter has to stay deliverable after the change.
    if (current.status === 'scheduled') {
      const problems = scheduleProblems({ ...current, ...changes });
      if (problems.length) throw invalid(problems);
    }
    return updateOwn(tx, req.userId, current.id, changes);
  });
  res.json(present(letter));
});

router.post('/:id/schedule', validate({ params: uuidParam, body: scheduleBody }), async (req, res) => {
  const letter = await db.transaction(async (tx) => {
    const current = await lockOwnLetter(tx, req.userId, req.valid.params.id);
    if (!letterRules(current).canSchedule) throw conflict('This letter is already scheduled.');
    const next = { ...current, ...req.valid.body };
    const problems = scheduleProblems(next);
    if (problems.length) throw invalid(problems);
    const row = await updateOwn(tx, req.userId, current.id, {
      ...req.valid.body,
      status: 'scheduled',
      attempts: 0,
      lastError: null,
    });
    await recordProgress(tx, req.userId);
    return row;
  });
  res.json(present(letter));
});

// Opening an unlocked letter. Only the first opening is recorded; opening again just reads it.
router.post('/:id/open', validate({ params: uuidParam }), async (req, res) => {
  const letter = await db.transaction(async (tx) => {
    const current = await lockOwnLetter(tx, req.userId, req.valid.params.id);
    const { phase } = letterRules(current);
    if (phase !== 'due' && phase !== 'sent') throw conflict('This letter is still waiting for its day.');
    if (current.openedAt) return current;
    const row = await updateOwn(tx, req.userId, current.id, { openedAt: sql`now()` });
    await recordProgress(tx, req.userId);
    return row;
  });
  res.json(present(letter));
});

// Cancelling takes a scheduled letter back to a draft (and so unseals it), keeping its date.
router.post('/:id/cancel', validate({ params: uuidParam }), async (req, res) => {
  const letter = await db.transaction(async (tx) => {
    const current = await lockOwnLetter(tx, req.userId, req.valid.params.id);
    if (!letterRules(current).canCancel) throw conflict('Only a scheduled letter can be cancelled.');
    return updateOwn(tx, req.userId, current.id, { status: 'draft' });
  });
  res.json(present(letter));
});

router.delete('/:id', validate({ params: uuidParam }), async (req, res) => {
  await db.transaction(async (tx) => {
    const current = await lockOwnLetter(tx, req.userId, req.valid.params.id);
    if (!letterRules(current).canDelete) throw conflict('This letter is being sent and cannot be deleted.');
    await tx.delete(letters).where(and(eq(letters.id, current.id), eq(letters.userId, req.userId)));
  });
  res.status(204).end();
});

export default router;
