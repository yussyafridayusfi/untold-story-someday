import { describe, expect, it } from 'vitest';
import { DECORATIONS, PLACE_STANDS, START, buildIsland, placeAt } from './islandMap.js';
import { findPath } from './pathfind.js';

const ALL_DECORATIONS = Object.keys(DECORATIONS);

describe('the island', () => {
  // Decorations add blocked tiles; none of them may wall off a door.
  for (const decorations of [[], ALL_DECORATIONS]) {
    it(`every door can be walked to (${decorations.length ? 'fully decorated' : 'empty'})`, () => {
      const { walkable } = buildIsland(decorations);
      expect(walkable(...START)).toBe(true);
      for (const { key, stand } of PLACE_STANDS) {
        expect(walkable(...stand), `${key} door step`).toBe(true);
        expect(findPath(START, stand, walkable), `path to ${key}`).not.toBeNull();
      }
    });
  }

  it('knows which place a door step belongs to', () => {
    for (const { key, stand } of PLACE_STANDS) expect(placeAt(...stand)?.key).toBe(key);
    expect(placeAt(...START)).toBeNull();
  });

  it('lights a glow for each lamp earned, and none before', () => {
    expect(buildIsland([]).glows).toEqual([]);
    expect(buildIsland(['window_lamp', 'attic_candle']).glows).toHaveLength(2);
  });
});
