import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { IslandCanvas } from './IslandCanvas.jsx';
import { MAP_H, MAP_W, MAX_SCALE, boundAxis, clamp, frameLayout, zoomAround } from './camera.js';
import { MAILBOX, PLACE_SIGNS, PLACE_STANDS, PLACES, START, TILE, buildIsland, placeAt } from './islandMap.js';
import { findPath } from './pathfind.js';
import { spriteUrl } from './sprites.js';

const STEP_MS = 170;
// A press that moves further than this is a drag (look around), not a tap (walk there).
const DRAG_SLOP = 8;
const ZOOM_STEP = 1.25;
// Below this tile size (px) the signs show only the place's name.
const SIGN_DETAIL_CELL = 26;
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

function playerSprite(dir, frame, persona) {
  if (dir === 'up') return spriteUrl('personUp', frame, { persona });
  if (dir === 'left') return spriteUrl('personSide', frame, { persona });
  if (dir === 'right') return spriteUrl('personSide', frame, { persona, mirror: true });
  return spriteUrl('personDown', frame, { persona });
}

const distance = ([a, b]) => Math.hypot(a.x - b.x, a.y - b.y);
const midpoint = ([a, b]) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

/** A small wooden mailbox on a post with a letter sticking out, drawn at 16×16 like the tiles. */
function MailboxArt() {
  return (
    <svg className="island__mailbox-art" viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden="true">
      <rect x="7" y="9" width="2" height="7" fill="#6b4226" />
      <rect x="2" y="5" width="12" height="5" fill="#5a3b22" />
      <rect x="3" y="6" width="10" height="3" fill="#a8693a" />
      <rect className="island__mailbox-letter" x="5" y="1" width="7" height="5" fill="#fdf3df" />
      <path className="island__mailbox-letter" d="M5 1h1v1h1v1h3V2h1V1h1v1h-1v1h-1v1H7V3H6V2H5z" fill="#c9a77c" />
      <rect x="13" y="4" width="1" height="3" fill="#c0392b" />
    </svg>
  );
}

/** What the mailbox says, for the tower's place button. */
function MailboxNote({ arrived, arriving }) {
  const parts = [];
  if (arrived) parts.push(`${arrived} ${arrived === 1 ? 'letter' : 'letters'} arrived`);
  if (arriving) parts.push(`${arriving} arriving this week`);
  return (
    <span className="pill-btn__mail">
      <span aria-hidden="true">✉️ {arrived || ''}</span>
      <span className="visually-hidden">, {parts.join(', ')}</span>
    </span>
  );
}

// In the Forest look, a few fireflies drift over the woods (tiles, with a delay so they don't pulse together).
const FIREFLIES = [
  [5, 10, 0], [16, 12, 1.2], [22, 3, 2.1], [31, 6, 0.6], [27, 17, 1.7], [11, 17, 2.6], [2, 5, 3.1], [19, 18, 0.9],
];

const isCoarsePointer = () => typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;

/**
 * The walkable island. Tap or click anywhere (or on a building) to walk there; arrow keys and WASD
 * step one tile; on touch screens a D-pad is shown too. Arriving at a door calls onArrive(placeKey).
 * Drag to look around, pinch (or ctrl + scroll, or the zoom buttons, or + and -) to zoom.
 * `walkRequest` ({ key, nonce }) walks to a place from outside, e.g. a quest card.
 */
