// Coordinates in the game and in replays are zero based. No timers or DOM here.
export const DIR = { U: [-1, 0], D: [1, 0], L: [0, -1], R: [0, 1] };
export const TURNS = { '/': { R: 'U', L: 'D', U: 'R', D: 'L' }, '\\': { R: 'D', L: 'U', U: 'L', D: 'R' } };
export const KINDS = [
  'berry',
  'bee',
  'orange',
  'matcha',
  'blue',
  'peach',
  'chestnut',
  'nova',
  'milk',
  'cherry',
];
export const C_STEPPED = 'c';

export function createState(level) {
  const pigs = [],
    haystacks = [],
    holes = {};
  let nest;
  const grid = (Array.isArray(level) ? level : level.map).map((row, r) =>
    [...row]
      .map((ch, c) => {
        if (ch === 'R') {
          if (nest) throw Error('重复兔窝');
          nest = { r, c };
        } else if ('12'.includes(ch)) (holes[ch] ||= []).push({ r, c });
        else if (ch === '@' || /[a-j]/.test(ch)) {
          const kind = ch === '@' ? 'hero' : KINDS[ch.charCodeAt(0) - 97];
          pigs.push({
            kind,
            id: kind === 'hero' ? 'hero' : ch + pigs.filter((p) => p.kind === kind).length,
            r,
            c,
          });
          return '.';
        } else if (ch === '*') {
          haystacks.push({ id: 'hay' + haystacks.length, r, c });
          return '.';
        } else if (!'#.HBC/L\\'.includes(ch)) throw Error('未知地形 ' + ch);
        return ch;
      })
      .join(''),
  );
  if (
    !nest ||
    pigs.filter((p) => p.kind === 'hero').length !== 1 ||
    grid.some((row) => row.length !== grid[0].length) ||
    Object.values(holes).some((h) => h.length !== 2) ||
    pigs.some((p) => p.kind !== 'hero' && pigs.filter((q) => q.kind === p.kind).length !== 2)
  )
    throw Error('冰塘布局不合法');
  const pairsRemaining = (pigs.length - 1) / 2;
  return {
    grid,
    pigs,
    haystacks,
    holes,
    nest,
    pairsRemaining,
    nestUnlocked: !pairsRemaining,
    huggedBunny: false,
  };
}

export function otherHole(state, tile, r, c) {
  const [a, b] = state.holes[tile];
  return a.r === r && a.c === c ? b : a;
}

function replaceTile(s, r, c, tile) {
  const row = s.grid[r];
  s.grid[r] = row.slice(0, c) + tile + row.slice(c + 1);
}

