import { describe, expect, it } from 'vitest';
import {
  defaultRecipient,
  emailLine,
  insertPrompt,
  isArrivingSoon,
  isHeavyMemory,
  opensLine,
  shelfOf,
  sortShelves,
  writtenLine,
} from './capsule.js';

const DAY = 864e5;
const NOW = Date.parse('2026-12-10T12:00:00Z');
const iso = (days) => new Date(NOW + days * DAY).toISOString();
const letter = (overrides) => ({ id: Math.random().toString(36), phase: 'draft', openedAt: null, ...overrides });

describe('shelfOf', () => {
  it('puts each phase on its shelf', () => {
    expect(shelfOf(letter({ phase: 'draft' }))).toBe('drafts');
    expect(shelfOf(letter({ phase: 'scheduled' }))).toBe('sealed');
    expect(shelfOf(letter({ phase: 'sealed' }))).toBe('sealed');
    expect(shelfOf(letter({ phase: 'due' }))).toBe('ready');
    expect(shelfOf(letter({ phase: 'sent' }))).toBe('ready');
    expect(shelfOf(letter({ phase: 'due', openedAt: iso(-1) }))).toBe('opened');
  });

  it('opens on its day whatever happened to the email', () => {
    expect(shelfOf(letter({ phase: 'sending' }))).toBe('ready');
    expect(shelfOf(letter({ phase: 'failed' }))).toBe('ready');
    expect(shelfOf(letter({ phase: 'failed', openedAt: iso(-1) }))).toBe('opened');
  });
});

describe('defaultRecipient', () => {
  const own = { defaultLetterEmail: 'me@example.test' }; // what sign-up saves
  const unconfirmed = { email: 'me@example.test', emailVerifiedAt: null };
  const confirmed = { ...unconfirmed, emailVerifiedAt: iso(-1) };

  it('is the account email once it is confirmed', () => {
    expect(defaultRecipient(confirmed, own)).toBe('me@example.test');
    expect(defaultRecipient(confirmed, { defaultLetterEmail: 'Me@Example.test' })).toBe('Me@Example.test');
    expect(defaultRecipient(unconfirmed, own)).toBeNull();
  });

  it('uses another address picked in Settings, and nothing when it was cleared', () => {
    expect(defaultRecipient(unconfirmed, { defaultLetterEmail: 'post@example.test' })).toBe('post@example.test');
    expect(defaultRecipient(confirmed, { defaultLetterEmail: null })).toBeNull();
    expect(defaultRecipient(null, null)).toBeNull();
  });
});

describe('emailLine', () => {
  const me = 'me@example.test';
  const emailed = (phase, recipientEmail = me) => emailLine(letter({ phase, recipientEmail }), me);

  it('says where the copy went, gently', () => {
    expect(emailed('sent')).toBe('Sent to your email');
    expect(emailed('sent', 'Me@Example.test')).toBe('Sent to your email');
    expect(emailed('sent', 'friend@example.test')).toBe('Sent to friend@example.test');
    expect(emailed('due')).toBe('On its way to your email');
    expect(emailed('sending')).toBe('On its way to your email');
    expect(emailed('failed')).toBe("Couldn't email it, but it's here");
  });

  it('says nothing for letters without a copy, or not open yet', () => {
    expect(emailed('due', null)).toBeNull();
    expect(emailed('scheduled')).toBeNull();
    expect(emailed('draft')).toBeNull();
  });
});

describe('sortShelves', () => {
  it('orders each shelf the way it is read', () => {
    const soon = letter({ phase: 'scheduled', deliverAt: iso(3) });
    const later = letter({ phase: 'sealed', deliverAt: iso(300) });
    const waitedLong = letter({ phase: 'due', deliverAt: iso(-30) });
    const justReady = letter({ phase: 'due', deliverAt: iso(-1) });
    const openedLong = letter({ phase: 'due', deliverAt: iso(-60), openedAt: iso(-50) });
    const openedNow = letter({ phase: 'sent', deliverAt: iso(-90), openedAt: iso(-1) });
    const oldDraft = letter({ createdAt: iso(-20) });
    const newDraft = letter({ createdAt: iso(-2) });
    const shelves = sortShelves([later, soon, justReady, waitedLong, openedLong, openedNow, oldDraft, newDraft]);
    expect(shelves.sealed).toEqual([soon, later]);
    expect(shelves.ready).toEqual([waitedLong, justReady]);
    expect(shelves.opened).toEqual([openedNow, openedLong]);
    expect(shelves.drafts).toEqual([newDraft, oldDraft]);
  });
});

describe('lines', () => {
  it('says when a sealed letter opens', () => {
    expect(opensLine(iso(335), NOW)).toBe('opens in 11 months');
    expect(opensLine(iso(1), NOW)).toBe('opens tomorrow');
  });

  it('remembers when it was written and how that week felt', () => {
    const text = writtenLine(
      { writtenOn: '2026-06-10', createdAt: iso(-183), writtenMood: { name: 'Anxious' } },
      NOW,
    );
    expect(text).toMatch(/^Written on .*2026 · 6 months ago · you were feeling anxious that week$/);
  });

  it('leaves the feeling out when nothing was logged', () => {
    expect(writtenLine({ writtenOn: '2026-06-10', createdAt: iso(-183), writtenMood: null }, NOW)).not.toMatch(/feeling/);
  });

  it('offers support only for a heavy feeling', () => {
    expect(isHeavyMemory({ writtenMood: { name: 'Anxious' } })).toBe(true);
    expect(isHeavyMemory({ writtenMood: { name: 'Calm' } })).toBe(false);
    expect(isHeavyMemory({ writtenMood: null })).toBe(false);
  });
});

describe('insertPrompt', () => {
  it('starts an empty letter with the prompt', () => {
    expect(insertPrompt('', 'Dear me:')).toEqual({ body: 'Dear me: ', caret: 9 });
  });

  it('adds a new paragraph after existing words', () => {
    const { body, caret } = insertPrompt('Dear me,\n\nI am tired.  ', 'Next:');
    expect(body).toBe('Dear me,\n\nI am tired.\n\nNext: ');
    expect(caret).toBe(body.length);
  });

  it('inserts at the caret and keeps what comes after on its own paragraph', () => {
    const { body, caret } = insertPrompt('First.\n\nLast.', 'Middle:', 8);
    expect(body).toBe('First.\n\nMiddle: \n\nLast.');
    expect(body.slice(0, caret)).toBe('First.\n\nMiddle: ');
  });
});

describe('isArrivingSoon', () => {
  const now = Date.parse('2026-12-14T09:00:00Z');
  const inDays = (d) => new Date(now + d * 24 * 60 * 60 * 1000).toISOString();

  it('is true for a sealed letter due within the week', () => {
    expect(isArrivingSoon({ phase: 'scheduled', deliverAt: inDays(3) }, now)).toBe(true);
    expect(isArrivingSoon({ phase: 'sealed', deliverAt: inDays(0.5) }, now)).toBe(true);
    expect(isArrivingSoon({ phase: 'scheduled', deliverAt: inDays(7) }, now)).toBe(true);
  });

  it('is false for letters further off, already arrived, or drafts', () => {
    expect(isArrivingSoon({ phase: 'scheduled', deliverAt: inDays(8) }, now)).toBe(false);
    expect(isArrivingSoon({ phase: 'due', deliverAt: inDays(-1) }, now)).toBe(false);
    expect(isArrivingSoon({ phase: 'draft', deliverAt: inDays(2) }, now)).toBe(false);
    expect(isArrivingSoon({ phase: 'scheduled', deliverAt: null }, now)).toBe(false);
  });
});
