// Integration tests for /calls: Drive links, the limit of 10, opening chests, reset, and ownership.
import assert from 'node:assert/strict';
import { before, describe, test } from 'node:test';
import {
  cachedFolderAudio,
  checkDriveFile,
  listFolderAudio,
  parseDriveFolderLink,
  parseDriveLink,
  parseFolderPage,
} from '../src/lib/drive.js';
import { MAX_USER_CALLS } from '../src/routes/calls.js';
import { TEST_RECORDINGS, call, signedInClient, useTestServer } from './helpers.js';

useTestServer();

const FILE_ID = '1AbCdEfGhIjKlMnOpQrStUvWxYz012345';
const shareLink = (id = FILE_ID) => `https://drive.google.com/file/d/${id}/view?usp=sharing`;

let alice;
let bob;

before(async () => {
  alice = await signedInClient();
  bob = await signedInClient();
});

describe('Drive links', () => {
  test('accepts the share-link shapes Drive hands out, and keeps only the id', () => {
    assert.equal(parseDriveLink(shareLink()), FILE_ID);
    assert.equal(parseDriveLink(` https://drive.google.com/file/d/${FILE_ID}/view `), FILE_ID);
    assert.equal(parseDriveLink(`https://drive.google.com/file/u/1/d/${FILE_ID}/preview`), FILE_ID);
    assert.equal(parseDriveLink(`https://drive.google.com/open?id=${FILE_ID}`), FILE_ID);
    assert.equal(parseDriveLink(`https://drive.google.com/uc?export=download&id=${FILE_ID}`), FILE_ID);
    assert.equal(parseDriveLink(`https://docs.google.com/uc?id=${FILE_ID}`), FILE_ID);
  });

  test('rejects anything else', () => {
    for (const link of [
      '',
      'not a link',
      FILE_ID,
      `https://evil.example/file/d/${FILE_ID}/view`,
      `https://drive.google.com.evil.example/file/d/${FILE_ID}/view`,
      'https://drive.google.com/drive/folders/1WxzJQ7WijA-gVP_t3kIE0bULrsTgnD1L',
      'https://drive.google.com/file/d/short/view',
      `javascript:alert(1)//drive.google.com/file/d/${FILE_ID}`,
      `https://drive.google.com/uc?export=download`,
    ]) {
      assert.equal(parseDriveLink(link), null, link);
    }
  });
});

