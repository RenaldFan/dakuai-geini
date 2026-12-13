import { enumerateActions } from './board.js';
import { ringOf } from './constants.js';
import { previewAction } from './resolve.js';

export function evaluateAction(b, a) {
  const p = previewAction(b, a);
  if (!p) return null;
  const delta = p.projected.goals.reduce((s, g, i) => {
    const progress = g.current - b.goals[i].current;
    return (
      s + progress * ({ carrot: 220, lock: 130, sugar: 95, leaf: 64, create: 110, color: 24 }[g.type] || 25)
    );
  }, 0);
  const escort = p.falls.reduce(
    (s, m) =>
      s + (p.projected.cells[m.to]?.piece?.kind === 'carrot' ? (ringOf(b, m.from) - ringOf(b, m.to)) * 65 : 0),
    0
  );
  const score =
    Number(p.win) * 1e6 +
    delta +
    escort +
    100 * p.deliveries.length +
    40 * p.opened.length +
    p.rays.length * 7 +
    p.cracked.length * 31 +
    p.spawns.length * 25 +
    p.next.length * 22 +
    p.cleared.length * 3 +
    (p.combo ? 34 : 0) +
    (p.rays.length >= 2 ? 25 : 0);
  return { ...a, score, win: p.win, cleared: p.cleared.length };
}
export function findBestHint(b) {
  let best = null;
  for (const a of enumerateActions(b)) {
    const e = evaluateAction(b, a);
    if (e && (!best || e.score > best.score)) best = e;
  }
  return best;
}
