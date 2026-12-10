import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { IslandCanvas } from './IslandCanvas.jsx';
import { COLS, PLACE_SIGNS, PLACE_STANDS, PLACES, ROWS, START, TILE, buildIsland, placeAt } from './islandMap.js';
import { findPath } from './pathfind.js';
import { spriteUrl } from './sprites.js';

const STEP_MS = 170;
const MIN_SCALE = 1.25;
// Room kept under the island for the companion's dialogue box, so it never covers the garden.
const DIALOGUE_ROOM = 170;
const KEY_DIRS = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  w: [0, -1],
  s: [0, 1],
  a: [-1, 0],
  d: [1, 0],
};

const isTextField = (el) =>
  el instanceof HTMLElement && (el.isContentEditable || el.matches('input, textarea, select'));

const dirOf =(dx, dy) => (dx > 0 ? 'right' : dx < 0 ? 'left' : dy < 0 ? 'up' : 'down');

function playerSprite(dir, frame, accent) {
  if (dir === 'up') return spriteUrl('personUp', frame, { accent });
  if (dir === 'left') return spriteUrl('personSide', frame, { accent });
  if (dir === 'right') return spriteUrl('personSide', frame, { accent, mirror: true });
  return spriteUrl('personDown', frame, { accent });
}

const isCoarsePointer = () => typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;

/**
 * The walkable island. Tap or click anywhere (or on a building) to walk there; arrow keys and WASD
 * step one tile; on touch screens a D-pad is shown too. Arriving at a door calls onArrive(placeKey).
 * `walkRequest` ({ key, nonce }) walks to a place from outside, e.g. a quest card.
 */
