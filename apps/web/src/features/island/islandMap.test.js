import { describe, expect, it } from 'vitest';
import {
  BUILDINGS,
  COLS,
  DECORATIONS,
  GARDEN,
  MAILBOX,
  PLACE_SIGNS,
  PLACE_STANDS,
  PLACES,
  START,
  T,
  buildIsland,
  placeAt,
} from './islandMap.js';
import { findPath } from './pathfind.js';

const ALL_DECORATIONS = Object.keys(DECORATIONS);
// Both looks from Settings: the forest adds pines, so every rule is checked on each.
const THEMES = ['garden', 'forest'];

describe('the island', () => {
  // Decorations add blocked tiles; none of them may wall off a door.
  for (const theme of THEMES) {
    for (const decorations of [[], ALL_DECORATIONS]) {
      it(`every door can be walked to (${theme}, ${decorations.length ? 'fully decorated' : 'empty'})`, () => {
        const { walkable } = buildIsland(decorations, { theme });
        expect(walkable(...START)).toBe(true);
        for (const { key, stand } of PLACE_STANDS) {
          expect(walkable(...stand), `${key} door step`).toBe(true);
          expect(findPath(START, stand, walkable), `path to ${key}`).not.toBeNull();
        }
      });
    }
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

  it.each(THEMES)('keeps the mailbox on open ground next to the tower (%s)', (theme) => {
    const { walkable } = buildIsland(ALL_DECORATIONS, { theme });
    expect(walkable(...MAILBOX)).toBe(true);
    expect(placeAt(...MAILBOX)).toBeNull();
  });

  it('turns the trees into a pine forest, with mushrooms instead of wild flowers', () => {
    const garden = buildIsland(ALL_DECORATIONS);
    const forest = buildIsland(ALL_DECORATIONS, { theme: 'forest' });
    expect(garden.theme).toBe('garden');
    expect(forest.theme).toBe('forest');
    const round = new Set([T.tree, T.treeOrange, T.bush, T.pineOrange, T.pineSmallOrange]);
    expect(garden.objects.some((o) => round.has(o.tile))).toBe(true);
    expect(forest.objects.filter((o) => round.has(o.tile))).toEqual([]);
    const pines = (island) => island.objects.filter((o) => o.tile === T.pine || o.tile === T.pineSmall).length;
    expect(pines(forest)).toBeGreaterThan(pines(garden) + 15);
    expect(forest.ground.flat()).not.toContain('flowers');
    expect(forest.ground.flat()).toContain('mushrooms');
    // No two things on one tile.
    const spots = forest.objects.map((o) => `${o.x},${o.y}`);
    expect(new Set(spots).size).toBe(spots.length);
  });

  it('makes the forest a village in a valley: mountains to the north, woods all round, wooden houses', () => {
    const garden = buildIsland(ALL_DECORATIONS);
    const forest = buildIsland(ALL_DECORATIONS, { theme: 'forest' });
    // Garden stays an island in the sea.
    expect(garden.ground.flat()).not.toContain('woods');
    expect(garden.ground.flat()).not.toContain('mountain');
    // The top row is mountains, except the river coming down from them.
    const top = forest.ground[0];
    expect(top.filter((k) => k === 'water')).toHaveLength(2);
    expect(top.filter((k) => k === 'mountain')).toHaveLength(COLS - 2);
    // The sea is gone: what was the coast is woods, and only the river and the pond are water.
    expect(forest.ground[10][0]).toBe('woods');
    expect(forest.ground[19][5]).toBe('woods');
    expect(forest.ground.flat().filter((k) => k === 'water').length).toBeLessThan(
      garden.ground.flat().filter((k) => k === 'water').length / 2,
    );
    expect(forest.walkable(0, 10)).toBe(false);
    expect(forest.walkable(5, 0)).toBe(false);
    // No stone walls in the village: every house is wooden.
    const stone = new Set([76, 77, 78, 79, 88, 89, 90, 91]);
    expect(garden.objects.some((o) => stone.has(o.tile))).toBe(true);
    expect(forest.objects.filter((o) => stone.has(o.tile))).toEqual([]);
    expect(forest.objects.some((o) => o.tile === T.log)).toBe(true);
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

  it.each(THEMES)('keeps two clear rows above each house for its sign (%s)', (theme) => {
    const { objects } = buildIsland(ALL_DECORATIONS, { theme });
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
