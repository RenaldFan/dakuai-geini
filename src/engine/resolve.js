/**
 * 单步核心状态机与结算引擎（纯函数风格：修改 clone 后的新状态并返回完整动画事件流）。
 * 支持：
 * - 普通交换 / 特殊棋子交换 / 双特殊组合 / 双击原地触发特殊棋子
 * - 同桌餐垫每步每对最多传递一次（严格防循环）
 * - 波次单次扣层保护、新生成特殊棋子当波免疫保护
 * - 异形盘按列连续有效区段下落 + 糖壳下方斜滑补位 + 牛奶瓶直落配送
 * - 连消循环、无可用步自动洗牌、余步加餐结算与胜负判定
 */
import { SeededRng } from './rng.js';
import { SPECIAL, cellKey, parseCellKey } from './constants.js';
import {
  cloneState,
  isMovableCell,
  isAdjacent,
  makePiece,
  getTwinPlacemat,
  getOrthogonalNeighbors,
  areAllGoalsCompleted,
  ensurePlayableBoard,
} from './board.js';
import { findMatches } from './match.js';
import { expandSpecialSwap, expandSingleSpecial } from './specials.js';

function incrementGoal(state, type, color = null, amount = 1) {
  let progressed = 0;
  for (const g of state.goals) {
    if (g.current >= g.target) continue;
    if (g.type === type && (type !== 'color' || g.color === color)) {
      const add = Math.min(amount, g.target - g.current);
      g.current += add;
      progressed += add;
    }
  }
  return progressed;
}

function snapshotPieces(state) {
  const out = [];
  for (let r = 0; r < state.rows; r++) {
    for (let c = 0; c < state.cols; c++) {
      const cell = state.grid[r][c];
      if (cell.active && cell.piece) {
        out.push({ r, c, piece: { ...cell.piece } });
      }
    }
  }
  return out;
}

/**
 * 收集每列的连续有效竖直区段：[{ col, startR, endR }, ...]
 */
function getColumnSegments(state) {
  const segments = [];
  for (let c = 0; c < state.cols; c++) {
    let r = 0;
    while (r < state.rows) {
      if (!state.grid[r][c].active) {
        r++;
        continue;
      }
      const startR = r;
      while (r < state.rows && state.grid[r][c].active) r++;
      segments.push({ col: c, startR, endR: r - 1 });
    }
  }
  return segments;
}

/**
 * 检查所有位于出口的牛奶瓶并配送离场。
 */
function collectMilkAtExits(state, events) {
  let delivered = 0;
  for (let r = 0; r < state.rows; r++) {
    for (let c = 0; c < state.cols; c++) {
      const cell = state.grid[r][c];
      if (cell.active && cell.exit && cell.piece && cell.piece.kind === 'milk') {
        const pieceId = cell.piece.id;
        cell.piece = null;
        incrementGoal(state, 'milk', null, 1);
        state.score += 300;
        delivered++;
        events.push({ type: 'milk_delivered', r, c, pieceId });
      }
    }
  }
  return delivered;
}

/**
 * 为新下落补充的棋子挑选颜色：
 * 4 色棋盘在连消较深时温和抑制“无脑无限瀑布”，把平均连消保持在最舒服的 1.8~3.2 层区间。
 */
function pickRefillColor(state, rng, targetR, col, comboStep) {
  let color = rng.pick(state.colors);
  const dampenProb = state.colors.length <= 4
    ? (comboStep >= 2 ? 0.65 : 0.35)
    : (comboStep >= 3 ? 0.45 : 0);

  if (dampenProb > 0 && rng.next() < dampenProb) {
    const avoid = new Set();
    const below = targetR + 1 < state.rows ? state.grid[targetR + 1][col] : null;
    if (below?.active && below.piece?.kind === 'normal' && below.piece.color !== null) {
      avoid.add(below.piece.color);
    }
    const left = col - 1 >= 0 ? state.grid[targetR][col - 1] : null;
    if (left?.active && left.piece?.kind === 'normal' && left.piece.color !== null) {
      avoid.add(left.piece.color);
    }
    const right = col + 1 < state.cols ? state.grid[targetR][col + 1] : null;
    if (right?.active && right.piece?.kind === 'normal' && right.piece.color !== null) {
      avoid.add(right.piece.color);
    }
    if (avoid.has(color)) {
      const alt = state.colors.filter((c) => !avoid.has(c));
      if (alt.length > 0) color = rng.pick(alt);
    }
  }
  return color;
}

