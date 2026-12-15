// The island the person walks around. Tiles are from Kenney's Tiny Town sheet (CC0), indexed
// left-to-right, top-to-bottom in public/assets/pixel/tiny-town.png (12 columns of 16×16 tiles).
// Water and bridges aren't in that pack, so they're drawn in code (see IslandCanvas.jsx).

export const TILE = 16;
export const COLS = 34;
export const ROWS = 20;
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
  log: 106,
  woods: 19, // the middle of a tree cluster: repeated, it makes a dense wood
  bucket: 131,
  crate: 130,
};

// Each building: its tiles (rows, top to bottom), where it stands, and the tile in front of its door.
// Reaching `stand` plays the companion's line for the place and offers to go in.
// Every house keeps a free tile on each side and two clear rows above it for its sign
// (islandMap.test.js checks this), so no house or sign sits on another.
export const BUILDINGS = [
  {
    key: 'paint',
    x: 2,
    y: 3,
    tiles: [
      [52, 53, 54],
      [64, 67, 66],
      [72, 86, 75],
    ],
    stand: [3, 6],
    to: '/moods',
  },
  {
    key: 'home',
    x: 8,
    y: 3,
    tiles: [
      [48, 49, 50],
      [60, 63, 62],
      [84, 86, 75],
    ],
    stand: [9, 6],
    to: null, // home is the island itself: talk with the companion here
  },
  {
    key: 'study',
    x: 13,
    y: 3,
    tiles: [
      [52, 53, 54],
      [64, 67, 66],
      [88, 90, 79],
    ],
    stand: [14, 6],
    to: '/journal',
  },
  {
    key: 'post',
    x: 18,
    y: 3,
    tiles: [
      [52, 53, 54],
      [64, 67, 66],
      [84, 86, 75],
    ],
    stand: [19, 6],
    to: '/messages',
  },
  {
    key: 'jar',
    x: 17,
    y: 12,
    tiles: [
      [48, 49, 50],
      [60, 63, 62],
      [72, 86, 75],
    ],
    stand: [18, 15],
    to: '/jar',
  },
  {
    key: 'attic',
    x: 27,
    y: 3,
    tiles: [
      [48, 49, 50],
      [60, 63, 62],
      [76, 55, 79],
      [88, 90, 79],
    ],
    stand: [28, 7],
    to: '/letters',
  },
  {
    key: 'phone',
    x: 27,
    y: 13,
    tiles: [
      [48, 49, 50],
      [60, 63, 62],
      [88, 90, 79],
    ],
    stand: [28, 16],
    to: '/calls',
  },
];

// The fenced garden (the calendar). Its gate is an opening in the east fence, with a sign beside it.
export const GARDEN = { x: 2, y: 12, w: 6, h: 5, gate: [7, 14], sign: [8, 13], to: '/calendar' };

export const PLACES = {
  home: { label: 'Home', page: 'Today' },
  study: { label: 'The study', page: 'Memory collection' },
  paint: { label: 'The paint shed', page: 'My emotions' },
  attic: { label: 'The tower', page: 'Time capsule' },
  garden: { label: 'The garden', page: 'Memory garden' },
  phone: { label: 'The phone booth', page: 'Voicemails you may need' },
  post: { label: 'The post office', page: 'Messages you may read' },
  jar: { label: 'The jar house', page: 'Notes you may pick' },
};

export const START = [14, 9];

const RIVER = [24, 25];
const BRIDGE_ROW = 11;
const POND = [
  [11, 15], [12, 15], [13, 15],
  [10, 16], [11, 16], [12, 16], [13, 16], [14, 16],
  [11, 17], [12, 17], [13, 17],
];

// Little bites out of the coastline so the island isn't a rectangle.
const COAST = [
  [1, 1], [2, 1], [1, 2], [31, 1], [32, 1], [32, 2], [1, 17], [1, 18], [2, 18], [32, 17], [31, 18], [32, 18],
  [9, 1], [10, 1], [15, 18], [16, 18], [22, 18], [26, 1], [27, 1], [3, 18], [28, 18],
];

// Stepping-stone paths, as straight segments between tiles.
const PATHS = [
  [[3, 8], [23, 8]], // the lane
  [[3, 6], [3, 8]], // paint shed
  [[9, 6], [9, 8]], // home
  [[14, 6], [14, 8]], // study
  [[19, 6], [19, 8]], // post office
  [[12, 8], [12, 14]],
  [[8, 14], [12, 14]], // to the garden gate
  [[21, 8], [21, 15]],
  [[18, 15], [21, 15]], // jar house
  [[23, 8], [23, 11]],
  [[26, 11], [30, 11]], // over the bridge
  [[28, 7], [28, 11]], // tower
  [[30, 11], [30, 16]],
  [[28, 16], [30, 16]], // phone booth
];

