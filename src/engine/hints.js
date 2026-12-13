/**
 * 智能提示评分器（诚实单波评估：不偷看未来随机掉落，按人类可见的盘面信息计算最优推荐步）。
 * 优先推荐：直接通关 > 推进目标 > 打开牛奶通道 > 命中障碍 > 特效组合 > 合成新特种 > 餐垫联动 > 普通消除。
 */
import { SPECIAL, cellKey } from './constants.js';
import { cloneState, findValidSwaps, getOrthogonalNeighbors } from './board.js';
import { findMatches } from './match.js';
import { expandSpecialSwap } from './specials.js';
import { resolveWave } from './resolve.js';

function goalProgressTotal(goals) {
  return goals.reduce((sum, g) => sum + Math.min(g.current, g.target), 0);
}

function goalRemainingTotal(goals) {
  return goals.reduce((sum, g) => sum + Math.max(0, g.target - g.current), 0);
}

function getMilkColumnCells(state) {
  const set = new Set();
  for (let r = 0; r < state.rows; r++) {
    for (let c = 0; c < state.cols; c++) {
      const p = state.grid[r][c].piece;
      if (state.grid[r][c].active && p && p.kind === 'milk') {
        for (let rr = r + 1; rr < state.rows; rr++) {
          if (!state.grid[rr][c].active) break;
          set.add(cellKey(rr, c));
        }
      }
    }
  }
  return set;
}

/**
 * 仅模拟玩家可见的第一波直接效果（不含未来未知的新棋子随机掉落），给出人类合理的最佳建议。
 */
export function evaluateSwapFirstWave(state, from, to) {
  const sim = cloneState(state);
  const events = [];
  const relayedPlacemats = new Set();

  const cellA = sim.grid[from.r][from.c];
  const cellB = sim.grid[to.r][to.c];
  const pA = cellA.piece;
  const pB = cellB.piece;

  const baseProgress = goalProgressTotal(sim.goals);
  const milkUnderSet = getMilkColumnCells(sim);

  let comboKind = null;
  const specialSwap = expandSpecialSwap(sim, from, to);

  if (specialSwap) {
    comboKind = specialSwap.comboKind;
    const preDetonated = new Set(specialSwap.consumed.map((pt) => cellKey(pt.r, pt.c)));
    resolveWave(
      sim,
      {
        initialDirectHits: specialSwap.hits,
        initialFx: specialSwap.fx,
        preDetonated,
        relayedPlacemats,
        comboStep: 1,
      },
      events
    );
  } else {
    cellA.piece = pB;
    cellB.piece = pA;
    const matches = findMatches(sim, { from, to });
    const directHits = new Set();
    const adjacentHits = new Set();
    const spawns = [];

    for (const comp of matches) {
      for (const pt of comp.cells) {
        directHits.add(cellKey(pt.r, pt.c));
        for (const nb of getOrthogonalNeighbors(sim, pt.r, pt.c)) {
          if (sim.grid[nb.r][nb.c].shell > 0) adjacentHits.add(cellKey(nb.r, nb.c));
        }
      }
      if (comp.special && comp.spawnAnchor) {
        spawns.push({
          r: comp.spawnAnchor.r,
          c: comp.spawnAnchor.c,
          color: comp.color,
          special: comp.special,
        });
      }
    }
    if (pA.special) directHits.add(cellKey(to.r, to.c));
    if (pB.special) directHits.add(cellKey(from.r, from.c));

    resolveWave(
      sim,
      {
        initialDirectHits: directHits,
        initialAdjacentHits: adjacentHits,
        spawns,
        relayedPlacemats,
        comboStep: 1,
      },
      events
    );
  }

  const wave = events.find((e) => e.type === 'wave');
  if (!wave) return null;

  const goalDelta = goalProgressTotal(sim.goals) - baseProgress;
  const remainingAfter = goalRemainingTotal(sim.goals);

  // 统计清理了多少牛奶瓶正下方的格子
  let milkPathOpened = 0;
  for (const cl of wave.clearedCells) {
    if (milkUnderSet.has(cellKey(cl.r, cl.c))) milkPathOpened++;
  }
  for (const ds of wave.damagedShells) {
    if (milkUnderSet.has(cellKey(ds.r, ds.c))) milkPathOpened += 1.5;
  }

  const obstacleHits = wave.damagedShells.length + wave.damagedCreams.length;
  const placematCount = wave.fx.filter((f) => f.type === 'placemat_relay').length;

  let newSpecialScore = 0;
  for (const sp of wave.spawnedSpecials) {
    if (sp.special === SPECIAL.RAINBOW) newSpecialScore += 140;
    else if (sp.special === SPECIAL.BOMB) newSpecialScore += 95;
    else if (sp.special === SPECIAL.PLANE) newSpecialScore += 90;
    else newSpecialScore += 75;
  }

  const comboScore = comboKind ? 170 : 0;
  const winBonus = remainingAfter === 0 ? 5000 : 0;

  const score =
    winBonus +
    goalDelta * 105 +
    milkPathOpened * 85 +
    obstacleHits * 48 +
    comboScore +
    newSpecialScore +
    placematCount * 42 +
    wave.clearedCells.length * 3;

  return {
    from,
    to,
    score,
    goalDelta,
    winsImmediately: remainingAfter === 0,
    formsSpecial: newSpecialScore > 0,
    usesCombo: Boolean(comboKind),
    usesPlacemat: placematCount > 0,
  };
}

export function findBestHint(state) {
  const swaps = findValidSwaps(state);
  if (swaps.length === 0) return null;

  let best = null;
  for (const sw of swaps) {
    const ev = evaluateSwapFirstWave(state, sw.from, sw.to);
    if (ev && (!best || ev.score > best.score)) {
      best = ev;
    }
  }
  return best;
}
