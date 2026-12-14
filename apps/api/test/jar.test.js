// The jar house (/jar): curated notes for everyone, your own notes for you alone.
import assert from 'node:assert/strict';
import { before, describe, test } from 'node:test';
import { CURATED_NOTES } from '../src/db/jarNotes.js';
import { MAX_OWN_NOTES } from '../src/routes/jar.js';
import { call, signedInClient, useTestServer } from './helpers.js';

useTestServer();

let alice;
let bob;
let bobsNote;

before(async () => {
  alice = await signedInClient();
  bob = await signedInClient();
  bobsNote = (await bob.post('/jar', { body: "Bob's private note" })).json;
});

describe('the jar', () => {
  test('holds the curated notes from the start', async () => {
    const r = await alice.get('/jar');
    assert.equal(r.status, 200);
    assert.ok(r.json.total >= CURATED_NOTES.length);
    assert.deepEqual(r.json.mine, []);
    assert.equal(r.json.limit, MAX_OWN_NOTES);
  });

  test("picks a note with its source, and never someone else's", async () => {
    for (let i = 0; i < 40; i++) {
      const r = await alice.get('/jar/pick');
      assert.equal(r.status, 200);
      assert.ok(r.json.body);
      assert.notEqual(r.json.id, bobsNote.id);
      assert.equal(r.json.mine, false);
      assert.ok(!('userId' in r.json));
    }
  });

  test('skips the note just read', async () => {
    const first = (await alice.get('/jar/pick')).json;
    for (let i = 0; i < 20; i++) {
      assert.notEqual((await alice.get(`/jar/pick?avoid=${first.id}`)).json.id, first.id);
    }
    // A broken `avoid` is ignored rather than refused.
    assert.equal((await alice.get('/jar/pick?avoid=nope')).status, 200);
  });

  test('adds your own notes, which only you can pick', async () => {
    const r = await alice.post('/jar', { body: '  Remember the sea.  ', source: '  Me, last summer ' });
    assert.equal(r.status, 201, JSON.stringify(r.json));
    assert.equal(r.json.body, 'Remember the sea.');
    assert.equal(r.json.source, 'Me, last summer');

    const jar = (await alice.get('/jar')).json;
    assert.deepEqual(jar.mine.map((n) => n.id), [r.json.id]);
    assert.equal(jar.total, (await bob.get('/jar')).json.total, 'one own note each');

    let found = false;
    for (let i = 0; i < 200 && !found; i++) {
      const pick = (await alice.get('/jar/pick')).json;
      if (pick.id === r.json.id) {
        found = true;
        assert.equal(pick.mine, true);
      }
    }
    assert.ok(found, 'her own note comes out of the jar sooner or later');
  });

  test('checks the note', async () => {
    const empty = await alice.post('/jar', { body: '   ' });
    assert.equal(empty.status, 400);
    assert.deepEqual(empty.json.issues.map((i) => i.path), ['body']);
    assert.equal((await alice.post('/jar', { body: 'x'.repeat(401) })).status, 400);
    assert.equal((await alice.post('/jar', { body: 'Hi', source: 'x'.repeat(121) })).status, 400);
    assert.equal((await alice.post('/jar', { body: 'Hi', userId: 'someone-else' })).status, 400);
  });

  test(`keeps up to ${MAX_OWN_NOTES} of your own`, async () => {
    const carol = await signedInClient();
    for (let i = 0; i < MAX_OWN_NOTES; i++) assert.equal((await carol.post('/jar', { body: `Note ${i}` })).status, 201);
    assert.equal((await carol.post('/jar', { body: 'One more' })).status, 409);
  });

  test("only your own notes can be taken out: not curated ones, not someone else's", async () => {
    const curated = (await alice.get('/jar/pick')).json;
    assert.equal(curated.mine, false);
    assert.equal((await alice.del(`/jar/${curated.id}`)).status, 404);
    assert.equal((await alice.del(`/jar/${bobsNote.id}`)).status, 404);
    assert.equal((await bob.del(`/jar/${bobsNote.id}`)).status, 204);
    assert.deepEqual((await bob.get('/jar')).json.mine, []);
  });

  test('your notes are in your export, the curated ones are not', async () => {
    const data = (await alice.get('/export')).json;
    assert.deepEqual(data.jarNotes.map((n) => n.body), ['Remember the sea.']);
  });

  test('needs you to be signed in', async () => {
    assert.equal((await call('/jar')).status, 401);
    assert.equal((await call('/jar/pick')).status, 401);
  });
});
