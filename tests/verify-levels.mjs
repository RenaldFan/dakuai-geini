import { geometry, hitTest } from '../src/render/boardView.js';
import assert from 'node:assert/strict';
import { CAMPAIGN } from '../src/levels/campaign.js';
import { daily } from '../src/levels/daily.js';
import { SeededRng } from '../src/engine/rng.js';
import { deal, playable, covers } from '../src/engine/board.js';
import { pick, gold } from '../src/engine/resolve.js';

const days = Array.from({ length: 365 }, (_, i) =>
  daily(new Date(Date.UTC(2027, 0, i + 1)).toISOString().slice(0, 10))
);
function verify(l, seed = l.seed) {
  const { board: b, solution } = deal(l, seed);
  assert.equal(b.tiles.length, l.total);
  assert.equal(l.total % 3, 0);
  assert.equal(new Set(solution).size, l.total);
  const projections = [700, 844, 900].map((h) => {
    const g = geometry(b, h);
    for (const t of b.tiles) {
      const { x, y, size } = g.field[t.id];
      assert(x - size * 0.5 >= 0 && x + size * 0.5 <= 390);
      assert(y - size * 0.5 >= 111 && y + size * 0.57 <= h - 177);
      if (t.stack < 0) assert(y + size * 0.57 <= h - 265);
    }
    return g;
  });
  const mountain = b.tiles.filter((t) => t.stack < 0);
  assert.equal(new Set(mountain.map((t) => t.z)).size, l.depth);
  for (let i = 0; i < l.stacks; i++) assert.equal(b.tiles.filter((t) => t.stack === i).length, l.height);
  assert.equal(
    b.tiles.some((t) => t.leaf),
    l.leaf
  );
  assert.equal(Math.max(...b.tiles.map((t) => t.ice)), l.ice);
  for (let k = 0; k < l.kinds; k++) {
    const n = b.tiles.filter((t) => t.kind === k).length;
    assert(n > 0 && n % 3 === 0);
  }
  for (const t of b.tiles) {
    assert(Math.abs(t.x) <= 6.5 && (Math.abs(t.y) <= 7 || (t.stack >= 0 && t.y === 10)));
    assert(
      !b.tiles.some((a) => a !== t && a.z === t.z && Math.abs(t.x - a.x) < 2 && Math.abs(t.y - a.y) < 2)
    );
    if (t.z) assert(t.below.length > 0);
  }
  for (const id of solution) {
    const t = b.tiles[id];
    assert(!b.tiles.some((a) => a.zone === 'field' && covers(a, t)));
    for (const g of projections) {
      const p = g.field[id];
      assert.equal(hitTest(b, g, p.x, p.y), id);
    }
    assert(pick(b, id), l.id + ' / ' + id);
    assert(b.tray.length <= 6);
  }
  assert.equal(b.status, 'won');
  assert(gold(b));
  return b.steps;
}
const steps = [...CAMPAIGN, ...days].reduce((sum, l) => sum + verify(l), 0);
console.log('Witnesses: 12 + 365 / 377, moves:', steps);

// Only visible faces, exposed height, stack length and the cover graph.
// Evaluate all ways to close a known set within three moves without revealing future faces.
function publicPosition(b) {
  const free = b.tiles.filter(playable).map((t) => ({
    id: t.id,
    kind: t.kind,
    z: t.z,
    stack: t.stack,
    reveal: t.below.reduce((s, id) => s + (b.tiles[id].block === 1), 0),
  }));
  return { free, tray: b.tray.map((id) => b.tiles[id].kind) };
}
function decide({ free, tray }, mode, rng) {
  if (!mode) return rng.pick(free);
  const held = new Uint8Array(16),
    seen = new Uint8Array(16);
  for (const k of tray) held[k]++;
  for (const t of free) seen[t.kind]++;
  let best = -1,
    choice;
  for (const t of free) {
    const k = t.kind;
    let value = held[k] * 10 + Math.min(seen[k], 3);
    if (mode === 2) {
      const need = 3 - held[k],
        safe = seen[k] >= need && tray.length + need <= 7;
      const height = t.stack < 0 ? t.z : (t.z + 1) * 0.64 - 1;
      const reveal = t.reveal;
      value =
        (safe ? 200 + held[k] * 20 : 0) +
        Math.max(height + 1, 0) * 6 +
        reveal * 1.5 +
        held[k] * 3 +
        Math.min(2, seen[k]);
    }
    value += rng.next();
    if (value > best) {
      best = value;
      choice = t;
    }
  }
  return choice;
}
function play(l, seed, mode) {
  const { board: b } = deal(l, seed);
  const rng = new SeededRng(seed ^ 0x143a5db);
  while (b.status === 'playing') {
    const t = decide(publicPosition(b), mode, rng);
    assert(t && pick(b, t.id));
  }
  return Number(b.status === 'won');
}
const runs = Number(process.env.SIM_RUNS || 365);
assert(Number.isSafeInteger(runs) && runs > 0);
const results = [];
for (const level of [...CAMPAIGN, null]) {
  const row = [0, 0, 0];
  const samples = level ? runs : Math.min(runs, 365);
  for (let i = 0; i < samples; i++) {
    const l = level || days[i % 365];
    const seed = level ? (level.seed + i * 7919) >>> 0 : l.seed;
    if (level && i) verify(l, seed);
    row.forEach((_, mode) => (row[mode] += play(l, seed, mode)));
  }
  results.push(row);
  console.log(level?.id || 'daily', row.join(' / '), 'wins out of', samples);
}

if (runs >= 100) {
  for (const [, greedy, planned] of results.slice(0, 2)) {
    assert(greedy / runs >= 0.5 && planned / runs >= 0.9);
  }
  results.slice(7).forEach(([blind, greedy, planned], i) => {
    const n = i === 5 ? Math.min(365, runs) : runs;
    assert(blind / n <= 0.02 && greedy / n <= 0.15 && (planned - greedy) / n >= 0.2);
  });
}
console.log('AI games:', 3 * (12 * runs + Math.min(365, runs)));
