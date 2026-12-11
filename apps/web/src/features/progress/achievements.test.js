import { describe, expect, it } from 'vitest';
import { ACHIEVEMENT_TEXT, COLLECTION, collectionBadges } from './achievements.js';

// The catalog in apps/api/src/lib/progress.js, in its order.
const API_KEYS = [
  'first_checkin',
  'first_memory',
  'first_week',
  'memories_10',
  'memories_25',
  'memories_50',
  'first_custom_mood',
  'mood_explorer',
  'first_letter',
  'letter_opened',
  'welcome_back',
];

describe('your collection', () => {
  it('has words and an icon for every achievement the API knows', () => {
    expect(Object.keys(ACHIEVEMENT_TEXT).sort()).toEqual([...API_KEYS].sort());
    expect(Object.keys(COLLECTION).sort()).toEqual([...API_KEYS].sort());
  });

  it('hints invite rather than count: no locks, percentages or streaks', () => {
    for (const { hint } of Object.values(COLLECTION)) {
      expect(hint).not.toMatch(/%|lock|streak|in a row|missed/i);
    }
  });

  it('earned badges tell what they gave; the rest tell how to find them', () => {
    const badges = collectionBadges([
      { key: 'first_memory', earned: true, earnedAt: '2026-12-01T10:00:00Z' },
      { key: 'first_letter', earned: false, earnedAt: null },
      { key: 'something_new', earned: true, earnedAt: null },
    ]);
    expect(badges.map((b) => b.key)).toEqual(['first_memory', 'first_letter']);
    expect(badges[0]).toMatchObject({ title: 'First memory', earned: true, text: ACHIEVEMENT_TEXT.first_memory.gift });
    expect(badges[1]).toMatchObject({ earned: false, text: COLLECTION.first_letter.hint });
  });
});
