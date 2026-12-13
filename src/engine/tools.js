import { SeededRng } from './rng.js';
import { shiftBlocks } from './board.js';

export function available(b, key) {
  if (!Object.hasOwn(b.tools, key) || !b.tools[key]) return false;
  if (key === 'rescue') return b.status === 'full';
  if (b.status !== 'playing') return false;
  if (key === 'move') return b.tray.length >= 3;
  if (key === 'undo') return !!b.undo;
  return new Set(b.tiles.filter((t) => t.zone === 'field').map((t) => t.kind)).size > 1;
}

export function useTool(b, key) {
  if (!available(b, key)) return null;
  const e = { type: key };
  if (key === 'move' || key === 'rescue') {
    e.ids = b.tray.splice(0, 3);
    e.ids.forEach((id, i) => {
      b.basket[i].push(id);
      b.tiles[id].zone = 'basket';
    });
    b.status = 'playing';
  } else if (key === 'undo') {
    const { id, slot } = b.undo;
    e.id = id;
    b.tray.splice(b.tray.indexOf(id), 1);
    const t = b.tiles[id];
    if (slot < 0) {
      t.zone = 'field';
      shiftBlocks(b.tiles, t, 1);
    } else {
      t.zone = 'basket';
      b.basket[slot].push(id);
    }
    b.steps--;
  } else {
    const field = b.tiles.filter((t) => t.zone === 'field');
    const rng = new SeededRng(b.seed ^ b.steps ^ 0x5ab167c);
    const faces = rng.shuffleInPlace(field.map((t) => t.kind));
    if (field.every((t, i) => t.kind === faces[i])) faces.push(faces.shift());
    field.forEach((t, i) => (t.kind = faces[i]));
  }
  b.tools[key] = 0;
  b.undo = null;
  return e;
}
