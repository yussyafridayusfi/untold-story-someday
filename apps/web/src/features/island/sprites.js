// Hand-drawn 16×16 pixel sprites for the player and the companions, in the style of the Kenney
// Tiny Town tiles (dark outline, soft flat colours). Each row is 16 characters; '.' is transparent.
// They are drawn to canvases once and used as data URLs, so they scale crisply like the tiles.

const OUTLINE = '#3b2a2a';

const PERSON = {
  k: OUTLINE,
  h: '#6b4430', // hair
  H: '#8a5a3c', // hair highlight
  s: '#f5cfa6', // skin
  S: '#dca77f', // skin shade
  e: '#2b1d1d', // eyes
  r: '#f0a0a0', // blush
  c: 'var(--shirt)', // replaced at draw time with the accent colour
  C: 'var(--shirt-shade)',
  p: '#4d5d8c', // trousers
  b: '#3b2a2a', // shoes
  g: '#c8955a', // bag strap
};

// Facing the viewer. Two frames: legs apart / together.
const PERSON_DOWN = [
  '................',
  '.....kkkkkk.....',
  '....khhhhhhk....',
  '...khhhHHhhhk...',
  '...khhhhhhhhk...',
  '...khssssssshk..',
  '...kssesssessk..',
  '...ksrssssssrk..',
  '....kSssssssk...',
  '....kcgccccck...',
  '...kccgccccCck..',
  '...ksccgcccCsk..',
  '....kcccgccck...',
  '....kppkkppk....',
  '....kbbk.kbbk...',
  '................',
];
const PERSON_DOWN_2 = [...PERSON_DOWN.slice(0, 13), '....kppkppk.....', '.....kbbkbbk....', '................'];

const PERSON_UP = [
  '................',
  '.....kkkkkk.....',
  '....khhhhhhk....',
  '...khhhHHhhhk...',
  '...khhhhhhhhk...',
  '...khhhhhhhhk...',
  '...khhhhhhhhk...',
  '...kShhhhhhSk...',
  '....khhhhhhk....',
  '....kcccccck....',
  '...kccccccccCk..',
  '...ksccccccCsk..',
  '....kcccccck....',
  '....kppkkppk....',
  '....kbbk.kbbk...',
  '................',
];
const PERSON_UP_2 = [...PERSON_UP.slice(0, 13), '....kppkppk.....', '.....kbbkbbk....', '................'];

// Facing left; facing right is the same sprite mirrored.
const PERSON_SIDE = [
  '................',
  '.....kkkkkk.....',
  '....khhhhhhk....',
  '...khhHHhhhhk...',
  '...khhhhhhhhk...',
  '...ksssshhhhk...',
  '...kesssshhhk...',
  '...krssssshhk...',
  '....kSsssshk....',
  '.....kccgcck....',
  '....kccccgcck...',
  '....kscccgcck...',
  '.....kccccck....',
  '.....kppppk.....',
  '....kbbk.kbbk...',
  '................',
];
const PERSON_SIDE_2 = [...PERSON_SIDE.slice(0, 13), '.....kpppk......', '.....kbbbk......', '................'];

const CAT = {
  k: OUTLINE,
  o: '#f2a55a', // orange fur
  O: '#d9823c',
  w: '#fff3e0', // cream
  e: '#2b1d1d',
  r: '#f29a9a',
  n: '#5aa05a', // green bandana
  N: '#3f7f45',
  l: '#7cc46a', // leaf sprout
};
const CAT_IDLE = [
  '.......l........',
  '......lll.......',
  '.......k........',
  '..kk...k...kk...',
  '..kok.kkk.kok...',
  '..koOkooookOok..',
  '..koooooooooook.',
  '..kowwwwwwwwok..',
  '..kwewwwwwwewk..',
  '..kwrwwkwwwrwk..',
  '...kwwwwwwwwk...',
  '...knnnNnnnnk...',
  '..koonNNnoooook.',
  '..kooooooooookk.',
  '..kwwk.kk.kwwk..',
  '...kk......kk...',
];

