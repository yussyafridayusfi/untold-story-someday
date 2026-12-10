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
 * One query for the whole month: per day, the entries (with their mood) and how many letters are due.
 * Entry dates are already the user's calendar days. Letter delivery times are timestamps, so they
 * are bucketed into days in the user's own time zone (from settings).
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
      to_char(coalesce(e.day, l.day), 'YYYY-MM-DD') as "date",
      coalesce(e.entry_count, 0) as "entryCount",
      coalesce(e.entries, '[]'::json) as "entries",
      coalesce(l.letter_count, 0) as "letterCount"
    from day_entries e
    full join day_letters l on l.day = e.day
    order by 1
  `);

  res.json({ month, days: rows });
});

export default router;
