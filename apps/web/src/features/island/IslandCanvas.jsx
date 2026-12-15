import { useEffect, useRef } from 'react';
import { COLS, MOUNTAIN_ROWS, ROWS, SHEET, SHEET_COLS, T, TILE } from './islandMap.js';

let sheetPromise;
function loadSheet() {
  sheetPromise ??= new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = SHEET;
  });
  return sheetPromise;
}

// Water for each look (Settings): the garden's sea blue, the forest's deep teal.
const WATERS = {
  garden: { water: '#5fa8d8', light: '#8cc8ec', foam: '#d8f0fb' },
  forest: { water: '#3f8c8a', light: '#6fb3ab', foam: '#cfe9e2' },
};
// Laid over the forest's grass and paths so the ground reads as a shaded forest floor.
const FOREST_SHADE = 'rgb(20 60 30 / 0.22)';
// Under the dense woods around a forest island, between the trees.
const WOODS_FLOOR = '#2d4b2c';

// The forest's own copy of the tile sheet, recoloured once. Each entry: a block of tiles (column,
// row, width, height, in tiles) and the colours to swap inside it.
// - The roofs (tiles 48-55 and 60-67): slate becomes moss, red tiles become thatch.
// - The pines and the woods (columns 4 and 6-8 of rows 0-2): the pack fills them with the grass's
//   own green, so in the forest they get deeper greens and stand out from the ground.
const PINE_GREENS = { '84c669': [52, 112, 58], '479f4a': [33, 80, 44] };
const FOREST_RECOLOUR = [
  [
    [0, 4, 8, 2],
    {
      '5a6988': [63, 107, 58],
      '8b9bb4': [95, 143, 69],
      'c0cbdc': [143, 191, 95],
      'c34b35': [138, 104, 56],
      'f28462': [176, 139, 79],
      'fcbc8f': [216, 184, 120],
    },
  ],
  [[4, 0, 1, 3], PINE_GREENS],
  [[6, 0, 3, 3], PINE_GREENS],
];

let forestSheet;
function forestSheetOf(sheet) {
  if (forestSheet) return forestSheet;
  const canvas = document.createElement('canvas');
  canvas.width = sheet.width;
  canvas.height = sheet.height;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(sheet, 0, 0);
  for (const [[col, row, w, h], swaps] of FOREST_RECOLOUR) {
    const area = ctx.getImageData(col * TILE, row * TILE, w * TILE, h * TILE);
    const px = area.data;
    for (let i = 0; i < px.length; i += 4) {
      const hex = [px[i], px[i + 1], px[i + 2]].map((v) => v.toString(16).padStart(2, '0')).join('');
      const to = swaps[hex];
      if (to) [px[i], px[i + 1], px[i + 2]] = to;
    }
    ctx.putImageData(area, col * TILE, row * TILE);
  }
  forestSheet = canvas;
  return canvas;
}

// A mountain range along the north of a forest island, drawn a pixel column at a time: grey rock,
// lit on the left of each peak and shaded on the right, snow on the tallest, pines at the foot.
const PEAKS = [
  [8, 30], [40, 22], [70, 31], [104, 25], [134, 32], [166, 24], [198, 29], [228, 21], [258, 31], [292, 26],
  [322, 30], [352, 23], [430, 30], [462, 24], [496, 32], [528, 25],
];
const ROCK = { lit: '#9a9d92', shade: '#6f736b', snow: '#f1f4ec', outline: '#3b2a2a', sky: '#d7e8df', foot: '#2f5a30' };

