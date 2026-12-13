import { SPECIAL, mod } from './constants.js';

export function palette(b) {
  return b.cells.map((c) => (c.sugar || !c.piece || c.piece.color === null ? -1 : c.piece.color));
}

// 枚举动作的快速布尔筛选和完整扫描使用相同的三种最小图案。
export function hasPattern(p, n) {
  for (let i = 0; i < 3 * n; i++) {
    const x = p[i];
    if (x < 0) continue;
    if (i < n && x === p[i + n] && x === p[i + 2 * n]) return true;
    const j = (i + 1) % n ? i + 1 : i + 1 - n;
    if (
      x === p[j] &&
      (x === p[(j + 1) % n ? j + 1 : j + 1 - n] || (i < 2 * n && x === p[i + n] && x === p[j + n]))
    )
      return true;
  }
  return false;
}

export function findMatches(b, action = null) {
  const n = b.sectors,
    p = palette(b),
    shapes = [],
    spokes = [];
  const add = (type, cells) => shapes.push({ type, cells });
  for (let r = 0; r < 3; r++) {
    const idx = (s) => r * n + mod(s, n);
    for (let s = 0; s < n; s++) {
      const i = idx(s),
        j = idx(s + 1),
        x = p[i];
      if (x < 0) continue;
      if (!r && x === p[i + n] && x === p[i + 2 * n]) {
        spokes.push(s);
        add('spoke', [i, i + n, i + 2 * n]);
      }
      if (x !== p[j]) continue;
      if (r < 2 && x === p[i + n] && x === p[j + n]) add('fan', [i, j, i + n, j + n]);
      // 只有游程首格启动。全圈同色时只在 0 号启动。
      if (p[idx(s - 1)] === x && (s !== 0 || !p.slice(i, i + n).every((v) => v === x))) continue;
      const cells = [i, j];
      while (cells.length < n && p[idx(s + cells.length)] === x) cells.push(idx(s + cells.length));
      if (cells.length >= 3) add('arc', cells);
    }
  }
  // 允许两条不同口味的对径线共同合成，不能把隔开的普通线误并。
  for (const s of spokes) if (s < n / 2 && spokes.includes(s + n / 2)) add('diameter', [s, s + n / 2]);
  const groups = [];
  for (const shape of shapes) {
    const group = { cells: new Set(shape.cells), shapes: [shape] };
    for (let k = groups.length - 1; k >= 0; k--) {
      const old = groups[k];
      if (!shape.cells.some((i) => old.cells.has(i))) continue;
      for (const i of old.cells) group.cells.add(i);
      group.shapes.push(...old.shapes);
      groups.splice(k, 1);
    }
    groups.push(group);
  }
  return groups.map((g) => {
    const cells = [...g.cells].sort((a, b) => a - b);
    const arcs = g.shapes.filter((t) => t.type === 'arc').sort((a, b) => b.cells.length - a.cells.length);
    const rays = g.shapes.filter((t) => t.type === 'spoke');
    const diameter = g.shapes.some((t) => t.type === 'diameter');
    const cross = arcs.flatMap((t) => t.cells).find((i) => rays.some((t) => t.cells.includes(i)));
    const arc = arcs[0]?.cells || [];
    let special = null,
      shape = arc.length ? 'arc' : 'spoke';
    if (arc.length >= 5) {
      special = SPECIAL.KING;
      shape = 'five';
    } else if (diameter || cross != null) {
      special = SPECIAL.BOMB;
      shape = diameter ? 'diameter' : 'cross';
    } else if (arc.length === 4) {
      special = SPECIAL.WIND;
      shape = 'four';
    } else if (g.shapes.some((t) => t.type === 'fan')) {
      special = SPECIAL.FLY;
      shape = 'fan';
    }
    const preferred =
      action?.type === 'swap' ? [action.to, action.from].find((i) => g.cells.has(i)) : undefined;
    const anchor =
      preferred ?? cross ?? (diameter ? n + cells[0] : arc[Math.floor(arc.length / 2)]) ?? cells[0];
    return { cells, special, anchor, shape, diameter, spokes: rays.map((t) => t.cells[0]), color: p[anchor] };
  });
}
