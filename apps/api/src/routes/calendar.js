import { Router } from 'express';
import { sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/index.js';
import { requireAuth } from '../middleware/require-auth.js';
import { validate } from '../middleware/validate.js';

const router = Router();
router.use(requireAuth);

const monthQuery = z.object({
  month: z
    .string({ error: 'Month is required, like 2026-12' })
    .regex(/^(19|20)\d{2}-(0[1-9]|1[0-2])$/, 'Use the format YYYY-MM'),
});

/** First day of the month and of the month after, as YYYY-MM-DD. */
function monthRange(month) {
  const [y, m] = month.split('-').map(Number);
  const next = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`;
  return { start: `${month}-01`, end: `${next}-01` };
}

/**
 * One query for the whole month: per day, the entries and check-ins (with their moods) and how many
 * letters are due. Entry and check-in dates are already the user's calendar days (a check-in is stamped
 * with the user's own today when it's made). Letter delivery times are timestamps, so they are
 * bucketed into days in the user's own time zone (from settings).
 * Only days with something on them are returned.
 */
router.get('/', validate({ query: monthQuery }), async (req, res) => {
  const { month } = req.valid.query;
  const { start, end } = monthRange(month);
  const userId = req.userId;

  const { rows } = await db.execute(sql`
    with user_tz as (
      select coalesce((select timezone from settings where user_id = ${userId}), 'UTC') as tz
    ),
    day_entries as (
      select
        je.entry_date as day,
        count(*)::int as entry_count,
        json_agg(
          json_build_object(
            'id', je.id,
            'title', je.title,
            'excerpt', left(je.content, 140),
            'moodIntensity', je.mood_intensity,
            'createdAt', je.created_at,
            'mood', case when m.id is null then null else json_build_object(
              'id', m.id, 'name', m.name, 'emoji', m.emoji, 'color', m.color, 'isArchived', m.is_archived
            ) end
          )
          order by je.created_at
        ) as entries
      from journal_entries je
      left join moods m on m.id = je.mood_id and m.user_id = je.user_id
      where je.user_id = ${userId}
        and je.entry_date >= ${start}::date
        and je.entry_date < ${end}::date
      group by je.entry_date
    ),
    day_checkins as (
      select
        c.checkin_date as day,
        count(*)::int as checkin_count,
        json_agg(
          json_build_object(
            'id', c.id,
            'intensity', c.intensity,
            'energyLevel', c.energy_level,
            'note', c.note,
            'createdAt', c.created_at,
            'mood', case when m.id is null then null else json_build_object(
              'id', m.id, 'name', m.name, 'emoji', m.emoji, 'color', m.color, 'isArchived', m.is_archived
            ) end
          )
          order by c.created_at
        ) as checkins,
        -- The day's most recent feeling: the latest check-in that named a mood.
        (array_agg(
          json_build_object('id', m.id, 'name', m.name, 'emoji', m.emoji, 'color', m.color, 'isArchived', m.is_archived)
          order by c.created_at desc
        ) filter (where m.id is not null))[1] as latest_mood
      from mood_checkins c
      left join moods m on m.id = c.mood_id and m.user_id = c.user_id
      where c.user_id = ${userId}
        and c.checkin_date >= ${start}::date
        and c.checkin_date < ${end}::date
      group by c.checkin_date
    ),
    day_letters as (
      select (l.deliver_at at time zone (select tz from user_tz))::date as day, count(*)::int as letter_count
      from letters l
      where l.user_id = ${userId}
        and l.status <> 'draft'
        and l.deliver_at is not null
        -- A day either side keeps the (user_id, deliver_at) index usable whatever the zone offset.
        and l.deliver_at >= ${start}::date - 1
        and l.deliver_at < ${end}::date + 1
        and (l.deliver_at at time zone (select tz from user_tz))::date >= ${start}::date
        and (l.deliver_at at time zone (select tz from user_tz))::date < ${end}::date
      group by 1
    )
    select
      to_char(coalesce(e.day, c.day, l.day), 'YYYY-MM-DD') as "date",
      coalesce(e.entry_count, 0) as "entryCount",
      coalesce(e.entries, '[]'::json) as "entries",
      coalesce(c.checkin_count, 0) as "checkinCount",
      coalesce(c.checkins, '[]'::json) as "checkins",
      c.latest_mood as "latestMood",
      coalesce(l.letter_count, 0) as "letterCount"
    from day_entries e
    full join day_checkins c on c.day = e.day
    full join day_letters l on l.day = coalesce(e.day, c.day)
    order by 1
  `);

  res.json({ month, days: rows });
});

export default router;