const TREES = [
  [T.pine, 6, 1], [T.tree, 6, 3], [T.pineSmall, 10, 13], [T.treeOrange, 17, 17], [T.pine, 22, 4], [T.bush, 21, 6],
  [T.pine, 1, 9], [T.pineSmallOrange, 6, 9], [T.mushrooms, 9, 11], [T.pine, 22, 13], [T.pineSmall, 15, 13],
  [T.tree, 9, 17], [T.bush, 19, 17], [T.pineOrange, 15, 11], [T.tree, 1, 14], [T.bush, 22, 2],
  [T.pine, 31, 3], [T.tree, 31, 8], [T.pineSmall, 26, 9], [T.pine, 31, 14], [T.pineOrange, 26, 16],
  [T.bush, 29, 18], [T.pineSmallOrange, 32, 5], [T.bush, 5, 17],
];

// The Forest look (Settings) turns the island into a village in a forest valley:
// - the sea becomes a dense wood, and a mountain range rises along the north, where the river starts;
// - round trees and bushes become pines, and more pines and a few logs fill open grass;
// - stone walls become wooden ones (IslandCanvas.jsx also gives the roofs moss and thatch).
// The extra spots keep clear of paths, doors, signs, the mailbox and the ring around every house
// (islandMap.test.js checks the island for both looks).
export const MOUNTAIN_ROWS = 2;
const FOREST_SWAP = {
  [T.tree]: T.pine,
  [T.treeOrange]: T.pine,
  [T.pineOrange]: T.pine,
  [T.bush]: T.pineSmall,
  [T.pineSmallOrange]: T.pineSmall,
  // Stone walls, doors and windows to their wooden twins.
  76: 72, 77: 73, 78: 74, 79: 75, 88: 84, 89: 85, 90: 86, 91: 87,
};
const FOREST_EXTRA = [
  [T.log, 23, 6], [T.log, 15, 15], [T.log, 31, 17],
  [T.pine, 32, 3], [T.pineSmall, 31, 4], [T.pine, 32, 4], [T.pine, 32, 9], [T.pineSmall, 31, 9], [T.pine, 32, 12],
  [T.pineSmall, 32, 15], [T.pineSmall, 23, 2], [T.pine, 23, 4], [T.pineSmall, 22, 5], [T.pine, 1, 7],
  [T.pineSmall, 2, 9], [T.pine, 5, 18], [T.pineSmall, 7, 18], [T.pine, 9, 18], [T.pine, 13, 18], [T.pineSmall, 18, 17],
  [T.pine, 20, 18], [T.pineSmall, 22, 17], [T.pine, 14, 12], [T.pineSmall, 13, 11], [T.pineSmall, 9, 16], [T.pine, 30, 18],
];

// The little mailbox in front of the tower: it shows how many letters have arrived.
export const MAILBOX = [30, 7];

// Things that appear as achievements are earned. `decoration` keys come from the API.
// Glows and tiles are placed relative to a building (`at`, then dx, dy from its top-left tile), so
// moving a house moves its lamp too. Tiles without `at` are absolute.
export const DECORATIONS = {
  window_lamp: { glow: { at: 'home', dx: 0, dy: 2 } },
  desk_lamp: { glow: { at: 'study', dx: 0, dy: 2 } },
  attic_candle: { glow: { at: 'attic', dx: 1, dy: 2 } },
  flower_beds: { garden: 'flowers' },
  bookshelf: { tiles: [{ tile: T.barrel, at: 'study', dx: 3, dy: 2 }, { tile: T.crate, at: 'study', dx: 3, dy: 3 }] },
  big_tree: { tiles: [{ tile: T.treeOrange, x: 10, y: 10 }] },
  treehouse: { tiles: [{ tile: T.beehive, at: 'paint', dx: 0, dy: 5 }, { tile: T.beehive, at: 'paint', dx: 2, dy: 6 }] },
  paint_pots: { tiles: [{ tile: T.bucket, at: 'paint', dx: 3, dy: 2 }] },
  rainbow_mural: {
    tiles: [
      { tile: T.flowers, at: 'paint', dx: -1, dy: 3 },
      { tile: T.flowers, at: 'paint', dx: 3, dy: 3 },
      { tile: T.flowers, at: 'paint', dx: 2, dy: 4 },
    ],
  },
  memory_box: { tiles: [{ tile: T.crate, at: 'attic', dx: -1, dy: 4 }] },
  kettle: { tiles: [{ tile: T.well, at: 'home', dx: -1, dy: 2 }] },
};

