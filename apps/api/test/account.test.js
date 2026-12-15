// Integration tests for phase 5: settings, change password (and the sessions it ends), export.
import assert from 'node:assert/strict';
import { before, describe, test } from 'node:test';
import { PASSWORD, call, sessionCookie, signedInClient, useTestServer } from './helpers.js';

useTestServer();

const NEW_PASSWORD = 'Lantern-Meadow-77';

let alice;
let bob;

before(async () => {
  alice = await signedInClient();
  bob = await signedInClient();
});

describe('settings', () => {
  test('GET returns the account and settings, never the password hash', async () => {
    const r = await alice.get('/settings');
    assert.equal(r.status, 200);
    assert.equal(r.json.user.email, alice.email);
    assert.equal(r.json.settings.timezone, 'Asia/Jakarta');
    assert.equal(r.json.settings.defaultLetterEmail, alice.email);
    assert.equal(r.json.settings.theme, 'system');
    assert.equal(r.json.settings.islandTheme, 'garden');
    assert.equal(JSON.stringify(r.json).includes('assword'), false);
    assert.equal('sessionVersion' in r.json.user, false);
  });

  test('PATCH updates name, time zone, theme and letter email, and /auth/me reflects it', async () => {
    const r = await alice.patch('/settings', {
      displayName: '  Alice  ',
      timezone: 'Europe/Berlin',
      theme: 'dark',
      defaultLetterEmail: 'Future.Me@Example.test',
    });
    assert.equal(r.status, 200, JSON.stringify(r.json));
    assert.equal(r.json.user.displayName, 'Alice');
    assert.deepEqual(r.json.settings, {
      timezone: 'Europe/Berlin',
      theme: 'dark',
      defaultLetterEmail: 'future.me@example.test',
      // Untouched personal settings keep their defaults.
      accent: 'sage',
      islandTheme: 'garden',
      companionKind: null,
      companionName: null,
      questsEnabled: true,
      celebrationsEnabled: true,
      companionChatter: true,
      supportContact: null,
    });
    const me = await alice.get('/auth/me');
    assert.equal(me.json.user.displayName, 'Alice');
    assert.equal(me.json.settings.theme, 'dark');
  });

  test("the island's look is garden or forest, and /auth/me carries it", async () => {
    const r = await alice.patch('/settings', { islandTheme: 'forest' });
    assert.equal(r.status, 200, JSON.stringify(r.json));
    assert.equal(r.json.settings.islandTheme, 'forest');
    assert.equal((await alice.get('/auth/me')).json.settings.islandTheme, 'forest');

    const bad = await alice.patch('/settings', { islandTheme: 'jungle' });
    assert.equal(bad.status, 400);
    assert.deepEqual(bad.json.issues.map((i) => i.path), ['islandTheme']);
    assert.equal((await bob.get('/settings')).json.settings.islandTheme, 'garden', "bob's stays his own");

    assert.equal((await alice.patch('/settings', { islandTheme: 'garden' })).status, 200);
  });

  test('an empty letter email clears it', async () => {
    const r = await alice.patch('/settings', { defaultLetterEmail: '' });
    assert.equal(r.status, 200);
    assert.equal(r.json.settings.defaultLetterEmail, null);
  });

  test('bad input is a 400 with field issues', async () => {
    const r = await alice.patch('/settings', { timezone: 'Mars/Olympus', theme: 'neon', displayName: '' });
    assert.equal(r.status, 400);
    const paths = r.json.issues.map((i) => i.path).sort();
    assert.deepEqual(paths, ['displayName', 'theme', 'timezone']);
    assert.equal((await alice.patch('/settings', {})).status, 400);
    assert.equal((await alice.patch('/settings', { email: 'x@example.test' })).status, 400, 'email is not editable here');
  });

  test("one user's changes never touch another's", async () => {
    const r = await bob.get('/settings');
    assert.equal(r.json.user.displayName, 'Test Writer');
    assert.equal(r.json.settings.timezone, 'Asia/Jakarta');
  });

  test('needs a session', async () => {
    assert.equal((await call('/settings')).status, 401);
    assert.equal((await call('/settings', { method: 'PATCH', body: { theme: 'dark' } })).status, 401);
  });
});

