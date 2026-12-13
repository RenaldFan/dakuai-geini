// Coordinates in half tiles. Each row is centered, with optional paired peaks.
const patterns = [
  [],
  ['2', '4', '5', '5'],
  ['1 1', '3', '5', '5', '4', '2'],
  ['4', '3', '2 2', '4', '3', '4'],
  ['5', '3', '5', '5', '3', '2'],
  ['1 1', '4', '5', '6', '5', '4'],
  ['1 1 1', '5', '6', '5', '4', '3', '2'],
  ['2 2', '3 3', '2 2', '2 2', '3 3', '2 2'],
  ['5', '7', '2 2', '2 2', '2 2', '7', '5'],
  ['1', '3', '4', '5', '5', '6', '7'],
  ['2 2', '6', '3 3', '7', '3 3', '6', '2 2'],
  ['1 1', '2 2', '2 2', '7', '7', '6', '4'],
  ['2 2', '3 3', '7', '7', '5', '3', '1'],
];
function lattice(shape) {
  const rows = patterns[shape],
    points = [];
  rows.forEach((row, r) => {
    const groups = row.split(' ').map(Number);
    groups.forEach((n, g) => {
      const dx = (2 * g + 1 - groups.length) * (groups.length === 3 ? 2 : shape === 11 ? 3 : 4);
      for (let i = 0; i < n; i++) {
        const x = dx + 2 * i + 1 - n,
          y = 2 * r + 1 - rows.length;
        let score = x * x + y * y;
        if ([7, 10, 11].includes(shape)) score = (Math.abs(x) - 3.5) ** 2 + (y + (shape === 11 ? 2 : 0)) ** 2;
        if (shape === 9) score = x * x + (y - 2) ** 2;
        if (shape === 8)
          score =
            Math.abs(Math.max(Math.abs(x), Math.abs(y)) - 4) * 8 +
            Math.abs(x * y) / 6 +
            (Math.abs(y) === 6 ? 1 : 0);
        if (shape === 12) score = (Math.abs(x) - 2) ** 2 + (y + 2) ** 2;
        points.push({ x, y, score });
      }
    });
  });
  return points.sort((a, b) => a.score - b.score || a.y - b.y || a.x - b.x);
}

export function layout(level) {
  const { shape, depth, total, stacks, height } = level;
  const points = lattice(shape),
    tiles = [];
  let left = total - height * stacks;
  function add(x, y, z, stack = -1) {
    tiles.push({ x, y, z, stack, id: tiles.length, kind: -1, ice: 0, leaf: false, zone: 'field' });
  }
  for (let z = 0; z < depth; z++) {
    const n = depth - z;
    const count =
      shape === 1 && depth === 3
        ? [16, 9, 5][z]
        : shape === 12 && depth === 11 && !z
          ? 33
          : Math.min(
              points.length,
              Math.round(left / n + Math.min(left / n - 3, (n - 1) * (shape === 8 ? 1.1 : 1.65)))
            );
    const [dx, dy] = [
      [0, 0],
      [0.5, -1],
      [-0.5, 0],
      [0, -0.5],
      [0.5, 0.5],
      [-0.5, -0.5],
    ][z % 6];
    for (const p of points.slice(0, count)) add(p.x + dx, p.y + dy, z);
    left -= count;
  }
  if (left) throw Error('阵型容量不足');
  for (let s = 0; s < stacks; s++)
    for (let z = 0; z < height; z++) add((s % 2 ? 1 : -1) * (s < 2 ? 4 : 6), 10, z, s);
  return tiles;
}
