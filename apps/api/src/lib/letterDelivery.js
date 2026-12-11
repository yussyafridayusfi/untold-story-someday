import { sql } from 'drizzle-orm';
import { env } from '../config.js';
import { db } from '../db/index.js';
import { sendMail } from './mailer.js';

/** After this many tries a letter stops being emailed. It still opens in the app on its day. */
export const MAX_ATTEMPTS = 5;
/** How many letters one run claims. The scheduler calls every 15 minutes, so the rest wait for the next run. */
export const BATCH_SIZE = 20;
/** A letter left in 'sending' longer than this belongs to a run that died; it goes back in the queue. */
export const STUCK_MINUTES = 15;

const ERROR_LIMIT = 500;

/** "Tuesday, 10 June 2025", on the writer's own calendar. */
function writtenOn(createdAt, timeZone) {
  const format = (zone) =>
    new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: zone }).format(
      new Date(createdAt),
    );
  try {
    return format(timeZone || 'UTC');
  } catch {
    return format('UTC');
  }
}

const escapeHtml = (text) =>
  text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function letterEmail(letter) {
  const date = writtenOn(letter.createdAt, letter.timezone);
  const link = `${env.appUrl}/letters/${letter.id}`;
  const intro = 'Some time ago you wrote this, and asked it to wait until today. Take it slowly.';
  const subjectLine = letter.subject?.trim();

  const text = [intro, '', ...(subjectLine ? [subjectLine, ''] : []), letter.body, '', `Open it in My little world: ${link}`].join(
    '\n',
  );
  const html = `<div style="font-family: Georgia, serif; font-size: 16px; line-height: 1.6; color: #2b2b2b; max-width: 560px;">
<p style="color: #555;">${escapeHtml(intro)}</p>
${subjectLine ? `<h2 style="font-size: 20px; font-weight: normal;">${escapeHtml(subjectLine)}</h2>` : ''}
<div style="white-space: pre-wrap;">${escapeHtml(letter.body)}</div>
<p style="margin-top: 32px;"><a href="${escapeHtml(link)}">Open it in My little world</a></p>
</div>`;

  return { to: letter.recipientEmail, subject: `A letter from you, written on ${date}`, text, html };
}

/**
 * Emails every scheduled letter whose day has come and that has a recipient. Safe to run often and
 * to run twice at once: letters are claimed in one statement (FOR UPDATE SKIP LOCKED), so no two
 * runs send the same one.
 *
 * Whatever happens to the email, the letter still opens in the app on its day.
 *
 * `scope` narrows the run to some letters (the tests use it to leave other accounts alone);
 * `send` replaces the mailer (the tests use it to make sending fail).
 */
export async function deliverDueLetters({ send = sendMail, scope = sql`true` } = {}) {
  // 1. Letters a crashed run left half-sent go back in the queue (or stop, if they've had all their tries).
  const recovered = await db.execute(sql`
    update letters
    set status = case when attempts >= ${MAX_ATTEMPTS} then 'failed'::letter_status else 'scheduled'::letter_status end,
        sending_at = null
    where status = 'sending'
      and (sending_at is null or sending_at < now() - make_interval(mins => ${STUCK_MINUTES}))
      and ${scope}
  `);

  // 2. Claim the due ones.
  const { rows: claimed } = await db.execute(sql`
    update letters
    set status = 'sending', attempts = attempts + 1, sending_at = now()
    where id in (
      select id from letters
      where status = 'scheduled' and deliver_at <= now() and recipient_email is not null
        and ${scope}
      order by deliver_at
      limit ${BATCH_SIZE}
      for update skip locked
    )
    returning id, subject, body, attempts,
      recipient_email as "recipientEmail",
      created_at as "createdAt",
      (select timezone from settings where settings.user_id = letters.user_id) as timezone
  `);

  // 3. Send each, and record how it went.
  const counts = { sent: 0, retried: 0, failed: 0, recovered: recovered.rowCount ?? 0 };
  for (const letter of claimed) {
    try {
      await send(letterEmail(letter));
      await db.execute(sql`
        update letters set status = 'sent', sent_at = now(), sending_at = null, last_error = null
        where id = ${letter.id} and status = 'sending'
      `);
      counts.sent += 1;
    } catch (err) {
      const giveUp = letter.attempts >= MAX_ATTEMPTS;
      const message = String(err?.message ?? err).slice(0, ERROR_LIMIT);
      await db.execute(sql`
        update letters
        set status = ${giveUp ? 'failed' : 'scheduled'}::letter_status, sending_at = null, last_error = ${message}
        where id = ${letter.id} and status = 'sending'
      `);
      counts[giveUp ? 'failed' : 'retried'] += 1;
    }
  }

  // Counts only: letters and addresses never go to the logs.
  if (env.NODE_ENV !== 'test' && (claimed.length || counts.recovered)) {
    console.log(
      `[letters] delivery: sent=${counts.sent} retried=${counts.retried} failed=${counts.failed} recovered=${counts.recovered}`,
    );
  }
  return counts;
}
