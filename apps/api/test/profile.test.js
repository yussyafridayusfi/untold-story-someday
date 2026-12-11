// Integration tests for phase 16: profile (bio, persona) and changing the sign-in email.
import assert from 'node:assert/strict';
import { before, describe, test } from 'node:test';
import { PASSWORD, call, newEmail, signedInClient, useTestServer } from './helpers.js';

useTestServer();

let alice;
let bob;

before(async () => {
  alice = await signedInClient();
  bob = await signedInClient();
});

describe('profile', () => {
  test('new accounts start as the default persona with no bio', async () => {
    const me = await alice.get('/auth/me');
    assert.equal(me.json.user.persona, 'sprout');
    assert.equal(me.json.user.bio, null);
  });

  test('PATCH sets bio and persona, and /auth/me reflects it', async () => {
    const r = await alice.patch('/settings', { bio: '  Collecting small good things.  ', persona: 'tide' });
    assert.equal(r.status, 200, JSON.stringify(r.json));
    assert.equal(r.json.user.bio, 'Collecting small good things.');
    assert.equal(r.json.user.persona, 'tide');
    const me = await alice.get('/auth/me');
    assert.equal(me.json.user.bio, 'Collecting small good things.');
    assert.equal(me.json.user.persona, 'tide');
  });

  test('an empty bio clears it', async () => {
    const r = await alice.patch('/settings', { bio: '   ' });
    assert.equal(r.status, 200);
    assert.equal(r.json.user.bio, null);
  });

  test('a long bio or an unknown persona is a 400 on that field', async () => {
    const r = await alice.patch('/settings', { bio: 'a'.repeat(281), persona: 'dragon' });
    assert.equal(r.status, 400);
    assert.deepEqual(r.json.issues.map((i) => i.path).sort(), ['bio', 'persona']);
  });

  test("one user's profile never touches another's", async () => {
    await alice.patch('/settings', { bio: 'Only mine', persona: 'plum' });
    const me = await bob.get('/auth/me');
    assert.equal(me.json.user.bio, null);
    assert.equal(me.json.user.persona, 'sprout');
  });

  test('the export includes bio and persona', async () => {
    const r = await alice.get('/export');
    assert.equal(r.status, 200);
    assert.equal(r.json.account.bio, 'Only mine');
    assert.equal(r.json.account.persona, 'plum');
  });
});

describe('change email', () => {
  test('a wrong current password is rejected on that field', async () => {
    const r = await alice.post('/auth/email', { currentPassword: 'Not-The-One-1', email: newEmail() });
    assert.equal(r.status, 400);
    assert.deepEqual(r.json.issues.map((i) => i.path), ['currentPassword']);
  });

  test('the same email is rejected', async () => {
    const r = await alice.post('/auth/email', { currentPassword: PASSWORD, email: alice.email.toUpperCase() });
    assert.equal(r.status, 400);
    assert.deepEqual(r.json.issues.map((i) => i.path), ['email']);
  });

  test("someone else's email is a 409 on the email field", async () => {
    const r = await alice.post('/auth/email', { currentPassword: PASSWORD, email: bob.email });
    assert.equal(r.status, 409);
    assert.deepEqual(r.json.issues.map((i) => i.path), ['email']);
  });

  test('changing it starts the new address unconfirmed, and it works for signing in', async () => {
    const email = newEmail();
    const r = await alice.post('/auth/email', { currentPassword: PASSWORD, email });
    assert.equal(r.status, 200, JSON.stringify(r.json));
    assert.equal(r.json.user.email, email);
    assert.equal(r.json.user.emailVerifiedAt, null);
    assert.equal(JSON.stringify(r.json).includes('assword'), false);

    const login = await call('/auth/login', { method: 'POST', body: { login: email, password: PASSWORD } });
    assert.equal(login.status, 200);
    const old = await call('/auth/login', { method: 'POST', body: { login: alice.email, password: PASSWORD } });
    assert.equal(old.status, 401);
  });

  test('needs a session', async () => {
    const r = await call('/auth/email', { method: 'POST', body: { currentPassword: PASSWORD, email: newEmail() } });
    assert.equal(r.status, 401);
  });
});
