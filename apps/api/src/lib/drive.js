// Google Drive, for "Calls you may need". No API key: everything here uses the public addresses Drive
// gives anything shared as "Anyone with the link". parseDriveLink is kept in step with
// apps/web/src/features/calls/drive.js, which checks the link as the person types.

const DRIVE_HOSTS = new Set(['drive.google.com', 'docs.google.com']);
// Drive ids are URL-safe base64-ish; real ones are 25-44 characters.
const DRIVE_ID = /^[A-Za-z0-9_-]{20,64}$/;
const AUDIO_NAME = /\.(mp3|m4a|aac|wav|ogg|oga|opus|webm|flac)$/i;
const TIMEOUT_MS = 8000;

function driveUrl(input) {
  let url;
  try {
    url = new URL(String(input ?? '').trim());
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  return DRIVE_HOSTS.has(url.hostname.toLowerCase()) ? url : null;
}

/**
 * The file id from a Drive share link, or null when it isn't one. Accepts
 * drive.google.com/file/d/<id>/... and the older open?id=<id> and uc?id=<id> forms.
 */
export function parseDriveLink(input) {
  const url = driveUrl(input);
  if (!url) return null;
  const fromPath = url.pathname.match(/^\/file\/(?:u\/\d+\/)?d\/([^/]+)/)?.[1];
  const fromQuery = /^\/(?:open|uc)$/.test(url.pathname) ? url.searchParams.get('id') : null;
  const id = fromPath ?? fromQuery;
  return id && DRIVE_ID.test(id) ? id : null;
}

/** The folder id from drive.google.com/drive/folders/<id> (or a bare id), else null. */
export function parseDriveFolderLink(input) {
  const raw = String(input ?? '').trim();
  if (DRIVE_ID.test(raw)) return raw;
  const id = driveUrl(raw)?.pathname.match(/^\/drive\/(?:u\/\d+\/)?folders\/([^/]+)/)?.[1];
  return id && DRIVE_ID.test(id) ? id : null;
}

const unescapeHtml = (text) =>
  text
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');

/**
 * The entries of Drive's public "embedded folder view" page: [{ id, name }]. Returns null when the page
 * isn't a folder view at all (wrong id, or not shared: Drive answers with a sign-in page instead).
 */
export function parseFolderPage(html) {
  if (typeof html !== 'string' || !html.includes('flip-entries')) return null;
  const entries = [];
  const entry = /id="entry-([A-Za-z0-9_-]+)"[\s\S]*?class="flip-entry-title">([^<]*)</g;
  for (const [, id, name] of html.matchAll(entry)) entries.push({ id, name: unescapeHtml(name).trim() });
  return entries;
}

/**
 * The audio files in a shared folder.
 * { status: 'ready', files: [{ id, name }] }: reachable, with at least one audio file;
 * { status: 'empty', files: [] }: reachable, but nothing that plays;
 * { status: 'unreachable', files: [] }: not found, not shared, or Drive didn't answer.
 */
export async function listFolderAudio(folderId, { fetchImpl = fetch } = {}) {
  try {
    const res = await fetchImpl(`https://drive.google.com/embeddedfolderview?id=${encodeURIComponent(folderId)}`, {
      headers: { 'user-agent': 'Mozilla/5.0 (compatible; untold-story)' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) return { status: 'unreachable', files: [] };
    const entries = parseFolderPage(await res.text());
    if (!entries) return { status: 'unreachable', files: [] };
    const files = entries.filter((e) => AUDIO_NAME.test(e.name) && DRIVE_ID.test(e.id));
    return files.length ? { status: 'ready', files } : { status: 'empty', files: [] };
  } catch {
    return { status: 'unreachable', files: [] };
  }
}

/**
 * Whether a single Drive file opens for anyone with the link.
 * 'ok': Drive hands out the file; 'unavailable': not found or not shared (Drive answers with a page,
 * not the file); 'unknown': Drive couldn't be reached, so nothing can be said either way.
 */
export async function checkDriveFile(fileId, { fetchImpl = fetch } = {}) {
  try {
    const res = await fetchImpl(`https://drive.google.com/uc?export=download&id=${encodeURIComponent(fileId)}`, {
      headers: { range: 'bytes=0-1023', 'user-agent': 'Mozilla/5.0 (compatible; untold-story)' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    await res.body?.cancel().catch(() => {});
    if (res.status >= 500) return 'unknown';
    if (!res.ok) return 'unavailable';
    return /text\/html/i.test(res.headers.get('content-type') ?? '') ? 'unavailable' : 'ok';
  } catch {
    return 'unknown';
  }
}

/**
 * listFolderAudio with a short memory, so opening the calls page doesn't ask Drive every time.
 * A good answer is kept for 10 minutes, a bad one for 1, so a newly shared file shows up soon.
 */
export function cachedFolderAudio(folderId, { list = listFolderAudio, now = Date.now } = {}) {
  let cached = null;
  let pending = null;
  return async () => {
    if (!folderId) return { status: 'unreachable', files: [] };
    if (cached && cached.until > now()) return cached.value;
    pending ??= list(folderId)
      .then((value) => {
        cached = { value, until: now() + (value.status === 'ready' ? 10 : 1) * 60_000 };
        return value;
      })
      .finally(() => {
        pending = null;
      });
    return pending;
  };
}
