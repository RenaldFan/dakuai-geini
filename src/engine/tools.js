import { SeededRng } from './rng.js';
import { cloneState, movable, shuffleBoard } from './board.js';
import { slot } from './constants.js';
import { executeAction } from './resolve.js';

export function getShareTargets(b, pos) {
  const i = slot(b, pos),
    c = b.cells[i];
  if (!b.tools.share || !movable(c) || !['wind', 'bomb', 'fly'].includes(c.piece.special)) return [];
  return b.cells.flatMap((t, j) =>
    movable(t) && !t.piece.special && c.piece.color === t.piece.color ? [j] : []
  );
}
export function getShareSources(b) {
  return b.cells.flatMap((c, i) => (getShareTargets(b, i).length ? [i] : []));
}
export function executeShareHalf(b, src, dst) {
  const from = slot(b, src),
    to = slot(b, dst);
  if (b.status !== 'playing' || !getShareTargets(b, from).includes(to))
    return { ok: false, state: b, events: [] };
  const w = cloneState(b);
  w.cells[to].piece = { ...w.cells[to].piece, special: w.cells[from].piece.special };
  w.tools.share--;
  return { ok: true, state: w, events: [{ type: 'share', from, to, after: w }] };
}
export const executeChopsticks = (b, from) => executeAction(b, { type: 'chopsticks', from });
export function executeFan(b) {
  if (b.status !== 'playing' || !b.tools.fan) return { ok: false, state: b, events: [] };
  const w = cloneState(b),
    rng = new SeededRng(b.rngState);
  const reason = shuffleBoard(w, rng);
  w.rngState = rng.getState();
  w.tools.fan--;
  return { ok: true, state: w, events: [{ type: 'shuffle', reason, after: w }] };
}
