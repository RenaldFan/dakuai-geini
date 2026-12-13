import { DIR, TURNS, otherHole, simulateMove, KINDS } from './sim.js';

const pos = (p) => p.r * 10 + p.c;
const directions = Object.keys(DIR);
const slots = Object.fromEntries(KINDS.map((name, i) => [name, 1 + i * 2]));
// Fixed slots keep identities of outfits but quotient out interchangeable twins.
// Eight cells per 16-bit word: 01 resting on sugar, 10 lotus, 00 otherwise.
export function canonicalKey(s) {
  const cells = Array(21).fill(100);
  for (const p of s.pigs) {
    if (p.kind === 'hero') {
      cells[0] = pos(p);
      continue;
    }
    const i = slots[p.kind],
      x = pos(p);
    cells[i + 1] = Math.max(cells[i], x);
    cells[i] = Math.min(cells[i], x);
  }
  cells.push(...s.haystacks.map(pos).sort((a, b) => a - b), 101);
  for (const row of s.grid) {
    let mask = 0;
    for (let i = 0; i < row.length; i++) {
      if (row[i] === 'c') mask |= 1 << ((i % 8) * 2);
      if (row[i] === 'L') mask |= 2 << ((i % 8) * 2);
      if (i % 8 === 7) {
        cells.push(mask);
        mask = 0;
      }
    }
    cells.push(mask);
  }
  return String.fromCharCode(...cells);
}

export function heuristic(s) {
  return s.pairsRemaining + (s.huggedBunny ? 0 : 1);
}

// Relaxation: remove all bodies, allow braking on ANY traversed ice and
// never close new sugar tiles. A relay's intermediate movers pay zero after
// crossing B; the last mover pays one. Thus no real turn costs > 1 here.
// Shortest distances to a common meeting square give an additive lower
// bound, even for one-way terrain. Infinity is a structural impossibility.
const graphs = new Map();
function relaxedGraph(s) {
  const key = s.grid.join('|').replaceAll('c', 'C');
  if (graphs.has(key)) return graphs.get(key);
  const open = [],
    dist = [],
    meet = [];
  for (let r = 0; r < s.grid.length; r++)
    for (let c = 0; c < s.grid[r].length; c++) {
      if (!'.HCcBR'.includes(s.grid[r][c])) continue;
      const a = r * 10 + c;
      open.push(a);
      dist[a] = new Float32Array(100).fill(Infinity);
      dist[a][a] = 0;
      meet[a] = new Float32Array(100).fill(Infinity);
    }
  const goal = pos(s.nest);
  for (const a of open)
    if (a !== goal)
      for (let d of directions) {
        let r = Math.floor(a / 10),
          c = a % 10,
          charged = false;
        const free = [];
        for (let tick = 0; tick < 64; tick++) {
          r += DIR[d][0];
          c += DIR[d][1];
          const t = s.grid[r]?.[c];
          if (!t || t === '#' || t === 'L') break;
          if (TURNS[t]) {
            d = TURNS[t][d];
            continue;
          }
          if (t === '1' || t === '2') {
            ({ r, c } = otherHole(s, t, r, c));
            continue;
          }
          if (t === 'B') charged = true;
          const b = r * 10 + c;
          dist[a][b] = Math.min(dist[a][b], 1);
          // An intermediate mover has to leave room for a recipient and
          // something it can reach. A locked nest cannot be crossed.
          if (charged) free.push(b);
          if (t === 'H' && charged) free.push(b);
          if (t === 'H' || t === 'R') break;
        }
        for (let i = 0; i + 2 < free.length; i++) dist[a][free[i]] = 0;
      }
  for (const k of open)
    for (const i of open) {
      const a = dist[i],
        b = dist[k],
        v = a[k];
      if (v === Infinity) continue;
      for (const j of open) if (a[j] > v + b[j]) a[j] = v + b[j];
    }
  for (const i of open)
    for (const j of open)
      if (i <= j) {
        let m = Infinity;
        for (const k of open) if (k !== goal) m = Math.min(m, dist[i][k] + dist[j][k]);
        meet[i][j] = meet[j][i] = m;
      }
  const bound = (state) => {
    if (state.huggedBunny) return 0;
    let total = 0;
    const seen = {};
    for (const p of state.pigs) {
      const a = pos(p);
      if (p.kind === 'hero') total += Math.max(1, dist[a][goal]);
      else if (seen[p.kind] !== undefined) total += Math.max(1, meet[a][seen[p.kind]]);
      else seen[p.kind] = a;
    }
    return total;
  };
  if (graphs.size >= 64) graphs.delete(graphs.keys().next().value);
  graphs.set(key, bound);
  return bound;
}
export function lowerBound(s) {
  return relaxedGraph(s)(s);
}

function earlier(a, b) {
  return a.f < b.f || (a.f === b.f && (a.h < b.h || (a.h === b.h && a.g > b.g)));
}
class Frontier {
  items = [];
  push(n) {
    const a = this.items;
    let i = a.length;
    while (i && earlier(n, a[(i - 1) >> 1])) {
      a[i] = a[(i - 1) >> 1];
      i = (i - 1) >> 1;
    }
    a[i] = n;
  }
  pop() {
    const a = this.items,
      first = a[0],
      last = a.pop();
    if (a.length) {
      let i = 0;
      while (i * 2 + 1 < a.length) {
        let j = i * 2 + 1;
        if (j + 1 < a.length && earlier(a[j + 1], a[j])) j++;
        if (!earlier(a[j], last)) break;
        a[i] = a[j];
        i = j;
      }
      a[i] = last;
    }
    return first;
  }
}

// Incremental frontier: exceeding any budget returns unknown, never dead.
// maxDepth is only a proof about a cost threshold, not about solvability.
export function search(initial, { weight = 1, maxDepth = Infinity, accept } = {}) {
  const queue = new Frontier(),
    best = new Map();
  let nodes = 0,
    cut = false,
    finished;
  const bound = relaxedGraph(initial);
  function enqueue(s, parent, action) {
    const g = parent ? parent.g + 1 : 0;
    const h = Math.max(heuristic(s), bound(s));
    if (!Number.isFinite(h)) return;
    if (g + h > maxDepth) {
      cut = true;
      return;
    }
    const key = canonicalKey(s);
    if ((best.get(key) ?? Infinity) <= g) return;
    best.set(key, g);
    queue.push({
      s,
      g,
      h,
      f: g + weight * h + (weight > 1 ? (weight - 1) * heuristic(s) : 0),
      parent,
      action,
      key,
    });
  }
  enqueue(initial, null, null);
  return function advance(limit = 100000, ms = Infinity) {
    if (finished) return finished;
    const end = performance.now() + ms,
      stop = nodes + limit;
    while (queue.items.length) {
      if (nodes >= stop || performance.now() >= end) return { status: 'unknown', nodes };
      const n = queue.pop();
      if (best.get(n.key) < n.g) continue;
      if (n.s.huggedBunny) {
        const route = [];
        for (let cur = n; cur.parent; cur = cur.parent) route.push(cur.action);
        return (finished = { status: 'solved', route: route.reverse(), nodes });
      }
      nodes++;
      for (const p of n.s.pigs)
        for (const d of directions) {
          const result = simulateMove(n.s, p.id, d, !!accept);
          if (!result.moved || (accept && !accept(n.s, result, p, d, n.g))) continue;
          enqueue(result.state, n, [p.id, d]);
        }
    }
    return (finished = { status: cut ? 'overBudget' : 'dead', nodes });
  };
}
export function solve(state, options = {}) {
  return search(state, options)(options.limit, options.ms);
}
