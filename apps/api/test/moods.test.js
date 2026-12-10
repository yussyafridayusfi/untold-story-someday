// Integration tests for the usage counts on GET /moods: last30Count and lastUsedAt.
import assert from 'node:assert/strict';
import { before, describe, test } from 'node:test';
import { db } from '../src/db/index.js';
import { moodCheckins } from '../src/db/schema.js';
import { signedInClient, useTestServer } from './helpers.js';

useTestServer();

// Accounts are registered in Asia/Jakarta (UTC+7), see helpers.js.
const jakartaToday = () => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
const shift = (date, days) => new Date(Date.parse(date) + days * 86_400_000).toISOString().slice(0, 10);

let alice;
let bob;
let today;
const mine = {};

const moodByName = async (client) => Object.fromEntries((await client.get('/moods')).json.items.map((m) => [m.name, m]));

before(async () => {
  alice = await signedInClient();
  bob = await signedInClient();
  today = jakartaToday();
  Object.assign(mine, await moodByName(alice));
  const bobs = await moodByName(bob);

  const entry = (client, entryDate, moodId) => client.post('/entries', { entryDate, moodId, content: 'x' });
  const checkin = (client, checkinDate, moodId) => ({ userId: client.json.user.id, checkinDate, moodId });

  // Calm: inside the window at both ends, one just outside, and one in the future.
  await entry(alice, today, mine.Calm.id);
  await entry(alice, shift(today, -29), mine.Calm.id);
  await entry(alice, shift(today, -30), mine.Calm.id);
  await entry(alice, shift(today, 3), mine.Calm.id);
  // A check-in made now lands on today; past check-ins are inserted directly.
  assert.equal((await alice.post('/checkins', { moodId: mine.Calm.id })).status, 201);
  // Sad: felt only long ago, through a check-in.
  // Tired: only an entry dated in the future.
  await db.insert(moodCheckins).values([
    checkin(alice, shift(today, -10), mine.Calm.id),
    checkin(alice, shift(today, -40), mine.Sad.id),
    // A words-only check-in counts for no mood.
    { userId: alice.json.user.id, checkinDate: today, note: 'Just words' },
  ]);
  await entry(alice, shift(today, 5), mine.Tired.id);

  // Bob feels Calm a lot. None of it should reach Alice.
  for (let i = 0; i < 3; i += 1) await entry(bob, shift(today, -i), bobs.Calm.id);
  await db.insert(moodCheckins).values(checkin(bob, today, bobs.Calm.id));
});

describe('mood usage', () => {
  test('counts entries and check-ins together over the last 30 days', async () => {
    const calm = (await moodByName(alice)).Calm;
    // today's entry, the entry 29 days ago, today's check-in and the check-in 10 days ago.
    assert.equal(calm.last30Count, 4);
    assert.equal(calm.lastUsedAt, today, 'the future entry is not "felt" yet');
    assert.equal(calm.entryCount, 4, 'entryCount still counts every entry that uses it');
  });

  test('a mood felt long ago has a last day but no recent count', async () => {
    const sad = (await moodByName(alice)).Sad;
    assert.equal(sad.last30Count, 0);
    assert.equal(sad.lastUsedAt, shift(today, -40));
    assert.equal(sad.entryCount, 0);
  });

  test('a mood never felt, or only on a future date, has nothing yet', async () => {
    const moods = await moodByName(alice);
    assert.deepEqual([moods.Happy.last30Count, moods.Happy.lastUsedAt], [0, null]);
    assert.deepEqual([moods.Tired.last30Count, moods.Tired.lastUsedAt, moods.Tired.entryCount], [0, null, 1]);
  });

  test("never counts another user's entries or check-ins", async () => {
    const bobCalm = (await moodByName(bob)).Calm;
    assert.equal(bobCalm.last30Count, 4);
    assert.equal(bobCalm.lastUsedAt, today);
    assert.equal((await moodByName(alice)).Calm.last30Count, 4);

    const bobSad = (await moodByName(bob)).Sad;
    assert.deepEqual([bobSad.last30Count, bobSad.lastUsedAt], [0, null]);
  });

  test('a new mood starts with no usage', async () => {
    const created = await alice.post('/moods', { name: 'Hopeful', emoji: '🌱', color: '#5A9E6F' });
    assert.equal(created.status, 201, JSON.stringify(created.json));
    assert.deepEqual([created.json.last30Count, created.json.lastUsedAt, created.json.entryCount], [0, null, 0]);
    const listed = (await moodByName(alice)).Hopeful;
    assert.deepEqual([listed.last30Count, listed.lastUsedAt], [0, null]);
  });
});
