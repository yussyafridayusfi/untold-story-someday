// The letter email job (lib/letterDelivery.js) and the route the scheduler calls.
// Every run is scoped to the test accounts, so letters in the developer's own database are never touched.
import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { eq, sql } from 'drizzle-orm';
import { env } from '../src/config.js';
import { db } from '../src/db/index.js';
import { letters } from '../src/db/schema.js';
import { MAX_ATTEMPTS, deliverDueLetters } from '../src/lib/letterDelivery.js';
import { outbox } from '../src/lib/mailer.js';
import { TEST_DOMAIN, call, signedInClient, useTestServer } from './helpers.js';

const TEST_SCOPE = sql`user_id in (select id from users where email like ${`%${TEST_DOMAIN}`})`;
const deliver = (options) => deliverDueLetters({ scope: TEST_SCOPE, ...options });

useTestServer({ deliverLetters: () => deliver() });

const SECRET = 'test-cron-secret-that-is-long-enough-0123456789';
const HOUR = 60 * 60 * 1000;
const inHours = (h) => new Date(Date.now() + h * HOUR).toISOString();
const failingSend = async () => {
  throw new Error('SMTP said no');
};

let alice;
let savedSecret;

before(async () => {
  alice = await signedInClient();
  savedSecret = env.CRON_SECRET;
  env.CRON_SECRET = SECRET;
});

after(() => {
  env.CRON_SECRET = savedSecret;
});

/** A scheduled letter of alice's, moved to `hoursAgo` hours in the past (the API only schedules ahead). */
async function dueLetter({ recipientEmail = alice.email, hoursAgo = 1, body = 'Dear me, the rain stopped.' } = {}) {
  const draft = (await alice.post('/letters', { subject: 'For later', body, recipientEmail })).json;
  const r = await alice.post(`/letters/${draft.id}/schedule`, { deliverAt: inHours(24 * 30) });
  assert.equal(r.status, 200, JSON.stringify(r.json));
  if (hoursAgo !== null) {
    await db
      .update(letters)
      .set({ deliverAt: new Date(Date.now() - hoursAgo * HOUR) })
      .where(eq(letters.id, draft.id));
  }
  return draft.id;
}

const row = async (id) => (await db.select().from(letters).where(eq(letters.id, id)))[0];
const mailsFor = (id) => outbox.filter((mail) => mail.text.includes(`/letters/${id}`));