describe('the shared folder', () => {
  const FOLDER = '1WxzJQ7WijA-gVP_t3kIE0bULrsTgnD1L';
  const page = (entries) =>
    `<html><body><div class="flip-entries">${entries
      .map(
        ([id, name]) =>
          `<div class="flip-entry" id="entry-${id}" tabindex="0"><div class="flip-entry-info"><a href="https://drive.google.com/file/d/${id}/view?usp=drive_web"><div class="flip-entry-title">${name}</div></a></div></div>`,
      )
      .join('')}</div></body></html>`;
  const answer = (body, status = 200) => async () => new Response(body, { status, headers: { 'content-type': 'text/html' } });

  test('reads folder links', () => {
    assert.equal(parseDriveFolderLink(`https://drive.google.com/drive/folders/${FOLDER}?usp=sharing`), FOLDER);
    assert.equal(parseDriveFolderLink(`https://drive.google.com/drive/u/0/folders/${FOLDER}`), FOLDER);
    assert.equal(parseDriveFolderLink(FOLDER), FOLDER);
    assert.equal(parseDriveFolderLink(`https://example.com/drive/folders/${FOLDER}`), null);
    assert.equal(parseDriveFolderLink(shareLink()), null);
  });

  test('lists only the audio files, names unescaped', async () => {
    const html = page([
      [FILE_ID, 'Can&#39;t sleep.mp3'],
      ['1NotesAbCdEfGhIjKlMnOpQrStUv', 'notes.txt'],
      ['1SubfoAbCdEfGhIjKlMnOpQrStUv', 'Old takes'],
      ['1WaveAbCdEfGhIjKlMnOpQrStUvW', 'Rain &amp; you.WAV'],
    ]);
    assert.equal(parseFolderPage(html).length, 4);
    assert.deepEqual(await listFolderAudio(FOLDER, { fetchImpl: answer(html) }), {
      status: 'ready',
      files: [
        { id: FILE_ID, name: "Can't sleep.mp3" },
        { id: '1WaveAbCdEfGhIjKlMnOpQrStUvW', name: 'Rain & you.WAV' },
      ],
    });
  });

  test('tells an empty folder from a broken link', async () => {
    assert.equal((await listFolderAudio(FOLDER, { fetchImpl: answer(page([])) })).status, 'empty');
    assert.equal((await listFolderAudio(FOLDER, { fetchImpl: answer(page([[FILE_ID, 'readme.txt']])) })).status, 'empty');
    assert.equal((await listFolderAudio(FOLDER, { fetchImpl: answer('Not found', 404) })).status, 'unreachable');
    // Not shared: Drive answers with a sign-in page, not a folder view.
    assert.equal((await listFolderAudio(FOLDER, { fetchImpl: answer('<html>Sign in</html>') })).status, 'unreachable');
    const offline = async () => {
      throw new TypeError('fetch failed');
    };
    assert.equal((await listFolderAudio(FOLDER, { fetchImpl: offline })).status, 'unreachable');
  });

  test('a single file opens only when Drive hands out the file itself', async () => {
    const file = async () => new Response('ID3', { status: 206, headers: { 'content-type': 'audio/mpeg' } });
    assert.equal(await checkDriveFile(FILE_ID, { fetchImpl: file }), 'ok');
    assert.equal(await checkDriveFile(FILE_ID, { fetchImpl: answer('<html>Sign in</html>') }), 'unavailable');
    assert.equal(await checkDriveFile(FILE_ID, { fetchImpl: answer('gone', 404) }), 'unavailable');
    assert.equal(await checkDriveFile(FILE_ID, { fetchImpl: answer('oops', 503) }), 'unknown');
    const offline = async () => {
      throw new TypeError('fetch failed');
    };
    assert.equal(await checkDriveFile(FILE_ID, { fetchImpl: offline }), 'unknown');
  });

  test('remembers a good listing for 10 minutes and a bad one for 1', async () => {
    let calls = 0;
    let clock = 0;
    let result = { status: 'empty', files: [] };
    const list = async () => {
      calls += 1;
      return result;
    };
    const lookup = cachedFolderAudio(FOLDER, { list, now: () => clock });
    await lookup();
    await lookup();
    assert.equal(calls, 1);
    clock += 61_000;
    result = { status: 'ready', files: TEST_RECORDINGS };
    assert.equal((await lookup()).status, 'ready');
    clock += 9 * 60_000;
    await lookup();
    assert.equal(calls, 2);
    assert.equal((await cachedFolderAudio(null)()).status, 'unreachable');
  });

  test('GET /calls carries the recordings the ready-made chests play from', async () => {
    const r = await alice.get('/calls');
    assert.deepEqual(r.json.recordings, { status: 'ready', files: TEST_RECORDINGS });
  });
});

