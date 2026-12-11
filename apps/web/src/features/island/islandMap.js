// The island the person walks around. Tiles are from Kenney's Tiny Town sheet (CC0), indexed
// left-to-right, top-to-bottom in public/assets/pixel/tiny-town.png (12 columns of 16×16 tiles).
// Water and bridges aren't in that pack, so they're drawn in code (see IslandCanvas.jsx).

export const TILE = 16;
export const COLS = 30;
export const ROWS = 18;
export const SHEET = '/assets/pixel/tiny-town.png';
export const SHEET_COLS = 12;

export const T = {
  grass: 0,
  tuft: 1,
  flowers: 2,
  pineOrange: 3,
  pine: 4,
  bush: 5,
  treeOrange: 15,
  tree: 16,
  sprout: 17,
  pineSmallOrange: 27,
  pineSmall: 28,
  mushrooms: 29,
  stones: 43,
  soil: 25,
  fenceLeft: 44,
  fence: 45,
  fenceRight: 46,
  post: 47,
  sign: 83,
  beehive: 94,
  well: 104,
  barrel: 107,
  bucket: 131,
  crate: 130,
};

// Each building: its tiles (rows, top to bottom), where it stands, and the tile in front of its door.
// Reaching `stand` plays the companion's line for the place and offers to go in.
export const BUILDINGS = [
  {
    key: 'home',
    x: 10,
    y: 2,
    tiles: [
      [48, 49, 50],
      [60, 63, 62],
      [84, 86, 75],
    ],
    stand: [11, 5],
    to: null, // home is the island itself: talk with the companion here
  },
  {
    key: 'study',
    x: 14,
    y: 3,
    tiles: [
      [52, 53, 54],
      [64, 67, 66],
      [88, 90, 79],
    ],
    stand: [15, 6],
    to: '/journal',
  },
  {
    key: 'paint',
    x: 3,
    y: 4,
    tiles: [
      [52, 53, 54],
      [64, 67, 66],
      [72, 86, 75],
    ],
    stand: [4, 7],
    to: '/moods',
  },
  {
    key: 'attic',
    x: 24,
    y: 3,
    tiles: [
      [48, 49, 50],
      [60, 63, 62],
      [76, 55, 79],
      [88, 90, 79],
    ],
    stand: [25, 7],
    to: '/letters',
  },
  {
    key: 'phone',
    x: 24,
    y: 11,
    tiles: [
      [48, 49, 50],
      [60, 63, 62],
      [88, 90, 79],
    ],
    stand: [25, 14],
    to: '/calls',
  },
];

// The fenced garden (the calendar). Its gate is an opening in the east fence.
export const GARDEN = { x: 2, y: 11, w: 6, h: 5, gate: [7, 13], to: '/calendar' };

export const PLACES = {
  home: { label: 'Home', page: 'Today' },
  study: { label: 'The study', page: 'Memory collection' },
  paint: { label: 'The paint shed', page: 'My emotions' },
  attic: { label: 'The tower', page: 'Time capsule' },
  garden: { label: 'The garden', page: 'Memory garden' },
  phone: { label: 'The phone booth', page: 'Calls you may need' },
};

export const START = [13, 10];

const RIVER = [21, 22];
const BRIDGE_ROW = 10;
const POND = [
  [15, 13], [16, 13], [17, 13],
  [14, 14], [15, 14], [16, 14], [17, 14], [18, 14],
  [15, 15], [16, 15], [17, 15],
];

// Little bites out of the coastline so the island isn't a rectangle.
const COAST = [
  [1, 1], [2, 1], [1, 2], [27, 1], [28, 1], [28, 2], [1, 15], [1, 16], [2, 16], [28, 15], [27, 16], [28, 16],
  [8, 1], [9, 1], [13, 16], [14, 16], [20, 16], [23, 1], [24, 1], [3, 16], [26, 16],
];