function drawMountains(ctx, ground) {
  const band = MOUNTAIN_ROWS * TILE;
  for (let px = 0; px < COLS * TILE; px++) {
    if (ground[0][Math.floor(px / TILE)] !== 'mountain') continue;
    let height = 0;
    let peak = PEAKS[0];
    for (const p of PEAKS) {
      const h = p[1] - Math.abs(px - p[0]) * 0.75;
      if (h > height) {
        height = h;
        peak = p;
      }
    }
    const top = band - Math.max(6, Math.round(height));
    ctx.fillStyle = ROCK.sky;
    ctx.fillRect(px, 0, 1, top);
    ctx.fillStyle = px <= peak[0] ? ROCK.lit : ROCK.shade;
    ctx.fillRect(px, top, 1, band - top);
    if (peak[1] >= 28 && top < band - peak[1] + 7) {
      ctx.fillStyle = ROCK.snow;
      ctx.fillRect(px, top, 1, band - peak[1] + 7 - top);
    }
    ctx.fillStyle = ROCK.outline;
    ctx.fillRect(px, top, 1, 1);
    // A ragged line of dark pines along the foot.
    const foot = 5 + ((px * 7) % 5 === 0 ? 2 : 0) + (Math.floor(px / 3) % 2);
    ctx.fillStyle = ROCK.foot;
    ctx.fillRect(px, band - foot, 1, foot);
  }
}

// Where the river leaves the mountains it falls: water with pale streaks running down.
function drawWaterfall(ctx, x, y, colours) {
  const px = x * TILE;
  const py = y * TILE;
  ctx.fillStyle = colours.water;
  ctx.fillRect(px, py, TILE, TILE);
  ctx.fillStyle = colours.foam;
  for (let i = 1; i < TILE; i += 4) ctx.fillRect(px + i + (y % 2), py, 1, TILE);
}

function drawTile(ctx, sheet, tile, x, y) {
  const sx = (tile % SHEET_COLS) * TILE;
  const sy = Math.floor(tile / SHEET_COLS) * TILE;
  ctx.drawImage(sheet, sx, sy, TILE, TILE, x * TILE, y * TILE, TILE, TILE);
}

// The tile pack has no water, so it's painted here: a flat blue with a few ripples, and a strip of
// foam wherever it meets land.
function drawWater(ctx, ground, x, y, colours) {
  const px = x * TILE;
  const py = y * TILE;
  ctx.fillStyle = colours.water;
  ctx.fillRect(px, py, TILE, TILE);
  ctx.fillStyle = colours.light;
  const seed = (x * 7 + y * 13) % 4;
  ctx.fillRect(px + 3 + seed, py + 4, 4, 1);
  ctx.fillRect(px + 9 - seed, py + 11, 3, 1);
  const land = (nx, ny) => {
    const kind = ground[ny]?.[nx];
    return kind !== undefined && kind !== 'water' && kind !== 'bridge' && kind !== 'mountain';
  };
  ctx.fillStyle = colours.foam;
  if (land(x, y - 1)) ctx.fillRect(px, py, TILE, 2);
  if (land(x, y + 1)) ctx.fillRect(px, py + TILE - 2, TILE, 2);
  if (land(x - 1, y)) ctx.fillRect(px, py, 2, TILE);
  if (land(x + 1, y)) ctx.fillRect(px + TILE - 2, py, 2, TILE);
}

// Dirt paths: plain dirt, then the grass edge from the pack's 9-slice path tiles copied onto every side
// that doesn't continue as path, with the rounded corner pieces where two such sides meet.
const EDGE = 4;
const PATH = { tl: 12, t: 13, tr: 14, l: 24, c: 25, r: 26, bl: 36, b: 37, br: 38 };

function drawPart(ctx, sheet, tile, sx, sy, w, h, x, y) {
  const ox = (tile % SHEET_COLS) * TILE;
  const oy = Math.floor(tile / SHEET_COLS) * TILE;
  ctx.drawImage(sheet, ox + sx, oy + sy, w, h, x * TILE + sx, y * TILE + sy, w, h);
}