describe('delivery job', () => {
  test('sends only letters whose day has come, and skips letters without a recipient', async () => {
    const due = await dueLetter();
    const future = await dueLetter({ hoursAgo: null });
    const appOnly = await dueLetter({ recipientEmail: null });

    const counts = await deliver();
    assert.equal(counts.sent, 1);

    const [mail] = mailsFor(due);
    assert.equal(mail.to, alice.email);
    assert.match(mail.subject, /^A letter from you, written on \w+day, \d{1,2} \w+ \d{4}$/);
    assert.match(mail.text, /Dear me, the rain stopped\./);
    assert.match(mail.text, new RegExp(`Open it in My little world: ${env.appUrl}/letters/${due}`));

    const sent = await row(due);
    assert.equal(sent.status, 'sent');
    assert.ok(sent.sentAt);
    assert.equal(sent.attempts, 1);
    assert.equal(sent.sendingAt, null);

    assert.equal((await row(future)).status, 'scheduled');
    assert.equal((await row(appOnly)).status, 'scheduled');
    assert.equal(mailsFor(future).length + mailsFor(appOnly).length, 0);

    // The app shows it as sent, readable and openable.
    const shown = (await alice.get(`/letters/${due}`)).json;
    assert.equal(shown.phase, 'sent');
    assert.equal(shown.body, 'Dear me, the rain stopped.');
    assert.ok(!('lastError' in shown));
  });

  test('two runs at once, then a third, send each letter once', async () => {
    const ids = await Promise.all([dueLetter(), dueLetter(), dueLetter()]);
    const runs = await Promise.all([deliver(), deliver()]);
    assert.equal(runs[0].sent + runs[1].sent, 3);
    assert.equal((await deliver()).sent, 0);
    for (const id of ids) assert.equal(mailsFor(id).length, 1);
  });

  test(`a failure retries, then stops at failed after ${MAX_ATTEMPTS} tries`, async () => {
    const id = await dueLetter();
    for (let attempt = 1; attempt < MAX_ATTEMPTS; attempt += 1) {
      const counts = await deliver({ send: failingSend });
      assert.equal(counts.retried, 1);
      const current = await row(id);
      assert.equal(current.status, 'scheduled');
      assert.equal(current.attempts, attempt);
      assert.equal(current.lastError, 'SMTP said no');
    }
    const last = await deliver({ send: failingSend });
    assert.deepEqual([last.retried, last.failed], [0, 1]);
    assert.equal((await row(id)).status, 'failed');

    // It isn't tried again, and it still opens in the app, without the error.
    assert.equal((await deliver()).sent, 0);
    assert.equal(mailsFor(id).length, 0);
    const shown = (await alice.get(`/letters/${id}`)).json;
    assert.equal(shown.phase, 'failed');
    assert.equal(shown.canEdit, false);
    assert.equal(shown.body, 'Dear me, the rain stopped.');
    assert.ok(!('lastError' in shown));
    const opened = await alice.post(`/letters/${id}/open`);
    assert.equal(opened.status, 200);
    assert.ok(opened.json.openedAt);
  });

  test('a retry that then works is sent', async () => {
    const id = await dueLetter();
    await deliver({ send: failingSend });
    assert.equal((await deliver()).sent, 1);
    const sent = await row(id);
    assert.equal(sent.status, 'sent');
    assert.equal(sent.attempts, 2);
    assert.equal(sent.lastError, null);
  });

  test('letters stuck in sending for over 15 minutes are recovered; newer ones are left alone', async () => {
    const stuck = await dueLetter();
    const busy = await dueLetter();
    const minutesAgo = (m) => new Date(Date.now() - m * 60 * 1000);
    await db.update(letters).set({ status: 'sending', attempts: 1, sendingAt: minutesAgo(20) }).where(eq(letters.id, stuck));
    await db.update(letters).set({ status: 'sending', attempts: 1, sendingAt: minutesAgo(2) }).where(eq(letters.id, busy));

    const counts = await deliver();
    assert.equal(counts.recovered, 1);
    assert.equal(counts.sent, 1);
    assert.equal((await row(stuck)).status, 'sent');
    assert.equal((await row(stuck)).attempts, 2);
    assert.equal((await row(busy)).status, 'sending');

    // A letter that ran out of tries while stuck becomes failed instead.
    await db
      .update(letters)
      .set({ attempts: MAX_ATTEMPTS, sendingAt: minutesAgo(20) })
      .where(eq(letters.id, busy));
    await deliver();
    assert.equal((await row(busy)).status, 'failed');
    assert.equal(mailsFor(busy).length, 0);
  });
});

describe('POST /api/internal/letters/deliver', () => {
  const deliverCall = (authorization) =>
    call('/internal/letters/deliver', { method: 'POST', headers: authorization ? { authorization } : {} });

  test('a missing or wrong secret is a 404', async () => {
    assert.equal((await deliverCall()).status, 404);
    assert.equal((await deliverCall(`Bearer ${SECRET}x`)).status, 404);
    assert.equal((await deliverCall(SECRET)).status, 404);
    assert.equal((await deliverCall('Bearer ')).status, 404);
    // A signed-in user without the secret gets nothing either.
    assert.equal((await call('/internal/letters/deliver', { method: 'POST', cookie: alice.cookie })).status, 404);
  });

  test('no secret configured: always a 404', async () => {
    env.CRON_SECRET = undefined;
    try {
      assert.equal((await deliverCall(`Bearer ${SECRET}`)).status, 404);
      assert.equal((await deliverCall('Bearer undefined')).status, 404);
    } finally {
      env.CRON_SECRET = SECRET;
    }
  });

  test('the right secret runs the job and returns counts only', async () => {
    const id = await dueLetter();
    const r = await deliverCall(`Bearer ${SECRET}`);
    assert.equal(r.status, 200);
    assert.deepEqual(r.json, { sent: 1, retried: 0, failed: 0 });
    assert.equal((await row(id)).status, 'sent');
  });
});