// Stepping-stone paths, as straight segments between tiles.
const PATHS = [
  [[11, 5], [11, 9]], // home
  [[15, 6], [15, 9]], // study
  [[4, 9], [15, 9]], // the lane
  [[4, 7], [4, 9]], // paint shed
  [[12, 9], [12, 13]],
  [[8, 13], [12, 13]], // to the garden gate
  [[15, 9], [20, 9]],
  [[20, 9], [20, 10]],
  [[23, 10], [25, 10]], // over the bridge
  [[25, 7], [25, 10]], // tower
  [[25, 10], [27, 10]],
  [[27, 10], [27, 14]],
  [[25, 14], [27, 14]], // phone booth
];

const TREES = [
  [T.pine, 2, 3], [T.tree, 1, 6], [T.pineOrange, 2, 8], [T.bush, 6, 3], [T.pine, 7, 5], [T.tree, 8, 3],
  [T.pineSmall, 9, 6], [T.treeOrange, 18, 2], [T.pine, 19, 4], [T.pineSmall, 18, 6], [T.tree, 13, 1],
  [T.bush, 17, 7], [T.pine, 19, 12], [T.tree, 9, 15], [T.pineSmallOrange, 10, 11], [T.bush, 19, 16],
  [T.pine, 27, 3], [T.tree, 27, 9], [T.pineOrange, 23, 14], [T.pine, 28, 12], [T.bush, 25, 15],
  [T.pineSmall, 23, 6], [T.tree, 5, 2], [T.mushrooms, 8, 8], [T.pineSmall, 16, 11], [T.bush, 13, 15],
  [T.pine, 1, 10], [T.pineSmallOrange, 26, 1],
];

// Things that appear as achievements are earned. `decoration` keys come from the API.
export const DECORATIONS = {
  window_lamp: { glow: [10, 4] },
  desk_lamp: { glow: [14, 5] },
  attic_candle: { glow: [25, 5] },
  flower_beds: { garden: 'flowers' },
  bookshelf: { tiles: [[T.barrel, 17, 5], [T.crate, 17, 6]] },
  big_tree: { tiles: [[T.treeOrange, 9, 10]] },
  treehouse: { tiles: [[T.beehive, 3, 9], [T.beehive, 5, 10]] },
  paint_pots: { tiles: [[T.bucket, 6, 6]] },
  rainbow_mural: { tiles: [[T.flowers, 2, 7], [T.flowers, 6, 7], [T.flowers, 5, 8]] },
  memory_box: { tiles: [[T.crate, 27, 7]] },
  kettle: { tiles: [[T.well, 9, 4]] },
};

const key = (x, y) => `${x},${y}`;

function segmentTiles([[x1, y1], [x2, y2]]) {
  const out = [];
  for (let x = Math.min(x1, x2); x <= Math.max(x1, x2); x++) {
    for (let y = Math.min(y1, y2); y <= Math.max(y1, y2); y++) out.push([x, y]);
  }
  return out;
}

// A cheap, stable hash so the same tiles always get tufts or flowers.
const hash = (x, y) => ((x * 73856093) ^ (y * 19349663)) >>> 0;

/**
 * Build the island for the decorations earned so far.
 * Returns ground tiles, objects drawn on top, and a walkability grid.
 */
