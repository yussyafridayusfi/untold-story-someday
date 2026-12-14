import { describe, expect, it } from 'vitest';
import { categoryOf, shelvesOf } from './categories.js';

const CATEGORIES = [
  { key: 'night', label: 'At night', hint: '' },
  { key: 'general', label: 'For any day', hint: '' },
  { key: 'empty', label: 'Nobody here yet', hint: '' },
];

describe('voicemail shelves', () => {
  it('groups chests by category, in category order, and leaves out empty shelves', () => {
    const chests = [
      { key: 'a', category: 'general' },
      { key: 'b', category: 'night' },
      { key: 'c', category: 'general' },
    ];
    const shelves = shelvesOf(chests, CATEGORIES);
    expect(shelves.map((s) => s.category.key)).toEqual(['night', 'general']);
    expect(shelves[1].chests.map((c) => c.key)).toEqual(['a', 'c']);
  });

  it('puts a chest with an unknown or missing category on the first shelf', () => {
    const shelves = shelvesOf([{ key: 'x', category: 'gone' }, { key: 'y' }], CATEGORIES);
    expect(shelves).toHaveLength(1);
    expect(shelves[0].category.key).toBe('night');
    expect(shelves[0].chests).toHaveLength(2);
  });

  it('falls back to the first category for an unknown key', () => {
    expect(categoryOf('nope').key).toBe('general');
  });
});
