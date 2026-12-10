// Integration tests for GET /calendar?month=.
import assert from 'node:assert/strict';
import { before, describe, test } from 'node:test';
import { db } from '../src/db/index.js';
import { letters } from '../src/db/schema.js';
import { call, signedInClient, useTestServer } from './helpers.js';

useTestServer();

// Both test accounts are registered in Asia/Jakarta (UTC+7), see helpers.js.
let alice;
let bob;
let calm;
let sad;

before(async () => {
  alice = await signedInClient();
  bob = await signedInClient();
  const moods = (await alice.get('/moods')).json.items;
  calm = moods.find((m) => m.name === 'Calm');
  sad = moods.find((m) => m.name === 'Sad');

  await alice.post('/entries', { entryDate: '2026-12-01', title: 'Morning', content: 'Quiet start', moodId: calm.id, moodIntensity: 2 });
  await alice.post('/entries', { entryDate: '2026-12-01', title: 'Evening', content: 'Heavy news', moodId: sad.id, moodIntensity: 5 });
  await alice.post('/entries', { entryDate: '2026-12-15', content: 'No mood today' });
  await alice.post('/entries', { entryDate: '2026-11-30', content: 'Last month' });
  await alice.post('/entries', { entryDate: '2027-01-01', content: 'Next month' });
  await bob.post('/entries', { entryDate: '2026-12-01', content: "Bob's secret" });

  const due = (iso, status = 'scheduled') => ({
    userId: alice.json.user.id,
    subject: 'Hello',
    body: 'Later',
    recipientEmail: alice.email,
    deliverAt: new Date(iso),
    status,
  });
  await db.insert(letters).values([
    // 18:00 UTC on Dec 9 is 01:00 on Dec 10 in Jakarta.
    due('2026-12-09T18:00:00Z'),
    // 16:00 UTC on Dec 31 is 23:00 on Dec 31 in Jakarta: still December.
    due('2026-12-31T16:00:00Z'),
    // 20:00 UTC on Dec 31 is already Jan 1 in Jakarta: not in December.
    due('2026-12-31T20:00:00Z'),
    // Drafts never show.
    due('2026-12-20T05:00:00Z', 'draft'),
  ]);
});

const byDate = (days) => Object.fromEntries(days.map((d) => [d.date, d]));

describe('calendar', () => {
  test('returns only days with something on them, for the requested month', async () => {
    const r = await alice.get('/calendar?month=2026-12');
    assert.equal(r.status, 200, JSON.stringify(r.json));
    assert.equal(r.json.month, '2026-12');
    assert.deepEqual(
      r.json.days.map((d) => d.date),
      ['2026-12-01', '2026-12-10', '2026-12-15', '2026-12-31'],
    );
  });

  test('a day lists its entries in the order they were written, with moods', async () => {
    const days = byDate((await alice.get('/calendar?month=2026-12')).json.days);
    const first = days['2026-12-01'];
    assert.equal(first.entryCount, 2);
    assert.deepEqual(
      first.entries.map((e) => [e.title, e.mood?.name, e.moodIntensity]),
      [
        ['Morning', 'Calm', 2],
        ['Evening', 'Sad', 5],
      ],
    );
    assert.equal(first.entries[1].mood.color, sad.color);
    assert.equal(days['2026-12-15'].entries[0].mood, null);
    assert.equal(first.letterCount, 0);
  });

  test("letters are counted on the day they're due in the user's time zone", async () => {
    const days = byDate((await alice.get('/calendar?month=2026-12')).json.days);
    assert.equal(days['2026-12-10'].letterCount, 1);
    assert.equal(days['2026-12-10'].entryCount, 0);
    assert.equal(days['2026-12-31'].letterCount, 1);
    assert.equal(days['2026-12-20'], undefined, 'drafts are not shown');

    const january = byDate((await alice.get('/calendar?month=2027-01')).json.days);
    assert.equal(january['2027-01-01'].letterCount, 1);
    assert.equal(january['2027-01-01'].entryCount, 1);
  });

  test("never includes another user's entries or letters", async () => {
    const aliceDays = (await alice.get('/calendar?month=2026-12')).json.days;
    assert.ok(JSON.stringify(aliceDays).indexOf("Bob's secret") === -1);

    const bobDays = (await bob.get('/calendar?month=2026-12')).json.days;
    assert.deepEqual(
      bobDays.map((d) => [d.date, d.entryCount, d.letterCount]),
      [['2026-12-01', 1, 0]],
    );
  });

  test('an empty month is an empty list', async () => {
    assert.deepEqual((await alice.get('/calendar?month=2026-06')).json.days, []);
  });

  test('validates the month and needs a session', async () => {
    assert.equal((await alice.get('/calendar')).status, 400);
    assert.equal((await alice.get('/calendar?month=2026-13')).status, 400);
    assert.equal((await alice.get('/calendar?month=2026-1')).status, 400);
    assert.equal((await call('/calendar?month=2026-12')).status, 401);
  });
});
