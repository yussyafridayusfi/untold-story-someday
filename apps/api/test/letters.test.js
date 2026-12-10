// Integration tests for /letters: drafts, scheduling, the 24-hour seal, cancelling, and ownership.
// No email is ever sent; states only a delivery worker could reach (sent, due) are set directly in the DB.
import assert from 'node:assert/strict';
import { before, describe, test } from 'node:test';
import { eq } from 'drizzle-orm';
import { db } from '../src/db/index.js';
import { letters, moodCheckins } from '../src/db/schema.js';
import { call, signedInClient, useTestServer } from './helpers.js';

useTestServer();

const HOUR = 60 * 60 * 1000;
const inHours = (h) => new Date(Date.now() + h * HOUR).toISOString();

let alice;
let bob;

before(async () => {
  alice = await signedInClient();
  bob = await signedInClient();
});

async function scheduledLetter(client, hoursAhead = 24 * 30) {
  const draft = (await client.post('/letters', { subject: 'Hi', body: 'Dear me', recipientEmail: client.email })).json;
  const r = await client.post(`/letters/${draft.id}/schedule`, { deliverAt: inHours(hoursAhead) });
  assert.equal(r.status, 200, JSON.stringify(r.json));
  return r.json;
}

describe('drafts', () => {
  test('a new letter is an editable draft, even when empty', async () => {
    const r = await alice.post('/letters', {});
    assert.equal(r.status, 201);
    assert.equal(r.json.status, 'draft');
    assert.equal(r.json.phase, 'draft');
    assert.equal(r.json.canEdit, true);
    assert.equal(r.json.sealed, false);
    assert.equal(r.json.body, '');
  });

  test('saves subject, body, recipient and date', async () => {
    const draft = (await alice.post('/letters', { subject: ' To me ' })).json;
    const r = await alice.patch(`/letters/${draft.id}`, {
      body: 'Remember the rain.',
      recipientEmail: ' Me@Example.test ',
      deliverAt: '2030-01-01T02:00:00+07:00',
    });
    assert.equal(r.status, 200, JSON.stringify(r.json));
    assert.equal(r.json.subject, 'To me');
    assert.equal(r.json.recipientEmail, 'me@example.test');
    assert.equal(r.json.deliverAt, '2029-12-31T19:00:00.000Z');
  });

  test('rejects bad input', async () => {
    const r = await alice.post('/letters', { recipientEmail: 'nope', deliverAt: 'tomorrow' });
    assert.equal(r.status, 400);
    assert.deepEqual(r.json.issues.map((i) => i.path).sort(), ['deliverAt', 'recipientEmail']);
    assert.equal((await alice.post('/letters', { deliverAt: inHours(24 * 365 * 60) })).status, 400);
  });

  test('lists your letters without bodies', async () => {
    const items = (await alice.get('/letters')).json.items;
    assert.equal(items.length, 2);
    assert.ok(items.every((l) => !('body' in l)));
  });
});

describe('scheduling', () => {
  test('needs a body and a future time; the email is optional', async () => {
    const draft = (await alice.post('/letters', {})).json;
    const r = await alice.post(`/letters/${draft.id}/schedule`, { deliverAt: inHours(-1) });
    assert.equal(r.status, 400);
    assert.deepEqual(r.json.issues.map((i) => i.path).sort(), ['body', 'deliverAt']);
    assert.equal((await alice.get(`/letters/${draft.id}`)).json.status, 'draft');
  });

  test('schedules and stays editable until 24 hours before delivery', async () => {
    const letter = await scheduledLetter(alice, 72);
    assert.equal(letter.status, 'scheduled');
    assert.equal(letter.phase, 'scheduled');
    assert.equal(letter.canEdit, true);
    assert.equal(new Date(letter.deliverAt) - new Date(letter.lockAt), 24 * HOUR);
    assert.equal((await alice.get(`/letters/${letter.id}`)).json.body, 'Dear me');

    const edited = await alice.patch(`/letters/${letter.id}`, { body: 'Dear future me' });
    assert.equal(edited.status, 200);
    assert.equal(edited.json.status, 'scheduled');

    // Still has to be deliverable after an edit.
    assert.equal((await alice.patch(`/letters/${letter.id}`, { body: '  ' })).status, 400);
    assert.equal((await alice.patch(`/letters/${letter.id}`, { deliverAt: inHours(-2) })).status, 400);
    assert.equal((await alice.patch(`/letters/${letter.id}`, { recipientEmail: null })).status, 200, 'email is optional');

    assert.equal((await alice.post(`/letters/${letter.id}/schedule`, {})).status, 409, 'already scheduled');
  });

  test('within 24 hours of delivery it is sealed: no body, no edits', async () => {
    const letter = await scheduledLetter(alice, 5);
    assert.equal(letter.phase, 'sealed');
    assert.equal(letter.canEdit, false);
    assert.equal(letter.sealed, true);
    assert.equal(letter.body, null);
    assert.equal((await alice.get(`/letters/${letter.id}`)).json.body, null);

    const r = await alice.patch(`/letters/${letter.id}`, { body: 'changed my mind' });
    assert.equal(r.status, 409);
    assert.match(r.json.error, /sealed/);
  });

  test('cancel returns it to an editable draft', async () => {
    const letter = await scheduledLetter(alice, 5);
    const r = await alice.post(`/letters/${letter.id}/cancel`);
    assert.equal(r.status, 200);
    assert.equal(r.json.status, 'draft');
    assert.equal(r.json.canEdit, true);
    assert.equal(r.json.body, 'Dear me');
    assert.equal(r.json.deliverAt, letter.deliverAt, 'the date is kept');
    assert.equal((await alice.post(`/letters/${letter.id}/cancel`)).status, 409, 'only scheduled letters');
  });

  test('once its time has passed it opens here, read-only (no email is sent)', async () => {
    const letter = await scheduledLetter(alice, 48);
    await db.update(letters).set({ deliverAt: new Date(Date.now() - HOUR) }).where(eq(letters.id, letter.id));
    const r = await alice.get(`/letters/${letter.id}`);
    assert.equal(r.json.phase, 'due');
    assert.equal(r.json.status, 'scheduled');
    assert.equal(r.json.body, 'Dear me');
    assert.equal(r.json.canEdit, false);
    assert.equal((await alice.patch(`/letters/${letter.id}`, { body: 'x' })).status, 409);
  });

  test('a sent letter can never be changed', async () => {
    const letter = await scheduledLetter(alice, 48);
    await db.update(letters).set({ status: 'sent', sentAt: new Date() }).where(eq(letters.id, letter.id));
    assert.equal((await alice.patch(`/letters/${letter.id}`, { subject: 'x' })).status, 409);
    assert.equal((await alice.post(`/letters/${letter.id}/cancel`)).status, 409);
    assert.equal((await alice.get(`/letters/${letter.id}`)).json.body, 'Dear me');
  });
});

