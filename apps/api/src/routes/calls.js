import { Router } from 'express';
import { and, asc, count, eq } from 'drizzle-orm';
import { z } from 'zod';
import { env } from '../config.js';
import { db } from '../db/index.js';
import { callOpenings, userCalls, users } from '../db/schema.js';
import { HttpError, conflict, notFound } from '../lib/http-error.js';
import { cachedFolderAudio, checkDriveFile, parseDriveFolderLink, parseDriveLink } from '../lib/drive.js';
import { uuidParam, voicemailCategorySchema } from '../lib/validators.js';
import { requireAuth } from '../middleware/require-auth.js';
import { validate } from '../middleware/validate.js';

// "Voicemails you may need": treasure chests that each hold a short recorded message. The ready-made chests
// live in the web app (apps/web/src/features/calls/calls.js) and play a random recording from the shared
// Drive folder (CALLS_DRIVE_FOLDER); this lists that folder, stores the person's own calls, and records
// which chests they've opened.

export const MAX_USER_CALLS = 10;

const columns = {
  id: userCalls.id,
  title: userCalls.title,
  callerName: userCalls.callerName,
  driveFileId: userCalls.driveFileId,
  category: userCalls.category,
  createdAt: userCalls.createdAt,
};

// Ready-made keys are short slugs; a person's own call is user:<its id>.
const READY_KEY = /^[a-z][a-z0-9-]{0,39}$/;
const USER_KEY = /^user:([0-9a-f-]{36})$/i;

const createBody = z
  .object({
    title: z
      .string({ error: 'Give the voicemail a title' })
      .trim()
      .min(1, 'Give the voicemail a title')
      .max(60, 'Keep the title to 60 characters'),
    callerName: z
      .string({ error: 'Who is calling?' })
      .trim()
      .min(1, 'Who is calling?')
      .max(30, 'Keep the name to 30 characters'),
    driveLink: z
      .string({ error: 'Paste a Google Drive share link' })
      .transform((link, ctx) => {
        const id = parseDriveLink(link);
        if (!id) {
          ctx.addIssue({ code: 'custom', message: 'Paste a Google Drive share link' });
          return z.NEVER;
        }
        return id;
      }),
    category: voicemailCategorySchema.default('general'),
  })
  .strict();

const openBody = z
  .object({
    key: z
      .string({ error: 'Which call?' })
      .trim()
      .refine((key) => READY_KEY.test(key) || USER_KEY.test(key), 'Which call?'),
  })
  .strict();

const defaultFolderAudio = cachedFolderAudio(parseDriveFolderLink(env.CALLS_DRIVE_FOLDER));

/**
 * `folderAudio()` lists the shared folder's recordings and `checkFile(id)` checks one Drive file;
 * the tests pass stand-ins so they never reach Google.
 */
export function callsRouter({ folderAudio = defaultFolderAudio, checkFile = checkDriveFile } = {}) {
  const router = Router();
  router.use(requireAuth);

  /** Your own calls, the chests you've opened, and the recordings the ready-made chests play from. */
  router.get('/', async (req, res) => {
    const [calls, opened, recordings] = await Promise.all([
      db.select(columns).from(userCalls).where(eq(userCalls.userId, req.userId)).orderBy(asc(userCalls.createdAt)),
      db.select({ key: callOpenings.callKey }).from(callOpenings).where(eq(callOpenings.userId, req.userId)),
      folderAudio(),
    ]);
    res.json({ calls, opened: opened.map((row) => row.key), limit: MAX_USER_CALLS, recordings });
  });

  router.post('/', validate({ body: createBody }), async (req, res) => {
    const { title, callerName, driveLink: driveFileId, category } = req.valid.body;

    // Make sure the link isn't broken before it becomes a chest.
    const check = await checkFile(driveFileId);
    if (check === 'unavailable') {
      const message = 'That file won’t open. Check the link, and that the file is shared as “Anyone with the link”.';
      throw new HttpError(400, message, undefined, [{ path: 'driveLink', message }]);
    }
    if (check !== 'ok') throw new HttpError(503, 'Couldn’t reach Google Drive just now. Try again in a moment.');

    const call = await db.transaction(async (tx) => {
      // Lock the account row so two quick adds can't both slip under the limit.
      await tx.select({ id: users.id }).from(users).where(eq(users.id, req.userId)).for('update');
      const [{ n }] = await tx.select({ n: count() }).from(userCalls).where(eq(userCalls.userId, req.userId));
      if (n >= MAX_USER_CALLS) {
        throw conflict(`You can keep up to ${MAX_USER_CALLS} of your own voicemails. Remove one to add another.`);
      }
      const [row] = await tx
        .insert(userCalls)
        .values({ userId: req.userId, title, callerName, driveFileId, category })
        .returning(columns);
      return row;
    });

    res.status(201).json(call);
  });

  router.delete('/:id', validate({ params: uuidParam }), async (req, res) => {
    const { id } = req.valid.params;
    const removed = await db.transaction(async (tx) => {
      const rows = await tx
        .delete(userCalls)
        .where(and(eq(userCalls.id, id), eq(userCalls.userId, req.userId)))
        .returning({ id: userCalls.id });
      if (rows.length) {
        await tx.delete(callOpenings).where(and(eq(callOpenings.userId, req.userId), eq(callOpenings.callKey, `user:${id}`)));
      }
      return rows.length > 0;
    });
    if (!removed) throw notFound('Call');
    res.status(204).end();
  });

  /** Answering a call opens its chest. Opening it again changes nothing. */
  router.post('/open', validate({ body: openBody }), async (req, res) => {
    const { key } = req.valid.body;

    const ownId = key.match(USER_KEY)?.[1];
    if (ownId) {
      const [own] = await db
        .select({ id: userCalls.id })
        .from(userCalls)
        .where(and(eq(userCalls.id, ownId.toLowerCase()), eq(userCalls.userId, req.userId)));
      if (!own) throw notFound('Call');
    }
    const callKey = ownId ? `user:${ownId.toLowerCase()}` : key;

    await db.insert(callOpenings).values({ userId: req.userId, callKey }).onConflictDoNothing();
    res.json({ key: callKey, opened: true });
  });

  /** "Reset treasures": every chest closes again. The calls themselves stay. */
  router.post('/reset', async (req, res) => {
    await db.delete(callOpenings).where(eq(callOpenings.userId, req.userId));
    res.status(204).end();
  });

  return router;
}