const FOX = {
  k: OUTLINE,
  o: '#e9773a',
  O: '#c25a26',
  w: '#fff3e6',
  e: '#2b1d1d',
  r: '#f29a9a',
  d: '#5a3a2a', // dark paws, ear tips
  t: '#fff3e6',
};
const FOX_IDLE = [
  '................',
  '..kk.......kk...',
  '..kdk.....kdk...',
  '..kodk...kdok...',
  '..koOkkkkkOok...',
  '..kooooooooook..',
  '..kowwooowwook..',
  '..kwewwwwwwewk..',
  '...kwwrkkrwwk...',
  '....kwwwwwwk....',
  '...kooowwoook...',
  '..kooooooooookk.',
  '..koooooooookotk',
  '..kooooooooookk.',
  '..kddk.kk.kddk..',
  '...kk......kk...',
];

const SPIRIT = {
  k: OUTLINE,
  m: '#e8f6ef', // misty body
  M: '#bfe3d2',
  e: '#2b1d1d',
  r: '#f2a8b8',
  l: '#7cc46a',
  L: '#4f9a4a',
};
const SPIRIT_IDLE = [
  '.......lL.......',
  '......lllL......',
  '.......kk.......',
  '.....kkmmkk.....',
  '....kmmmmmmk....',
  '...kmmmmmmmmk...',
  '...kmmmmmmmmk...',
  '..kmmemmmmemmk..',
  '..kmmrmmmmrmmk..',
  '..kmmmmkkmmmmk..',
  '..kmmmmmmmmmMk..',
  '..kmmmmmmmmMMk..',
  '..kmmmmmmmMMMk..',
  '..kmMkmmMkmMMk..',
  '...kk.kkk.kkk...',
  '................',
];

export const SPRITES = {
  personDown: [PERSON_DOWN, PERSON_DOWN_2].map((rows) => ({ rows, palette: PERSON })),
  personUp: [PERSON_UP, PERSON_UP_2].map((rows) => ({ rows, palette: PERSON })),
  personSide: [PERSON_SIDE, PERSON_SIDE_2].map((rows) => ({ rows, palette: PERSON })),
  cat: [{ rows: CAT_IDLE, palette: CAT }],
  fox: [{ rows: FOX_IDLE, palette: FOX }],
  spirit: [{ rows: SPIRIT_IDLE, palette: SPIRIT }],
};

/** The shirt follows the person's accent colour. */
export const SHIRT_COLOURS = {
  sage: ['#6fb58f', '#4f8f6e'],
  lavender: ['#9f8fdc', '#7a6bb8'],
  peach: ['#f0a07a', '#cf7c58'],
  sky: ['#6fa8dc', '#4f86b8'],
  rose: ['#e58fa8', '#c06a85'],
};

const cache = new Map();

/** Draw a sprite to a data URL (once per sprite, frame and accent). Mirrored for facing right. */
export function spriteUrl(name, frame = 0, { accent = 'sage', mirror = false } = {}) {
  const key = `${name}:${frame}:${accent}:${mirror}`;
  if (cache.has(key)) return cache.get(key);
  const frames = SPRITES[name];
  const { rows, palette } = frames[frame % frames.length];
  const [shirt, shirtShade] = SHIRT_COLOURS[accent] ?? SHIRT_COLOURS.sage;
  const colours = { ...palette };
  for (const [ch, value] of Object.entries(colours)) {
    if (value === 'var(--shirt)') colours[ch] = shirt;
    if (value === 'var(--shirt-shade)') colours[ch] = shirtShade;
  }

  const canvas = document.createElement('canvas');
  canvas.width = 16;
  canvas.height = 16;
  const ctx = canvas.getContext('2d');
  rows.forEach((row, y) => {
    [...row].forEach((ch, x) => {
      const colour = colours[ch];
      if (!colour) return;
      ctx.fillStyle = colour;
      ctx.fillRect(mirror ? 15 - x : x, y, 1, 1);
    });
  });
  const url = canvas.toDataURL();
  cache.set(key, url);
  return url;
}
