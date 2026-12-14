import { Router } from 'express';
import { asc, eq, sql } from 'drizzle-orm';
import { db } from '../db/index.js';
import {
  achievements,
  callOpenings,
  entryTags,
  jarNotes,
  journalEntries,
  letters,
  moodCheckins,
  moods,
  questCompletions,
  settings,
  tags,
  userCalls,
  users,
} from '../db/schema.js';
import { publicSettingsColumns } from '../db/seed.js';
import { requireAuth } from '../middleware/require-auth.js';

const router = Router();
router.use(requireAuth);

// Bump when the shape of the file changes, so an importer can tell versions apart.
// 2: settings carry the companion and personal touches; adds checkins, quests and achievements.
// 3: adds calls (your own recordings, as Google Drive file ids) and openedCalls.
// 4: calls carry a category; adds jarNotes (your own notes in the jar house).
const EXPORT_FORMAT = 4;

/**
 * Everything the account owns, as one JSON file. Sealed letters are included in full: this is the
 * owner's own copy of their data, and the seal is a feature of the app, not an access rule.
 * No password hash, session version, or delivery bookkeeping (attempts, last error).
 */
router.get('/', async (req, res) => {
  const userId = req.userId;

  const data = await db.transaction(async (tx) => {
    const [account] = await tx
      .select({
        email: users.email,
        username: users.username,
        displayName: users.displayName,
        bio: users.bio,
        persona: users.persona,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(eq(users.id, userId));

    const [userSettings] = await tx
      .select(publicSettingsColumns)
      .from(settings)
      .where(eq(settings.userId, userId));

    const moodRows = await tx
      .select({
        id: moods.id,
        name: moods.name,
        emoji: moods.emoji,
        color: moods.color,
        isDefault: moods.isDefault,
        isArchived: moods.isArchived,
        sortOrder: moods.sortOrder,
      })
      .from(moods)
      .where(eq(moods.userId, userId))
      .orderBy(asc(moods.sortOrder), asc(moods.name));

    const entryRows = await tx
      .select({
        id: journalEntries.id,
        entryDate: journalEntries.entryDate,
        title: journalEntries.title,
        content: journalEntries.content,
        moodId: journalEntries.moodId,
        moodName: moods.name,
        moodIntensity: journalEntries.moodIntensity,
        energyLevel: journalEntries.energyLevel,
        tags: sql`coalesce(array_agg(${tags.name} order by ${tags.name}) filter (where ${tags.name} is not null), '{}')`,
        createdAt: journalEntries.createdAt,
        updatedAt: journalEntries.updatedAt,
      })
      .from(journalEntries)
      .leftJoin(moods, eq(moods.id, journalEntries.moodId))
      .leftJoin(entryTags, eq(entryTags.entryId, journalEntries.id))
      .leftJoin(tags, eq(tags.id, entryTags.tagId))
      .where(eq(journalEntries.userId, userId))
      .groupBy(journalEntries.id, moods.name)
      .orderBy(asc(journalEntries.entryDate), asc(journalEntries.createdAt));

    const letterRows = await tx
      .select({
        id: letters.id,
        subject: letters.subject,
        body: letters.body,
        recipientEmail: letters.recipientEmail,
        deliverAt: letters.deliverAt,
        status: letters.status,
        sentAt: letters.sentAt,
        openedAt: letters.openedAt,
        createdAt: letters.createdAt,
      })
      .from(letters)
      .where(eq(letters.userId, userId))
      .orderBy(asc(letters.createdAt));

    const checkinRows = await tx
      .select({
        id: moodCheckins.id,
        checkinDate: moodCheckins.checkinDate,
        moodId: moodCheckins.moodId,
        intensity: moodCheckins.intensity,
        energyLevel: moodCheckins.energyLevel,
        note: moodCheckins.note,
        createdAt: moodCheckins.createdAt,
      })
      .from(moodCheckins)
      .where(eq(moodCheckins.userId, userId))
      .orderBy(asc(moodCheckins.createdAt));

    const questRows = await tx
      .select({ date: questCompletions.questDate, quest: questCompletions.questKey, completedAt: questCompletions.completedAt })
      .from(questCompletions)
      .where(eq(questCompletions.userId, userId))
      .orderBy(asc(questCompletions.questDate));

    const achievementRows = await tx
      .select({ key: achievements.key, earnedAt: achievements.earnedAt })
      .from(achievements)
      .where(eq(achievements.userId, userId))
      .orderBy(asc(achievements.earnedAt));

    const callRows = await tx
      .select({
        id: userCalls.id,
        title: userCalls.title,
        callerName: userCalls.callerName,
        driveFileId: userCalls.driveFileId,
        category: userCalls.category,
        createdAt: userCalls.createdAt,
      })
      .from(userCalls)
      .where(eq(userCalls.userId, userId))
      .orderBy(asc(userCalls.createdAt));

    const openingRows = await tx
      .select({ key: callOpenings.callKey, openedAt: callOpenings.openedAt })
      .from(callOpenings)
      .where(eq(callOpenings.userId, userId))
      .orderBy(asc(callOpenings.openedAt));

    // Only your own notes: the curated ones belong to the app.
    const jarRows = await tx
      .select({ id: jarNotes.id, body: jarNotes.body, source: jarNotes.source, createdAt: jarNotes.createdAt })
      .from(jarNotes)
      .where(eq(jarNotes.userId, userId))
      .orderBy(asc(jarNotes.createdAt));

    return {
      account,
      settings: userSettings,
      moods: moodRows,
      entries: entryRows,
      letters: letterRows,
      checkins: checkinRows,
      quests: questRows,
      achievements: achievementRows,
      calls: callRows,
      openedCalls: openingRows,
      jarNotes: jarRows,
    };
  });

  const exportedAt = new Date();
  const day = exportedAt.toISOString().slice(0, 10);
  res.set('Cache-Control', 'no-store');
  res.attachment(`untold-story-export-${day}.json`);
  res.json({
    format: EXPORT_FORMAT,
    app: 'untold story, someday',
    exportedAt,
    ...data,
    entries: data.entries.map(({ moodId, moodName, ...entry }) => ({
      ...entry,
      mood: moodId ? { id: moodId, name: moodName } : null,
    })),
  });
});

export default router;
