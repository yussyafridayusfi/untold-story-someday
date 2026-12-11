// Google Drive links for "Calls you may need". parseDriveLink is kept in step with
// apps/api/src/lib/drive.js, which has the final say when a call is saved.

const DRIVE_HOSTS = new Set(['drive.google.com', 'docs.google.com']);
const FILE_ID = /^[A-Za-z0-9_-]{20,64}$/;

/**
 * The file id from a Drive share link, or null when it isn't one. Accepts
 * drive.google.com/file/d/<id>/... and the older open?id=<id> and uc?id=<id> forms.
 */
export function parseDriveLink(input) {
  let url;
  try {
    url = new URL(String(input ?? '').trim());
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  if (!DRIVE_HOSTS.has(url.hostname.toLowerCase())) return null;

  const fromPath = url.pathname.match(/^\/file\/(?:u\/\d+\/)?d\/([^/]+)/)?.[1];
  const fromQuery = /^\/(?:open|uc)$/.test(url.pathname) ? url.searchParams.get('id') : null;
  const id = fromPath ?? fromQuery;
  return id && FILE_ID.test(id) ? id : null;
}

export const driveAudioUrl = (id) => `https://drive.google.com/uc?export=download&id=${encodeURIComponent(id)}`;
export const drivePreviewUrl = (id) => `https://drive.google.com/file/d/${encodeURIComponent(id)}/preview`;

/**
 * The ways to play a Drive recording, best first. The call screen tries the next when one fails:
 * our own <audio> player, then Drive's player in a frame. No file id: nothing to play.
 */
export function playbackSteps(driveFileId) {
  if (!driveFileId) return [];
  return [
    { kind: 'audio', url: driveAudioUrl(driveFileId) },
    { kind: 'embed', url: drivePreviewUrl(driveFileId) },
  ];
}