describe('your own calls', () => {
  test('adding one saves the Drive file id', async () => {
    const r = await alice.post('/calls', { title: ' When it rains ', callerName: 'Mum', driveLink: shareLink() });
    assert.equal(r.status, 201, JSON.stringify(r.json));
    assert.equal(r.json.title, 'When it rains');
    assert.equal(r.json.callerName, 'Mum');
    assert.equal(r.json.driveFileId, FILE_ID);
    assert.equal(r.json.category, 'general', 'a voicemail with no category sits on the general shelf');

    const list = await alice.get('/calls');
    assert.equal(list.status, 200);
    assert.deepEqual(list.json.calls.map((c) => c.id), [r.json.id]);
    assert.deepEqual(list.json.opened, []);
    assert.equal(list.json.limit, MAX_USER_CALLS);
  });

  test('keeps a known category and refuses an unknown one', async () => {
    const ok = await bob.post('/calls', { title: 'Hum', callerName: 'Me', driveLink: shareLink(), category: 'general' });
    assert.equal(ok.status, 201, JSON.stringify(ok.json));
    assert.equal((await bob.get('/calls')).json.calls.find((c) => c.id === ok.json.id).category, 'general');

    const bad = await bob.post('/calls', { title: 'Hum', callerName: 'Me', driveLink: shareLink(), category: 'nope' });
    assert.equal(bad.status, 400);
    assert.deepEqual(bad.json.issues.map((i) => i.path), ['category']);
    await bob.del(`/calls/${ok.json.id}`);
  });

  test('checks every field', async () => {
    const r = await alice.post('/calls', { title: '', callerName: 'x'.repeat(31), driveLink: 'https://example.com/a.mp3' });
    assert.equal(r.status, 400);
    assert.deepEqual(r.json.issues.map((i) => i.path).sort(), ['callerName', 'driveLink', 'title']);
    assert.equal(r.json.issues.find((i) => i.path === 'driveLink').message, 'Paste a Google Drive share link');
    assert.equal((await alice.post('/calls', { title: 'x'.repeat(61), callerName: 'Me', driveLink: shareLink() })).status, 400);
  });

  test('a link that won’t open is turned away before it becomes a chest', async () => {
    const broken = await alice.post('/calls', { title: 'Hm', callerName: 'Me', driveLink: shareLink('brokenAbCdEfGhIjKlMnOpQrSt') });
    assert.equal(broken.status, 400);
    assert.equal(broken.json.issues[0].path, 'driveLink');
    assert.match(broken.json.issues[0].message, /Anyone with the link/);

    const offline = await alice.post('/calls', { title: 'Hm', callerName: 'Me', driveLink: shareLink('offlineAbCdEfGhIjKlMnOpQrS') });
    assert.equal(offline.status, 503);
    assert.equal((await alice.get('/calls')).json.calls.some((c) => c.title === 'Hm'), false);
  });

  test(`stops at ${MAX_USER_CALLS}`, async () => {
    const carol = await signedInClient();
    for (let i = 0; i < MAX_USER_CALLS; i += 1) {
      const r = await carol.post('/calls', { title: `Call ${i}`, callerName: 'Me', driveLink: shareLink() });
      assert.equal(r.status, 201, JSON.stringify(r.json));
    }
    const over = await carol.post('/calls', { title: 'One more', callerName: 'Me', driveLink: shareLink() });
    assert.equal(over.status, 409);
    assert.match(over.json.error, /up to 10/);
    assert.equal((await carol.get('/calls')).json.calls.length, MAX_USER_CALLS);
  });

  test("someone else's call is not found", async () => {
    const mine = (await alice.post('/calls', { title: 'Private', callerName: 'Me', driveLink: shareLink() })).json;
    assert.equal((await bob.del(`/calls/${mine.id}`)).status, 404);
    assert.equal((await bob.post('/calls/open', { key: `user:${mine.id}` })).status, 404);
    assert.equal((await bob.get('/calls')).json.calls.length, 0);
    assert.ok((await alice.get('/calls')).json.calls.some((c) => c.id === mine.id));
  });

  test('deleting one also forgets that it was opened', async () => {
    const mine = (await alice.post('/calls', { title: 'Short one', callerName: 'Me', driveLink: shareLink() })).json;
    assert.equal((await alice.post('/calls/open', { key: `user:${mine.id}` })).status, 200);
    assert.ok((await alice.get('/calls')).json.opened.includes(`user:${mine.id}`));

    assert.equal((await alice.del(`/calls/${mine.id}`)).status, 204);
    const after = (await alice.get('/calls')).json;
    assert.equal(after.calls.some((c) => c.id === mine.id), false);
    assert.equal(after.opened.includes(`user:${mine.id}`), false);
    assert.equal((await alice.del(`/calls/${mine.id}`)).status, 404);
  });
});

describe('opening chests', () => {
  test('a chest opens once, however often it is answered', async () => {
    const dana = await signedInClient();
    assert.equal((await dana.post('/calls/open', { key: 'cant-sleep' })).status, 200);
    assert.equal((await dana.post('/calls/open', { key: 'cant-sleep' })).status, 200);
    assert.equal((await dana.post('/calls/open', { key: 'a-burden' })).status, 200);
    assert.deepEqual((await dana.get('/calls')).json.opened.sort(), ['a-burden', 'cant-sleep']);
    assert.deepEqual((await alice.get('/calls')).json.opened.includes('cant-sleep'), false, 'openings are per person');
  });

  test('rejects keys that are not calls', async () => {
    for (const key of ['', 'Has Spaces', 'user:not-an-id', 'x'.repeat(41), 'user:']) {
      assert.equal((await alice.post('/calls/open', { key })).status, 400, key);
    }
    const unknownOwn = await alice.post('/calls/open', { key: 'user:00000000-0000-4000-8000-000000000000' });
    assert.equal(unknownOwn.status, 404);
  });

  test('reset closes every chest and keeps the calls', async () => {
    const erin = await signedInClient();
    const mine = (await erin.post('/calls', { title: 'Hello', callerName: 'Future me', driveLink: shareLink() })).json;
    await erin.post('/calls/open', { key: 'cant-sleep' });
    await erin.post('/calls/open', { key: `user:${mine.id}` });
    await alice.post('/calls/open', { key: 'cant-sleep' });

    assert.equal((await erin.post('/calls/reset')).status, 204);
    const after = (await erin.get('/calls')).json;
    assert.deepEqual(after.opened, []);
    assert.equal(after.calls.length, 1);
    assert.ok((await alice.get('/calls')).json.opened.includes('cant-sleep'), "only erin's chests close");
  });
});

test('every route needs a session', async () => {
  assert.equal((await call('/calls')).status, 401);
  assert.equal((await call('/calls', { method: 'POST', body: {} })).status, 401);
  assert.equal((await call('/calls/open', { method: 'POST', body: { key: 'cant-sleep' } })).status, 401);
  assert.equal((await call('/calls/reset', { method: 'POST' })).status, 401);
});
