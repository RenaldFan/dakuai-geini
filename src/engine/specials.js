/**
 * 特殊棋子目标选择、10 种两两组合范围计算、预览与单波爆破/餐垫传递展开。
 */
import {
  SPECIAL,
  isLineSpecial,
  cellKey,
  parseCellKey,
} from './constants.js';
import { getCell, isActiveCell, getTwinPlacemat, getOrthogonalNeighbors } from './board.js';

/**
 * 为猫爪飞饼按固定优先级确定性挑选最多 count 个目标格。
 * 优先级：
 * 1. 直接阻挡牛奶瓶下落的同列障碍/棋子（如有未完成牛奶目标）
 * 2. 未完成的糖壳格（优先角落/边缘、邻格少、剩余1层）
 * 3. 未完成的奶油格（优先角落/边缘、邻格少、剩余1层）
 * 4. 未完成的颜色收集格（优先位于餐垫或边缘的对应色块）
 * 5. 可引爆的场内特殊棋子
 * 6. 任意有效非牛奶格
 */
export function pickPlaneTargets(state, count = 1, excludeKeys = new Set()) {
  const goalNeed = {
    milk: false,
    shell: false,
    cream: false,
    colors: new Set(),
  };
  for (const g of state.goals) {
    if (g.current >= g.target) continue;
    if (g.type === 'milk') goalNeed.milk = true;
    else if (g.type === 'shell') goalNeed.shell = true;
    else if (g.type === 'cream') goalNeed.cream = true;
    else if (g.type === 'color') goalNeed.colors.add(g.color);
  }

  // 找出所有位于牛奶瓶正下方的格子（按距离越近分越高）
  const underMilkScore = new Map();
  if (goalNeed.milk) {
    for (let r = 0; r < state.rows; r++) {
      for (let c = 0; c < state.cols; c++) {
        const cell = state.grid[r][c];
        if (!cell.active || !cell.piece || cell.piece.kind !== 'milk') continue;
        for (let rr = r + 1; rr < state.rows; rr++) {
          const below = state.grid[rr][c];
          if (!below.active) break;
          if (below.piece && below.piece.kind === 'milk') continue;
          const k = cellKey(rr, c);
          const dist = rr - r;
          const bonus = 1000 - dist * 15 + (below.shell > 0 ? 120 : 0);
          if (!underMilkScore.has(k) || bonus > underMilkScore.get(k)) {
            underMilkScore.set(k, bonus);
          }
        }
      }
    }
  }

  const candidates = [];
  for (let r = 0; r < state.rows; r++) {
    for (let c = 0; c < state.cols; c++) {
      const k = cellKey(r, c);
      if (excludeKeys.has(k)) continue;
      const cell = state.grid[r][c];
      if (!cell.active) continue;
      // 配送物本身不能被飞饼直接消除
      if (cell.piece && cell.piece.kind === 'milk') continue;

      const neighbors = getOrthogonalNeighbors(state, r, c);
      const movableNeighbors = neighbors.filter((nb) => {
        const nc = state.grid[nb.r][nb.c];
        return nc.shell === 0 && nc.piece && nc.piece.kind !== 'milk';
      }).length;
      const isolationBonus = (4 - movableNeighbors) * 18;
      const edgeBonus =
        (r === 0 || r === state.rows - 1 ? 10 : 0) +
        (c === 0 || c === state.cols - 1 ? 10 : 0);

      let score = 10;

      if (underMilkScore.has(k)) {
        score = Math.max(score, 5000 + underMilkScore.get(k));
      }
      if (goalNeed.shell && cell.shell > 0) {
        const oneHitFinish = cell.shell === 1 ? 60 : 0;
        score = Math.max(score, 4200 + oneHitFinish + isolationBonus + edgeBonus);
      }
      if (goalNeed.cream && cell.cream > 0) {
        const oneHitFinish = cell.cream === 1 ? 50 : 0;
        const shellPenalty = cell.shell > 0 ? -40 : 0;
        score = Math.max(score, 3600 + oneHitFinish + shellPenalty + isolationBonus + edgeBonus);
      }
      if (
        cell.shell === 0 &&
        cell.piece &&
        cell.piece.kind === 'normal' &&
        cell.piece.color !== null &&
        goalNeed.colors.has(cell.piece.color)
      ) {
        score = Math.max(score, 2800 + isolationBonus + (cell.placemat ? 40 : 0));
      }
      // 如果在餐垫上且对面有急需目标
      if (cell.placemat > 0) {
        const twin = getTwinPlacemat(state, r, c);
        if (twin) {
          const tc = state.grid[twin.r][twin.c];
          if ((goalNeed.shell && tc.shell > 0) || (goalNeed.cream && tc.cream > 0)) {
            score = Math.max(score, 2200);
          }
        }
      }
      if (cell.shell === 0 && cell.piece && cell.piece.special) {
        score = Math.max(score, 1200);
      }

      candidates.push({ r, c, score });
    }
  }

  candidates.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (a.r !== b.r) return a.r - b.r;
    return a.c - b.c;
  });

  return candidates.slice(0, count).map(({ r, c }) => ({ r, c }));
}

