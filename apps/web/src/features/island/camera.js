// How big the island is drawn and which part of it is in view. Pure functions, so they can be tested
// without a browser. Distances are in CSS pixels inside the island frame; `t` is the map's offset
// (the translate applied to it), so a point on the map at m sits at m + t in the frame.
import { COLS, ROWS, TILE } from './islandMap.js';

export const MAP_W = COLS * TILE;
export const MAP_H = ROWS * TILE;
// Phones open at this scale so the people stay big enough to tap; pinch out to see the rest.
export const MIN_SCALE = 1.25;
export const MAX_SCALE = 4;
// Room kept under the island for the companion's dialogue box on wide screens.
export const DIALOGUE_ROOM = 170;
const MIN_FRAME = 440;

export const clamp = (value, min, max) => Math.max(min, Math.min(value, max));

/**
 * Wide frames (600px and up) grow tall enough to show the whole island between the HUD and the
 * dialogue, up to the height of the window: whole-number scales from 2× keep every pixel square.
 * Narrow frames keep their CSS height, open at MIN_SCALE and can zoom out to the island's width.
 */
export function frameLayout({ width, screenHeight, hudRoom, dialogueRoom }) {
  const widthFit = width / MAP_W || 2;
  if (widthFit < MIN_SCALE) {
    return { wide: false, frameHeight: undefined, minScale: widthFit, defaultScale: MIN_SCALE, bottomRoom: dialogueRoom };
  }
  const roomForMap = Math.max(MIN_FRAME, screenHeight - 32) - hudRoom - DIALOGUE_ROOM;
  const raw = Math.min(widthFit, roomForMap / MAP_H);
  const fit = raw >= 2 ? Math.min(MAX_SCALE, Math.floor(raw)) : Math.max(MIN_SCALE, raw);
  return {
    wide: true,
    frameHeight: Math.max(MIN_FRAME, Math.ceil(hudRoom + MAP_H * fit + DIALOGUE_ROOM)),
    minScale: fit,
    defaultScale: fit,
    bottomRoom: DIALOGUE_ROOM,
  };
}

/** Keeps one axis of the map in view: centred when it fits between start and end, else no gaps. */
export function boundAxis(t, size, start, end) {
  const space = end - start;
  if (size <= space) return start + (space - size) / 2;
  return clamp(t, end - size, start);
}

/** The offset that keeps the map point under `point` in place when the scale goes from `from` to `to`. */
export function zoomAround(point, t, from, to) {
  return point - (point - t) * (to / from);
}