// A turn is transactional. Transient tiles have no resting coordinates. Probe the
// whole chain before emitting even its first event. 'trace=false' skips only art.
export function simulateMove(input, piggyId, dir, trace = true) {
  const events = [];
  const idle = { state: input, events, moved: false };
  if (input.huggedBunny || !Object.hasOwn(DIR, dir)) return idle;
  let index = input.pigs.findIndex((p) => p.id === piggyId);
  if (index < 0) return idle;
  const s = {
    ...input,
    pigs: input.pigs.slice(),
    grid: input.grid.slice(),
    haystacks: input.haystacks.slice(),
  };
  let p = (s.pigs[index] = { ...s.pigs[index] });
  let boosted = false,
    moved = false,
    steps = 0,
    seen;
  const emit = trace
    ? (type, r, c, extra) => events.push({ type, id: p.id, r, c, dir, boosted, ...extra })
    : null;
  function leave() {
    const { r, c } = p;
    if (s.grid[r][c] === 'C' || s.grid[r][c] === C_STEPPED) {
      replaceTile(s, r, c, 'L');
      emit?.('bloom', r, c);
    }
  }
  function bonk(reason, target) {
    emit?.(reason === 'burrow' ? 'blockedBurrow' : 'stopBonk', p.r, p.c, { reason, target });
  }
  // Probe until the next stable square or interaction. Never recurse through a
  // portal cycle. A relay recipient starts with no charge, so one probe suffices.
  function probe(who, heading, charge, left, relay = false) {
    let { r, c } = who;
    const incoming = heading;
    let path,
      via,
      cost = 0;
    for (;;) {
      if (++cost > left) return { blocked: via || 'limit' };
      const [dr, dc] = DIR[heading];
      r += dr;
      c += dc;
      const tile = s.grid[r]?.[c] ?? '#';
      if (tile === '#' || tile === 'L') return { blocked: via || 'wall' };
      if (tile === 'R') {
        if (!s.nestUnlocked || who.kind !== 'hero') return { blocked: via || 'nest' };
      }
      if (TURNS[tile] || tile === '1' || tile === '2') {
        const turn = TURNS[tile];
        via ||= turn ? 'mushroom' : 'burrow';
        path ||= [];
        if (
          path.some((t) => t.r === r && t.c === c && t.dir === heading) ||
          (!relay && seen?.has(r * 10 + c + heading))
        )
          return { blocked: via };
        const exit = turn ? null : otherHole(s, tile, r, c);
        path.push({ r, c, dir: heading, exit, out: turn ? turn[heading] : heading });
        if (turn) heading = turn[heading];
        else {
          r = exit.r;
          c = exit.c;
        }
        continue;
      }
      // A short portal circuit may emerge directly onto its entry ice.
      // Never re-enter sugar that would close on departure or count a
      // no-op cycle as a new move. A genuine change of direction is legal.
      if (r === who.r && c === who.c && (heading === incoming || tile === C_STEPPED))
        return { blocked: via || 'wall' };
      const pig = s.pigs.find((q) => q !== who && q.r === r && q.c === c);
      const h = s.haystacks.findIndex((q) => q.r === r && q.c === c);
      const hit = { r, c, tile, pig, h, path, heading, cost };
      if (pig && pig.kind !== who.kind) {
        if (!charge || path?.at(-1).exit || !probe(pig, heading, false, left - cost, true).ok)
          return { blocked: via || 'pig', target: pig.id };
      }
      if (h >= 0) {
        const y = r + dr,
          x = c + dc,
          ground = s.grid[y]?.[x];
        if (
          path?.at(-1).exit ||
          (ground !== '.' && ground !== 'H') ||
          s.pigs.some((q) => q.r === y && q.c === x) ||
          s.haystacks.some((q) => q.r === y && q.c === x)
        )
          return { blocked: via || 'hay' };
        hit.to = { r: y, c: x };
      }
      hit.ok = true;
      return hit;
    }
  }
  while (steps < 64) {
    const hit = probe(p, dir, boosted, 64 - steps);
    if (!hit.ok) {
      bonk(hit.blocked, hit.target);
      break;
    }
    const { r, c, tile, pig, h, path, heading, cost } = hit;
    steps += cost;
    if (path) {
      seen ||= new Set();
      for (const t of path) {
        seen.add(t.r * 10 + t.c + t.dir);
        emit?.(t.exit ? 'burrow' : 'boing', t.r, t.c, t);
      }
      dir = heading;
    }
    // For impulse-only contacts after a mirror, the last safe ice remains
    // the resting point. The mirror itself is never used as a platform.
    if (h >= 0) {
      const hay = s.haystacks[h];
      s.haystacks[h] = { ...hay, ...hit.to };
      emit?.('haystackNudge', r, c, { target: hay.id, to: hit.to, rest: { r: p.r, c: p.c } });
      moved = true;
      break;
    }
    if (pig && pig.kind !== p.kind) {
      emit?.('relayClack', r, c, { target: pig.id, rest: { r: p.r, c: p.c } });
      index = s.pigs.indexOf(pig);
      p = s.pigs[index] = { ...pig };
      boosted = false;
      seen = null;
      continue;
    }
    leave();
    moved = true;
    p.r = r;
    p.c = c;
    emit?.('slide', r, c);
    if (pig) {
      emit?.('pairBoop', r, c, { target: pig.id });
      s.pigs = s.pigs.filter((q) => q !== p && q !== pig);
      if (tile === 'C' || tile === C_STEPPED) leave();
      s.nestUnlocked = --s.pairsRemaining === 0;
      if (s.nestUnlocked) emit?.('nestUnlocked', s.nest.r, s.nest.c);
      break;
    }
    if (tile === 'R') {
      s.huggedBunny = true;
      emit?.('victoryHug', r, c);
      break;
    }
    if (tile === 'H') {
      emit?.('honey', r, c);
      break;
    }
    if (tile === 'B') {
      boosted = true;
      emit?.('boost', r, c);
    }
    if (tile === 'C') replaceTile(s, r, c, C_STEPPED);
  }
  return moved ? { state: s, events, moved } : idle;
}

export function playRoute(state, route) {
  const history = [state];
  for (const [id, dir] of route) {
    const move = simulateMove(state, id, dir, false);
    if (!move.moved) throw Error('无效滑行 ' + id + dir);
    history.push((state = move.state));
  }
  return history;
}