export function pickMostValuableColor(state) {
  const counts = new Map();
  for (const col of state.colors) counts.set(col, 0);
  for (let r = 0; r < state.rows; r++) {
    for (let c = 0; c < state.cols; c++) {
      const cell = state.grid[r][c];
      if (!cell.active || cell.shell > 0 || !cell.piece) continue;
      if (cell.piece.kind === 'normal' && cell.piece.color !== null) {
        counts.set(cell.piece.color, (counts.get(cell.piece.color) || 0) + 1);
      }
    }
  }

  // 优先未完成的目标色，否则选数量最多的颜色
  const needed = new Set(
    state.goals
      .filter((g) => g.type === 'color' && g.current < g.target)
      .map((g) => g.color)
  );

  let bestColor = state.colors[0];
  let bestScore = -1;
  for (const col of state.colors) {
    const cnt = counts.get(col) || 0;
    const score = cnt + (needed.has(col) && cnt > 0 ? 100 : 0);
    if (score > bestScore) {
      bestScore = score;
      bestColor = col;
    }
  }
  return bestColor;
}

function addLineCells(state, r, c, orientation, targetSet) {
  if (orientation === SPECIAL.LINE_H) {
    for (let cc = 0; cc < state.cols; cc++) {
      if (isActiveCell(state, r, cc)) targetSet.add(cellKey(r, cc));
    }
  } else {
    for (let rr = 0; rr < state.rows; rr++) {
      if (isActiveCell(state, rr, c)) targetSet.add(cellKey(rr, c));
    }
  }
}

function addBoxCells(state, centerR, centerC, radius, targetSet) {
  for (let dr = -radius; dr <= radius; dr++) {
    for (let dc = -radius; dc <= radius; dc++) {
      const rr = centerR + dr;
      const cc = centerC + dc;
      if (isActiveCell(state, rr, cc)) targetSet.add(cellKey(rr, cc));
    }
  }
}

function getAllUnlockedOfColor(state, color, excludeKeys = new Set()) {
  const list = [];
  for (let r = 0; r < state.rows; r++) {
    for (let c = 0; c < state.cols; c++) {
      const k = cellKey(r, c);
      if (excludeKeys.has(k)) continue;
      const cell = state.grid[r][c];
      if (!cell.active || cell.shell > 0 || !cell.piece) continue;
      if (cell.piece.kind === 'normal' && cell.piece.color === color) {
        list.push({ r, c });
      }
    }
  }
  return list;
}

/**
 * 识别两个相邻特殊棋子的组合类型（用于结算与预览）。
 */
export function getComboKind(specA, specB) {
  if (!specA || !specB) return null;
  const a = isLineSpecial(specA) ? 'line' : specA;
  const b = isLineSpecial(specB) ? 'line' : specB;
  const pair = [a, b].sort().join('+');
  return pair;
  // 可能取值（共10种）：
  // 'line+line', 'bomb+line', 'line+plane', 'line+rainbow',
  // 'bomb+bomb', 'bomb+plane', 'bomb+rainbow',
  // 'plane+plane', 'plane+rainbow', 'rainbow+rainbow'
}

/**
 * 展开特殊组合（或彩虹+普通色块）的首波命中与视觉特效事件。
 * 返回 { hits: Set<string>, fx: Array<object>, consumed: Array<{r,c}>, comboKind: string }
 */