describe('change password', () => {
  test('a wrong current password is rejected on that field', async () => {
    const r = await bob.post('/auth/password', { currentPassword: 'Not-The-One-1', newPassword: NEW_PASSWORD });
    assert.equal(r.status, 400);
    assert.deepEqual(r.json.issues.map((i) => i.path), ['currentPassword']);
  });

  test('the new password must follow the rules and differ from the current one', async () => {
    const weak = await bob.post('/auth/password', { currentPassword: PASSWORD, newPassword: 'short' });
    assert.equal(weak.status, 400);
    assert.ok(weak.json.issues.every((i) => i.path === 'newPassword'));
    const same = await bob.post('/auth/password', { currentPassword: PASSWORD, newPassword: PASSWORD });
    assert.equal(same.status, 400);
    assert.deepEqual(same.json.issues.map((i) => i.path), ['newPassword']);
  });

  test('changing it keeps this browser signed in and signs out every other one', async () => {
    // A second browser for Bob.
    const login = await call('/auth/login', { method: 'POST', body: { login: bob.email, password: PASSWORD } });
    const otherBrowser = sessionCookie(login.setCookie);
    assert.equal((await call('/auth/me', { cookie: otherBrowser })).status, 200);

    const r = await bob.post('/auth/password', { currentPassword: PASSWORD, newPassword: NEW_PASSWORD });
    assert.equal(r.status, 204);
    const fresh = sessionCookie(r.setCookie);
    assert.ok(fresh, 'a new cookie for this browser');

    assert.equal((await call('/auth/me', { cookie: fresh })).status, 200);
    assert.equal((await call('/auth/me', { cookie: otherBrowser })).status, 401);
    assert.equal((await call('/entries', { cookie: otherBrowser })).status, 401);
    assert.equal((await call('/auth/me', { cookie: bob.cookie })).status, 401, 'the old cookie of this browser too');

    const oldLogin = await call('/auth/login', { method: 'POST', body: { login: bob.email, password: PASSWORD } });
    assert.equal(oldLogin.status, 401);
    const newLogin = await call('/auth/login', { method: 'POST', body: { login: bob.email, password: NEW_PASSWORD } });
    assert.equal(newLogin.status, 200);
  });

  test('needs a session', async () => {
    const r = await call('/auth/password', {
      method: 'POST',
      body: { currentPassword: PASSWORD, newPassword: NEW_PASSWORD },
    });
    assert.equal(r.status, 401);
  });
});

describe('export', () => {
  test("downloads everything the account owns, and nothing of anyone else's", async () => {
    const carol = await signedInClient();
    const moods = (await carol.get('/moods')).json.items;
    const calm = moods.find((m) => m.name === 'Calm');
    await carol.post('/entries', {
      entryDate: '2026-12-01',
      title: 'First snow',
      content: 'It snowed.',
      moodId: calm.id,
      moodIntensity: 4,
      tags: ['Winter', 'walk'],
    });
    await carol.post('/entries', { entryDate: '2026-12-02', content: 'No mood today.' });
    const draft = (await carol.post('/letters', { subject: 'Later', body: 'Dear me', recipientEmail: carol.email })).json;
    await carol.post(`/letters/${draft.id}/schedule`, { deliverAt: new Date(Date.now() + 3600_000).toISOString() });
    await carol.post('/calls', { title: 'From Mum', callerName: 'Mum', driveLink: 'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz012345/view' });
    await carol.post('/calls/open', { key: 'cant-sleep' });
    const other = await signedInClient();
    await other.post('/entries', { entryDate: '2026-12-01', content: 'Not carol at all' });

    const r = await carol.get('/export');
    assert.equal(r.status, 200);
    assert.match(
      r.res.headers.get('content-disposition'),
      /^attachment; filename="?untold-story-export-\d{4}-\d{2}-\d{2}\.json"?$/,
    );
    assert.equal(r.res.headers.get('cache-control'), 'no-store');

    const data = r.json;
    assert.equal(data.format, 4);
    assert.ok(Array.isArray(data.checkins) && Array.isArray(data.quests) && Array.isArray(data.achievements));
    assert.equal(data.account.email, carol.email);
    assert.equal(data.settings.timezone, 'Asia/Jakarta');
    assert.equal(data.moods.length, 12);
    assert.equal(data.entries.length, 2);
    const [snow, plain] = data.entries;
    assert.equal(snow.title, 'First snow');
    assert.deepEqual(snow.mood, { id: calm.id, name: 'Calm' });
    assert.deepEqual(snow.tags, ['walk', 'winter']);
    assert.equal(plain.mood, null);
    assert.deepEqual(plain.tags, []);
    assert.equal(data.letters.length, 1);
    assert.equal(data.letters[0].body, 'Dear me', 'sealed letters are exported in full');
    assert.equal(data.calls.length, 1);
    assert.equal(data.calls[0].driveFileId, '1AbCdEfGhIjKlMnOpQrStUvWxYz012345');
    assert.deepEqual(data.openedCalls.map((o) => o.key), ['cant-sleep']);

    const text = JSON.stringify(data);
    assert.equal(text.includes('Not carol at all'), false);
    assert.equal(text.includes('assword'), false);
    assert.equal(text.includes('sessionVersion'), false);
    assert.equal(text.includes('attempts'), false);
  });

  test('needs a session', async () => {
    assert.equal((await call('/export')).status, 401);
  });
});
