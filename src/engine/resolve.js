import { playable, shiftBlocks } from './board.js';

export function canPick(b, id) {
  const t = b.tiles[id];
  return (
    b.status === 'playing' &&
    !!t &&
    (playable(t) || (t.zone === 'basket' && b.basket.some((slot) => slot[slot.length - 1] === id)))
  );
}
export function pick(b, id, now = Date.now()) {
  if (!canPick(b, id)) return null;
  const t = b.tiles[id],
    k = t.kind;
  const slot = b.basket.findIndex((a) => a[a.length - 1] === id);
  if (slot === -1) shiftBlocks(b.tiles, t, -1);
  else b.basket[slot].pop();
  t.zone = 'tray';
  b.steps++;
  b.undo = { id, slot };
  const i = b.tray.findIndex((j) => b.tiles[j].kind === k);
  const count = i < 0 ? 0 : b.tray.filter((j) => b.tiles[j].kind === k).length;
  const at = count ? i + count : b.tray.length;
  b.tray.splice(at, 0, id);
  const event = { type: 'pick', id, at, inserted: b.tray.slice(), removed: [] };
  if (count === 2) {
    b.undo = null;
    event.removed = b.tray.splice(i, 3);
    for (const j of event.removed) b.tiles[j].zone = 'gone';
    b.cleared += 3;
    for (const a of b.tiles) if (a.ice) a.ice--;
    const last = b.lastMatch;
    b.combo = last && b.steps - last.step <= 3 ? b.combo + 1 : 1;
    event.love = last && k + last.kind === 1;
    event.vision = !!event.love || b.combo % 3 === 0;
    if (event.vision) b.vision = now + 4000;
    event.clutch = event.inserted.length === 7;
    b.lastMatch = { step: b.steps, kind: k };
    if (b.cleared === b.tiles.length) b.status = 'won';
  } else if (b.tray.length === 7) b.status = 'full';
  return event;
}
export function gold(b) {
  return Object.values(b.tools).every((v) => v === 1);
}
