// VITE_API_URL is the API server's address (http://localhost:4000 in development). Leave it unset for a
// production build: the API then serves the app itself, so requests go to the same address.
const API_ORIGIN = (import.meta.env.VITE_API_URL ?? (import.meta.env.PROD ? '' : 'http://localhost:4000'))
  .replace(/\/$/, '')
  .replace(/\/api$/, '');
// Every API route lives under /api, so none clashes with a page of the app.
const BASE_URL = `${API_ORIGIN}/api`;

export class ApiError extends Error {
  constructor(status, body) {
    super(body?.error ?? `Request failed (${status})`);
    this.name = 'ApiError';
    this.status = status;
    this.issues = body?.issues ?? [];
  }
}

// Every successful call slides the server's idle timeout, so the client idle timer listens here.
const activityListeners = new Set();
export function onApiActivity(listener) {
  activityListeners.add(listener);
  return () => activityListeners.delete(listener);
}

// keepalive lets a request finish after the page closes (the journal editor's last save on exit).
export async function api(path, { method = 'GET', body, signal, keepalive } = {}) {
  let res;
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      method,
      credentials: 'include',
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
      keepalive,
    });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new ApiError(0, { error: "Can't reach the server. Check your connection and try again." });
  }

  if (res.ok) activityListeners.forEach((listener) => listener());
  if (res.status === 204) return null;

  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, data);
  return data;
}

/** Group Zod issues from a 400 response by field: { email: ['...'], password: ['...', '...'] }. */
export function fieldErrors(error) {
  const out = {};
  for (const issue of error?.issues ?? []) {
    (out[issue.path || '_'] ??= []).push(issue.message);
  }
  return out;
}
