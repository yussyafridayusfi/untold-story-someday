import { DEFAULT_CATEGORY } from './categories.js';
import { playbackSteps } from './drive.js';

// The ready-made chests. Their recordings live in one shared Google Drive folder (CALLS_DRIVE_FOLDER
// on the API); each answered call plays a random one. A recording whose file name starts with a
// chest's key (cant-sleep.mp3, cant-sleep-2.m4a) plays only from that chest; any other recording can
// come from any chest. With no recordings in the folder, the chests say "Still being recorded".
// Recording tips: mp3, mono, 64-96 kbps, 1-4 minutes, a calm room, about -16 LUFS.
//
// Keys are stored with each opening (call_openings.call_key), so don't rename one once it's live.
// They must be lowercase letters, numbers and dashes, starting with a letter.
// `category` is the shelf the chest sits on (categories.js).
export const READY_CALLS = [
  { key: 'cant-sleep', title: "When you can't sleep", caller: 'A stranger who stays up late', topic: "Can't sleep", category: 'general' },
  {
    key: 'a-burden',
    title: 'When you feel like a burden',
    caller: "Someone who's glad you're here",
    topic: 'Feeling like a burden',
    category: 'general',
  },
  { key: 'too-much', title: 'When today was too much', caller: 'A friend on a slow evening', topic: 'Today was too much', category: 'general' },
  {
    key: 'proud-of-you',
    title: "When nobody said they're proud of you",
    caller: 'An old neighbour',
    topic: 'Needing to hear it',
    category: 'general',
  },
];

/** The key a person's own call is opened under (call_openings.call_key). */
export const ownCallKey = (id) => `user:${id}`;

const READY_KEYS = READY_CALLS.map((c) => c.key);
const fileKey = (name, keys) => keys.find((key) => name.toLowerCase().startsWith(key));

/**
 * A random recording for a ready-made chest: from the ones named for it if there are any, else from
 * the ones named for no chest, else from all of them. Recordings in `played` (this visit) are skipped
 * while there are others, so the same voice doesn't answer twice in a row.
 */
export function pickRecording(key, files, { played = [], random = Math.random, keys = READY_KEYS } = {}) {
  if (!files?.length) return null;
  const named = files.filter((f) => fileKey(f.name, keys) === key);
  const shared = files.filter((f) => !fileKey(f.name, keys));
  const pool = named.length ? named : shared.length ? shared : files;
  const fresh = pool.filter((f) => !played.includes(f.id));
  const from = fresh.length ? fresh : pool;
  return from[Math.min(from.length - 1, Math.floor(random() * from.length))];
}

/**
 * Every chest on the field, ready-made first, in one shape:
 * { key, title, caller, topic, category, playable, own, id?, driveFileId?, opened }.
 * Ready-made chests are playable when the folder has at least one recording.
 */
export function treasureField({ ready = READY_CALLS, own = [], opened = [], recordings = [] }) {
  const openedKeys = new Set(opened);
  return [
    ...ready.map((c) => ({ ...c, playable: recordings.length > 0, own: false, opened: openedKeys.has(c.key) })),
    ...own.map((c) => ({
      key: ownCallKey(c.id),
      id: c.id,
      title: c.title,
      caller: c.callerName,
      topic: c.title,
      driveFileId: c.driveFileId,
      category: c.category ?? DEFAULT_CATEGORY,
      playable: true,
      own: true,
      opened: openedKeys.has(ownCallKey(c.id)),
    })),
  ];
}

/** The ways to play a chest's call right now: its own file, or a random pick from the folder. */
export function callSteps(chest, recordings, played) {
  if (chest.own) return playbackSteps(chest.driveFileId);
  const file = pickRecording(chest.key, recordings, { played });
  return file ? playbackSteps(file.id).map((step) => ({ ...step, fileId: file.id })) : [];
}

/** "1:05" for 65 seconds. */
export function formatCallTime(seconds) {
  const s = Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0;
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
