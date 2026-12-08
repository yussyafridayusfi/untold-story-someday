// Integration tests for /moods, /entries and /tags, including the ownership rules:
// another user's records are reported as 404, never 403, and lists only ever show your own.
import assert from 'node:assert/strict';
import { before, describe, test } from 'node:test';
import { randomUUID } from 'node:crypto';
import { signedInClient, useTestServer } from './helpers.js';

useTestServer();

let alice;
let bob;

before(async () => {
  alice = await signedInClient();
  bob = await signedInClient();
});

const firstMood = async (client) => (await client.get('/moods')).json.items[0];

describe('moods', () => {
  test('lists the 12 defaults in order with entry counts', async () => {
    const { status, json } = await alice.get('/moods');
    assert.equal(status, 200);
    assert.equal(json.items.length, 12);
    assert.deepEqual(
      json.items.map((m) => m.sortOrder),
      [...Array(12).keys()],
    );
    assert.equal(json.items[0].name, 'Happy');
    assert.equal(json.items[0].entryCount, 0);
  });

  test('creates a mood at the end of the list and rejects a duplicate name', async () => {
    const created = await alice.post('/moods', { name: 'Hopeful', emoji: '🌱', color: '#5a9e6f' });
    assert.equal(created.status, 201, JSON.stringify(created.json));
    assert.equal(created.json.color, '#5A9E6F');
    assert.equal(created.json.sortOrder, 12);
    assert.equal(created.json.isDefault, false);

    const dup = await alice.post('/moods', { name: 'Hopeful', emoji: '🌿', color: '#5A9E6F' });
    assert.equal(dup.status, 409);
  });

  test('validates emoji and color', async () => {
    const r = await alice.post('/moods', { name: 'Odd', emoji: 'ab', color: 'green' });
    assert.equal(r.status, 400);
    assert.deepEqual(r.json.issues.map((i) => i.path).sort(), ['color', 'emoji']);
    // A ZWJ family emoji is one visible character.
    assert.equal((await alice.post('/moods', { name: 'Family', emoji: '👨‍👩‍👧', color: '#123456' })).status, 201);
  });

  test('edits and archives a mood, but never deletes one', async () => {
    const mood = await firstMood(alice);
    const edited = await alice.patch(`/moods/${mood.id}`, { name: 'Joyful', isArchived: true });
    assert.equal(edited.status, 200);
    assert.equal(edited.json.name, 'Joyful');
    assert.equal(edited.json.isArchived, true);

    assert.equal((await alice.del(`/moods/${mood.id}`)).status, 400);
    const restored = await alice.patch(`/moods/${mood.id}`, { name: 'Happy', isArchived: false });
    assert.equal(restored.json.isArchived, false);
  });

  test('reorders moods', async () => {
    const ids = (await alice.get('/moods')).json.items.map((m) => m.id);
    const reversed = [...ids].reverse();
    assert.equal((await alice.put('/moods/order', { ids: reversed })).status, 204);
    assert.deepEqual(
      (await alice.get('/moods')).json.items.map((m) => m.id),
      reversed,
    );
    await alice.put('/moods/order', { ids });
  });

  test("another user's mood is a 404 for edit and reorder", async () => {
    const bobsMood = await firstMood(bob);
    assert.equal((await alice.patch(`/moods/${bobsMood.id}`, { name: 'Mine now' })).status, 404);
    const aliceIds = (await alice.get('/moods')).json.items.map((m) => m.id);
    assert.equal((await alice.put('/moods/order', { ids: [...aliceIds, bobsMood.id] })).status, 404);
    assert.equal((await firstMood(bob)).name, bobsMood.name);
  });

  test('needs a session', async () => {
    const { call } = await import('./helpers.js');
    assert.equal((await call('/moods')).status, 401);
  });
});

