import { describe, expect, it } from 'vitest';
import {
  BUILDINGS,
  DECORATIONS,
  GARDEN,
  MAILBOX,
  PLACE_SIGNS,
  PLACE_STANDS,
  PLACES,
  START,
  buildIsland,
  placeAt,
} from './islandMap.js';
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

  it("glows in the tower while a letter waits, once even with the candle lit", () => {
    expect(buildIsland([], { lettersWaiting: true }).glows).toHaveLength(1);
    expect(buildIsland(['attic_candle'], { lettersWaiting: true }).glows).toHaveLength(1);
  });

  it('keeps the mailbox on open ground next to the tower', () => {
    const { walkable } = buildIsland(Object.keys(DECORATIONS));
    expect(walkable(...MAILBOX)).toBe(true);
    expect(placeAt(...MAILBOX)).toBeNull();
  });
});

// Rectangles in tiles: every house and the garden fence.
const AREAS = [
  ...BUILDINGS.map((b) => ({ key: b.key, x: b.x, y: b.y, w: b.tiles[0].length, h: b.tiles.length })),
  { key: 'garden', x: GARDEN.x, y: GARDEN.y, w: GARDEN.w, h: GARDEN.h },
];
const overlaps = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

describe('room to breathe', () => {
  it('leaves a free tile on every side of each house', () => {
    for (const a of AREAS) {
      const around = { x: a.x - 1, y: a.y - 1, w: a.w + 2, h: a.h + 2 };
      for (const b of AREAS) if (b !== a) expect(overlaps(around, b), `${a.key} touches ${b.key}`).toBe(false);
    }
  });

  it("keeps two clear rows above each house for its sign", () => {
    const { objects } = buildIsland(Object.keys(DECORATIONS));
    for (const a of AREAS) {
      const signBox = { x: a.x - 1, y: a.y - 2, w: a.w + 2, h: 2 };
      for (const b of AREAS) if (b !== a) expect(overlaps(signBox, b), `${a.key}'s sign covers ${b.key}`).toBe(false);
      if (a.key === 'garden') continue;
      for (const o of objects) {
        expect(overlaps(signBox, { x: o.x, y: o.y, w: 1, h: 1 }), `${a.key}'s sign covers a tree at ${o.x},${o.y}`).toBe(false);
      }
    }
  });
});

describe('place signs', () => {
  it('names every place once, over the place itself', () => {
    expect(PLACE_SIGNS.map((s) => s.key).sort()).toEqual(Object.keys(PLACES).sort());
    for (const sign of PLACE_SIGNS) {
      expect(sign.label).toBeTruthy();
      expect(sign.page).toBeTruthy();
      // The tile just under the sign belongs to the place it names.
      expect(placeAt(Math.floor(sign.x), sign.y)?.key).toBe(sign.key);
    }
  });
});