/**
 * 重力下落、斜滑绕过糖壳、顶部补充与牛奶配送循环。
 * 事件顺序严格保证物理自然：先下落到出口 (fall) → 再播送达特效并移除牛奶 (milk_delivered) → 再补充新空位 (fall)。
 */
export function applyGravityAndRefill(state, rng, events, comboStep = 1) {
  const segments = getColumnSegments(state);
  let diagBias = 0;

  // 若波次开始前已有牛奶瓶停在出口，先配送
  collectMilkAtExits(state, events);

  let outerPass = 0;
  while (outerPass++ < 12) {
    const passMoves = [];
    const passSpawns = [];

    let innerGuard = 0;
    while (innerGuard++ < 32) {
      let changed = false;

      // 1. 每个连续有效区段内直落（遇到 shell > 0 则在糖壳上方停住）
      for (const seg of segments) {
        const c = seg.col;
        for (let r = seg.endR; r >= seg.startR; r--) {
          const dst = state.grid[r][c];
          if (!dst.active || dst.piece !== null || dst.shell > 0) continue;

          let srcR = -1;
          for (let rr = r - 1; rr >= seg.startR; rr--) {
            const above = state.grid[rr][c];
            if (above.shell > 0) break;
            if (above.piece !== null) {
              srcR = rr;
              break;
            }
          }

          if (srcR !== -1) {
            const piece = state.grid[srcR][c].piece;
            state.grid[srcR][c].piece = null;
            dst.piece = piece;
            passMoves.push({ pieceId: piece.id, from: { r: srcR, c }, to: { r, c }, diagonal: false });
            changed = true;
          }
        }
      }

      // 2. 每个区段顶部空位生成新棋子并落入最低空位
      for (const seg of segments) {
        const c = seg.col;
        const openRows = [];
        for (let r = seg.startR; r <= seg.endR; r++) {
          const cell = state.grid[r][c];
          if (cell.shell > 0) break;
          if (cell.piece === null) openRows.push(r);
        }
        if (openRows.length > 0) {
          openRows.reverse();
          openRows.forEach((targetR, idx) => {
            const color = pickRefillColor(state, rng, targetR, c, comboStep);
            const piece = makePiece(state, { kind: 'normal', color });
            state.grid[targetR][c].piece = piece;
            passSpawns.push({
              pieceId: piece.id,
              to: { r: targetR, c },
              fromRow: seg.startR - 1 - idx,
              color,
            });
          });
          changed = true;
        }
      }

      // 3. 若仍有空位（位于糖壳正下方），尝试从左上方或右上方斜滑引入可移动普通棋子（牛奶瓶不斜滑）
      if (!changed) {
        for (let r = state.rows - 1; r >= 1; r--) {
          for (let c = 0; c < state.cols; c++) {
            const dst = state.grid[r][c];
            if (!dst.active || dst.piece !== null || dst.shell > 0) continue;
            const offsets = diagBias % 2 === 0 ? [-1, 1] : [1, -1];
            diagBias++;
            let pulled = false;
            for (const dc of offsets) {
              const sc = c + dc;
              const sr = r - 1;
              if (sc < 0 || sc >= state.cols) continue;
              const src = state.grid[sr][sc];
              if (src.active && src.shell === 0 && src.piece && src.piece.kind === 'normal') {
                const piece = src.piece;
                src.piece = null;
                dst.piece = piece;
                passMoves.push({ pieceId: piece.id, from: { r: sr, c: sc }, to: { r, c }, diagonal: true });
                pulled = true;
                changed = true;
                break;
              }
            }
            if (pulled) break;
          }
          if (changed) break;
        }
      }

      // 4. 兜底：若存在被三面糖壳彻底封死的孤立空格，直接补一颗普通棋子，绝不留黑洞
      if (!changed) {
        for (let r = 0; r < state.rows; r++) {
          for (let c = 0; c < state.cols; c++) {
            const dst = state.grid[r][c];
            if (dst.active && dst.piece === null && dst.shell === 0) {
              const color = pickRefillColor(state, rng, r, c, comboStep);
              const piece = makePiece(state, { kind: 'normal', color });
              dst.piece = piece;
              passSpawns.push({ pieceId: piece.id, to: { r, c }, fromRow: r - 1, color });
              changed = true;
            }
          }
        }
      }

      if (!changed) break;
    }

    // 先发出本轮下落事件（此时刚到达出口的牛奶瓶在 afterPieces 中可见）
    if (passMoves.length > 0 || passSpawns.length > 0) {
      events.push({
        type: 'fall',
        moves: passMoves,
        spawns: passSpawns,
        afterPieces: snapshotPieces(state),
      });
    }

    // 再配送到达出口的牛奶瓶；如有配送离场则继续下一轮重力补位
    const delivered = collectMilkAtExits(state, events);
    if (delivered === 0) break;
  }
}