export function expandSpecialSwap(state, from, to) {
  const cellA = state.grid[from.r][from.c];
  const cellB = state.grid[to.r][to.c];
  const pA = cellA.piece;
  const pB = cellB.piece;
  const hits = new Set();
  const fx = [];
  const consumed = [from, to];

  const ar = to.r;
  const ac = to.c;
  const exclude = new Set([cellKey(from.r, from.c), cellKey(to.r, to.c)]);

  // 情况 1：双特殊棋子组合（全部 10 种）
  if (pA.special && pB.special) {
    const comboKind = getComboKind(pA.special, pB.special);
    hits.add(cellKey(from.r, from.c));
    hits.add(cellKey(to.r, to.c));

    if (comboKind === 'line+line') {
      addLineCells(state, ar, ac, SPECIAL.LINE_H, hits);
      addLineCells(state, ar, ac, SPECIAL.LINE_V, hits);
      fx.push({ type: 'combo_cross', r: ar, c: ac, width: 1 });
    } else if (comboKind === 'bomb+line') {
      for (let d = -1; d <= 1; d++) {
        if (ar + d >= 0 && ar + d < state.rows) {
          addLineCells(state, ar + d, ac, SPECIAL.LINE_H, hits);
        }
        if (ac + d >= 0 && ac + d < state.cols) {
          addLineCells(state, ar, ac + d, SPECIAL.LINE_V, hits);
        }
      }
      fx.push({ type: 'combo_cross', r: ar, c: ac, width: 3 });
    } else if (comboKind === 'bomb+bomb') {
      addBoxCells(state, ar, ac, 2, hits);
      fx.push({ type: 'combo_bomb', r: ar, c: ac, radius: 2 });
    } else if (comboKind === 'plane+plane') {
      const targets = pickPlaneTargets(state, 3, exclude);
      for (const t of targets) {
        hits.add(cellKey(t.r, t.c));
      }
      fx.push({ type: 'plane_flight', from: { r: ar, c: ac }, targets, payload: null });
    } else if (comboKind === 'line+plane') {
      const lineSpec = isLineSpecial(pA.special) ? pA.special : pB.special;
      const targets = pickPlaneTargets(state, 1, exclude);
      if (targets.length > 0) {
        const t = targets[0];
        addLineCells(state, t.r, t.c, lineSpec, hits);
        fx.push({ type: 'plane_flight', from: { r: ar, c: ac }, targets, payload: lineSpec });
      }
    } else if (comboKind === 'bomb+plane') {
      const targets = pickPlaneTargets(state, 1, exclude);
      if (targets.length > 0) {
        const t = targets[0];
        addBoxCells(state, t.r, t.c, 1, hits);
        fx.push({ type: 'plane_flight', from: { r: ar, c: ac }, targets, payload: SPECIAL.BOMB });
      }
    } else if (comboKind === 'rainbow+rainbow') {
      for (let r = 0; r < state.rows; r++) {
        for (let c = 0; c < state.cols; c++) {
          if (state.grid[r][c].active) {
            hits.add(cellKey(r, c));
          }
        }
      }
      fx.push({ type: 'combo_supernova', r: ar, c: ac });
    } else if (comboKind === 'line+rainbow') {
      const other = pA.special === SPECIAL.RAINBOW ? pB : pA;
      const targetColor = other.color !== null ? other.color : pickMostValuableColor(state);
      const matching = getAllUnlockedOfColor(state, targetColor, exclude);
      matching.forEach((pt, idx) => {
        const orient = idx % 2 === 0 ? SPECIAL.LINE_H : SPECIAL.LINE_V;
        addLineCells(state, pt.r, pt.c, orient, hits);
        fx.push({ type: 'line_blast', r: pt.r, c: pt.c, orientation: orient, color: targetColor });
      });
      fx.push({ type: 'rainbow_beam', from: { r: ar, c: ac }, targets: matching, color: targetColor, transform: 'line' });
    } else if (comboKind === 'bomb+rainbow') {
      const other = pA.special === SPECIAL.RAINBOW ? pB : pA;
      const targetColor = other.color !== null ? other.color : pickMostValuableColor(state);
      const matching = getAllUnlockedOfColor(state, targetColor, exclude);
      for (const pt of matching) {
        addBoxCells(state, pt.r, pt.c, 1, hits);
        fx.push({ type: 'bomb_blast', r: pt.r, c: pt.c, radius: 1, color: targetColor });
      }
      fx.push({ type: 'rainbow_beam', from: { r: ar, c: ac }, targets: matching, color: targetColor, transform: 'bomb' });
    } else if (comboKind === 'plane+rainbow') {
      const other = pA.special === SPECIAL.RAINBOW ? pB : pA;
      const targetColor = other.color !== null ? other.color : pickMostValuableColor(state);
      const matching = getAllUnlockedOfColor(state, targetColor, exclude);
      const planeCount = Math.max(3, Math.min(8, matching.length || 3));
      const targets = pickPlaneTargets(state, planeCount, exclude);
      for (const pt of matching) hits.add(cellKey(pt.r, pt.c));
      for (const t of targets) hits.add(cellKey(t.r, t.c));
      fx.push({ type: 'rainbow_beam', from: { r: ar, c: ac }, targets: matching, color: targetColor, transform: 'plane' });
      fx.push({ type: 'plane_flight', from: { r: ar, c: ac }, targets, payload: null });
    }

    return { hits, fx, consumed, comboKind };
  }

  // 情况 2：单彩虹糖罐与普通棋子交换
  if (pA.special === SPECIAL.RAINBOW || pB.special === SPECIAL.RAINBOW) {
    const rainbowPos = pA.special === SPECIAL.RAINBOW ? from : to;
    const otherPiece = pA.special === SPECIAL.RAINBOW ? pB : pA;
    const targetColor = otherPiece.color !== null ? otherPiece.color : pickMostValuableColor(state);
    hits.add(cellKey(rainbowPos.r, rainbowPos.c));
    const targets = getAllUnlockedOfColor(state, targetColor, new Set([cellKey(rainbowPos.r, rainbowPos.c)]));
    for (const pt of targets) hits.add(cellKey(pt.r, pt.c));
    fx.push({ type: 'rainbow_beam', from: rainbowPos, targets, color: targetColor, transform: null });
    return { hits, fx, consumed: [rainbowPos], comboKind: 'rainbow+normal' };
  }

  return null;
}