export function Island({ decorations, accent, companionKind, onArrive, walkRequest, children }) {
  const island = useMemo(() => buildIsland(decorations), [decorations]);
  const frameRef = useRef(null);
  const [viewport, setViewport] = useState({ width: 0, height: 0 });
  const [player, setPlayer] = useState({ x: START[0], y: START[1], dir: 'down', frame: 0 });
  const [buddy, setBuddy] = useState({ x: START[0] - 1, y: START[1], dir: 'right' });
  const queue = useRef([]);
  const playerRef = useRef(player);
  playerRef.current = player;
  const onArriveRef = useRef(onArrive);
  onArriveRef.current = onArrive;
  const [showPad] = useState(isCoarsePointer);

  // Big frames use whole-number scaling (2× to 4×) so every pixel stays square. A frame narrower
  // than 2× scales the island to fit its width, so the whole island (garden included) stays in
  // view; phones stop at 1.25× so the people stay big enough to tap, and the camera follows them.
  useLayoutEffect(() => {
    const el = frameRef.current;
    if (!el) return undefined;
    const measure = () => setViewport({ width: el.clientWidth, height: el.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const fit = viewport.width / (COLS * TILE) || 2;
  const scale = fit >= 2 ? Math.min(4, Math.floor(fit)) : Math.max(MIN_SCALE, fit);
  const mapW = COLS * TILE * scale;
  const mapH = ROWS * TILE * scale;
  const cell = TILE * scale;

  // The camera follows the person when the island is bigger than the frame (phones, small windows).
  const clamp = (value, max) => Math.max(0, Math.min(value, max));
  const camX = mapW > viewport.width ? clamp(player.x * cell + cell / 2 - viewport.width / 2, mapW - viewport.width) : (mapW - viewport.width) / 2;
  const camY = mapH > viewport.height ? clamp(player.y * cell + cell / 2 - viewport.height / 2, mapH - viewport.height) : 0;
  // When the whole island fits across, it sits at the top and the dialogue gets the room below it.
  const fitsWidth = mapW <= viewport.width + 1;

  const step = useCallback(
    ([nx, ny]) => {
      const { x, y } = playerRef.current;
      if (!island.walkable(nx, ny)) return false;
      const dir = dirOf(nx - x, ny - y);
      setBuddy({ x, y, dir });
      setPlayer((p) => ({ x: nx, y: ny, dir, frame: p.frame ? 0 : 1 }));
      const stand = PLACE_STANDS.find((p) => p.stand[0] === nx && p.stand[1] === ny);
      if (stand && queue.current.length === 0) onArriveRef.current?.(stand.key);
      return true;
    },
    [island],
  );

  // One step per tick while there's a path to follow.
  useEffect(() => {
    const timer = setInterval(() => {
      const next = queue.current.shift();
      if (next && !step(next)) queue.current = [];
    }, STEP_MS);
    return () => clearInterval(timer);
  }, [step]);

  const walkTo = useCallback(
    (target) => {
      const { x, y } = playerRef.current;
      const path = findPath([x, y], target, island.walkable);
      if (!path) return;
      if (path.length === 0) {
        const stand = PLACE_STANDS.find((p) => p.stand[0] === x && p.stand[1] === y);
        if (stand) onArriveRef.current?.(stand.key);
      }
      queue.current = path;
    },
    [island],
  );

  useEffect(() => {
    if (!walkRequest) return;
    const place = PLACE_STANDS.find((p) => p.key === walkRequest.key);
    if (place) walkTo(place.stand);
  }, [walkRequest, walkTo]);

  const onPointerDown = (event) => {
    if (event.button !== undefined && event.button !== 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const tx = Math.floor((event.clientX - rect.left) / cell);
    const ty = Math.floor((event.clientY - rect.top) / cell);
    const place = placeAt(tx, ty);
    walkTo(place ? place.stand : [tx, ty]);
  };

  const nudge = useCallback(
    ([dx, dy]) => {
      queue.current = [];
      const { x, y } = playerRef.current;
      if (!step([x + dx, y + dy])) setPlayer((p) => ({ ...p, dir: dirOf(dx, dy) }));
    },
    [step],
  );

  const lastKeyStep = useRef(0);
  const onKeyDown = (event) => {
    // Typing in the dialogue's writing box (or using shortcuts) must never move the avatar.
    if (event.ctrlKey || event.metaKey || event.altKey || isTextField(event.target)) return;
    const dir = KEY_DIRS[event.key] ?? KEY_DIRS[event.key.toLowerCase?.()];
    if (!dir) return;
    event.preventDefault();
    // Held keys repeat fast; keep the pace of a walk.
    const now = performance.now();
    if (now - lastKeyStep.current < STEP_MS - 20) return;
    lastKeyStep.current = now;
    nudge(dir);
  };

  // D-pad: hold to keep walking.
  const padTimer = useRef(null);
  const startPad = (dir) => {
    nudge(dir);
    clearInterval(padTimer.current);
    padTimer.current = setInterval(() => nudge(dir), STEP_MS);
  };
  const stopPad = () => clearInterval(padTimer.current);
  useEffect(() => stopPad, []);

  const sprite = (x, y) => ({ transform: `translate(${x * cell}px, ${y * cell}px)`, width: cell, height: cell });

  return (
    <div className="island">
      <div
        ref={frameRef}
        className="island__frame"
        style={fitsWidth ? { minHeight: mapH + DIALOGUE_ROOM } : undefined}
        tabIndex={0}
        role="application"
        aria-label="Your island. Use the arrow keys or WASD to walk, or the place buttons below."
        onKeyDown={onKeyDown}
      >
        <div
          className="island__map"
          style={{ width: mapW, height: mapH, transform: `translate(${-camX}px, ${-camY}px)` }}
          onPointerDown={onPointerDown}
        >
          <IslandCanvas island={island} />
          {island.glows.map(([x, y]) => (
            <span key={`${x},${y}`} className="island__glow" style={sprite(x, y)} aria-hidden="true" />
          ))}
          {/* Signs name each place on the map; the place buttons below say the same to screen readers. */}
          {PLACE_SIGNS.map((sign) => (
            <span
              key={sign.key}
              className="island__sign"
              style={{ left: sign.x * cell, top: sign.y * cell, fontSize: Math.max(11, Math.round(cell * 0.3)) }}
              aria-hidden="true"
            >
              <span className="island__sign-label">{sign.label}</span>
              <span className="island__sign-page">{sign.page}</span>
            </span>
          ))}
          <img
            className="island__sprite island__sprite--buddy"
            src={spriteUrl(companionKind ?? 'cat', 0, { mirror: buddy.dir === 'right' })}
            style={sprite(buddy.x, buddy.y)}
            alt=""
            draggable={false}
          />
          <img
            className="island__sprite"
            src={playerSprite(player.dir, player.frame, accent)}
            style={sprite(player.x, player.y)}
            alt=""
            draggable={false}
          />
        </div>
        {children}
        {showPad ? (
          <div className="dpad" aria-hidden="true">
            {[
              ['up', [0, -1], '▲'],
              ['left', [-1, 0], '◀'],
              ['right', [1, 0], '▶'],
              ['down', [0, 1], '▼'],
            ].map(([name, dir, glyph]) => (
              <button
                key={name}
                type="button"
                tabIndex={-1}
                className={`dpad__btn dpad__btn--${name}`}
                onPointerDown={(e) => {
                  e.preventDefault();
                  startPad(dir);
                }}
                onPointerUp={stopPad}
                onPointerLeave={stopPad}
                onPointerCancel={stopPad}
              >
                {glyph}
              </button>
            ))}
          </div>
        ) : null}
      </div>
      <nav className="island__places" aria-label="Places on your island">
        {Object.entries(PLACES).map(([key, place]) => (
          <button key={key} type="button" className="pill-btn" onClick={() => walkTo(PLACE_STANDS.find((p) => p.key === key).stand)}>
            {place.label} <span className="pill-btn__sub">{place.page}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
