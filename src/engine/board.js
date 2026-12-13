import { SeededRng } from './rng.js';
import { layout } from '../levels/templates.js';

export function covers(b, a) {
  return b.z > a.z && Math.abs(b.x - a.x) < 2 && Math.abs(b.y - a.y) < 2;
}
export function linkTiles(tiles) {
  for (const t of tiles) {
    t.above = tiles.filter((b) => covers(b, t)).map((b) => b.id);
    t.below = tiles.filter((b) => covers(t, b)).map((b) => b.id);
    t.block = t.above.length;
  }
  return tiles;
}
export const openTile = (t) => t.zone === 'field' && !t.block;
export const playable = (t) => openTile(t) && !t.ice;
export function shiftBlocks(tiles, t, delta) {
  for (const id of t.below) tiles[id].block += delta;
}

// Peel the actual cover graph. A blind stack participates like a very narrow hill.
function peel(tiles, rng, level) {
  const order = [],
    free = tiles.filter(openTile);
  const altitude = (t) => (t.stack < 0 ? t.z : ((t.z + 1) * level.depth) / level.height - 1);
  const span = level.depth >= 9 ? 3.45 : level.depth >= 8 ? 2.65 : level.depth >= 6 ? 1.65 : 0.98;
  while (free.length) {
    const max = Math.max(...free.map(altitude));
    const candidates = free.filter((t) => altitude(t) >= max - span);
    const t = rng.pick(candidates);
    order.push(t);
    free.splice(free.indexOf(t), 1);
    for (const id of t.below) if (!--tiles[id].block) free.push(tiles[id]);
  }
  for (const t of tiles) t.block = t.above.length;
  return order;
}

// Reverse placement in bounded packets. A packet contains whole triples.
// Even if all first two copies precede every third copy, at most 6 slots stay occupied.
export function deal(level, seed = level.seed) {
  const rng = new SeededRng(seed),
    tiles = linkTiles(layout(level));
  const order = peel(tiles, rng, level);
  const bag = [];
  while (bag.length < level.total / 3) {
    const cycle = rng.shuffleInPlace(Array.from({ length: level.kinds }, (_, i) => i));
    bag.push(...cycle);
  }
  bag.length = level.total / 3;
  if (level.id === 1) bag.splice(0, 5, 0, 1, 2, 3, 4);
  const faces = [];
  while (bag.length) {
    const size = level.depth <= 4 ? 1 : rng.pick([2, 3, 3]);
    const packet = bag.splice(0, size).flatMap((k) => [k, k, k]);
    faces.push(...rng.shuffleInPlace(packet));
  }
  const done = [],
    counts = Array(level.kinds).fill(0);
  let matches = 0;
  for (const k of faces) {
    done.push(matches);
    if (++counts[k] === 3) {
      counts[k] = 0;
      matches++;
    }
  }
  const frost = [];
  for (let i = order.length - 1; i >= 0; i--) {
    const t = order[i];
    t.kind = faces[i];
    if (t.stack >= 0) continue;
    if (level.leaf && i % 3 !== 0 && t.block && rng.next() < 0.23) t.leaf = true;
    if (level.ice && i >= 7 && !t.leaf) frost.push([t, Math.min(level.ice, done[i], i < 10 ? 1 : 2)]);
  }
  // Prefer visible ice. Never gate a step before the witness has paid for it.
  frost.reverse();
  const chosen = [...frost.filter(([t]) => !t.block), ...frost.filter(([t]) => t.block)];
  chosen.slice(0, level.ice + 2).forEach(([t, n], i) => (t.ice = i === 1 ? 1 : n));
  if (level.ice === 2 && !tiles.some((t) => t.ice === 2)) chosen.find(([, n]) => n === 2)[0].ice = 2;
  if (level.leaf && !tiles.some((t) => t.leaf)) tiles.find((t) => t.block && !t.ice).leaf = true;
  return {
    solution: order.map((t) => t.id),
    board: {
      level: level.id,
      seed,
      tiles,
      tray: [],
      basket: [[], [], []],
      steps: 0,
      cleared: 0,
      lastMatch: null,
      undo: null,
      combo: 0,
      vision: 0,
      status: 'playing',
      tools: { move: 1, undo: 1, shuffle: 1, rescue: 1 },
    },
  };
}