export function Island({ decorations, persona, companionKind, mailbox, theme, onArrive, walkRequest, children }) {
  const arrived = mailbox?.ready?.length ?? 0;
  const arriving = mailbox?.soon?.length ?? 0;
  const island = useMemo(
    () => buildIsland(decorations, { lettersWaiting: arrived > 0, theme }),
    [decorations, arrived, theme],
  );
  const frameRef = useRef(null);
  const [viewport, setViewport] = useState({ width: 0, height: 0, screenHeight: 0, hudRoom: 0, dialogueRoom: 0 });
  const [player, setPlayer] = useState({ x: START[0], y: START[1], dir: 'down', frame: 0 });
  const [buddy, setBuddy] = useState({ x: START[0] - 1, y: START[1], dir: 'right' });
  // The person's own zoom and camera. null means "the default": the whole island on wide screens,
  // and on phones a closer view that follows the person.
  const [zoom, setZoom] = useState(null);
  const [pan, setPan] = useState(null);
  const [gesturing, setGesturing] = useState(false);
  const queue = useRef([]);
  const playerRef = useRef(player);
  playerRef.current = player;
  const onArriveRef = useRef(onArrive);
  onArriveRef.current = onArrive;
  const [showPad] = useState(isCoarsePointer);

  // The HUD sits along the top and the dialogue along the bottom; the island is laid out in the
  // space between them, so no panel covers a house.
  useLayoutEffect(() => {
    const el = frameRef.current;
    if (!el) return undefined;
    const hud = el.querySelector('.hud');
    const dialogue = el.querySelector('.island__dialogue');
    const measure = () => {
      const next = {
        width: el.clientWidth,
        height: el.clientHeight,
        screenHeight: window.innerHeight,
        hudRoom: hud ? hud.offsetTop + hud.offsetHeight + 8 : 0,
        dialogueRoom: dialogue ? el.clientHeight - dialogue.offsetTop + 8 : 0,
      };
      setViewport((prev) => (Object.keys(next).every((k) => prev[k] === next[k]) ? prev : next));
    };
    measure();
    const observer = new ResizeObserver(measure);
    for (const node of [el, hud, dialogue]) if (node) observer.observe(node);
    window.addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, []);

  const layout = frameLayout(viewport);
  const scale = clamp(zoom ?? layout.defaultScale, layout.minScale, MAX_SCALE);
  const mapW = MAP_W * scale;
  const mapH = MAP_H * scale;
  const cell = TILE * scale;
  const viewTop = viewport.hudRoom;
  const viewBottom = viewport.height - layout.bottomRoom;

  // Keeps the map from sliding off: centred on an axis where it fits, edge to edge where it doesn't.
  const bound = (t, s) => ({
    x: boundAxis(t.x, MAP_W * s, 0, viewport.width),
    y: boundAxis(t.y, MAP_H * s, viewTop, viewBottom),
  });
  // With no camera of their own, the view follows the person.
  const follow = {
    x: viewport.width / 2 - (player.x + 0.5) * cell,
    y: (viewTop + viewBottom) / 2 - (player.y + 0.5) * cell,
  };
  const cam = bound(pan ?? follow, scale);

  // Walking out of the part they were looking at hands the camera back to the person.
  const camRef = useRef(cam);
  camRef.current = { ...cam, cell, viewTop, viewBottom, width: viewport.width };
  useEffect(() => {
    if (!pan) return;
    const c = camRef.current;
    const sx = player.x * c.cell + c.x;
    const sy = player.y * c.cell + c.y;
    if (sx < 0 || sx + c.cell > c.width || sy < c.viewTop || sy + c.cell > c.viewBottom) setPan(null);
    // Only a step should do this, not looking around.
  }, [player.x, player.y]);

  // A change of scale jumps straight there; easing the offset while the size snaps would wobble.
  const lastScale = useRef(scale);
  const rescaled = lastScale.current !== scale;
  useEffect(() => {
    lastScale.current = scale;
  });

  const zoomTo = (next, point) => {
    const s = clamp(next, layout.minScale, MAX_SCALE);
    if (s === scale) return;
    const at = point ?? { x: viewport.width / 2, y: (viewTop + viewBottom) / 2 };
    setZoom(s);
    setPan(bound({ x: zoomAround(at.x, cam.x, scale, s), y: zoomAround(at.y, cam.y, scale, s) }, s));
  };
  const showWholeIsland = () => {
    setZoom(layout.minScale);
    setPan(null);
  };
  const canZoomIn = scale < MAX_SCALE;
  const canZoomOut = scale > layout.minScale + 0.001;

  // Trackpad pinches arrive as ctrl + wheel; plain scrolling is left to the page.
  const zoomRef = useRef(zoomTo);
  zoomRef.current = zoomTo;
  const scaleRef = useRef(scale);
  scaleRef.current = scale;
  useEffect(() => {
    const el = frameRef.current;
    if (!el) return undefined;
    const onWheel = (event) => {
      if (!event.ctrlKey) return;
      event.preventDefault();
      const rect = el.getBoundingClientRect();
      zoomRef.current(scaleRef.current * Math.exp(-event.deltaY / 200), {
        x: event.clientX - rect.left - el.clientLeft,
        y: event.clientY - rect.top - el.clientTop,
      });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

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

  const pointers = useRef(new Map());
  const gesture = useRef(null);
  const framePoint = (event) => {
    const el = frameRef.current;
    const rect = el.getBoundingClientRect();
    return { x: event.clientX - rect.left - el.clientLeft, y: event.clientY - rect.top - el.clientTop };
  };

  const onPointerDown = (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    pointers.current.set(event.pointerId, framePoint(event));
    const points = [...pointers.current.values()];
    if (points.length === 1) {
      gesture.current = { kind: 'tap', start: points[0], cam };
    } else if (points.length === 2) {
      gesture.current = { kind: 'pinch', distance: distance(points), mid: midpoint(points), cam, scale };
      setGesturing(true);
    }
  };

  const onPointerMove = (event) => {
    if (!pointers.current.has(event.pointerId)) return;
    pointers.current.set(event.pointerId, framePoint(event));
    const g = gesture.current;
    if (!g) return;
    const points = [...pointers.current.values()];
    if (g.kind === 'pinch') {
      if (points.length < 2) return;
      const s = clamp((g.scale * distance(points)) / g.distance, layout.minScale, MAX_SCALE);
      const mid = midpoint(points);
      setZoom(s);
      setPan(
        bound(
          { x: mid.x - (g.mid.x - g.cam.x) * (s / g.scale), y: mid.y - (g.mid.y - g.cam.y) * (s / g.scale) },
          s,
        ),
      );
      return;
    }
    const dx = points[0].x - g.start.x;
    const dy = points[0].y - g.start.y;
    if (g.kind === 'tap') {
      if (Math.hypot(dx, dy) < DRAG_SLOP) return;
      g.kind = 'drag';
      setGesturing(true);
    }
    setPan(bound({ x: g.cam.x + dx, y: g.cam.y + dy }, scale));
  };

  const endPointer = (event, cancelled) => {
    if (!pointers.current.has(event.pointerId)) return;
    const g = gesture.current;
    const point = pointers.current.get(event.pointerId);
    pointers.current.delete(event.pointerId);
    if (!cancelled && g?.kind === 'tap' && pointers.current.size === 0) {
      const tx = Math.floor((point.x - cam.x) / cell);
      const ty = Math.floor((point.y - cam.y) / cell);
      // The mailbox belongs to the tower: tapping it walks to the tower's door.
      const onMailbox = (arrived || arriving) && tx === MAILBOX[0] && ty === MAILBOX[1];
      const place = onMailbox ? PLACE_STANDS.find((p) => p.key === 'attic') : placeAt(tx, ty);
      walkTo(place ? place.stand : [tx, ty]);
    }
    // After a pinch, the finger still down does nothing until it lifts too.
    if (g?.kind === 'pinch') gesture.current = { kind: 'done' };
    if (pointers.current.size === 0) {
      gesture.current = null;
      setGesturing(false);
    }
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
    if (event.key === '+' || event.key === '=' || event.key === '-' || event.key === '0') {
      event.preventDefault();
      if (event.key === '0') showWholeIsland();
      else zoomTo(event.key === '-' ? scale / ZOOM_STEP : scale * ZOOM_STEP);
      return;
    }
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
        className={gesturing || rescaled ? 'island__frame island__frame--still' : 'island__frame'}
        style={layout.frameHeight ? { height: layout.frameHeight } : undefined}
        tabIndex={0}
        role="application"
        aria-label="Your island. Use the arrow keys or WASD to walk, plus and minus to zoom, or the place buttons below."
        onKeyDown={onKeyDown}
      >
        <div
          className="island__map"
          style={{ width: mapW, height: mapH, transform: `translate(${cam.x}px, ${cam.y}px)` }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={(e) => endPointer(e, false)}
          onPointerCancel={(e) => endPointer(e, true)}
        >
          <IslandCanvas island={island} />
          {island.theme === 'forest'
            ? FIREFLIES.map(([x, y, delay]) => (
                <span
                  key={`firefly-${x},${y}`}
                  className="island__firefly"
                  style={{ ...sprite(x, y), '--firefly-delay': `${delay}s` }}
                  aria-hidden="true"
                />
              ))
            : null}
          {island.glows.map(([x, y]) => (
            <span key={`${x},${y}`} className="island__glow" style={sprite(x, y)} aria-hidden="true" />
          ))}
          {/* Signs name each place on the map; the place buttons below say the same to screen readers. */}
          {PLACE_SIGNS.map((sign) => (
            <span
              key={sign.key}
              className="island__sign"
              style={{ left: sign.x * cell, top: sign.y * cell, fontSize: Math.max(10, Math.round(cell * 0.3)) }}
              aria-hidden="true"
            >
              <span className="island__sign-label">{sign.label}</span>
              {/* Zoomed far out, the name alone keeps neighbouring signs from running into each other. */}
              {cell >= SIGN_DETAIL_CELL ? <span className="island__sign-page">{sign.page}</span> : null}
            </span>
          ))}
          {arrived || arriving ? (
            <span
              className={arrived ? 'island__mailbox' : 'island__mailbox island__mailbox--soon'}
              style={sprite(...MAILBOX)}
              aria-hidden="true"
            >
              <MailboxArt />
              {arrived ? (
                <span className="island__mailbox-count" style={{ fontSize: Math.max(10, Math.round(cell * 0.38)) }}>
                  {arrived}
                </span>
              ) : null}
            </span>
          ) : null}
          <img
            className="island__sprite island__sprite--buddy"
            src={spriteUrl(companionKind ?? 'cat', 0, { mirror: buddy.dir === 'right' })}
            style={sprite(buddy.x, buddy.y)}
            alt=""
            draggable={false}
          />
          <img
            className="island__sprite"
            src={playerSprite(player.dir, player.frame, persona)}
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
      <div className="island__zoom" role="group" aria-label="Zoom">
        <button type="button" className="pill-btn" onClick={() => zoomTo(scale / ZOOM_STEP)} disabled={!canZoomOut} aria-label="Zoom out">
          <span aria-hidden="true">−</span>
        </button>
        <button type="button" className="pill-btn" onClick={() => zoomTo(scale * ZOOM_STEP)} disabled={!canZoomIn} aria-label="Zoom in">
          <span aria-hidden="true">+</span>
        </button>
        <button type="button" className="pill-btn" onClick={showWholeIsland} disabled={!canZoomOut && !pan}>
          Whole island
        </button>
      </div>
      <nav className="island__places" aria-label="Places on your island">
        {Object.entries(PLACES).map(([key, place]) => (
          <button key={key} type="button" className="pill-btn" onClick={() => walkTo(PLACE_STANDS.find((p) => p.key === key).stand)}>
            {place.label} <span className="pill-btn__sub">{place.page}</span>
            {key === 'attic' && (arrived || arriving) ? <MailboxNote arrived={arrived} arriving={arriving} /> : null}
          </button>
        ))}
      </nav>
    </div>
  );
}
