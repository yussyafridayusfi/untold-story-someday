// Shared setup for the API integration tests. Each test file runs in its own process (node --test),
// so each gets its own server, rate limiters and database pool.
import assert from 'node:assert/strict';
import { after } from 'node:test';
import { randomUUID } from 'node:crypto';
import { like } from 'drizzle-orm';
import { createApp } from '../src/app.js';
import { db, pool } from '../src/db/index.js';
import { seedJarNotes } from '../src/db/jarNotes.js';
import { users } from '../src/db/schema.js';

// Every account created by the tests uses this domain and is deleted when the file finishes.
export const TEST_DOMAIN = '@auth-test.invalid';
export const PASSWORD = 'Quiet-Harbor-42';

let ready;

// Stand-ins for the Google Drive lookups (calls), so no test reaches Google. A file id starting with
// "broken" won't open; one starting with "offline" means Drive didn't answer.
export const TEST_RECORDINGS = [
  { id: '1SleepAbCdEfGhIjKlMnOpQrStUv', name: 'cant-sleep.mp3' },
  { id: '1HelloAbCdEfGhIjKlMnOpQrStUv', name: 'hello there.m4a' },
];
const driveStandIns = {
  folderAudio: async () => ({ status: 'ready', files: TEST_RECORDINGS }),
  checkFile: async (id) => (id.startsWith('broken') ? 'unavailable' : id.startsWith('offline') ? 'unknown' : 'ok'),
};

/**
 * Start the app on a free port now, and clean up after the file's tests. Requests wait for `ready`,
 * so it doesn't matter which before() hook runs first. `options` go to createApp.
 */
export function useTestServer(options) {
  const server = createApp({ ...driveStandIns, ...options }).listen(0);
  // The jar's curated notes, as the real server seeds them at start.
  const seeded = seedJarNotes(db);
  ready = new Promise((resolve) => {
    server.once('listening', () => resolve(`http://127.0.0.1:${server.address().port}`));
  }).then(async (url) => {
    await seeded;
    return url;
  });
  after(async () => {
    await db.delete(users).where(like(users.email, `%${TEST_DOMAIN}`));
    await new Promise((resolve) => server.close(resolve));
    await pool.end();
  });
}

export const newEmail = () => `${randomUUID()}${TEST_DOMAIN}`;
// Usernames have no test domain to clean up by; they go with their account.
export const newUsername = () => `t${randomUUID().replaceAll('-', '').slice(0, 15)}`;

export const sessionCookie = (setCookie) => setCookie?.split(';')[0];

/** An API request: `path` is under /api ('/letters' is GET /api/letters). */
export async function call(path, { method = 'GET', body, cookie, headers } = {}) {
  const res = await fetch(`${await ready}/api${path}`, {
    method,
    headers: {
      ...headers,
      ...(body !== undefined && { 'content-type': 'application/json' }),
      ...(cookie && { cookie }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  return { res, status: res.status, json: text ? JSON.parse(text) : null, setCookie: res.headers.get('set-cookie') };
}

export async function register(email = newEmail(), username = newUsername()) {
  const r = await call('/auth/register', {
    method: 'POST',
    body: { email, username, password: PASSWORD, displayName: 'Test Writer', timezone: 'Asia/Jakarta' },
  });
  assert.equal(r.status, 201, JSON.stringify(r.json));
  return { ...r, email, username, cookie: sessionCookie(r.setCookie) };
}

/** A signed-in client: `as.get('/moods')`, `as.post('/entries', body)`, ... */
export async function signedInClient() {
  const account = await register();
  const send = (method) => (path, body) => call(path, { method, body, cookie: account.cookie });
  return {
    ...account,
    get: send('GET'),
    post: send('POST'),
    put: send('PUT'),
    patch: send('PATCH'),
    del: send('DELETE'),
  };
}
