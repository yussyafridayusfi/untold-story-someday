import { Router } from 'express';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db, isUniqueViolation } from '../db/index.js';
import { settings, users } from '../db/schema.js';
import { publicSettingsColumns, publicUserColumns } from '../db/seed.js';
import {
  bioSchema,
  displayNameSchema,
  emailSchema,
  personaSchema,
  timezoneSchema,
  usernameSchema,
} from '../lib/validators.js';
import { usernameTaken } from '../lib/http-error.js';
import { requireAuth } from '../middleware/require-auth.js';
import { validate } from '../middleware/validate.js';

const router = Router();
router.use(requireAuth);

const updateBody = z
  .object({
    displayName: displayNameSchema,
    username: usernameSchema,
    bio: bioSchema,
    persona: personaSchema,
    timezone: timezoneSchema,
    // An empty field clears it: new letters then start without a recipient.
    defaultLetterEmail: z.union([z.literal('').transform(() => null), z.null(), emailSchema]),
    theme: z.enum(['system', 'light', 'dark'], { error: 'Pick system, light or dark' }),
    accent: z.enum(['sage', 'lavender', 'peach', 'sky', 'rose'], { error: 'Pick one of the colours' }),
    islandTheme: z.enum(['garden', 'forest'], { error: 'Pick garden or forest' }),
    companionKind: z.enum(['cat', 'fox', 'spirit'], { error: 'Pick a companion' }),
    companionName: z.string().trim().min(1, 'Give your companion a name').max(24, 'Names can be at most 24 characters'),
    questsEnabled: z.boolean(),
    celebrationsEnabled: z.boolean(),
    companionChatter: z.boolean(),
    supportContact: z
      .string()
      .trim()
      .max(200, 'Keep it under 200 characters')
      .nullable()
      .transform((value) => value || null),
  })
  .partial()
  .strict()
  .refine((body) => Object.keys(body).length > 0, 'Nothing to update');

/** Same shape as the `user` and `settings` parts of /auth/me, so the client can drop it in. */
async function readAccount(executor, userId) {
  const [user] = await executor.select(publicUserColumns).from(users).where(eq(users.id, userId));
  const [userSettings] = await executor.select(publicSettingsColumns).from(settings).where(eq(settings.userId, userId));
  return { user, settings: userSettings };
}

router.get('/', async (req, res) => {
  res.json(await readAccount(db, req.userId));
});

router.patch('/', validate({ body: updateBody }), async (req, res) => {
  const { displayName, username, bio, persona, ...settingsChanges } = req.valid.body;

  const account = await db.transaction(async (tx) => {
    const userChanges = Object.fromEntries(Object.entries({ displayName, username, bio, persona }).filter(([, v]) => v !== undefined));
    if (Object.keys(userChanges).length) {
      try {
        await tx.update(users).set(userChanges).where(eq(users.id, req.userId));
      } catch (err) {
        if (isUniqueViolation(err, 'users_username_unique')) throw usernameTaken();
        throw err;
      }
    }
    if (Object.keys(settingsChanges).length) {
      await tx.update(settings).set(settingsChanges).where(eq(settings.userId, req.userId));
    }
    return readAccount(tx, req.userId);
  });

  res.json(account);
});

export default router;
