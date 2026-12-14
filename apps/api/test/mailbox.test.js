// The mailbox in GET /home: letters that have arrived, and ones arriving within a week.
import assert from 'node:assert/strict';
import { before, describe, test } from 'node:test';
import { eq } from 'drizzle-orm';
import { db } from '../src/db/index.js';
import { letters } from '../src/db/schema.js';
import { signedInClient, useTestServer } from './helpers.js';

useTestServer();

const DAY = 24 * 60 * 60 * 1000;
const inDays = (d) => new Date(Date.now() + d * DAY);

let alice;
let bob;

/** A sealed letter of alice's, then moved to `days` from now (the API only schedules ahead). */
async function letter(subject, days, { schedule = true } = {}) {
  const draft = (await alice.post('/letters', { subject, body: `Dear me: ${subject}` })).json;
  if (!schedule) return draft.id;
  const r = await alice.post(`/letters/${draft.id}/schedule`, { deliverAt: inDays(30).toISOString() });
  assert.equal(r.status, 200, JSON.stringify(r.json));
  await db.update(letters).set({ deliverAt: inDays(days) }).where(eq(letters.id, draft.id));
  return draft.id;
}

let arrived;
let soon;
let later;
let opened;
let draft;

before(async () => {
  alice = await signedInClient();
  bob = await signedInClient();
  arrived = await letter('Arrived', -1);
  soon = await letter('Soon', 3);
  later = await letter('Later', 10);
  opened = await letter('Opened', -2);
  draft = await letter('Draft', 0, { schedule: false });
  await alice.post(`/letters/${opened}/open`);
});

describe('the mailbox', () => {
  test('lists arrived and arriving letters, and nothing else', async () => {
    const { mailbox, lettersReady } = (await alice.get('/home')).json;
    assert.deepEqual(mailbox.ready.map((l) => l.id), [arrived]);
    assert.deepEqual(mailbox.soon.map((l) => l.id), [soon]);
    assert.equal(lettersReady, 1);
    for (const id of [later, opened, draft]) {
      assert.ok(![...mailbox.ready, ...mailbox.soon].some((l) => l.id === id), `${id} should not be in the mailbox`);
    }
  });

  test('carries the subject and date, never the words', async () => {
    const { mailbox } = (await alice.get('/home')).json;
    for (const item of [...mailbox.ready, ...mailbox.soon]) {
      assert.deepEqual(Object.keys(item).sort(), ['deliverAt', 'id', 'subject']);
    }
    assert.equal(mailbox.ready[0].subject, 'Arrived');
  });

  test('opening a letter takes it out of the mailbox', async () => {
    await alice.post(`/letters/${arrived}/open`);
    const { mailbox } = (await alice.get('/home')).json;
    assert.deepEqual(mailbox.ready, []);
    assert.deepEqual(mailbox.soon.map((l) => l.id), [soon]);
  });

  test("is empty for someone with no letters, and never shows another person's", async () => {
    const { mailbox } = (await bob.get('/home')).json;
    assert.deepEqual(mailbox, { ready: [], soon: [] });
  });
});
