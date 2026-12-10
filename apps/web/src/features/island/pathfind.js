/**
 * Shortest walk between two tiles on a 4-way grid (breadth-first: every step costs the same).
 * Returns the tiles to step onto, not including `from`; [] when already there; null when unreachable.
 */
export function findPath(from, to, walkable) {
  const [fx, fy] = from;
  const [tx, ty] = to;
  if (fx === tx && fy === ty) return [];
  if (!walkable(tx, ty)) return null;

  const key = (x, y) => `${x},${y}`;
  const cameFrom = new Map([[key(fx, fy), null]]);
  const queue = [[fx, fy]];
  const steps = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  while (queue.length) {
    const [x, y] = queue.shift();
    if (x === tx && y === ty) break;
    for (const [dx, dy] of steps) {
      const nx = x + dx;
      const ny = y + dy;
      const k = key(nx, ny);
      if (cameFrom.has(k) || !walkable(nx, ny)) continue;
      cameFrom.set(k, [x, y]);
      queue.push([nx, ny]);
    }
  }

  if (!cameFrom.has(key(tx, ty))) return null;
  const path = [];
  for (let at = [tx, ty]; at && !(at[0] === fx && at[1] === fy); at = cameFrom.get(key(...at))) path.push(at);
  return path.reverse();
}
