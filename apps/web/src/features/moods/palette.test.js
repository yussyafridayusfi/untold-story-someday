import { describe, expect, it } from 'vitest';
import {
  EMOJI_CHOICES,
  SWATCHES,
  feltLine,
  isSingleEmoji,
  lastFeltLine,
  moveId,
  usageShare,
  validateMood,
} from './palette.js';

describe('palette', () => {
  it('offers single, unique emoji the API accepts', () => {
    expect(new Set(EMOJI_CHOICES).size).toBe(EMOJI_CHOICES.length);
    for (const emoji of EMOJI_CHOICES) expect(isSingleEmoji(emoji), emoji).toBe(true);
  });

  it('offers unique, valid swatches with names', () => {
    expect(new Set(SWATCHES.map((s) => s.hex)).size).toBe(SWATCHES.length);
    for (const { name, hex } of SWATCHES) {
      expect(name).toBeTruthy();
      expect(hex).toMatch(/^#[0-9A-F]{6}$/);
    }
  });
});

describe('validateMood', () => {
  it('accepts a good mood and explains bad fields', () => {
    expect(validateMood({ emoji: '🌱', name: 'Hopeful', color: '#8DB596' })).toEqual({});
    expect(Object.keys(validateMood({ emoji: 'ab', name: ' ', color: 'green' })).sort()).toEqual(['color', 'emoji', 'name']);
    expect(validateMood({ emoji: '👨‍👩‍👧', name: 'Family', color: '#123456' })).toEqual({});
  });
});

describe('usage copy', () => {
  it('says how often a mood was felt', () => {
    expect(feltLine(0)).toBe('Not felt this past month');
    expect(feltLine(1)).toBe('Felt once this past month');
    expect(feltLine(9)).toBe('Felt 9 times this past month');
  });

  it('says when it was last felt', () => {
    const today = '2026-12-10';
    expect(lastFeltLine(null, today)).toBe('Not felt yet');
    expect(lastFeltLine('2026-12-10', today)).toBe('Last felt today');
    expect(lastFeltLine('2026-12-09', today)).toBe('Last felt yesterday');
    expect(lastFeltLine('2026-11-30', today)).toBe('Last felt 10 days ago');
    expect(lastFeltLine('2026-10-01', today)).toMatch(/^Last felt on /);
  });

  it('scales the bar to the most-felt mood', () => {
    expect(usageShare(3, 6)).toBe(0.5);
    expect(usageShare(0, 0)).toBe(0);
    expect(usageShare(6, 6)).toBe(1);
  });
});

describe('moveId', () => {
  const ids = ['a', 'b', 'c', 'd'];
  it('moves an id to a new index', () => {
    expect(moveId(ids, 'a', 2)).toEqual(['b', 'c', 'a', 'd']);
    expect(moveId(ids, 'd', 0)).toEqual(['d', 'a', 'b', 'c']);
    expect(moveId(ids, 'b', 99)).toEqual(['a', 'c', 'd', 'b']);
  });

  it('leaves the list alone for an unknown id', () => {
    expect(moveId(ids, 'z', 0)).toBe(ids);
  });
});
