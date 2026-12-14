import { formatEntryDate, relativeTime } from '../../lib/dates.js';
import { moodWeight } from '../companion/script.js';

/**
 * Lines to start a paragraph from. Tapping one adds it to the letter; the person writes on from there.
 */
export const WRITING_PROMPTS = [
  "Right now I'm worried about",
  'Something I hope is different by then:',
  'A small thing that made me smile today:',
  'The people around me right now are',
  'I want you to remember this about today:',
  'Please be gentle with yourself about',
];

/**
 * Phases in which a letter's day has come, so it can be opened. sending / sent / failed only say
 * what happened to its email copy; the letter opens here in all of them.
 */
export const UNLOCKED_PHASES = ['due', 'sending', 'sent', 'failed'];
export const isUnlocked = (letter) => UNLOCKED_PHASES.includes(letter?.phase);

/** Which shelf of the tower a letter sits on. */
export function shelfOf(letter) {
  if (letter.phase === 'draft') return 'drafts';
  if (isUnlocked(letter)) return letter.openedAt ? 'opened' : 'ready';
  return 'sealed'; // scheduled, and sealed (last 24 hours)
}

/**
 * Where a new letter is emailed unless the writer changes it: "Send letters to" from Settings (filled
 * in with the account's email at sign-up). The account's own address only counts once it's confirmed;
 * another address picked in Settings is used as it is. Null: the letter only opens here in the tower.
 */
export function defaultRecipient(user, settings) {
  const chosen = settings?.defaultLetterEmail;
  if (!chosen) return null;
  const own = user?.email && chosen.toLowerCase() === user.email.toLowerCase();
  if (own && !user.emailVerifiedAt) return null;
  return chosen;
}

/**
 * What happened to an unlocked letter's email copy, or null when it has none. Never the error
 * itself: a failed email is only ever "it's here anyway".
 */
export function emailLine(letter, ownEmail) {
  if (!isUnlocked(letter) || !letter.recipientEmail) return null;
  const to = !ownEmail || letter.recipientEmail.toLowerCase() === ownEmail.toLowerCase() ? 'your email' : letter.recipientEmail;
  if (letter.phase === 'sent') return `Sent to ${to}`;
  if (letter.phase === 'failed') return "Couldn't email it, but it's here";
  return `On its way to ${to}`; // due (waiting for the next run) or sending
}

const time = (iso) => (iso ? new Date(iso).getTime() : 0);

/**
 * The letters sorted onto their shelves:
 * - ready: waited longest first;
 * - sealed: opens soonest first;
 * - opened: most recently opened first;
 * - drafts: newest first.
 */
export function sortShelves(letters) {
  const shelves = { ready: [], sealed: [], opened: [], drafts: [] };
  for (const letter of letters) shelves[shelfOf(letter)].push(letter);
  shelves.ready.sort((a, b) => time(a.deliverAt) - time(b.deliverAt));
  shelves.sealed.sort((a, b) => time(a.deliverAt) - time(b.deliverAt));
  shelves.opened.sort((a, b) => time(b.openedAt) - time(a.openedAt));
  shelves.drafts.sort((a, b) => time(b.createdAt) - time(a.createdAt));
  return shelves;
}

/** How far ahead a sealed letter counts as "arriving soon" (the mailbox in front of the tower). */
export const SOON_DAYS = 7;

/** A sealed letter whose day comes within the next week. */
export function isArrivingSoon(letter, now = Date.now()) {
  if (shelfOf(letter) !== 'sealed' || !letter.deliverAt) return false;
  const at = time(letter.deliverAt);
  return at > now && at - now <= SOON_DAYS * 24 * 60 * 60 * 1000;
}

/** "opens in 11 months", "opens tomorrow". */
export const opensLine = (deliverAt, now = Date.now()) => `opens ${relativeTime(deliverAt, now)}`;

/**
 * "Written on Tuesday, 10 June 2025 · 6 months ago · you were feeling anxious that week".
 * The feeling part is left out when nothing was logged around then.
 */
export function writtenLine(letter, now = Date.now()) {
  const parts = [];
  if (letter.writtenOn) parts.push(`Written on ${formatEntryDate(letter.writtenOn, { long: true })}`);
  if (letter.createdAt) parts.push(relativeTime(letter.createdAt, now));
  if (letter.writtenMood?.name) parts.push(`you were feeling ${letter.writtenMood.name.toLowerCase()} that week`);
  return parts.join(' · ');
}

/** A heavy feeling back then always comes with a way to find support. */
export const isHeavyMemory = (letter) => moodWeight(letter?.writtenMood) === 'heavy';

/**
 * Put a writing prompt into the letter at the caret, on its own paragraph, and return where the
 * caret should go next (straight after the prompt, ready to write).
 */
export function insertPrompt(body, prompt, caret = body.length) {
  const before = body.slice(0, caret);
  const after = body.slice(caret);
  const trimmed = before.replace(/[ \t]+$/, '');
  let gap = '';
  if (trimmed && !trimmed.endsWith('\n\n')) gap = trimmed.endsWith('\n') ? '\n' : '\n\n';
  const inserted = `${gap}${prompt} `;
  const tail = after && !after.startsWith('\n') ? `\n\n${after}` : after;
  return { body: trimmed + inserted + tail, caret: trimmed.length + inserted.length };
}
