import { useEffect, useRef } from 'react';
import { COLS, ROWS, SHEET, SHEET_COLS, T, TILE } from './islandMap.js';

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

const WATER = '#5fa8d8';
const WATER_LIGHT = '#8cc8ec';
const FOAM = '#d8f0fb';

function drawTile(ctx, sheet, tile, x, y) {
  const sx = (tile % SHEET_COLS) * TILE;
  const sy = Math.floor(tile / SHEET_COLS) * TILE;
  ctx.drawImage(sheet, sx, sy, TILE, TILE, x * TILE, y * TILE, TILE, TILE);
}

// The tile pack has no water, so it's painted here: a flat blue with a few ripples, and a strip of
// foam wherever it meets land.
function drawWater(ctx, ground, x, y) {
  const px = x * TILE;
  const py = y * TILE;
  ctx.fillStyle = WATER;
  ctx.fillRect(px, py, TILE, TILE);
  ctx.fillStyle = WATER_LIGHT;
  const seed = (x * 7 + y * 13) % 4;
  ctx.fillRect(px + 3 + seed, py + 4, 4, 1);
  ctx.fillRect(px + 9 - seed, py + 11, 3, 1);
  const land = (nx, ny) => ground[ny]?.[nx] !== undefined && ground[ny][nx] !== 'water' && ground[ny][nx] !== 'bridge';
  ctx.fillStyle = FOAM;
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

function drawBridge(ctx, x, y) {
  const px = x * TILE;
  const py = y * TILE;
  ctx.fillStyle = WATER;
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
    loadSheet().then((sheet) => {
      const canvas = canvasRef.current;
      if (cancelled || !canvas) return;
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      const { ground, objects } = island;
      for (let y = 0; y < ROWS; y++) {
        for (let x = 0; x < COLS; x++) {
          const kind = ground[y][x];
          if (kind === 'water') drawWater(ctx, ground, x, y);
          else if (kind === 'bridge') drawBridge(ctx, x, y);
          else {
            drawTile(ctx, sheet, T.grass, x, y);
            if (kind === 'tuft') drawTile(ctx, sheet, T.tuft, x, y);
            if (kind === 'flowers') drawTile(ctx, sheet, T.flowers, x, y);
            if (kind === 'path') drawPath(ctx, sheet, ground, x, y);
            if (kind === 'soil') drawTile(ctx, sheet, T.soil, x, y);
          }
        }
      }
      for (const { tile, x, y } of objects) drawTile(ctx, sheet, tile, x, y);
    });
    return () => {
      cancelled = true;
    };
  }, [island]);

  return <canvas ref={canvasRef} className="island__canvas" width={COLS * TILE} height={ROWS * TILE} aria-hidden="true" />;
}