describe('ownership', () => {
  test("another user's letter is a 404 for every action, and never listed", async () => {
    const bobs = await scheduledLetter(bob, 72);
    assert.equal((await alice.get(`/letters/${bobs.id}`)).status, 404);
    assert.equal((await alice.patch(`/letters/${bobs.id}`, { body: 'x' })).status, 404);
    assert.equal((await alice.post(`/letters/${bobs.id}/schedule`, {})).status, 404);
    assert.equal((await alice.post(`/letters/${bobs.id}/cancel`)).status, 404);
    assert.equal((await alice.del(`/letters/${bobs.id}`)).status, 404);
    assert.ok((await alice.get('/letters')).json.items.every((l) => l.id !== bobs.id));
    assert.equal((await bob.get(`/letters/${bobs.id}`)).json.status, 'scheduled');
  });

  test('deletes your own letter; needs a session', async () => {
    const draft = (await alice.post('/letters', {})).json;
    assert.equal((await alice.del(`/letters/${draft.id}`)).status, 204);
    assert.equal((await alice.get(`/letters/${draft.id}`)).status, 404);
    assert.equal((await call('/letters')).status, 401);
  });
});

describe('opening a letter remembers when it was written', () => {
  let carol;
  let moods;

  // Written 18:00 UTC on 10 June, which is already 11 June in Jakarta (the account's zone),
  // so the week around it runs 8 to 14 June there.
  const WRITTEN_AT = new Date('2025-06-10T18:00:00Z');

  async function unlockedLetter(client) {
    const letter = await scheduledLetter(client, 48);
    await db
      .update(letters)
      .set({ createdAt: WRITTEN_AT, deliverAt: new Date(Date.now() - HOUR) })
      .where(eq(letters.id, letter.id));
    return letter;
  }

  before(async () => {
    carol = await signedInClient();
    moods = Object.fromEntries((await carol.get('/moods')).json.items.map((m) => [m.name, m]));
    const entry = (entryDate, moodId) => carol.post('/entries', { entryDate, moodId, content: 'x' });
    // Anxious twice inside the week (an entry and a check-in).
    await entry('2025-06-08', moods.Anxious.id);
    await db.insert(moodCheckins).values({ userId: carol.json.user.id, checkinDate: '2025-06-14', moodId: moods.Anxious.id });
    // Calm three times, but on 7 June: inside the week only if the day were read in UTC.
    for (let i = 0; i < 3; i += 1) await entry('2025-06-07', moods.Calm.id);
    // Happy once, inside the week.
    await entry('2025-06-12', moods.Happy.id);
  });

  test('gives the day it was written and the feeling felt most that week', async () => {
    const letter = await unlockedLetter(carol);
    const r = await carol.get(`/letters/${letter.id}`);
    assert.equal(r.status, 200);
    assert.equal(r.json.writtenOn, '2025-06-11', "the user's own day, not UTC");
    assert.equal(r.json.writtenMood.name, 'Anxious');
    assert.equal(r.json.writtenMood.emoji, moods.Anxious.emoji);

    const opened = await carol.post(`/letters/${letter.id}/open`);
    assert.equal(opened.json.writtenMood.name, 'Anxious', 'opening returns it too');
  });

  test('says nothing about a feeling when none was logged, and never uses other people\'s days', async () => {
    const letter = await unlockedLetter(alice);
    const r = await alice.get(`/letters/${letter.id}`);
    assert.equal(r.json.writtenOn, '2025-06-11');
    assert.equal(r.json.writtenMood, null);
  });

  test('a letter still waiting for its day carries no memory', async () => {
    const letter = await scheduledLetter(carol, 72);
    const r = await carol.get(`/letters/${letter.id}`);
    assert.equal(r.json.writtenMood, undefined);
    assert.equal(r.json.writtenOn, undefined);
  });

  test('opened letters are listed with when they were opened', async () => {
    const letter = await unlockedLetter(carol);
    await carol.post(`/letters/${letter.id}/open`);
    const listed = (await carol.get('/letters')).json.items.find((l) => l.id === letter.id);
    assert.ok(listed.openedAt);
    assert.equal(listed.body, undefined);
  });
});