/**
 * 结算一波消除：合并直接命中、邻近糖壳溅射、特殊棋子连锁引爆与餐垫单次传播，然后按单波保护统一扣层与清格。
 */
function resolveWave(
  state,
  {
    initialDirectHits,
    initialAdjacentHits = new Set(),
    spawns = [], // [{ r, c, color, special }]
    initialFx = [],
    preDetonated = new Set(),
    relayedPlacemats,
    comboStep,
  },
  events
) {
  const directHits = new Set(initialDirectHits);
  const adjacentHits = new Set(initialAdjacentHits);
  const detonated = new Set(preDetonated);
  const spawnMap = new Map();
  for (const sp of spawns) {
    spawnMap.set(cellKey(sp.r, sp.c), sp);
  }
  const fx = [...initialFx];
  const planeAlreadyTargeted = new Set();

  // 迭代展开：特殊棋子连锁引爆 + 同桌餐垫单次传播
  let expanded = true;
  let guard = 0;
  while (expanded && guard++ < 64) {
    expanded = false;
    const snapshotKeys = [...directHits];

    for (const k of snapshotKeys) {
      const { r, c } = parseCellKey(k);
      const cell = state.grid[r][c];
      if (!cell || !cell.active) continue;

      // 1. 若格内有未被锁住、本波尚未引爆的现有特殊棋子，则连锁引爆
      // （新生成的特殊棋子在伤害结算完毕后才放回棋盘，天然当波免疫）
      if (
        cell.shell === 0 &&
        cell.piece &&
        cell.piece.special &&
        !detonated.has(k)
      ) {
        detonated.add(k);
        const sub = expandSingleSpecial(state, r, c, cell.piece, planeAlreadyTargeted);
        for (const hk of sub.hits) {
          if (!directHits.has(hk)) {
            directHits.add(hk);
            expanded = true;
          }
        }
        fx.push(...sub.fx);
      }

      // 2. 同桌餐垫传播：一次玩家操作中每对餐垫最多传递一次；两端本波均被直接命中时不重复追加
      if (cell.placemat > 0 && !relayedPlacemats.has(cell.placemat)) {
        const twin = getTwinPlacemat(state, r, c);
        if (twin) {
          const twinKey = cellKey(twin.r, twin.c);
          if (!directHits.has(twinKey)) {
            relayedPlacemats.add(cell.placemat);
            directHits.add(twinKey);
            fx.push({
              type: 'placemat_relay',
              pairId: cell.placemat,
              from: { r, c },
              to: { r: twin.r, c: twin.c },
            });
            expanded = true;
          }
        }
      }
    }
  }

  // 统一执行伤害与消除（同一波内每个格最多受一次层数扣减）
  const clearedCells = [];
  const damagedShells = [];
  const damagedCreams = [];
  const spawnedSpecials = [];

  for (const k of directHits) {
    const { r, c } = parseCellKey(k);
    const cell = state.grid[r][c];
    if (!cell || !cell.active) continue;

    // 牛奶瓶免疫消除；若下方意外有奶油允许直接命中清奶油
    if (cell.piece && cell.piece.kind === 'milk') {
      if (cell.cream > 0) {
        cell.cream -= 1;
        damagedCreams.push({ r, c, remaining: cell.cream });
        if (cell.cream === 0) incrementGoal(state, 'cream', null, 1);
      }
      continue;
    }

    // 外层糖壳优先承伤（单波最多减 1 层，内部棋子当波不被销毁）
    if (cell.shell > 0) {
      cell.shell -= 1;
      state.score += 60 * comboStep;
      damagedShells.push({ r, c, remaining: cell.shell });
      if (cell.shell === 0) {
        incrementGoal(state, 'shell', null, 1);
      }
      continue;
    }

    // 地面奶油减 1 层
    if (cell.cream > 0) {
      cell.cream -= 1;
      state.score += 50 * comboStep;
      damagedCreams.push({ r, c, remaining: cell.cream });
      if (cell.cream === 0) {
        incrementGoal(state, 'cream', null, 1);
      }
    }

    // 消除棋子（或保留为新特殊棋子锚点）
    if (cell.piece) {
      const oldPiece = cell.piece;
      if (oldPiece.kind === 'normal' && oldPiece.color !== null) {
        incrementGoal(state, 'color', oldPiece.color, 1);
      }
      state.score += (oldPiece.special ? 120 : 30) * comboStep;
      clearedCells.push({
        r,
        c,
        pieceId: oldPiece.id,
        color: oldPiece.color,
        special: oldPiece.special,
      });
      cell.piece = null;
    }
  }

  // 邻近普通消除对糖壳的溅射伤害（跳过本波已被 directHits 命中的格，保证单波只减 1 层）
  for (const k of adjacentHits) {
    if (directHits.has(k)) continue;
    const { r, c } = parseCellKey(k);
    const cell = state.grid[r][c];
    if (!cell || !cell.active || cell.shell <= 0) continue;
    cell.shell -= 1;
    state.score += 60 * comboStep;
    damagedShells.push({ r, c, remaining: cell.shell });
    if (cell.shell === 0) {
      incrementGoal(state, 'shell', null, 1);
    }
  }

  // 放置本波新合成的特殊棋子（当波受保护，不会立刻自爆）
  for (const sp of spawns) {
    const cell = state.grid[sp.r][sp.c];
    if (cell && cell.active && cell.shell === 0 && !cell.piece) {
      const newPiece = makePiece(state, {
        kind: 'normal',
        color: sp.special === SPECIAL.RAINBOW ? null : sp.color,
        special: sp.special,
      });
      cell.piece = newPiece;
      spawnedSpecials.push({
        r: sp.r,
        c: sp.c,
        pieceId: newPiece.id,
        color: newPiece.color,
        special: newPiece.special,
      });
    }
  }

  events.push({
    type: 'wave',
    comboStep,
    clearedCells,
    damagedShells,
    damagedCreams,
    spawnedSpecials,
    fx,
    goalsSnapshot: state.goals.map((g) => ({ ...g })),
    score: state.score,
  });
}

