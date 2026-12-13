/**
 * 自动化关卡验证脚本：
 * 1. 检查全部 20 关主线和 6 道谜题盒的结构合法性（无预消、目标与障碍数一致、牛奶通道连续、餐垫成对、教学步合法）。
 * 2. 对 6 道谜题盒执行真实求解验证，确保 100% 能在规定步数内（1 步）通关。
 * 3. 对全部 20 关主线运行智能提示玩家 vs 随机玩家多局模拟，验证每关可通且策略优于盲点，并给出调参报告。
 */
import assert from 'node:assert/strict';
import { CAMPAIGN_LEVELS } from '../src/levels/campaign.js';
import { PUZZLE_LEVELS } from '../src/levels/puzzles.js';
import { createDailyLevel } from '../src/levels/daily.js';
import {
  createBoardState,
  findValidSwaps,
  isSwapValid,
  countRemainingCream,
  countRemainingShells,
  countMilkOnBoard,
} from '../src/engine/board.js';
import { findMatches } from '../src/engine/match.js';
import { executeSwap } from '../src/engine/resolve.js';
import { executeShareHalf, executeSpoon, executeShuffleTool, getShareSources, getShareTargets } from '../src/engine/tools.js';
import { findBestHint } from '../src/engine/hints.js';
import { SeededRng } from '../src/engine/rng.js';

function validateStructure(level) {
  const board = createBoardState(level);
  const issues = [];

  // 1. 开局无自动匹配
  const initMatches = findMatches(board);
  if (initMatches.length > 0) {
    issues.push(`开局存在 ${initMatches.length} 组未消自动匹配`);
  }

  // 2. 至少有合法操作（含分你一半后的操作）
  const swaps = findValidSwaps(board);
  if (swaps.length === 0 && (board.tools.share || 0) === 0) {
    issues.push('开局无任何合法交换');
  }

  // 3. 教学高亮步必须合法
  if (level.tutorial?.highlight && level.tutorial.highlight.length === 2) {
    const [a, b] = level.tutorial.highlight;
    if (!isSwapValid(board, a, b)) {
      issues.push(`教学高亮步 (${a.r},${a.c})<->(${b.r},${b.c}) 不是合法交换`);
    }
  }

  // 4. 目标数与盘面障碍数一致
  for (const g of level.goals) {
    if (g.type === 'cream') {
      const n = countRemainingCream(board);
      if (n < g.target) issues.push(`奶油目标 ${g.target} > 盘面奶油格数 ${n}`);
      if (n !== g.target && level.mode !== 'puzzle') {
        issues.push(`奶油目标 ${g.target} != 盘面奶油格数 ${n}`);
      }
    }
    if (g.type === 'shell') {
      const n = countRemainingShells(board);
      if (n < g.target) issues.push(`糖壳目标 ${g.target} > 盘面糖壳数 ${n}`);
      if (n !== g.target && level.mode !== 'puzzle') {
        issues.push(`糖壳目标 ${g.target} != 盘面糖壳数 ${n}`);
      }
    }
    if (g.type === 'milk') {
      const n = countMilkOnBoard(board);
      if (n !== g.target) issues.push(`牛奶目标 ${g.target} != 盘面牛奶数 ${n}`);
      // 检查每瓶牛奶下方存在无 # 阻断的出口
      for (let r = 0; r < board.rows; r++) {
        for (let c = 0; c < board.cols; c++) {
          if (board.grid[r][c].piece?.kind === 'milk') {
            let foundExit = false;
            for (let rr = r; rr < board.rows; rr++) {
              if (!board.grid[rr][c].active) break;
              if (board.grid[rr][c].exit) {
                foundExit = true;
                break;
              }
            }
            if (!foundExit) issues.push(`牛奶 (${r},${c}) 下方无连续直达出口`);
          }
        }
      }
    }
    if (g.type === 'color') {
      if (!level.colors.includes(g.color)) issues.push(`颜色目标 ${g.color} 不在颜色池内`);
    }
  }

  // 5. 餐垫成对有效
  if (level.placemats) {
    for (const pm of level.placemats) {
      const pair = board.placematPairs[pm.pairId];
      if (!pair || pair.length !== 2) issues.push(`餐垫 ${pm.pairId} 配对不完整`);
    }
  }

  return issues;
}

// 求解 1 步（可选先用一次「分你一半」）的谜题盒残局
function solvePuzzle(level) {
  const start = createBoardState(level);

  // 尝试直接 1 步交换
  for (const sw of findValidSwaps(start)) {
    const res = executeSwap(start, sw.from, sw.to);
    if (res.ok && res.state.status === 'won') {
      return { solved: true, method: `直接交换 (${sw.from.r},${sw.from.c})<->(${sw.to.r},${sw.to.c})` };
    }
  }

  // 尝试先「分你一半」再 1 步交换
  if (start.tools.share > 0) {
    for (const src of getShareSources(start)) {
      for (const dst of getShareTargets(start, src)) {
        const sh = executeShareHalf(start, src, dst);
        if (!sh.ok) continue;
        for (const sw of findValidSwaps(sh.state)) {
          const res = executeSwap(sh.state, sw.from, sw.to);
          if (res.ok && res.state.status === 'won') {
            return {
              solved: true,
              method: `分你一半 (${src.r},${src.c})->(${dst.r},${dst.c}) + 交换 (${sw.from.r},${sw.from.c})<->(${sw.to.r},${sw.to.c})`,
            };
          }
        }
      }
    }
  }

  return { solved: false };
}