describe('entries', () => {
  let mood;
  before(async () => {
    mood = await firstMood(alice);
  });

  test('creates an entry with mood, levels and normalized tags', async () => {
    const r = await alice.post('/entries', {
      entryDate: '2026-12-01',
      title: '  First snow  ',
      content: 'The street went quiet.',
      moodId: mood.id,
      moodIntensity: 4,
      energyLevel: 2,
      tags: ['#Winter', 'winter', ' Walks  outside '],
    });
    assert.equal(r.status, 201, JSON.stringify(r.json));
    assert.equal(r.json.title, 'First snow');
    assert.equal(r.json.mood.name, mood.name);
    assert.deepEqual(r.json.tags, ['walks outside', 'winter']);
    assert.equal(r.json.content, 'The street went quiet.');
  });

  test('defaults: no title, no mood, intensity 3, empty content allowed for a fresh draft', async () => {
    const r = await alice.post('/entries', { entryDate: '2026-12-02' });
    assert.equal(r.status, 201);
    assert.equal(r.json.title, null);
    assert.equal(r.json.mood, null);
    assert.equal(r.json.moodIntensity, 3);
    assert.deepEqual(r.json.tags, []);
  });

  test('rejects bad input field by field', async () => {
    const r = await alice.post('/entries', { entryDate: '2026-02-30', moodIntensity: 9, tags: [''] });
    assert.equal(r.status, 400);
    const paths = r.json.issues.map((i) => i.path);
    assert.ok(paths.includes('entryDate'));
    assert.ok(paths.includes('moodIntensity'));
    assert.ok(paths.includes('tags.0'));
  });

  test("can't attach another user's mood", async () => {
    const bobsMood = await firstMood(bob);
    const r = await alice.post('/entries', { entryDate: '2026-12-03', moodId: bobsMood.id });
    assert.equal(r.status, 400);
    assert.equal(r.json.issues[0].path, 'moodId');
  });

  test('an archived mood stays on its entry but cannot be newly picked', async () => {
    const extra = (await alice.post('/moods', { name: `Fleeting ${randomUUID().slice(0, 6)}`, emoji: '🍂', color: '#AA6633' })).json;
    const entry = (await alice.post('/entries', { entryDate: '2026-12-04', moodId: extra.id })).json;
    await alice.patch(`/moods/${extra.id}`, { isArchived: true });

    const keep = await alice.patch(`/entries/${entry.id}`, { moodId: extra.id, content: 'still here' });
    assert.equal(keep.status, 200);
    assert.equal(keep.json.mood.isArchived, true);

    const fresh = await alice.post('/entries', { entryDate: '2026-12-04', moodId: extra.id });
    assert.equal(fresh.status, 400);
  });

  test('updates fields and replaces tags', async () => {
    const created = (await alice.post('/entries', { entryDate: '2026-12-05', content: 'a', tags: ['one', 'two'] })).json;
    const r = await alice.patch(`/entries/${created.id}`, { content: 'b', title: '', tags: ['three'] });
    assert.equal(r.status, 200);
    assert.equal(r.json.content, 'b');
    assert.equal(r.json.title, null);
    assert.deepEqual(r.json.tags, ['three']);
    assert.ok(new Date(r.json.updatedAt) >= new Date(created.updatedAt));
  });

  test("another user's entry is a 404 for read, update and delete", async () => {
    const bobs = (await bob.post('/entries', { entryDate: '2026-12-06', content: 'private' })).json;
    assert.equal((await alice.get(`/entries/${bobs.id}`)).status, 404);
    assert.equal((await alice.patch(`/entries/${bobs.id}`, { content: 'hacked' })).status, 404);
    assert.equal((await alice.del(`/entries/${bobs.id}`)).status, 404);
    assert.equal((await bob.get(`/entries/${bobs.id}`)).json.content, 'private');
  });

  test('lists only your own entries, newest first, with filters and pagination', async () => {
    const list = await alice.get('/entries?pageSize=2');
    assert.equal(list.status, 200);
    assert.equal(list.json.items.length, 2);
    assert.equal(list.json.total, 4);
    assert.equal(list.json.totalPages, Math.ceil(list.json.total / 2));
    assert.ok(list.json.items[0].entryDate >= list.json.items[1].entryDate);
    assert.equal(list.json.items[0].content, undefined, 'lists send an excerpt, not the full text');

    const all = (await alice.get('/entries?pageSize=50')).json.items;
    assert.ok(all.every((e) => e.excerpt !== 'private'));

    const byRange = (await alice.get('/entries?from=2026-12-01&to=2026-12-01')).json;
    assert.equal(byRange.total, 1);
    assert.equal(byRange.items[0].title, 'First snow');

    assert.equal((await alice.get('/entries?tag=%23Winter')).json.total, 1);
    assert.equal((await alice.get(`/entries?moodId=${mood.id}`)).json.items[0].mood.id, mood.id);
    assert.equal((await alice.get('/entries?q=STREET')).json.total, 1);
    assert.equal((await alice.get('/entries?q=STREET%25')).json.total, 0, '% is matched literally, not as a wildcard');
    assert.equal((await alice.get('/entries?q=str_et')).json.total, 0, '_ is matched literally, not as a wildcard');

    const pastEnd = (await alice.get('/entries?page=99')).json;
    assert.equal(pastEnd.items.length, 0);
    assert.equal(pastEnd.total, 4);

    assert.equal((await alice.get('/entries?from=2026-12-09&to=2026-12-01')).status, 400);
  });

  test("bob's tag filter doesn't see alice's tags", async () => {
    assert.equal((await bob.get('/entries?tag=winter')).json.total, 0);
    const bobTags = (await bob.get('/tags')).json.items;
    assert.ok(bobTags.every((t) => t.name !== 'winter'));
  });

  test('tags lists only tags in use, with counts', async () => {
    const tags = (await alice.get('/tags')).json.items;
    assert.deepEqual(
      tags.find((t) => t.name === 'winter'),
      { name: 'winter', entryCount: 1 },
    );
    assert.equal(
      tags.find((t) => t.name === 'one'),
      undefined,
      'a tag removed from its only entry is not listed',
    );
  });

  test('mood entry counts reflect entries', async () => {
    const counted = (await alice.get('/moods')).json.items.find((m) => m.id === mood.id);
    assert.ok(counted.entryCount >= 1);
  });

  test('search finds a literal % in the text', async () => {
    const created = (await alice.post('/entries', { entryDate: '2026-12-08', content: 'Gave it 100% today' })).json;
    assert.equal((await alice.get('/entries?q=100%25')).json.items[0]?.id, created.id);
    await alice.del(`/entries/${created.id}`);
  });

  test('deletes your own entry', async () => {
    const created = (await alice.post('/entries', { entryDate: '2026-12-07' })).json;
    assert.equal((await alice.del(`/entries/${created.id}`)).status, 204);
    assert.equal((await alice.get(`/entries/${created.id}`)).status, 404);
  });

  test('a malformed id is a 400, not a server error', async () => {
    assert.equal((await alice.get('/entries/not-a-uuid')).status, 400);
  });
});
