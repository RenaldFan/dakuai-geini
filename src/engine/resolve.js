import { SeededRng } from './rng.js';
import {
  makePiece,
  cloneState,
  moveLayer,
  normalizeAction,
  ensurePlayableBoard,
  enumerateActions,
} from './board.js';
import { findMatches, palette, hasPattern } from './match.js';
import { expandHits } from './specials.js';

function earn(b, type, value, amount = 1) {
  for (const g of b.goals)
    if (g.type === type && (g.color == null || g.color === value) && (g.special == null || g.special === value))
      g.current = Math.min(g.target, g.current + amount);
}
export const fulfilled = (b) => b.mode !== 'zen' && b.goals.every((g) => g.current >= g.target);

function resolveWave(b, groups, a, relayed, depth) {
  const wave = expandHits(b, groups, a, relayed);
  const rays = groups.flatMap((g) => g.spokes);
  Object.assign(wave, { type: 'wave', depth, rays, cleared: [], opened: [], cracked: [], spawns: [], groups });
  if (rays.length >= 2) earn(b, 'double');
  if (groups.some((g) => g.diameter)) earn(b, 'diameter');
  if (wave.combo) earn(b, 'combo', wave.combo);
  const crack = (i, c) => {
    wave.cracked.push(i);
    if (--c.sugar === 0) earn(b, 'sugar');
    b.score += 40 * depth;
  };
  for (const i of wave.hits) {
    const c = b.cells[i],
      p = c.piece;
    if (c.lock) {
      c.lock = 0;
      wave.opened.push(i);
      earn(b, 'lock');
    }
    if (wave.pry) continue;
    if (c.sugar) {
      crack(i, c);
      continue;
    }
    if (!p || p.kind === 'carrot') continue;
    if (c.leaf && --c.leaf === 0) earn(b, 'leaf');
    earn(b, 'color', p.color);
    earn(b, 'serve');
    b.score += (p.special ? 100 : 30) * depth;
    wave.cleared.push(i);
    c.piece = null;
  }
  for (const i of wave.splash) crack(i, b.cells[i]);
  for (const g of groups)
    if (g.special) {
      const i = g.anchor;
      b.cells[i].piece = makePiece(b, g.color, g.special);
      wave.spawns.push({ i, special: g.special });
      earn(b, 'create', g.special);
    }
  b.maxCombo = Math.max(b.maxCombo, depth);
  return wave;
}

// 不补包时空位表示未知，允许预览确定的落子、配送、下一波配色，无需访问 RNG。
function settle(b, emit) {
  const n = b.sectors;
  for (;;) {
    const moves = [],
      deliveries = [];
    for (let s = 0; s < n; s++) {
      let target = s;
      for (let i = s; i < 3 * n; i += n) {
        const c = b.cells[i];
        if (!c.piece) continue;
        if (i !== target) {
          moves.push({ from: i, to: target });
          b.cells[target].piece = c.piece;
          b.cells[target].sugar = c.sugar;
          c.piece = null;
          c.sugar = 0;
        }
        target += n;
      }
      if (b.cells[s].piece?.kind === 'carrot') deliveries.push(s);
    }
    if (moves.length) emit({ type: 'fall', moves });
    if (!deliveries.length) return;
    for (const i of deliveries) {
      b.cells[i].piece = null;
      earn(b, 'carrot');
      b.score += 300;
    }
    emit({ type: 'deliver', deliveries });
  }
}

function prepare(b, input) {
  const a = normalizeAction(b, input);
  if (!a) return null;
  const work = cloneState(b);
  moveLayer(work, a);
  const groups = ['rotate', 'swap'].includes(a.type) ? findMatches(work, a) : [];
  if (
    !groups.length &&
    (a.type === 'rotate' ||
      (a.type === 'swap' && !work.cells[a.from].piece.special && !work.cells[a.to].piece.special))
  )
    return null;
  return { work, a, groups };
}

export function previewAction(b, input) {
  const prep = prepare(b, input);
  if (!prep) return null;
  const { work, a, groups } = prep;
  const wave = resolveWave(work, groups, a, new Set(), 1);
  const deliveries = [],
    falls = [];
  settle(work, (e) => {
    if (e.deliveries) deliveries.push(...e.deliveries);
    if (e.moves) falls.push(...e.moves);
  });
  const next = findMatches(work);
  return { ...wave, action: a, deliveries, falls, next, projected: work, win: fulfilled(work) };
}

