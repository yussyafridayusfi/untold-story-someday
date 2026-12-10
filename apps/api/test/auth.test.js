// Integration tests for /auth against the real database in DATABASE_URL (run `npm run db:migrate` first).
// Every account created here uses the @auth-test.invalid domain and is deleted afterwards.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import jwt from 'jsonwebtoken';
import { eq } from 'drizzle-orm';
import { env } from '../src/config.js';
import { db } from '../src/db/index.js';
import { moods } from '../src/db/schema.js';
import { errorHandler } from '../src/middleware/error-handler.js';
import { PASSWORD, call, newEmail, newUsername, register, sessionCookie, useTestServer } from './helpers.js';

useTestServer();

describe('register', () => {
  test('rejects a weak password with one issue per broken rule', async () => {
    const r = await call('/auth/register', {
      method: 'POST',
      body: { email: newEmail(), username: newUsername(), password: 'short', displayName: 'X' },
    });
    assert.equal(r.res.status, 400);
    const passwordIssues = r.json.issues.filter((i) => i.path === 'password');
    assert.ok(passwordIssues.length >= 3, JSON.stringify(passwordIssues));
  });

  test('creates the account, settings and 12 default moods, and never returns the hash', async () => {
    const { json, setCookie, email } = await register();
    assert.equal(json.user.email, email);
    assert.equal(json.settings.timezone, 'Asia/Jakarta');
    assert.equal(json.session.idleMinutes, env.SESSION_MINUTES);
    assert.doesNotMatch(JSON.stringify(json), /password/i);
    assert.match(setCookie, /HttpOnly/i);
    assert.match(setCookie, /SameSite=Lax/i);

    const rows = await db.select({ id: moods.id }).from(moods).where(eq(moods.userId, json.user.id));
    assert.equal(rows.length, 12);
  });

  test('rejects a duplicate email with 409', async () => {
    const { email } = await register();
    const r = await call('/auth/register', {
      method: 'POST',
      body: { email: email.toUpperCase(), username: newUsername(), password: PASSWORD, displayName: 'Again' },
    });
    assert.equal(r.res.status, 409);
  });
});

describe('session', () => {
  test('/auth/me needs a valid cookie', async () => {
    const { cookie, json } = await register();
    assert.equal((await call('/auth/me', { cookie })).json.user.id, json.user.id);
    assert.equal((await call('/auth/me')).res.status, 401);
    assert.equal((await call('/auth/me', { cookie: `${cookie}x` })).res.status, 401);
  });

  test('a token past the absolute limit is refused even if its idle window is fresh', async () => {
    const { json } = await register();
    const authTime = Math.floor(Date.now() / 1000) - env.sessionAbsoluteSeconds - 60;
    const token = jwt.sign({ auth_time: authTime, sv: 0 }, env.JWT_SECRET, { subject: json.user.id, expiresIn: 300 });
    const r = await call('/auth/me', { cookie: `uss_session=${token}` });
    assert.equal(r.res.status, 401);
  });

  test('a refreshed token keeps the original sign-in time', async () => {
    const { json } = await register();
    const authTime = Math.floor(Date.now() / 1000) - 3600;
    // Issued 60s ago, past the 30s refresh threshold, so the response re-issues the cookie.
    const iat = Math.floor(Date.now() / 1000) - 60;
    const stale = jwt.sign({ auth_time: authTime, sv: 0, iat }, env.JWT_SECRET, { subject: json.user.id, expiresIn: 300 });
    const r = await call('/auth/me', { cookie: `uss_session=${stale}` });
    assert.equal(r.res.status, 200);
    const refreshed = jwt.decode(sessionCookie(r.setCookie).split('=')[1]);
    assert.equal(refreshed.auth_time, authTime);
  });

  test('logout clears the cookie', async () => {
    const { cookie } = await register();
    const r = await call('/auth/logout', { method: 'POST', cookie });
    assert.equal(r.res.status, 204);
    assert.match(r.setCookie, /uss_session=;/);
  });
});

describe('login', () => {
  test('signs in with the right password and gives the same error for a wrong password or unknown email', async () => {
    const { email } = await register();
    const ok = await call('/auth/login', { method: 'POST', body: { login: email, password: PASSWORD } });
    assert.equal(ok.res.status, 200);
    assert.ok(sessionCookie(ok.setCookie));

    const wrong = await call('/auth/login', { method: 'POST', body: { login: email, password: 'Wrong-Password-1' } });
    const unknown = await call('/auth/login', { method: 'POST', body: { login: newEmail(), password: PASSWORD } });
    assert.equal(wrong.res.status, 401);
    assert.equal(unknown.res.status, 401);
    assert.equal(wrong.json.error, unknown.json.error);
  });

  // Runs last in this file: it uses up the failed-login allowance for 127.0.0.1.
  test('failed sign-ins are rate limited with Retry-After', async () => {
    let last;
    for (let i = 0; i < 12; i += 1) {
      last = await call('/auth/login', { method: 'POST', body: { login: newEmail(), password: 'Nope-Nope-1' } });
      if (last.res.status === 429) break;
    }
    assert.equal(last.res.status, 429);
    assert.ok(Number(last.res.headers.get('retry-after')) > 0);
  });
});

describe('error handler', () => {
  test('does not log query parameters from database errors', () => {
    const err = new Error('Failed query: insert into "users" ...\nparams: someone@x.test,$2b$12$secrethash');
    Object.assign(err, {
      query: 'insert into "users" ...',
      params: ['someone@x.test', '$2b$12$secrethash'],
      cause: { message: 'boom', code: 'XX000' },
    });
    const logged = [];
    const original = console.error;
    console.error = (...args) => logged.push(args);
    const res = { status() { return this; }, json() { return this; } };
    try {
      errorHandler(err, {}, res, () => {});
    } finally {
      console.error = original;
    }
    const output = JSON.stringify(logged);
    assert.doesNotMatch(output, /secrethash|someone@x\.test/);
    assert.match(output, /insert into/);
  });
});