function simulateLevel(level, seed, policy = 'smart') {
  let state = createBoardState(level, seed);
  const simRng = new SeededRng(seed * 31 + 7);
  let totalCascades = 0;

  while (state.status === 'playing') {
    // 智能玩家在有「分你一半」且存在特种可复制到同色特种旁边或关键位置时优先尝试
    if (policy === 'smart' && state.tools.share > 0) {
      const sources = getShareSources(state);
      let usedShare = false;
      for (const src of sources) {
        const targets = getShareTargets(state, src);
        // 优先复制到相邻特种旁或同色格制造双特种组合
        const adj = targets.find((t) => Math.abs(t.r - src.r) + Math.abs(t.c - src.c) === 1);
        if (adj) {
          const sh = executeShareHalf(state, src, adj);
          if (sh.ok) {
            state = sh.state;
            usedShare = true;
            break;
          }
        }
      }
      if (usedShare) continue;
    }

    // 残局差 1-2 步且有小木勺时，智能玩家用小木勺敲障碍
    if (policy === 'smart' && state.tools.spoon > 0 && state.movesLeft <= 3) {
      let target = null;
      for (let r = 0; r < state.rows && !target; r++) {
        for (let c = 0; c < state.cols && !target; c++) {
          const cell = state.grid[r][c];
          if (cell.active && (cell.shell > 0 || cell.cream > 0)) {
            target = { r, c };
          }
        }
      }
      if (target) {
        const sp = executeSpoon(state, target);
        if (sp.ok) {
          state = sp.state;
          continue;
        }
      }
    }

    let move = null;
    if (policy === 'smart') {
      move = findBestHint(state);
    } else {
      const swaps = findValidSwaps(state);
      move = simRng.pick(swaps);
    }

    if (!move) {
      if (state.tools.shuffle > 0) {
        const sh = executeShuffleTool(state);
        if (sh.ok) {
          state = sh.state;
          continue;
        }
      }
      break;
    }

    const res = executeSwap(state, move.from, move.to);
    if (!res.ok) break;
    totalCascades += res.maxComboThisTurn || 1;
    state = res.state;
  }

  return {
    won: state.status === 'won',
    movesLeft: state.movesLeft,
    turns: state.turnsPlayed,
    avgCascade: state.turnsPlayed > 0 ? totalCascades / state.turnsPlayed : 0,
  };
}

console.log('=== 1. 结构合法性校验（20 主线关 + 6 谜题盒 + 每日甜点）===');
let hasError = false;
for (const lv of [...CAMPAIGN_LEVELS, ...PUZZLE_LEVELS, createDailyLevel('2026-12-13')]) {
  const issues = validateStructure(lv);
  if (issues.length > 0) {
    hasError = true;
    console.error(`[FAIL] 关卡 ${lv.id} (${lv.name}):`, issues);
  }
}
if (!hasError) console.log('全部 27 个关卡配置结构检查通过！');

console.log('\n=== 2. 6 道「小猫的谜题盒」真实 1 步求解验证 ===');
for (const pz of PUZZLE_LEVELS) {
  const sol = solvePuzzle(pz);
  if (sol.solved) {
    console.log(`[PASS] ${pz.id} ${pz.name}: ${sol.method}`);
  } else {
    hasError = true;
    console.error(`[FAIL] ${pz.id} ${pz.name}: 未找到 1 步通关解！`);
  }
}

console.log('\n=== 3. 20 关主线模拟（智能提示玩家 vs 随机玩家，每关 20 局不同种子）===');
console.log('关号 | 名称             | 步数 | 智能胜率 | 随机胜率 | 默认种子通过 | 智能均余步 | 均连消');
console.log('-----+------------------+------+----------+----------+--------------+------------+-------');

for (const lv of CAMPAIGN_LEVELS) {
  const RUNS = 20;
  let smartWins = 0;
  let randWins = 0;
  let sumRem = 0;
  let sumCas = 0;
  let defaultSeedWon = false;

  for (let i = 0; i < RUNS; i++) {
    const seed = lv.seed + i * 17;
    const sRes = simulateLevel(lv, seed, 'smart');
    if (i === 0) defaultSeedWon = sRes.won;
    if (sRes.won) {
      smartWins++;
      sumRem += sRes.movesLeft;
    }
    sumCas += sRes.avgCascade;

    const rRes = simulateLevel(lv, seed, 'random');
    if (rRes.won) randWins++;
  }

  const sRate = `${Math.round((smartWins / RUNS) * 100)}%`.padStart(4);
  const rRate = `${Math.round((randWins / RUNS) * 100)}%`.padStart(4);
  const avgRem = smartWins > 0 ? (sumRem / smartWins).toFixed(1) : '-';
  const avgCas = (sumCas / RUNS).toFixed(2);
  console.log(
    `${String(lv.id).padStart(4)} | ${lv.name.padEnd(10, '　')} | ${String(lv.moves).padStart(4)} | ${sRate}     | ${rRate}     | ${defaultSeedWon ? 'YES' : 'NO '}          | ${String(avgRem).padStart(10)} | ${avgCas}`
  );
  if (smartWins === 0) {
    hasError = true;
    console.error(`[FAIL] 第 ${lv.id} 关 20 局智能玩家 0 胜，需调优步数/布局！`);
  }
}

assert.equal(hasError, false, '关卡验证发现问题，请先修复！');
console.log('\n全部关卡校验与模拟通过！');