export function executeAction(b, input, { record = true } = {}) {
  const prep = prepare(b, input);
  if (!prep) return { ok: false, state: b, events: [] };
  const { work: w, a } = prep;
  const events = [],
    relayed = new Set(),
    rng = new SeededRng(w.rngState);
  const emit = (e) => {
    if (record) events.push({ ...e, after: cloneState(w) });
  };
  if (a.type === 'chopsticks') w.tools.chopsticks--;
  else {
    if (w.mode !== 'zen') w.movesLeft--;
    w.turnsPlayed++;
  }
  emit({ type: 'move', action: a });
  let groups = prep.groups,
    depth = 0,
    firstWave;
  do {
    depth++;
    const wave = resolveWave(w, groups, depth === 1 ? a : { type: 'cascade' }, relayed, depth);
    if (depth === 1) firstWave = wave;
    emit(wave);
    settle(w, emit);
    const moves = [];
    for (let i = 0; i < w.cells.length; i++) {
      const c = w.cells[i];
      if (c.piece) continue;
      c.piece = makePiece(w, rng.pick(w.colors));
      // 过长连锁只抑制新补位，绝不撤销已经落成的匹配。
      if (depth >= 8) {
        const p = palette(w);
        for (const color of rng.shuffleInPlace([...w.colors])) {
          p[i] = color;
          if (!hasPattern(p, w.sectors)) {
            c.piece = { ...c.piece, color };
            break;
          }
        }
      }
      moves.push({ from: (i % w.sectors) + 3 * w.sectors, to: i });
    }
    // 只重新抽取尚未展示的新包，已在盘上的棋子与确定性连消绝不改变。
    for (let retry = 0; ; retry++) {
      groups = findMatches(w);
      if (
        groups.length ||
        !moves.length ||
        fulfilled(w) ||
        retry === 12 ||
        depth >= 8 ||
        enumerateActions(w, 1).length
      )
        break;
      for (const { to } of moves) {
        const c = w.cells[to];
        c.piece = { ...c.piece, color: rng.pick(w.colors) };
      }
    }
    if (moves.length) emit({ type: 'refill', moves });
    if (depth > 128 && groups.length) throw Error('异常连锁 ' + b.seed);
  } while (groups.length);
  let recovery = null;
  if (fulfilled(w)) w.status = 'won';
  else if (w.mode !== 'zen' && w.movesLeft <= 0) w.status = 'lost';
  else {
    recovery = ensurePlayableBoard(w, rng);
    if (recovery) emit({ type: 'shuffle', reason: recovery });
  }
  w.rngState = rng.getState();
  return { ok: true, state: w, events, firstWave, recovery, maxComboThisTurn: depth };
}
export const executeRotate = (b, ring, delta) => executeAction(b, { type: 'rotate', ring, delta });
export const executeRadialSwap = (b, from, to) => executeAction(b, { type: 'swap', from, to });
export const executeSpecialCombo = (b, from, to) => executeAction(b, { type: 'combo', from, to });
export const executeActivateSpecial = (b, from) => executeAction(b, { type: 'activate', from });

export function computeStars(b) {
  if (b.status !== 'won') return 0;
  // 谜题限步本身就是挑战，按题设用完最后一步也得满印。
  if (b.mode === 'puzzle') return 3;
  const left = b.movesLeft - b.bonusMovesGranted;
  return left >= b.initialMoves * 0.35 ? 3 : left >= b.initialMoves * 0.15 ? 2 : 1;
}
export function grantExtraMoves(b, count = 3) {
  if (b.status !== 'lost' || b.mode !== 'campaign' || !Number.isInteger(count) || count < 1) return b;
  const w = cloneState(b),
    rng = new SeededRng(w.rngState);
  w.status = 'playing';
  w.movesLeft += count;
  w.bonusMovesGranted += count;
  ensurePlayableBoard(w, rng);
  w.rngState = rng.getState();
  return w;
}
// 余步加餐只产生演出副本，正式成绩取自原局。
export function executeBonusFinish(b) {
  if (b.status !== 'won' || !b.movesLeft) return { ok: false, state: b, events: [] };
  const w = cloneState(b),
    events = [];
  w.score += 100 * w.movesLeft;
  w.movesLeft = 0;
  events.push({ type: 'bonus', portions: b.movesLeft, after: w });
  return { ok: true, state: w, events };
}
