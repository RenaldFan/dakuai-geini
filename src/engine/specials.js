import { at, ringOf, neighbors } from './constants.js';

// 目标只取决于眼前盘面。同分时按槽号排，避免飞行路线在手下跳动。
export function pickPlaneTargets(b, count, exclude) {
  const n = b.sectors;
  return b.cells
    .map((c, i) => {
      if (!c.piece || c.piece.kind === 'carrot' || exclude.has(i)) return null;
      const escort = [i + n, i + 2 * n].some((j) => b.cells[j]?.piece?.kind === 'carrot');
      const order = b.goals.some(
        (g) => g.current < g.target && g.type === 'color' && g.color === c.piece.color
      );
      return {
        i,
        value:
          (escort ? 200 : 0) +
          c.lock * 120 +
          Number(!!c.sugar) * 65 +
          Number(!!c.leaf) * 55 +
          (c.piece.special ? 32 : 0) +
          (c.dish ? 18 : 0) +
          (order ? 12 : 0),
      };
    })
    .filter(Boolean)
    .sort((a, z) => z.value - a.value || a.i - z.i)
    .slice(0, count)
    .map((t) => t.i);
}
export function getComboKind(a, b) {
  return [a, b].sort().join('+');
}

export function expandHits(b, groups, action, relayed) {
  const n = b.sectors,
    hits = new Set(groups.flatMap((g) => g.cells)),
    fired = new Set(),
    paths = [],
    splash = new Set();
  const { type, from, to } = action;
  // 竹筷先撬扣，下一次命中才触及扣下的包或脆盖。
  if (type === 'chopsticks' && b.cells[from].lock)
    return { hits: [from], splash: [], paths: [], combo: null, fired: [], pry: true };
  const circle = (r) => {
    for (let j = 0; j < n; j++) hits.add(r * n + j);
  };
  const burst = (i, width = 1) => {
    for (let r = 0; r < 3; r++) for (let d = -width; d <= width; d++) hits.add(at(b, r, i + d));
  };
  const bestColor = () =>
    b.colors
      .map((color) => ({
        color,
        score:
          b.cells.reduce((v, c) => v + Number(c.piece?.color === color) * (1 + c.leaf + c.lock), 0) +
          (b.goals.some((g) => g.type === 'color' && g.color === color && g.current < g.target) ? 10 : 0),
      }))
      .sort((a, z) => z.score - a.score)[0].color;
  const ofColor = (color) => b.cells.flatMap((c, i) => (c.piece?.color === color ? [i] : []));
  const fly = (i, count = 1, payload = null) => {
    for (const t of pickPlaneTargets(b, count, hits)) {
      paths.push({ kind: 'fly', from: i, to: t, payload });
      hits.add(t);
      if (payload === 'wind') circle(ringOf(b, t));
      if (payload === 'bomb') burst(t);
    }
  };
  let combo = null;
  if (type === 'combo') {
    const a = b.cells[from].piece,
      z = b.cells[to].piece;
    combo = getComboKind(a.special, z.special);
    hits.add(from);
    hits.add(to);
    fired.add(from);
    fired.add(to);
    const r = ringOf(b, to),
      other = ringOf(b, from);
    switch (combo) {
      case 'wind+wind':
        circle(r);
        circle(r === other ? (r === 0 ? 1 : r - 1) : other);
        break;
      case 'bomb+wind':
        circle(r);
        burst(to);
        break;
      case 'bomb+bomb':
        burst(to, 2);
        break;
      case 'fly+wind':
        fly(to, 1, 'wind');
        break;
      case 'bomb+fly':
        fly(to, 1, 'bomb');
        break;
      case 'fly+fly':
        fly(to, 3);
        break;
      case 'king+king':
        b.cells.forEach((_, i) => hits.add(i));
        break;
      default: {
        const source = a.special === 'king' ? z : a;
        const targets = ofColor(source.color);
        for (const i of targets) {
          hits.add(i);
          if (b.cells[i].sugar) continue;
          if (source.special === 'bomb') burst(i);
          if (source.special === 'wind') circle(ringOf(b, i));
        }
        if (source.special === 'fly') fly(to, Math.max(3, Math.min(8, targets.length)));
      }
    }
  }
  if (type === 'activate' || type === 'chopsticks') hits.add(from);
  if (type === 'swap') for (const i of [from, to]) if (b.cells[i].piece.special) hits.add(i);
  for (const g of groups)
    for (const i of g.cells) {
      for (const j of neighbors(b, i)) if (b.cells[j].sugar) splash.add(j);
    }
  // Set 的迭代会继续处理新加入的槽。消费的两个组合源不再引爆。
  for (const i of hits) {
    const { piece, sugar, dish } = b.cells[i];
    if (piece?.special && !sugar && !fired.has(i)) {
      fired.add(i);
      if (piece.special === 'wind') circle(ringOf(b, i));
      if (piece.special === 'bomb') burst(i);
      if (piece.special === 'fly') fly(i);
      if (piece.special === 'king') {
        const target =
          type === 'swap' && (i === from || i === to) ? b.cells[i === from ? to : from].piece.color : null;
        ofColor(target ?? bestColor()).forEach((j) => hits.add(j));
      }
    }
    if (dish && !relayed.has(dish)) {
      relayed.add(dish);
      const twin = b.cells.findIndex((c, j) => j !== i && c.dish === dish);
      if (twin >= 0 && !hits.has(twin)) {
        hits.add(twin);
        paths.push({ kind: 'dish', from: i, to: twin });
      }
    }
  }
  for (const i of hits) splash.delete(i);
  return { hits: [...hits], splash: [...splash], paths, combo, fired: [...fired] };
}
