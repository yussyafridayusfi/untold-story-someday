import { describe, expect, it } from 'vitest';
import { DIALOGUE_ROOM, MAP_H, MAP_W, MIN_SCALE, boundAxis, frameLayout, zoomAround } from './camera.js';

describe('the island camera', () => {
  it('fits the whole island between the HUD and the dialogue on a wide screen', () => {
    const hudRoom = 120;
    const layout = frameLayout({ width: 1200, screenHeight: 1000, hudRoom, dialogueRoom: 200 });
    expect(layout.wide).toBe(true);
    // (1000 - 32 - 120 - 170) / MAP_H ≈ 2.1, width allows 2.2: whole-number 2×.
    expect(layout.defaultScale).toBe(2);
    expect(layout.frameHeight).toBe(hudRoom + MAP_H * 2 + DIALOGUE_ROOM);
    expect(MAP_W * layout.defaultScale).toBeLessThanOrEqual(1200);
  });

  it('never goes below the tap-friendly scale on a short laptop screen', () => {
    const layout = frameLayout({ width: 1300, screenHeight: 600, hudRoom: 120, dialogueRoom: 200 });
    expect(layout.defaultScale).toBe(MIN_SCALE);
    expect(layout.minScale).toBe(MIN_SCALE);
  });

  it('opens close-up on a phone and can zoom out to the whole width', () => {
    const layout = frameLayout({ width: 360, screenHeight: 780, hudRoom: 150, dialogueRoom: 240 });
    expect(layout.wide).toBe(false);
    expect(layout.frameHeight).toBeUndefined();
    expect(layout.defaultScale).toBe(MIN_SCALE);
    expect(layout.minScale).toBeCloseTo(360 / MAP_W);
    expect(layout.bottomRoom).toBe(240);
  });

  it('centres an axis that fits and keeps an axis that does not from showing a gap', () => {
    expect(boundAxis(-50, 200, 100, 500)).toBe(200);
    expect(boundAxis(300, 800, 100, 500)).toBe(100);
    expect(boundAxis(-900, 800, 100, 500)).toBe(-300);
    expect(boundAxis(-100, 800, 100, 500)).toBe(-100);
  });

  it('keeps the point under the fingers still while zooming', () => {
    const point = 150;
    const t = -40;
    const mapPoint = (point - t) / 2; // at scale 2
    const next = zoomAround(point, t, 2, 3);
    expect(mapPoint * 3 + next).toBeCloseTo(point);
  });
});
