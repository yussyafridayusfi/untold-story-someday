import { Router } from 'express';
import { asc, count, eq } from 'drizzle-orm';
import { db } from '../db/index.js';
import { entryTags, tags } from '../db/schema.js';
import { requireAuth } from '../middleware/require-auth.js';

const router = Router();
router.use(requireAuth);

// Tags in use, for the journal's tag filter and suggestions. Unused tags are left out.
router.get('/', async (req, res) => {
  const rows = await db
    .select({ name: tags.name, entryCount: count(entryTags.entryId) })
    .from(tags)
    .innerJoin(entryTags, eq(entryTags.tagId, tags.id))
    .where(eq(tags.userId, req.userId))
    .groupBy(tags.id)
    .orderBy(asc(tags.name));
  res.json({ items: rows });
});

export default router;
