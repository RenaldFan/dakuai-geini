import { SeededRng } from './rng.js';
import { SPECIAL, mod, neighbors, slot } from './constants.js';
import { palette, hasPattern, findMatches } from './match.js';

export function makePiece(b, color, special = null, kind = 'pig') {
  return {
    id: b.nextPieceId++,
    kind,
    color: kind === 'carrot' || special === SPECIAL.KING ? null : color,
    special,
  };
}
export function cloneState(b) {
  return {
    ...b,
    cells: b.cells.map((c) => ({ ...c })),
    goals: b.goals.map((g) => ({ ...g })),
    tools: { ...b.tools },
  };
}
// 猪包对象是不可变值。只移动猪包和脆盖，底盘永不置换。
export function moveLayer(b, a) {
  const n = b.sectors;
  if (a.type === 'rotate') {
    const start = a.ring * n;
    const row = b.cells.slice(start, start + n).map((c) => [c.piece, c.sugar]);
    for (let s = 0; s < n; s++) {
      const dest = b.cells[start + mod(s + a.delta, n)];
      [dest.piece, dest.sugar] = row[s];
    }
  } else if (a.type === 'swap') {
    const x = b.cells[a.from],
      y = b.cells[a.to];
    [x.piece, y.piece] = [y.piece, x.piece];
  }
}
export function isLocked(b, r) {
  for (let i = r * b.sectors; i < (r + 1) * b.sectors; i++) if (b.cells[i].lock) return true;
  return false;
}
export function movable(c) {
  return !!c && !c.sugar && c.piece?.kind === 'pig';
}

export function normalizeAction(b, a) {
  if (!a || b.status !== 'playing') return null;
  const { type, ring, delta } = a,
    n = b.sectors;
  if (type === 'rotate') {
    if (![0, 1, 2].includes(ring) || !Number.isSafeInteger(delta) || !mod(delta, n) || isLocked(b, ring))
      return null;
    return { type, ring, delta: mod(delta, n) };
  }
  const from = slot(b, a.from),
    to = slot(b, a.to);
  const x = b.cells[from],
    y = b.cells[to];
  if (type === 'chopsticks')
    return x && b.tools.chopsticks && (x.lock || x.sugar || movable(x)) ? { type, from } : null;
  if (!movable(x)) return null;
  if (type === 'activate') return x.piece.special ? { type, from } : null;
  if (!movable(y)) return null;
  if (type === 'swap' && Math.abs(from - to) !== n) return null;
  if (type !== 'combo' && type !== 'swap') return null;
  if (x.piece.special && y.piece.special)
    return neighbors(b, from).includes(to) ? { type: 'combo', from, to } : null;
  if (type === 'combo' || (!x.piece.special && !y.piece.special && x.piece.color === y.piece.color))
    return null;
  return { type, from, to };
}

// 枚举一次只构造一份配色表，不克隆整个游戏状态。双特种方向决定合击中心。
export function enumerateActions(b, limit = Infinity) {
  const out = [];
  if (b.status !== 'playing') return out;
  const n = b.sectors,
    p = palette(b),
    v = p.slice();
  for (let r = 0; r < 3; r++) {
    if (isLocked(b, r)) continue;
    const base = r * n;
    for (let d = 1; d < n; d++) {
      for (let k = 0; k < n; k++) v[base + ((k + d) % n)] = p[base + k];
      if (hasPattern(v, n)) out.push({ type: 'rotate', ring: r, delta: d });
      if (out.length >= limit) return out;
    }
    for (let k = 0; k < n; k++) v[base + k] = p[base + k];
  }
  for (let i = 0; i < p.length; i++) {
    const c = b.cells[i];
    if (!movable(c)) continue;
    const sp = c.piece.special,
      j = i + n,
      y = b.cells[j];
    if (sp) {
      out.push({ type: 'activate', from: i });
      for (const to of neighbors(b, i))
        if (movable(b.cells[to]) && b.cells[to].piece.special) out.push({ type: 'combo', from: i, to });
    }
    if (movable(y) && !(sp && y.piece.special)) {
      if (sp || y.piece.special) out.push({ type: 'swap', from: i, to: j });
      else if (p[i] !== p[j]) {
        v[i] = p[j];
        v[j] = p[i];
        if (hasPattern(v, n)) out.push({ type: 'swap', from: i, to: j });
        v[i] = p[i];
        v[j] = p[j];
      }
    }
    if (out.length >= limit) return out;
  }
  return out;
}