// Where a decoration piece sits, in tiles.
export function decorationTile(piece) {
  if (!piece.at) return [piece.x, piece.y];
  const b = BUILDINGS.find((building) => building.key === piece.at);
  return [b.x + piece.dx, b.y + piece.dy];
}

// While a letter waits to be opened, the tower's window glows.
export const LETTER_GLOW = { at: 'attic', dx: 1, dy: 2 };

const key = (x, y) => `${x},${y}`;
const UNWALKABLE = new Set(['water', 'woods', 'mountain']);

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
 * Build the island for the decorations earned so far, in the chosen look ('garden' or 'forest').
 * Returns ground tiles, objects drawn on top, and a walkability grid.
 */
export function buildIsland(decorations = [], { lettersWaiting = false, theme = 'garden' } = {}) {
  const earned = new Set(decorations);
  const forest = theme === 'forest';
  const look = (tile) => (forest ? (FOREST_SWAP[tile] ?? tile) : tile);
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
  if (forest) {
    // The sea becomes woods; the north edge becomes mountains, except where the river comes down.
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        if (ground[y][x] !== 'water' || RIVER.includes(x)) continue;
        ground[y][x] = y < MOUNTAIN_ROWS ? 'mountain' : 'woods';
      }
    }
    for (let x = 0; x < COLS; x++) {
      for (let y = 0; y < MOUNTAIN_ROWS; y++) if (!RIVER.includes(x)) ground[y][x] = 'mountain';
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
  objects.push({ tile: T.sign, x: g.sign[0], y: g.sign[1] });
  blocked.add(key(...g.sign));

  for (const [tile, x, y] of forest ? [...TREES, ...FOREST_EXTRA] : TREES) {
    if (ground[y][x] === 'mountain') continue;
    objects.push({ tile: look(tile), x, y });
    blocked.add(key(x, y));
  }

  for (const b of BUILDINGS) {
    b.tiles.forEach((row, dy) =>
      row.forEach((tile, dx) => {
        objects.push({ tile: look(tile), x: b.x + dx, y: b.y + dy });
        blocked.add(key(b.x + dx, b.y + dy));
      }),
    );
  }

  const glows = [];
  const addGlow = (spot) => {
    const [x, y] = decorationTile(spot);
    if (!glows.some(([gx, gy]) => gx === x && gy === y)) glows.push([x, y]);
  };
  if (lettersWaiting) addGlow(LETTER_GLOW);
  for (const name of earned) {
    const deco = DECORATIONS[name];
    if (!deco) continue;
    if (deco.glow) addGlow(deco.glow);
    for (const piece of deco.tiles ?? []) {
      const { tile } = piece;
      const [x, y] = decorationTile(piece);
      if (path.has(key(x, y))) continue;
      objects.push({ tile: look(tile), x, y });
      blocked.add(key(x, y));
    }
  }

  // Grass details, never on paths. The forest floor is thicker, with mushrooms instead of flowers.
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (ground[y][x] !== 'grass' || blocked.has(key(x, y))) continue;
      const h = hash(x, y) % 17;
      if (h === 0) ground[y][x] = forest ? (hash(y, x) % 3 === 0 ? 'mushrooms' : 'tuft') : 'flowers';
      else if (h < (forest ? 5 : 3)) ground[y][x] = 'tuft';
    }
  }

  const walkable = (x, y) =>
    x >= 0 && y >= 0 && x < COLS && y < ROWS && !UNWALKABLE.has(ground[y][x]) && !blocked.has(key(x, y));

  return { theme: forest ? 'forest' : 'garden', ground, objects, glows, walkable };
}

/** Which place (if any) a tile belongs to: the building itself, its door step, or the garden. */
export function placeAt(x, y) {
  for (const b of BUILDINGS) {
    const inside = x >= b.x && x < b.x + b.tiles[0].length && y >= b.y && y < b.y + b.tiles.length;
    if (inside || (x === b.stand[0] && y === b.stand[1])) return { key: b.key, stand: b.stand, to: b.to };
  }
  const g = GARDEN;
  const inGarden = x >= g.x && x < g.x + g.w && y >= g.y && y < g.y + g.h;
  if (inGarden || (x === g.gate[0] && y === g.gate[1]) || (x === g.sign[0] && y === g.sign[1])) {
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