/**
 * 连续下落与连锁匹配直到盘面稳定，然后检查胜负与死局洗牌。
 */
export function runCascadeLoop(state, rng, relayedPlacemats, startComboStep, events) {
  let comboStep = startComboStep;

  // 第一波之后先下落补充
  applyGravityAndRefill(state, rng, events, comboStep);

  let guard = 0;
  while (guard++ < 35) {
    const matches = findMatches(state, null);
    if (matches.length === 0) break;

    comboStep++;
    if (comboStep > state.maxCombo) state.maxCombo = comboStep;

    const directHits = new Set();
    const adjacentHits = new Set();
    const spawns = [];

    for (const comp of matches) {
      for (const pt of comp.cells) {
        directHits.add(cellKey(pt.r, pt.c));
        for (const nb of getOrthogonalNeighbors(state, pt.r, pt.c)) {
          if (state.grid[nb.r][nb.c].shell > 0) {
            adjacentHits.add(cellKey(nb.r, nb.c));
          }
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

    resolveWave(
      state,
      {
        initialDirectHits: directHits,
        initialAdjacentHits: adjacentHits,
        spawns,
        relayedPlacemats,
        comboStep,
      },
      events
    );
    applyGravityAndRefill(state, rng, events, comboStep);
  }

  // 结算完所有连消后再判断胜负（同时满足通关与步数归零时，通关优先）
  if (state.mode !== 'zen' && areAllGoalsCompleted(state)) {
    state.status = 'won';
    events.push({ type: 'status', status: 'won', movesLeft: state.movesLeft });
  } else if (state.mode !== 'zen' && state.movesLeft <= 0) {
    state.status = 'lost';
    events.push({ type: 'status', status: 'lost', movesLeft: 0 });
  } else {
    // 盘面稳定且仍在进行：若无可用操作则免费自动洗牌
    const shuffleRes = ensurePlayableBoard(state, rng, 1);
    if (shuffleRes.shuffled) {
      events.push({
        type: 'shuffle',
        reason: 'deadlock',
        deterministicFix: shuffleRes.deterministicFix,
        afterPieces: snapshotPieces(state),
      });
    }
  }

  state.rngState = rng.getState();
  return comboStep;
}

/**
 * 执行一次相邻交换操作。
 * 返回 { ok, invalidReason?, state, events, maxComboThisTurn }
 */
export function executeSwap(prevState, from, to) {
  if (prevState.status !== 'playing') {
    return { ok: false, invalidReason: 'not_playing', state: prevState, events: [] };
  }
  if (!isAdjacent(from, to)) {
    return { ok: false, invalidReason: 'not_adjacent', state: prevState, events: [] };
  }
  if (!isMovableCell(prevState, from.r, from.c) || !isMovableCell(prevState, to.r, to.c)) {
    return { ok: false, invalidReason: 'immovable', state: prevState, events: [] };
  }

  const state = cloneState(prevState);
  const rng = new SeededRng(state.rngState);
  const events = [];
  const relayedPlacemats = new Set();

  const cellA = state.grid[from.r][from.c];
  const cellB = state.grid[to.r][to.c];
  const pA = cellA.piece;
  const pB = cellB.piece;

  // 情况 1：双特殊组合 或 彩虹+普通色块（在交换前直接按两枚棋子展开组合）
  const specialSwap = expandSpecialSwap(state, from, to);
  if (specialSwap) {
    // 视觉上先互换位置表现碰撞
    events.push({ type: 'swap', from, to, valid: true, comboKind: specialSwap.comboKind });
    if (state.mode !== 'zen') state.movesLeft = Math.max(0, state.movesLeft - 1);
    state.turnsPlayed += 1;
    if (1 > state.maxCombo) state.maxCombo = 1;

    const preDetonated = new Set(specialSwap.consumed.map((pt) => cellKey(pt.r, pt.c)));
    resolveWave(
      state,
      {
        initialDirectHits: specialSwap.hits,
        initialFx: specialSwap.fx,
        preDetonated,
        relayedPlacemats,
        comboStep: 1,
      },
      events
    );
    const maxComboThisTurn = runCascadeLoop(state, rng, relayedPlacemats, 1, events);
    return { ok: true, state, events, maxComboThisTurn };
  }

  // 情况 2：执行位置互换
  const hasSingleSpecial = Boolean(pA.special || pB.special);
  if (!hasSingleSpecial && pA.color === pB.color) {
    return {
      ok: false,
      invalidReason: 'same_color',
      state: prevState,
      events: [{ type: 'swap', from, to, valid: false }],
    };
  }

  cellA.piece = pB;
  cellB.piece = pA;

  const matches = findMatches(state, { from, to });
  const involvesSwap = matches.some((comp) =>
    comp.cells.some(
      (pt) => (pt.r === from.r && pt.c === from.c) || (pt.r === to.r && pt.c === to.c)
    )
  );

  if (!hasSingleSpecial && !involvesSwap) {
    // 无效交换：不扣步数，返回原状态 + 弹回事件
    return {
      ok: false,
      invalidReason: 'no_match',
      state: prevState,
      events: [{ type: 'swap', from, to, valid: false }],
    };
  }

  events.push({ type: 'swap', from, to, valid: true });
  if (state.mode !== 'zen') state.movesLeft = Math.max(0, state.movesLeft - 1);
  state.turnsPlayed += 1;
  if (1 > state.maxCombo) state.maxCombo = 1;

  const directHits = new Set();
  const adjacentHits = new Set();
  const spawns = [];

  for (const comp of matches) {
    for (const pt of comp.cells) {
      directHits.add(cellKey(pt.r, pt.c));
      for (const nb of getOrthogonalNeighbors(state, pt.r, pt.c)) {
        if (state.grid[nb.r][nb.c].shell > 0) {
          adjacentHits.add(cellKey(nb.r, nb.c));
        }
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

  // 若交换中包含单枚特殊棋子，直接在其交换后的落点引爆
  if (pA.special) directHits.add(cellKey(to.r, to.c));
  if (pB.special) directHits.add(cellKey(from.r, from.c));

  resolveWave(
    state,
    {
      initialDirectHits: directHits,
      initialAdjacentHits: adjacentHits,
      spawns,
      relayedPlacemats,
      comboStep: 1,
    },
    events
  );

  const maxComboThisTurn = runCascadeLoop(state, rng, relayedPlacemats, 1, events);
  return { ok: true, state, events, maxComboThisTurn };
}

/**
 * 双击原地触发一枚特殊棋子（消耗 1 步）。
 */
export function executeActivateSpecial(prevState, pos) {
  if (prevState.status !== 'playing') {
    return { ok: false, invalidReason: 'not_playing', state: prevState, events: [] };
  }
  if (!isMovableCell(prevState, pos.r, pos.c)) {
    return { ok: false, invalidReason: 'immovable', state: prevState, events: [] };
  }
  const piece = prevState.grid[pos.r][pos.c].piece;
  if (!piece || !piece.special) {
    return { ok: false, invalidReason: 'not_special', state: prevState, events: [] };
  }

  const state = cloneState(prevState);
  const rng = new SeededRng(state.rngState);
  const events = [];
  const relayedPlacemats = new Set();

  if (state.mode !== 'zen') state.movesLeft = Math.max(0, state.movesLeft - 1);
  state.turnsPlayed += 1;
  if (1 > state.maxCombo) state.maxCombo = 1;

  resolveWave(
    state,
    {
      initialDirectHits: new Set([cellKey(pos.r, pos.c)]),
      relayedPlacemats,
      comboStep: 1,
    },
    events
  );

  const maxComboThisTurn = runCascadeLoop(state, rng, relayedPlacemats, 1, events);
  return { ok: true, state, events, maxComboThisTurn };
}

/**
 * 余步转化加餐（通关后把剩余步数变成最多 6 枚特殊棋子并华丽引爆，不改变已锁定的星级）。
 */
export function executeBonusFinish(prevState) {
  const state = cloneState(prevState);
  const rng = new SeededRng(state.rngState);
  const events = [];
  const moves = state.movesLeft;
  if (moves <= 0) {
    return { state, events, converted: 0 };
  }

  const count = moves === 1 ? 1 : Math.min(6, Math.floor(moves / 2));
  const candidates = [];
  for (let r = 0; r < state.rows; r++) {
    for (let c = 0; c < state.cols; c++) {
      const cell = state.grid[r][c];
      if (
        cell.active &&
        cell.shell === 0 &&
        cell.piece &&
        cell.piece.kind === 'normal' &&
        cell.piece.special === SPECIAL.NONE
      ) {
        candidates.push({ r, c });
      }
    }
  }
  rng.shuffleInPlace(candidates);
  const chosen = candidates.slice(0, count);
  const specialsPool = [SPECIAL.LINE_H, SPECIAL.LINE_V, SPECIAL.BOMB, SPECIAL.PLANE];

  const converted = [];
  const directHits = new Set();

  chosen.forEach((pt, idx) => {
    const spec = moves === 1 ? SPECIAL.PLANE : specialsPool[idx % specialsPool.length];
    state.grid[pt.r][pt.c].piece.special = spec;
    converted.push({ r: pt.r, c: pt.c, special: spec });
    directHits.add(cellKey(pt.r, pt.c));
  });

  // 超过6枚的余步直接转加分
  const extraBonusScore = Math.max(0, moves - count * 2) * 180;
  state.score += extraBonusScore;
  state.movesLeft = 0;

  events.push({ type: 'bonus_convert', converted, extraBonusScore });

  if (directHits.size > 0) {
    const relayedPlacemats = new Set();
    resolveWave(
      state,
      {
        initialDirectHits: directHits,
        relayedPlacemats,
        comboStep: 2,
      },
      events
    );
    applyGravityAndRefill(state, rng, events);
  }

  state.rngState = rng.getState();
  return { state, events, converted: converted.length };
}

/**
 * 计算星级（以剩余步数占比为核心，扣除赠送的额外步数）。
 */
export function computeStars(state, levelConfig = null) {
  if (state.status !== 'won') return 0;
  const effectiveMoves = Math.max(0, state.movesLeft - (state.bonusMovesGranted || 0));
  const twoStar = levelConfig?.starThresholds?.[0] ?? Math.ceil(state.initialMoves * 0.15);
  const threeStar = levelConfig?.starThresholds?.[1] ?? Math.ceil(state.initialMoves * 0.3);
  if (effectiveMoves >= threeStar) return 3;
  if (effectiveMoves >= twoStar) return 2;
  return 1;
}

/**
 * 免费续步（失败时点击「再给我 3 步」或「小猫陪我过」）。
 */
export function grantExtraMoves(prevState, extraMoves = 3, extraShare = 0) {
  const state = cloneState(prevState);
  state.movesLeft += extraMoves;
  state.bonusMovesGranted += extraMoves;
  if (extraShare > 0) {
    state.tools.share = (state.tools.share || 0) + extraShare;
  }
  state.status = 'playing';
  return state;
}

export { resolveWave };
