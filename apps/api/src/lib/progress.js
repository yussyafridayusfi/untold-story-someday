import { and, eq, inArray, isNull, sql } from 'drizzle-orm';
import { achievements, questCompletions } from '../db/schema.js';

// Gentle progress: quests that quietly reset each day, and achievements that are earned once and
// never taken away. Nothing here counts consecutive days, and nothing is lost by being away.

/**
 * Achievements, in the order they are shown. `decoration` is what each one adds to the island.
 * `earned` gets the stats from readStats().
 */
export const ACHIEVEMENTS = [
  { key: 'first_checkin', decoration: 'window_lamp', earned: (s) => s.checkins >= 1 },
  { key: 'first_memory', decoration: 'desk_lamp', earned: (s) => s.memories >= 1 },
  // Seven different days, not seven in a row.
  { key: 'first_week', decoration: 'flower_beds', earned: (s) => s.daysWritten >= 7 },
  { key: 'memories_10', decoration: 'bookshelf', earned: (s) => s.memories >= 10 },
  { key: 'memories_25', decoration: 'big_tree', earned: (s) => s.memories >= 25 },
  { key: 'memories_50', decoration: 'treehouse', earned: (s) => s.memories >= 50 },
  { key: 'first_custom_mood', decoration: 'paint_pots', earned: (s) => s.customMoods >= 1 },
  { key: 'mood_explorer', decoration: 'rainbow_mural', earned: (s) => s.moodsUsed >= 5 },
  { key: 'first_letter', decoration: 'attic_candle', earned: (s) => s.lettersSealed >= 1 },
  { key: 'letter_opened', decoration: 'memory_box', earned: (s) => s.lettersOpened >= 1 },
  // Coming back after a while is welcomed, never counted against anyone.
  { key: 'welcome_back', decoration: 'kettle', earned: (s) => s.returnedAfterBreak },
];

const DECORATION_BY_KEY = Object.fromEntries(ACHIEVEMENTS.map((a) => [a.key, a.decoration]));
export const decorationsFor = (keys) => keys.map((key) => DECORATION_BY_KEY[key]).filter(Boolean);

/** The user's calendar day right now, in their own time zone, as an SQL expression. */
export const userTodaySql = (userId) =>
  sql`(now() at time zone coalesce((select timezone from settings where user_id = ${userId}), 'UTC'))::date`;

export async function userToday(executor, userId) {
  const { rows } = await executor.execute(sql`select to_char(${userTodaySql(userId)}, 'YYYY-MM-DD') as today`);
  return rows[0].today;
}

/** Everything the achievement rules look at, in one round trip. */
export async function readStats(executor, userId) {
  const { rows } = await executor.execute(sql`
    select
      (select count(*)::int from journal_entries where user_id = ${userId}) as memories,
      (select count(distinct entry_date)::int from journal_entries where user_id = ${userId}) as "daysWritten",
      (select count(*)::int from mood_checkins where user_id = ${userId}) as checkins,
      (select count(*)::int from moods where user_id = ${userId} and not is_default) as "customMoods",
      (select count(distinct mood_id)::int from (
        select mood_id from journal_entries where user_id = ${userId} and mood_id is not null
        union all
        select mood_id from mood_checkins where user_id = ${userId} and mood_id is not null
      ) used) as "moodsUsed",
      (select count(*)::int from letters where user_id = ${userId} and status <> 'draft') as "lettersSealed",
      (select count(*)::int from letters where user_id = ${userId} and opened_at is not null) as "lettersOpened",
      exists (
        select 1 from (
          select day, lag(day) over (order by day) as previous
          from (select distinct entry_date as day from journal_entries where user_id = ${userId}) days
        ) gaps
        where day - previous >= 14
      ) as "returnedAfterBreak"
  `);
  return rows[0];
}

/**
 * Award whatever the stats now justify. Returns the keys that were new.
 * `seen: true` is for backfilling progress made before achievements existed, so it isn't celebrated.
 */
export async function awardAchievements(executor, userId, { seen = false } = {}) {
  const stats = await readStats(executor, userId);
  const due = ACHIEVEMENTS.filter((a) => a.earned(stats)).map((a) => a.key);
  if (due.length === 0) return [];
  const inserted = await executor
    .insert(achievements)
    .values(due.map((key) => ({ userId, key, seenAt: seen ? sql`now()` : null })))
    .onConflictDoNothing()
    .returning({ key: achievements.key });
  return inserted.map((row) => row.key);
}

/** Mark quests done for the user's today. Doing one twice changes nothing. */
export async function completeQuests(executor, userId, keys) {
  if (keys.length === 0) return;
  const today = await userToday(executor, userId);
  await executor
    .insert(questCompletions)
    .values(keys.map((questKey) => ({ userId, questDate: today, questKey })))
    .onConflictDoNothing();
}

/** Call inside the transaction that did the thing, so progress and data never disagree. */
export async function recordProgress(executor, userId, { quests = [] } = {}) {
  await completeQuests(executor, userId, quests);
  return awardAchievements(executor, userId);
}

/** Which of today's quests are done. */
export async function readQuests(executor, userId) {
  const today = await userToday(executor, userId);
  const rows = await executor
    .select({ key: questCompletions.questKey })
    .from(questCompletions)
    .where(and(eq(questCompletions.userId, userId), eq(questCompletions.questDate, today)));
  const done = new Set(rows.map((r) => r.key));
  return ['check_mood', 'write_memory', 'reflect'].map((key) => ({ key, done: done.has(key) }));
}

export async function readAchievements(executor, userId) {
  const rows = await executor
    .select({ key: achievements.key, earnedAt: achievements.earnedAt, seenAt: achievements.seenAt })
    .from(achievements)
    .where(eq(achievements.userId, userId));
  const byKey = new Map(rows.map((r) => [r.key, r]));
  return ACHIEVEMENTS.map(({ key, decoration }) => {
    const row = byKey.get(key);
    return { key, decoration, earned: !!row, earnedAt: row?.earnedAt ?? null, seen: !!row?.seenAt };
  });
}

export async function markSeen(executor, userId, keys) {
  if (keys.length === 0) return;
  await executor
    .update(achievements)
    .set({ seenAt: sql`now()` })
    .where(and(eq(achievements.userId, userId), inArray(achievements.key, keys), isNull(achievements.seenAt)));
}