export function buildIsland(decorations = []) {
  const earned = new Set(decorations);
  const ground = Array.from({ length: ROWS }, () => Array(COLS).fill('grass'));
  const objects = [];
  const blocked = new Set();

  const coast = new Set(COAST.map(([x, y]) => key(x, y)));
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const edge = x === 0 || y === 0 || x === COLS - 1 || y === ROWS - 1;
      if (edge || coast.has(key(x, y)) || RIVER.includes(x)) ground[y][x] = 'water';
    }
  }
  for (const [x, y] of POND) ground[y][x] = 'water';
  for (const x of RIVER) ground[BRIDGE_ROW][x] = 'bridge';

  const path = new Set();
  for (const segment of PATHS) {
    for (const [x, y] of segmentTiles(segment)) {
      if (ground[y][x] === 'grass') ground[y][x] = 'path';
      path.add(key(x, y));
    }
  }

  // Garden: fence around soil beds, with the gate left open.
  const g = GARDEN;
  for (let y = g.y; y < g.y + g.h; y++) {
    for (let x = g.x; x < g.x + g.w; x++) {
      const onEdge = y === g.y || y === g.y + g.h - 1 || x === g.x || x === g.x + g.w - 1;
      if (x === g.gate[0] && y === g.gate[1]) continue; // the opening
      if (onEdge) {
        let tile = T.post;
        if (y === g.y || y === g.y + g.h - 1) tile = x === g.x ? T.fenceLeft : x === g.x + g.w - 1 ? T.fenceRight : T.fence;
        objects.push({ tile, x, y });
        blocked.add(key(x, y));
      } else {
        ground[y][x] = 'soil';
        const bloom = earned.has('flower_beds');
        if ((x + y) % 2 === 0) objects.push({ tile: bloom ? T.flowers : T.sprout, x, y });
      }
    }
  }
  objects.push({ tile: T.sign, x: 8, y: 12 });
  blocked.add(key(8, 12));

  for (const [tile, x, y] of TREES) {
    objects.push({ tile, x, y });
    blocked.add(key(x, y));
  }

  for (const b of BUILDINGS) {
    b.tiles.forEach((row, dy) =>
      row.forEach((tile, dx) => {
        objects.push({ tile, x: b.x + dx, y: b.y + dy });
        blocked.add(key(b.x + dx, b.y + dy));
      }),
    );
  }

  const glows = [];
  for (const name of earned) {
    const deco = DECORATIONS[name];
    if (!deco) continue;
    if (deco.glow) glows.push(deco.glow);
    for (const [tile, x, y] of deco.tiles ?? []) {
      if (path.has(key(x, y))) continue;
      objects.push({ tile, x, y });
      blocked.add(key(x, y));
    }
  }

  // Grass details, never on paths.
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (ground[y][x] !== 'grass' || blocked.has(key(x, y))) continue;
      const h = hash(x, y) % 17;
      if (h === 0) ground[y][x] = 'flowers';
      else if (h < 3) ground[y][x] = 'tuft';
    }
  }

  const walkable = (x, y) =>
    x >= 0 && y >= 0 && x < COLS && y < ROWS && ground[y][x] !== 'water' && !blocked.has(key(x, y));

  return { ground, objects, glows, walkable };
}

/** Which place (if any) a tile belongs to: the building itself, its door step, or the garden. */
export function placeAt(x, y) {
  for (const b of BUILDINGS) {
    const inside = x >= b.x && x < b.x + b.tiles[0].length && y >= b.y && y < b.y + b.tiles.length;
    if (inside || (x === b.stand[0] && y === b.stand[1])) return { key: b.key, stand: b.stand, to: b.to };
  }
  const g = GARDEN;
  const inGarden = x >= g.x && x < g.x + g.w && y >= g.y && y < g.y + g.h;
  if (inGarden || (x === g.gate[0] && y === g.gate[1]) || (x === 8 && y === 12)) {
    return { key: 'garden', stand: g.gate, to: g.to };
  }
  return null;
}

export const PLACE_STANDS = [
  ...BUILDINGS.map((b) => ({ key: b.key, stand: b.stand, to: b.to })),
  { key: 'garden', stand: GARDEN.gate, to: GARDEN.to },
];

/**
 * A sign over each place, so it's clear what every house holds before walking there.
 * x, y are in tiles: the middle of the place's top edge, where the sign hangs.
 */
export const PLACE_SIGNS = [
  ...BUILDINGS.map((b) => ({ key: b.key, x: b.x + b.tiles[0].length / 2, y: b.y, ...PLACES[b.key] })),
  { key: 'garden', x: GARDEN.x + GARDEN.w / 2, y: GARDEN.y, ...PLACES.garden },
];