function drawPath(ctx, sheet, ground, x, y) {
  const isPath = (nx, ny) => {
    const k = ground[ny]?.[nx];
    return k === 'path' || k === 'bridge';
  };
  const up = !isPath(x, y - 1);
  const down = !isPath(x, y + 1);
  const left = !isPath(x - 1, y);
  const right = !isPath(x + 1, y);
  const far = TILE - EDGE;
  drawTile(ctx, sheet, PATH.c, x, y);
  if (up) drawPart(ctx, sheet, PATH.t, 0, 0, TILE, EDGE, x, y);
  if (down) drawPart(ctx, sheet, PATH.b, 0, far, TILE, EDGE, x, y);
  if (left) drawPart(ctx, sheet, PATH.l, 0, 0, EDGE, TILE, x, y);
  if (right) drawPart(ctx, sheet, PATH.r, far, 0, EDGE, TILE, x, y);
  if (up && left) drawPart(ctx, sheet, PATH.tl, 0, 0, EDGE, EDGE, x, y);
  if (up && right) drawPart(ctx, sheet, PATH.tr, far, 0, EDGE, EDGE, x, y);
  if (down && left) drawPart(ctx, sheet, PATH.bl, 0, far, EDGE, EDGE, x, y);
  if (down && right) drawPart(ctx, sheet, PATH.br, far, far, EDGE, EDGE, x, y);
}

function drawBridge(ctx, x, y, colours) {
  const px = x * TILE;
  const py = y * TILE;
  ctx.fillStyle = colours.water;
  ctx.fillRect(px, py, TILE, TILE);
  ctx.fillStyle = '#c98a4b';
  ctx.fillRect(px, py + 2, TILE, 12);
  ctx.fillStyle = '#9c6332';
  for (let i = 0; i < TILE; i += 4) ctx.fillRect(px + i, py + 2, 1, 12);
  ctx.fillStyle = '#3b2a2a';
  ctx.fillRect(px, py + 1, TILE, 2);
  ctx.fillRect(px, py + 13, TILE, 2);
}

/** The island's ground and everything fixed on it, drawn once per change at 1px per pixel. */
export function IslandCanvas({ island }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    loadSheet().then((pack) => {
      const canvas = canvasRef.current;
      if (cancelled || !canvas) return;
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      const { ground, objects } = island;
      const forest = island.theme === 'forest';
      const sheet = forest ? forestSheetOf(pack) : pack;
      const colours = WATERS[forest ? 'forest' : 'garden'];
      for (let y = 0; y < ROWS; y++) {
        for (let x = 0; x < COLS; x++) {
          const kind = ground[y][x];
          if (kind === 'mountain') continue; // drawn as one range below
          if (kind === 'water' && forest && y < MOUNTAIN_ROWS) drawWaterfall(ctx, x, y, colours);
          else if (kind === 'water') drawWater(ctx, ground, x, y, colours);
          else if (kind === 'bridge') drawBridge(ctx, x, y, colours);
          else if (kind === 'woods') {
            ctx.fillStyle = WOODS_FLOOR;
            ctx.fillRect(x * TILE, y * TILE, TILE, TILE);
            drawTile(ctx, sheet, T.woods, x, y);
          } else {
            drawTile(ctx, sheet, T.grass, x, y);
            if (kind === 'tuft') drawTile(ctx, sheet, T.tuft, x, y);
            if (kind === 'flowers') drawTile(ctx, sheet, T.flowers, x, y);
            if (kind === 'path') drawPath(ctx, sheet, ground, x, y);
            if (forest && kind !== 'soil') {
              ctx.fillStyle = FOREST_SHADE;
              ctx.fillRect(x * TILE, y * TILE, TILE, TILE);
            }
            if (kind === 'mushrooms') drawTile(ctx, sheet, T.mushrooms, x, y);
            if (kind === 'soil') drawTile(ctx, sheet, T.soil, x, y);
          }
        }
      }
      if (forest) drawMountains(ctx, ground);
      for (const { tile, x, y } of objects) drawTile(ctx, sheet, tile, x, y);
    });
    return () => {
      cancelled = true;
    };
  }, [island]);

  return <canvas ref={canvasRef} className="island__canvas" width={COLS * TILE} height={ROWS * TILE} aria-hidden="true" />;
}