/**
 * 展开单枚特殊棋子的触发范围（不含再次连锁，连锁由 resolve.js 队列循环展开）。
 */
export function expandSingleSpecial(state, r, c, piece, alreadyTargeted = new Set()) {
  const hits = new Set([cellKey(r, c)]);
  const fx = [];
  if (!piece || !piece.special) return { hits, fx };

  if (piece.special === SPECIAL.LINE_H || piece.special === SPECIAL.LINE_V) {
    addLineCells(state, r, c, piece.special, hits);
    fx.push({ type: 'line_blast', r, c, orientation: piece.special, color: piece.color });
  } else if (piece.special === SPECIAL.BOMB) {
    addBoxCells(state, r, c, 1, hits);
    fx.push({ type: 'bomb_blast', r, c, radius: 1, color: piece.color });
  } else if (piece.special === SPECIAL.PLANE) {
    const exclude = new Set([...alreadyTargeted, cellKey(r, c)]);
    const targets = pickPlaneTargets(state, 1, exclude);
    if (targets.length > 0) {
      const t = targets[0];
      hits.add(cellKey(t.r, t.c));
      alreadyTargeted.add(cellKey(t.r, t.c));
      fx.push({ type: 'plane_flight', from: { r, c }, targets, payload: null });
    }
  } else if (piece.special === SPECIAL.RAINBOW) {
    const targetColor = pickMostValuableColor(state);
    const targets = getAllUnlockedOfColor(state, targetColor, new Set([cellKey(r, c)]));
    for (const pt of targets) hits.add(cellKey(pt.r, pt.c));
    fx.push({ type: 'rainbow_beam', from: { r, c }, targets, color: targetColor, transform: null });
  }

  return { hits, fx };
}

/**
 * 计算界面交互用的覆盖范围预览（特殊+特殊组合预览、或单飞饼虚线落点预览）。
 */
export function previewSpecialEffect(state, from, to = null) {
  const cellA = getCell(state, from.r, from.c);
  if (!cellA || !cellA.active || cellA.shell > 0 || !cellA.piece) return null;

  if (to) {
    const cellB = getCell(state, to.r, to.c);
    if (!cellB || !cellB.active || cellB.shell > 0 || !cellB.piece) return null;
    if (cellA.piece.special && cellB.piece.special) {
      const res = expandSpecialSwap(state, from, to);
      if (!res) return null;
      return {
        kind: res.comboKind,
        cells: [...res.hits].map(parseCellKey),
        planeTargets: res.fx
          .filter((f) => f.type === 'plane_flight')
          .flatMap((f) => f.targets),
      };
    }
    return null;
  }

  // 选中单枚飞饼时预览目标落点
  if (cellA.piece.special === SPECIAL.PLANE) {
    const targets = pickPlaneTargets(state, 1, new Set([cellKey(from.r, from.c)]));
    return {
      kind: 'plane_single',
      cells: targets,
      planeTargets: targets,
    };
  }

  return null;
}
