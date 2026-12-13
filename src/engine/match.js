/**
 * 匹配扫描器：直线 3/4/5+、L/T/十字、2×2 方块识别，并按优先级合并重叠分量。
 * 优先级：直线 5+ (彩虹糖罐) > L/T/十字 (爆浆泡芙) > 直线 4 (擀面棒饼) > 2×2 (猫爪飞饼) > 普通 3 连
 */
import { SPECIAL, cellKey, parseCellKey } from './constants.js';

function isMatchable(state, r, c) {
  if (r < 0 || r >= state.rows || c < 0 || c >= state.cols) return false;
  const cell = state.grid[r][c];
  if (!cell || !cell.active || cell.shell > 0 || !cell.piece) return false;
  if (cell.piece.kind !== 'normal' || cell.piece.special === SPECIAL.RAINBOW) return false;
  return cell.piece.color !== null;
}

function colorAt(state, r, c) {
  return state.grid[r][c].piece.color;
}

/**
 * 扫描当前棋盘所有匹配，返回连通分量数组：
 * [{
 *   color: number,
 *   cells: [{ r, c }],
 *   special: null | 'rainbow' | 'bomb' | 'line_h' | 'line_v' | 'plane',
 *   spawnAnchor: { r, c } | null, // 若不传 swapContext，默认按规则取交点/中心
 *   shape: 'line5' | 'lt' | 'line4' | 'square2x2' | 'line3'
 * }]
 */
export function findMatches(state, swapContext = null) {
  const shapes = [];

  // 1. 横向直线 >= 3
  for (let r = 0; r < state.rows; r++) {
    let c = 0;
    while (c < state.cols) {
      if (!isMatchable(state, r, c)) {
        c++;
        continue;
      }
      const color = colorAt(state, r, c);
      let end = c + 1;
      while (end < state.cols && isMatchable(state, r, end) && colorAt(state, r, end) === color) {
        end++;
      }
      const len = end - c;
      if (len >= 3) {
        const cells = [];
        for (let k = c; k < end; k++) cells.push({ r, c: k });
        shapes.push({ type: 'h', len, color, cells });
      }
      c = end;
    }
  }

  // 2. 纵向直线 >= 3
  for (let c = 0; c < state.cols; c++) {
    let r = 0;
    while (r < state.rows) {
      if (!isMatchable(state, r, c)) {
        r++;
        continue;
      }
      const color = colorAt(state, r, c);
      let end = r + 1;
      while (end < state.rows && isMatchable(state, end, c) && colorAt(state, end, c) === color) {
        end++;
      }
      const len = end - r;
      if (len >= 3) {
        const cells = [];
        for (let k = r; k < end; k++) cells.push({ r: k, c });
        shapes.push({ type: 'v', len, color, cells });
      }
      r = end;
    }
  }

  // 3. 2×2 同色方块
  for (let r = 0; r < state.rows - 1; r++) {
    for (let c = 0; c < state.cols - 1; c++) {
      if (
        isMatchable(state, r, c) &&
        isMatchable(state, r, c + 1) &&
        isMatchable(state, r + 1, c) &&
        isMatchable(state, r + 1, c + 1)
      ) {
        const color = colorAt(state, r, c);
        if (
          colorAt(state, r, c + 1) === color &&
          colorAt(state, r + 1, c) === color &&
          colorAt(state, r + 1, c + 1) === color
        ) {
          shapes.push({
            type: 'sq',
            len: 4,
            color,
            cells: [
              { r, c },
              { r, c: c + 1 },
              { r: r + 1, c },
              { r: r + 1, c: c + 1 },
            ],
          });
        }
      }
    }
  }

  if (shapes.length === 0) return [];

  // 按共享格子合并同色形状为连通分量
  const visited = new Array(shapes.length).fill(false);
  const shapeKeySets = shapes.map((s) => new Set(s.cells.map((p) => cellKey(p.r, p.c))));
  const components = [];

  for (let i = 0; i < shapes.length; i++) {
    if (visited[i]) continue;
    visited[i] = true;
    const queue = [i];
    const groupShapes = [];
    const cellSet = new Set();

    while (queue.length > 0) {
      const idx = queue.shift();
      groupShapes.push(shapes[idx]);
      for (const k of shapeKeySets[idx]) cellSet.add(k);

      for (let j = 0; j < shapes.length; j++) {
        if (visited[j] || shapes[j].color !== shapes[idx].color) continue;
        let overlaps = false;
        for (const k of shapeKeySets[j]) {
          if (shapeKeySets[idx].has(k)) {
            overlaps = true;
            break;
          }
        }
        if (overlaps) {
          visited[j] = true;
          queue.push(j);
        }
      }
    }

    const cells = [...cellSet]
      .map(parseCellKey)
      .sort((a, b) => (a.r !== b.r ? a.r - b.r : a.c - b.c));

    const hRuns = groupShapes.filter((s) => s.type === 'h');
    const vRuns = groupShapes.filter((s) => s.type === 'v');
    const squares = groupShapes.filter((s) => s.type === 'sq');
    const maxH = hRuns.reduce((m, s) => Math.max(m, s.len), 0);
    const maxV = vRuns.reduce((m, s) => Math.max(m, s.len), 0);

    let special = SPECIAL.NONE;
    let shape = 'line3';
    let preferredAnchor = null;

    if (maxH >= 5 || maxV >= 5) {
      special = SPECIAL.RAINBOW;
      shape = 'line5';
      const longest = [...hRuns, ...vRuns].sort((a, b) => b.len - a.len)[0];
      preferredAnchor = longest.cells[Math.floor(longest.cells.length / 2)];
    } else if (hRuns.length > 0 && vRuns.length > 0) {
      special = SPECIAL.BOMB;
      shape = 'lt';
      // 找横纵交点
      const hSet = new Set(hRuns.flatMap((s) => s.cells.map((p) => cellKey(p.r, p.c))));
      for (const v of vRuns) {
        for (const p of v.cells) {
          if (hSet.has(cellKey(p.r, p.c))) {
            preferredAnchor = p;
            break;
          }
        }
        if (preferredAnchor) break;
      }
    } else if (maxH === 4 || maxV === 4) {
      shape = 'line4';
      if (maxH === 4) {
        special = SPECIAL.LINE_H;
        const run = hRuns.find((s) => s.len === 4);
        preferredAnchor = run.cells[1];
      } else {
        special = SPECIAL.LINE_V;
        const run = vRuns.find((s) => s.len === 4);
        preferredAnchor = run.cells[1];
      }
    } else if (squares.length > 0) {
      special = SPECIAL.PLANE;
      shape = 'square2x2';
      preferredAnchor = squares[0].cells[0];
    }

    // 确定生成落点：优先 swapTo > swapFrom > preferredAnchor > cells[0]
    let spawnAnchor = null;
    if (special !== SPECIAL.NONE) {
      const inComp = (pt) => pt && cellSet.has(cellKey(pt.r, pt.c));
      if (swapContext && inComp(swapContext.to)) {
        spawnAnchor = { r: swapContext.to.r, c: swapContext.to.c };
      } else if (swapContext && inComp(swapContext.from)) {
        spawnAnchor = { r: swapContext.from.r, c: swapContext.from.c };
      } else {
        spawnAnchor = preferredAnchor ? { ...preferredAnchor } : { ...cells[0] };
      }
    }

    components.push({
      color: groupShapes[0].color,
      cells,
      special,
      spawnAnchor,
      shape,
    });
  }

  return components;
}
