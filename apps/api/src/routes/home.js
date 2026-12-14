import { Router } from 'express';
import { sql } from 'drizzle-orm';
import { db } from '../db/index.js';
import { readAchievements, readQuests, userTodaySql } from '../lib/progress.js';
import { requireAuth } from '../middleware/require-auth.js';
import { catchUpQuietly } from './progress.js';

const router = Router();
router.use(requireAuth);

const JOURNEY_DAYS = 14;

/**
 * Everything the island needs in one round trip: the story so far, today's mood and quests,
 * recent memories, the last two weeks of moods, and what the island has grown.
 * "Days" are the user's own calendar days (settings.timezone).
 */
router.get('/', async (req, res) => {
  const userId = req.userId;
  await catchUpQuietly(userId);

  const today = userTodaySql(userId);
  const moodJson = (alias) => sql.raw(
    `json_build_object('id', ${alias}.id, 'name', ${alias}.name, 'emoji', ${alias}.emoji, 'color', ${alias}.color)`,
  );

  const { rows } = await db.execute(sql`
    with t as (select ${today} as today),
    activity as (
      select entry_date as day from journal_entries where user_id = ${userId}
      union
      select checkin_date from mood_checkins where user_id = ${userId}
    ),
    -- Every mood felt on a day, from entries and check-ins, strongest and latest first.
    felt as (
      select je.entry_date as day, je.mood_intensity as intensity, je.created_at, ${moodJson('m')} as mood
      from journal_entries je join moods m on m.id = je.mood_id
      where je.user_id = ${userId} and je.entry_date > (select today from t) - ${JOURNEY_DAYS}::int
      union all
      select c.checkin_date, c.intensity, c.created_at, ${moodJson('m')}
      from mood_checkins c join moods m on m.id = c.mood_id
      where c.user_id = ${userId} and c.checkin_date > (select today from t) - ${JOURNEY_DAYS}::int
    )
    select
      to_char((select today from t), 'YYYY-MM-DD') as today,
      extract(doy from (select today from t))::int as "dayOfYear",
      (date_trunc('year', (select today from t)) + interval '1 year' - date_trunc('year', (select today from t)))::text as year_span,
      (select count(*)::int from journal_entries
        where user_id = ${userId} and entry_date >= date_trunc('year', (select today from t))::date) as "memoriesThisYear",
      (select count(*)::int from activity where day < (select today from t)) + 1 as chapter,
      (select title from journal_entries
        where user_id = ${userId} and entry_date = (select today from t) and coalesce(title, '') <> ''
        order by created_at limit 1) as "chapterTitle",
      (select (select today from t) - max(day) from activity where day < (select today from t)) as "daysAway",
      (select json_build_object('mood', mood, 'intensity', intensity)
        from (
          select c.intensity, c.created_at, 0 as rank, ${moodJson('m')} as mood
          from mood_checkins c join moods m on m.id = c.mood_id
          where c.user_id = ${userId} and c.checkin_date = (select today from t)
          union all
          select je.mood_intensity, je.created_at, 1, ${moodJson('m')}
          from journal_entries je join moods m on m.id = je.mood_id
          where je.user_id = ${userId} and je.entry_date = (select today from t)
        ) today_moods
        order by rank, created_at desc limit 1) as "todayMood",
      (select coalesce(json_agg(json_build_object('date', to_char(d, 'YYYY-MM-DD'), 'mood', (
          select mood from felt where felt.day = d order by intensity desc, created_at desc limit 1
        )) order by d), '[]'::json)
        from generate_series((select today from t) - ${JOURNEY_DAYS - 1}::int, (select today from t), interval '1 day') as g(d)
      ) as journey,
      (select coalesce(json_agg(r order by r."entryDate" desc, r."createdAt" desc), '[]'::json) from (
        select je.id, to_char(je.entry_date, 'YYYY-MM-DD') as "entryDate", je.title, left(je.content, 120) as excerpt,
          je.created_at as "createdAt",
          case when m.id is null then null else ${moodJson('m')} end as mood
        from journal_entries je left join moods m on m.id = je.mood_id
        where je.user_id = ${userId}
        order by je.entry_date desc, je.created_at desc limit 4
      ) r) as recent,
      (select count(*)::int from journal_entries where user_id = ${userId}) as memories,
      (select count(*)::int from letters
        -- Emailed or not (sending, sent, failed), a letter whose day has come waits here until it's opened.
        where user_id = ${userId} and status <> 'draft' and deliver_at <= now() and opened_at is null) as "lettersReady",
      -- The mailbox in front of the tower: letters that have arrived, and ones arriving within a week.
      -- Subjects and dates only; a sealed letter's words stay sealed.
      (select coalesce(json_agg(r order by r."deliverAt"), '[]'::json) from (
        select id, subject, deliver_at as "deliverAt" from letters
        where user_id = ${userId} and status <> 'draft' and deliver_at <= now() and opened_at is null
      ) r) as "mailboxReady",
      (select coalesce(json_agg(r order by r."deliverAt"), '[]'::json) from (
        select id, subject, deliver_at as "deliverAt" from letters
        where user_id = ${userId} and status = 'scheduled'
          and deliver_at > now() and deliver_at <= now() + interval '7 days'
      ) r) as "mailboxSoon"
  `);

  const { year_span: yearSpan, mailboxReady, mailboxSoon, ...story } = rows[0];
  const [quests, achievements] = await Promise.all([readQuests(db, userId), readAchievements(db, userId)]);

  res.json({
    ...story,
    // "365 days" or "366 days", from the interval text.
    daysInYear: parseInt(yearSpan, 10),
    mailbox: { ready: mailboxReady, soon: mailboxSoon },
    quests,
    unseenAchievements: achievements.filter((a) => a.earned && !a.seen).map((a) => a.key),
    decorations: achievements.filter((a) => a.earned).map((a) => a.decoration),
  });
});

export default router;