export function shuffleBoard(b, rng, minimum = 1) {
  const slots = b.cells.filter((c) => movable(c) && !c.piece.special);
  const pieces = slots.map((c) => c.piece);
  const original = pieces.slice();
  const good = () => !hasPattern(palette(b), b.sectors) && enumerateActions(b, minimum).length >= minimum;
  for (let tries = 0; tries < 96 && slots.length >= 2; tries++) {
    rng.shuffleInPlace(pieces);
    slots.forEach((c, i) => {
      c.piece = pieces[i];
    });
    if (good()) return 'shuffle';
  }
  // 极端偏色时逐格重新配味，避免首尾预消。订单、障碍、配送和已有能力全部保留。
  for (let tries = 0; tries < 12; tries++) {
    for (const c of slots) c.piece = null;
    for (const [i, c] of slots.entries()) {
      for (const color of rng.shuffleInPlace([...b.colors])) {
        c.piece = { ...pieces[i], color };
        if (!hasPattern(palette(b), b.sectors)) break;
      }
    }
    if (good()) return 'repair';
  }
  // 结构性封锁时为一只普通猪戴上金冠，单点引爆永远合法。
  slots.forEach((c, i) => {
    c.piece = original[i];
  });
  if (enumerateActions(b, 1).length) return 'repair';
  if (!slots.length) throw Error('没有可救场的猪包，请检查关卡障碍预算');
  slots[0].piece = { ...slots[0].piece, special: SPECIAL.KING, color: null };
  return 'gift';
}
export function ensurePlayableBoard(b, rng, minimum = 1) {
  if (enumerateActions(b, minimum).length >= minimum) return null;
  return shuffleBoard(b, rng, minimum);
}

export function createBoardState(level, seed = level.seed) {
  const n = level.sectors ?? 8,
    rng = new SeededRng(seed);
  if (![8, 10].includes(n)) throw Error('扇区数错误');
  const b = {
    rings: 3,
    sectors: n,
    levelId: level.id,
    mode: level.mode || 'campaign',
    seed: seed >>> 0,
    colors: level.colors,
    initialMoves: level.moves,
    movesLeft: level.moves,
    bonusMovesGranted: 0,
    turnsPlayed: 0,
    score: 0,
    maxCombo: 0,
    nextPieceId: 1,
    tools: { chopsticks: 1, share: 1, fan: 1, ...level.tools },
    status: 'playing',
    goals: level.goals.map((g) => ({ ...g, current: 0 })),
    cells: Array.from({ length: n * 3 }, () => ({ leaf: 0, lock: 0, dish: 0, sugar: 0, piece: null })),
  };
  for (const [i, k = 1] of level.leaves || []) b.cells[i].leaf = k;
  for (const i of level.locks || []) b.cells[i].lock = 1;
  for (const [i, k = 1] of level.sugars || []) b.cells[i].sugar = k;
  (level.dishes || []).forEach((pair, id) => {
    for (const i of pair) b.cells[i].dish = id + 1;
  });
  const preset = level.layout?.join('');
  if (preset && preset.length !== n * 3) throw Error('开局盘面尺寸错误');
  const fixed = new Map((level.specials || []).map(([i, s, color]) => [i, { s, color }]));
  for (let i = 0; i < b.cells.length; i++) {
    const c = b.cells[i],
      sp = fixed.get(i);
    if (level.carrots?.includes(i)) c.piece = makePiece(b, null, null, 'carrot');
    else if (preset || sp) c.piece = makePiece(b, sp?.color ?? Number(preset?.[i] ?? 0), sp?.s);
  }
  if (findMatches(b).length) throw Error('预设盘面已有消除 ' + level.id);
  const blanks = b.cells.filter((c) => !c.piece);
  for (let k = 0; k < 100; k++) {
    for (const c of blanks) c.piece = null;
    b.nextPieceId = 3 * n - blanks.length + 1;
    for (const c of blanks) {
      const id = b.nextPieceId++;
      let color = rng.pick(b.colors);
      for (let d = 0; d < b.colors.length; d++) {
        c.piece = { id, color, kind: 'pig', special: null };
        if (!hasPattern(palette(b), n)) break;
        color = (color + 1) % b.colors.length;
      }
    }
    if (!hasPattern(palette(b), n) && enumerateActions(b, 2).length >= (b.mode === 'puzzle' ? 1 : 2)) break;
    if (preset || k === 99) throw Error('开局构造失败 ' + level.id);
  }
  b.rngState = rng.getState();
  return b;
}
