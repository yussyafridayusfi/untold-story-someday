// Usernames (sign in with either username or email) and the optional email confirmation.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { eq } from 'drizzle-orm';
import { db } from '../src/db/index.js';
import { users } from '../src/db/schema.js';
import { outbox } from '../src/lib/mailer.js';
import { PASSWORD, call, newEmail, newUsername, register, useTestServer } from './helpers.js';

useTestServer();

const login = (loginValue, password = PASSWORD) =>
  call('/auth/login', { method: 'POST', body: { login: loginValue, password } });

/** The token from the newest verification email sent to this address. */
function tokenFor(email) {
  const mail = outbox.findLast((m) => m.to === email);
  assert.ok(mail, `no email to ${email}`);
  return new URL(mail.text.match(/https?:\/\/\S+/)[0]).searchParams.get('token');
}

describe('usernames', () => {
  test('sign in with the username or the email, in any case', async () => {
    const username = newUsername();
    const { email } = await register(newEmail(), username.toUpperCase());

    const byName = await login(username.toUpperCase());
    assert.equal(byName.status, 200, JSON.stringify(byName.json));
    assert.equal(byName.json.user.username, username);
    assert.equal((await login(email)).status, 200);
    assert.equal((await login(username, 'Wrong-Password-1')).status, 401);
  });

  test('are unique and follow the rules', async () => {
    const { username, cookie } = await register();
    const taken = await call('/auth/register', {
      method: 'POST',
      body: { email: newEmail(), username, password: PASSWORD, displayName: 'Twin' },
    });
    assert.equal(taken.status, 409);
    assert.deepEqual(taken.json.issues, [{ path: 'username', message: 'That username is taken' }]);

    // Same rule as sign-up; checked through settings so it doesn't use up the sign-up rate limit.
    for (const bad of ['ab', 'has space', '.dot-first', 'me@home', 'x'.repeat(21)]) {
      const r = await call('/settings', { method: 'PATCH', cookie, body: { username: bad } });
      assert.equal(r.status, 400, bad);
      assert.ok(r.json.issues.some((i) => i.path === 'username'), bad);
    }
  });

  test('can be changed in settings, but not to one that is taken', async () => {
    const alice = await register();
    const bob = await register();
    const next = newUsername();

    const changed = await call('/settings', { method: 'PATCH', cookie: alice.cookie, body: { username: next } });
    assert.equal(changed.status, 200, JSON.stringify(changed.json));
    assert.equal(changed.json.user.username, next);
    assert.equal((await login(next)).status, 200);

    const clash = await call('/settings', { method: 'PATCH', cookie: bob.cookie, body: { username: next } });
    assert.equal(clash.status, 409);
    assert.equal(clash.json.issues[0].path, 'username');
  });
});

/** Asks for a confirmation link, the way the Settings button does. */
async function askForLink(account) {
  const r = await call('/auth/verify-email/resend', { method: 'POST', cookie: account.cookie });
  assert.equal(r.status, 204);
}

describe('email confirmation (optional)', () => {
  test('sign-up sends no email, and the account works right away', async () => {
    const account = await register();
    assert.equal(account.json.user.emailVerifiedAt, null);
    assert.equal(outbox.some((m) => m.to === account.email), false, 'nothing is sent at sign-up');
    assert.equal((await call('/auth/me', { cookie: account.cookie })).status, 200);
  });

  test('changing the email sends nothing either', async () => {
    const account = await register();
    const email = newEmail();
    const r = await call('/auth/email', { method: 'POST', cookie: account.cookie, body: { currentPassword: PASSWORD, email } });
    assert.equal(r.status, 200, JSON.stringify(r.json));
    assert.equal(outbox.some((m) => m.to === email), false);
  });

  // Every call to /verify-email/resend counts against its limit (5 per 15 minutes); this file makes 5.
  test('a link asked for from Settings confirms once; asking again replaces it', async () => {
    const account = await register();
    await askForLink(account);
    const first = tokenFor(account.email);
    await askForLink(account);
    const second = tokenFor(account.email);
    assert.notEqual(first, second);

    const [row] = await db.select({ hash: users.emailVerifyTokenHash }).from(users).where(eq(users.id, account.json.user.id));
    assert.ok(row.hash && row.hash !== second, 'only a hash of the token is stored');

    assert.equal((await call('/auth/verify-email', { method: 'POST', body: { token: first } })).status, 400);
    const ok = await call('/auth/verify-email', { method: 'POST', body: { token: second } });
    assert.equal(ok.status, 200, JSON.stringify(ok.json));
    const me = await call('/auth/me', { cookie: account.cookie });
    assert.ok(me.json.user.emailVerifiedAt);

    const again = await call('/auth/verify-email', { method: 'POST', body: { token: second } });
    assert.equal(again.status, 400, 'a used link does not work twice');

    const done = await call('/auth/verify-email/resend', { method: 'POST', cookie: account.cookie });
    assert.equal(done.status, 409);
    assert.equal((await call('/auth/verify-email/resend', { method: 'POST' })).status, 401);
  });

  test('an expired or made-up link is refused', async () => {
    const account = await register();
    await askForLink(account);
    const token = tokenFor(account.email);
    await db.update(users).set({ emailVerifyExpiresAt: new Date(Date.now() - 1000) }).where(eq(users.id, account.json.user.id));
    assert.equal((await call('/auth/verify-email', { method: 'POST', body: { token } })).status, 400);
    assert.equal((await call('/auth/verify-email', { method: 'POST', body: { token: 'x'.repeat(43) } })).status, 400);
  });
});
