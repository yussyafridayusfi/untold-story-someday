// Integration tests for GET /calendar?month=.
import assert from 'node:assert/strict';
import { before, describe, test } from 'node:test';
import { db } from '../src/db/index.js';
import { letters, moodCheckins } from '../src/db/schema.js';
import { call, signedInClient, useTestServer } from './helpers.js';

useTestServer();

// Both test accounts are registered in Asia/Jakarta (UTC+7), see helpers.js.
const jakartaToday = () => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);

let alice;
let bob;
let calm;
let sad;
let bobCalm;

before(async () => {
  alice = await signedInClient();
  bob = await signedInClient();
  const moods = (await alice.get('/moods')).json.items;
  calm = moods.find((m) => m.name === 'Calm');
  sad = moods.find((m) => m.name === 'Sad');
  bobCalm = (await bob.get('/moods')).json.items.find((m) => m.name === 'Calm');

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

  // Check-ins are stamped with the user's own today when they're made, so tests insert past days directly.
  const checkin = (client, checkinDate, createdAt, fields) => ({
    userId: client.json.user.id,
    checkinDate,
    createdAt: new Date(createdAt),
    ...fields,
  });
  await db.insert(moodCheckins).values([
    // A day with only check-ins: the latest mood wins, and a later words-only check-in doesn't clear it.
    checkin(alice, '2026-12-05', '2026-12-05T01:00:00Z', { moodId: calm.id, intensity: 2 }),
    checkin(alice, '2026-12-05', '2026-12-05T05:00:00Z', { moodId: sad.id, intensity: 4, note: 'Long day' }),
    checkin(alice, '2026-12-05', '2026-12-05T09:00:00Z', { note: 'Just words' }),
    // Shares a day with entries.
    checkin(alice, '2026-12-01', '2026-12-01T03:00:00Z', { moodId: calm.id }),
    // 18:00 UTC on Dec 9 was 01:00 on Dec 10 in Jakarta, so it was stamped Dec 10 and shows there.
    checkin(alice, '2026-12-10', '2026-12-09T18:00:00Z', { moodId: calm.id }),
    // Words only, on the last day of the month.
    checkin(alice, '2026-12-31', '2026-12-31T10:00:00Z', { note: 'Year end' }),
    // Either side of December.
    checkin(alice, '2026-11-30', '2026-11-30T10:00:00Z', { moodId: calm.id }),
    checkin(alice, '2027-01-01', '2027-01-01T10:00:00Z', { moodId: sad.id }),
    // Bob, on a day Alice also has.
    checkin(bob, '2026-12-05', '2026-12-05T02:00:00Z', { moodId: bobCalm.id, note: "Bob's private note" }),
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
      ['2026-12-01', '2026-12-05', '2026-12-10', '2026-12-15', '2026-12-31'],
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

  test('a day lists its check-ins in order, with the latest mood', async () => {
    const day = byDate((await alice.get('/calendar?month=2026-12')).json.days)['2026-12-05'];
    assert.equal(day.entryCount, 0);
    assert.deepEqual(day.entries, []);
    assert.equal(day.checkinCount, 3);
    assert.deepEqual(
      day.checkins.map((c) => [c.mood?.name ?? null, c.intensity, c.note]),
      [
        ['Calm', 2, null],
        ['Sad', 4, 'Long day'],
        [null, 3, 'Just words'],
      ],
    );
    assert.equal(day.latestMood.name, 'Sad', 'a words-only check-in keeps the last named mood');
    assert.equal(day.latestMood.color, sad.color);
  });

  test('entries, check-ins and letters on the same day share one row', async () => {
    const days = byDate((await alice.get('/calendar?month=2026-12')).json.days);
    assert.equal(days['2026-12-01'].entryCount, 2);
    assert.equal(days['2026-12-01'].checkinCount, 1);
    assert.equal(days['2026-12-01'].latestMood.name, 'Calm');

    assert.equal(days['2026-12-31'].checkinCount, 1);
    assert.equal(days['2026-12-31'].letterCount, 1);
    assert.equal(days['2026-12-31'].latestMood, null, 'words alone have no mood');

    assert.equal(days['2026-12-15'].checkinCount, 0);
    assert.deepEqual(days['2026-12-15'].checkins, []);
    assert.equal(days['2026-12-15'].latestMood, null);
  });

  test("check-ins stay on the user's own day at month edges", async () => {
    const days = byDate((await alice.get('/calendar?month=2026-12')).json.days);
    assert.equal(days['2026-12-10'].checkinCount, 1, 'made at 01:00 Jakarta time, so Dec 10, not Dec 9');
    assert.equal(days['2026-12-09'], undefined);
    assert.equal(days['2026-11-30'], undefined);

    const november = byDate((await alice.get('/calendar?month=2026-11')).json.days);
    assert.equal(november['2026-11-30'].checkinCount, 1);
    assert.equal(november['2026-11-30'].entryCount, 1);

    const january = byDate((await alice.get('/calendar?month=2027-01')).json.days);
    assert.equal(january['2027-01-01'].checkinCount, 1);
    assert.equal(january['2027-01-01'].latestMood.name, 'Sad');
  });

  test('a check-in made now shows on today in the user\'s time zone', async () => {
    const carol = await signedInClient();
    const carolCalm = (await carol.get('/moods')).json.items.find((m) => m.name === 'Calm');
    assert.equal((await carol.post('/checkins', { moodId: carolCalm.id, note: 'Here' })).status, 201);
    const today = jakartaToday();
    const { days } = (await carol.get(`/calendar?month=${today.slice(0, 7)}`)).json;
    assert.deepEqual(
      days.map((d) => [d.date, d.checkinCount, d.latestMood?.name]),
      [[today, 1, 'Calm']],
    );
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

  test("never includes another user's entries, check-ins or letters", async () => {
    const aliceDays = (await alice.get('/calendar?month=2026-12')).json.days;
    const aliceJson = JSON.stringify(aliceDays);
    assert.ok(!aliceJson.includes("Bob's secret"));
    assert.ok(!aliceJson.includes("Bob's private note"));
    assert.ok(!aliceJson.includes(bobCalm.id));
    assert.equal(byDate(aliceDays)['2026-12-05'].checkinCount, 3);

    const bobDays = (await bob.get('/calendar?month=2026-12')).json.days;
    assert.deepEqual(
      bobDays.map((d) => [d.date, d.entryCount, d.checkinCount, d.letterCount]),
      [
        ['2026-12-01', 1, 0, 0],
        ['2026-12-05', 0, 1, 0],
      ],
    );
    assert.equal(bobDays[1].latestMood.id, bobCalm.id);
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
