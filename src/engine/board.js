/**
 * 棋盘 4 层数据结构（地形层、地面层、棋子层、覆盖层）与初始化工具。
 */
import { SeededRng } from './rng.js';
import { SPECIAL, DIRS } from './constants.js';
import { findMatches } from './match.js';

export function createEmptyCell(active = true) {
  return {
    active,
    exit: false,
    cream: 0,
    placemat: 0,
    shell: 0,
    piece: null,
  };
}

export function makePiece(state, { kind = 'normal', color = 0, special = SPECIAL.NONE } = {}) {
  const id = state.nextPieceId++;
  return {
    id,
    kind,
    color: kind === 'milk' || special === SPECIAL.RAINBOW ? null : color,
    special: kind === 'milk' ? SPECIAL.NONE : special,
  };
}

export function inBounds(state, r, c) {
  return r >= 0 && r < state.rows && c >= 0 && c < state.cols;
}

export function getCell(state, r, c) {
  if (!inBounds(state, r, c)) return null;
  return state.grid[r][c];
}

export function isActiveCell(state, r, c) {
  const cell = getCell(state, r, c);
  return Boolean(cell && cell.active);
}

export function isMovableCell(state, r, c) {
  const cell = getCell(state, r, c);
  if (!cell || !cell.active || !cell.piece) return false;
  if (cell.shell > 0) return false;
  if (cell.piece.kind === 'milk') return false;
  return true;
}

export function isMatchableCell(state, r, c) {
  const cell = getCell(state, r, c);
  if (!cell || !cell.active || !cell.piece) return false;
  if (cell.shell > 0) return false;
  if (cell.piece.kind !== 'normal') return false;
  if (cell.piece.special === SPECIAL.RAINBOW) return false;
  return cell.piece.color !== null;
}

export function cloneState(state) {
  return {
    levelId: state.levelId,
    mode: state.mode,
    rows: state.rows,
    cols: state.cols,
    colors: [...state.colors],
    movesLeft: state.movesLeft,
    initialMoves: state.initialMoves,
    bonusMovesGranted: state.bonusMovesGranted,
    score: state.score,
    maxCombo: state.maxCombo,
    turnsPlayed: state.turnsPlayed,
    nextPieceId: state.nextPieceId,
    rngState: state.rngState,
    goals: state.goals.map((g) => ({ ...g })),
    tools: { ...state.tools },
    grid: state.grid.map((row) =>
      row.map((cell) => ({
        active: cell.active,
        exit: cell.exit,
        cream: cell.cream,
        placemat: cell.placemat,
        shell: cell.shell,
        piece: cell.piece ? { ...cell.piece } : null,
      }))
    ),
    status: state.status, // 'playing' | 'won' | 'lost'
    placematPairs: JSON.parse(JSON.stringify(state.placematPairs)),
  };
}

/**
 * 构建关卡初始棋盘状态（支持固定排布与确定性随机填充）。
 * levelConfig 结构：
 * {
 *   id, mode, template: string[], colors: number[], moves: number,
 *   goals: [{ type: 'color'|'cream'|'shell'|'milk', color?, target }],
 *   cream?: [{ r, c, layers }],
 *   shells?: [{ r, c, layers }],
 *   placemats?: [{ pairId, a: [r, c], b: [r, c] }],
 *   milk?: [[r, c], ...],
 *   exits?: [[r, c], ...],
 *   presetPieces?: [{ r, c, color, special? }],
 *   presetGrid?: string[], // 可选完整盘面字符串（R/Y/G/B/P 或 0-4，支持 * 代表特种）
 *   tools: { spoon, shuffle, share },
 *   seed?: number,
 * }
 */
const CHAR_TO_COLOR = { R: 0, Y: 1, G: 2, B: 3, P: 4, '0': 0, '1': 1, '2': 2, '3': 3, '4': 4 };

export function createBoardState(levelConfig, seedOverride = null) {
  const template = levelConfig.template;
  const rows = template.length;
  const cols = template[0].length;
  const seed = seedOverride !== null ? seedOverride : (levelConfig.seed || 1001);
  const rng = new SeededRng(seed);

  const state = {
    levelId: levelConfig.id,
    mode: levelConfig.mode || 'campaign',
    rows,
    cols,
    colors: [...levelConfig.colors],
    movesLeft: levelConfig.moves,
    initialMoves: levelConfig.moves,
    bonusMovesGranted: 0,
    score: 0,
    maxCombo: 0,
    turnsPlayed: 0,
    nextPieceId: 1,
    rngState: rng.getState(),
    goals: levelConfig.goals.map((g) => ({
      ...g,
      current: 0,
    })),
    tools: {
      spoon: levelConfig.tools?.spoon ?? 0,
      shuffle: levelConfig.tools?.shuffle ?? 0,
      share: levelConfig.tools?.share ?? 0,
    },
    grid: [],
    status: 'playing',
    placematPairs: {},
  };

  for (let r = 0; r < rows; r++) {
    const row = [];
    for (let c = 0; c < cols; c++) {
      const ch = template[r][c];
      row.push(createEmptyCell(ch !== '#'));
    }
    state.grid.push(row);
  }

  // 出口：默认在配送关标记，或按 levelConfig.exits 设置
  if (levelConfig.exits) {
    for (const [r, c] of levelConfig.exits) {
      if (isActiveCell(state, r, c)) {
        state.grid[r][c].exit = true;
      }
    }
  } else if (levelConfig.milk && levelConfig.milk.length > 0) {
    // 默认把每个牛奶瓶所在列的最底端有效格设为出口
    const milkCols = new Set(levelConfig.milk.map(([, c]) => c));
    for (const c of milkCols) {
      for (let r = rows - 1; r >= 0; r--) {
        if (state.grid[r][c].active) {
          state.grid[r][c].exit = true;
          break;
        }
      }
    }
  }

  // 奶油
  if (levelConfig.cream) {
    for (const item of levelConfig.cream) {
      if (isActiveCell(state, item.r, item.c)) {
        state.grid[item.r][item.c].cream = item.layers ?? 1;
      }
    }
  }

  // 糖壳
  if (levelConfig.shells) {
    for (const item of levelConfig.shells) {
      if (isActiveCell(state, item.r, item.c)) {
        state.grid[item.r][item.c].shell = item.layers ?? 1;
      }
    }
  }

  // 同桌餐垫
  if (levelConfig.placemats) {
    for (const pm of levelConfig.placemats) {
      const [ar, ac] = pm.a;
      const [br, bc] = pm.b;
      if (isActiveCell(state, ar, ac) && isActiveCell(state, br, bc)) {
        state.grid[ar][ac].placemat = pm.pairId;
        state.grid[br][bc].placemat = pm.pairId;
        state.placematPairs[pm.pairId] = [
          { r: ar, c: ac },
          { r: br, c: bc },
        ];
      }
    }
  }

  // 牛奶瓶
  if (levelConfig.milk) {
    for (const [r, c] of levelConfig.milk) {
      if (isActiveCell(state, r, c)) {
        state.grid[r][c].piece = makePiece(state, { kind: 'milk' });
      }
    }
  }

  // 完整固定盘面（如教学关、谜题盒残局）
  if (levelConfig.presetGrid) {
    for (let r = 0; r < rows; r++) {
      const tokens = levelConfig.presetGrid[r].trim().split(/\s+/);
      for (let c = 0; c < cols; c++) {
        const tok = tokens[c];
        if (!tok || tok === '#' || !state.grid[r][c].active) continue;
        if (tok === 'M') {
          state.grid[r][c].piece = makePiece(state, { kind: 'milk' });
          continue;
        }
        if (tok === 'W') {
          state.grid[r][c].piece = makePiece(state, { kind: 'normal', color: null, special: SPECIAL.RAINBOW });
          continue;
        }
        const colorChar = tok[0].toUpperCase();
        const color = CHAR_TO_COLOR[colorChar];
        if (color === undefined) continue;
        let special = SPECIAL.NONE;
        const suffix = tok.slice(1);
        if (suffix === 'H' || suffix === '-') special = SPECIAL.LINE_H;
        else if (suffix === 'V' || suffix === '|') special = SPECIAL.LINE_V;
        else if (suffix === 'B' || suffix === 'O') special = SPECIAL.BOMB;
        else if (suffix === 'P' || suffix === '^') special = SPECIAL.PLANE;
        state.grid[r][c].piece = makePiece(state, { kind: 'normal', color, special });
      }
    }
  }

  // 局部固定棋子（覆盖随机生成，常用于教学第一步）
  if (levelConfig.presetPieces) {
    for (const p of levelConfig.presetPieces) {
      if (isActiveCell(state, p.r, p.c)) {
        state.grid[p.r][p.c].piece = makePiece(state, {
          kind: p.kind || 'normal',
          color: p.color ?? 0,
          special: p.special ?? SPECIAL.NONE,
        });
      }
    }
  }

  // 填充剩余空格，避免开局自动匹配（包括 3 连与 2x2）
  // 如果提供了完整 presetGrid，保持原样不被改写（用于精确谜题与单元测试）
  if (!levelConfig.presetGrid) {
    const lockedCoords = new Set();
    if (levelConfig.presetPieces) {
      for (const p of levelConfig.presetPieces) lockedCoords.add(`${p.r},${p.c}`);
    }
    fillBoardWithoutInitialMatches(state, rng, lockedCoords);
  }

  // 确保开局至少有可用步（非固定谜题盘面）
  if (!levelConfig.presetGrid && !levelConfig.presetPieces) {
    ensurePlayableBoard(state, rng, 1);
  }

  state.rngState = rng.getState();
  return state;
}

function wouldFormImmediateMatch(state, r, c, color) {
  const cell = state.grid[r][c];
  if (cell.shell > 0) return false; // 糖壳内棋子不参与自动三消

  const same = (rr, cc) => {
    const other = getCell(state, rr, cc);
    return (
      other &&
      other.active &&
      other.shell === 0 &&
      other.piece &&
      other.piece.kind === 'normal' &&
      other.piece.special !== SPECIAL.RAINBOW &&
      other.piece.color === color
    );
  };

  // 横向 3 连检测（左2、中、右2）
  if (same(r, c - 1) && same(r, c - 2)) return true;
  if (same(r, c - 1) && same(r, c + 1)) return true;
  if (same(r, c + 1) && same(r, c + 2)) return true;

  // 纵向 3 连检测
  if (same(r - 1, c) && same(r - 2, c)) return true;
  if (same(r - 1, c) && same(r + 1, c)) return true;
  if (same(r + 1, c) && same(r + 2, c)) return true;

  // 2×2 检测
  const squares = [
    [[r - 1, c - 1], [r - 1, c], [r, c - 1]],
    [[r - 1, c], [r - 1, c + 1], [r, c + 1]],
    [[r, c - 1], [r + 1, c - 1], [r + 1, c]],
    [[r, c + 1], [r + 1, c], [r + 1, c + 1]],
  ];
  for (const sq of squares) {
    if (sq.every(([rr, cc]) => same(rr, cc))) return true;
  }

  return false;
}

export function fillBoardWithoutInitialMatches(state, rng, lockedCoords = new Set()) {
  for (let r = 0; r < state.rows; r++) {
    for (let c = 0; c < state.cols; c++) {
      const cell = state.grid[r][c];
      if (!cell.active || cell.piece) continue;
      const candidates = [...state.colors];
      rng.shuffleInPlace(candidates);
      let chosen = candidates[0];
      for (const color of candidates) {
        if (!wouldFormImmediateMatch(state, r, c, color)) {
          chosen = color;
          break;
        }
      }
      cell.piece = makePiece(state, { kind: 'normal', color: chosen });
    }
  }

  // 如果因 presetPieces 附近强制摆放产生了偶发预消，对非锁定格做一次微调修正
  let safety = 0;
  while (safety++ < 12) {
    const matches = findMatches(state);
    if (matches.length === 0) break;
    let changed = false;
    for (const comp of matches) {
      for (const pos of comp.cells) {
        const k = `${pos.r},${pos.c}`;
        if (lockedCoords.has(k)) continue;
        const cell = state.grid[pos.r][pos.c];
        if (!cell.piece || cell.piece.special) continue;
        for (const color of state.colors) {
          if (color !== cell.piece.color && !wouldFormImmediateMatch(state, pos.r, pos.c, color)) {
            cell.piece.color = color;
            changed = true;
            break;
          }
        }
        if (changed) break;
      }
      if (changed) break;
    }
    if (!changed) break;
  }
}

export function getTwinPlacemat(state, r, c) {
  const cell = getCell(state, r, c);
  if (!cell || !cell.placemat) return null;
  const pair = state.placematPairs[cell.placemat];
  if (!pair || pair.length !== 2) return null;
  if (pair[0].r === r && pair[0].c === c) return pair[1];
  if (pair[1].r === r && pair[1].c === c) return pair[0];
  return null;
}

export function countRemainingCream(state) {
  let n = 0;
  for (let r = 0; r < state.rows; r++) {
    for (let c = 0; c < state.cols; c++) {
      if (state.grid[r][c].active && state.grid[r][c].cream > 0) n++;
    }
  }
  return n;
}

export function countRemainingShells(state) {
  let n = 0;
  for (let r = 0; r < state.rows; r++) {
    for (let c = 0; c < state.cols; c++) {
      if (state.grid[r][c].active && state.grid[r][c].shell > 0) n++;
    }
  }
  return n;
}

export function countMilkOnBoard(state) {
  let n = 0;
  for (let r = 0; r < state.rows; r++) {
    for (let c = 0; c < state.cols; c++) {
      const p = state.grid[r][c].piece;
      if (state.grid[r][c].active && p && p.kind === 'milk') n++;
    }
  }
  return n;
}

export function areAllGoalsCompleted(state) {
  return state.goals.every((g) => g.current >= g.target);
}

/**
 * 枚举所有相邻合法交换（包括特种触发、双特种有向组合与普通匹配）。
 * 注意：双特殊组合以交换终点 `to` 为引爆中心，正反方向效果不同，因此同时枚举两个方向。
 */
export function findValidSwaps(state) {
  const swaps = [];
  for (let r = 0; r < state.rows; r++) {
    for (let c = 0; c < state.cols; c++) {
      if (!isMovableCell(state, r, c)) continue;
      const neighbors = [
        [r, c + 1],
        [r + 1, c],
      ];
      for (const [nr, nc] of neighbors) {
        if (!isMovableCell(state, nr, nc)) continue;
        if (isSwapValid(state, { r, c }, { r: nr, c: nc })) {
          swaps.push({ from: { r, c }, to: { r: nr, c: nc } });
          const pA = state.grid[r][c].piece;
          const pB = state.grid[nr][nc].piece;
          // 双特种组合依赖终点坐标，补充反向候选
          if (pA.special && pB.special) {
            swaps.push({ from: { r: nr, c: nc }, to: { r, c } });
          }
        }
      }
    }
  }
  return swaps;
}

export function isSwapValid(state, from, to) {
  const dr = Math.abs(from.r - to.r);
  const dc = Math.abs(from.c - to.c);
  if (dr + dc !== 1) return false;
  if (!isMovableCell(state, from.r, from.c) || !isMovableCell(state, to.r, to.c)) return false;

  const pA = state.grid[from.r][from.c].piece;
  const pB = state.grid[to.r][to.c].piece;

  // 任意特殊棋子与相邻可移动棋子交换都合法
  if (pA.special || pB.special) return true;

  // 同色普通棋子交换无意义
  if (pA.color === pB.color) return false;

  // 临时交换检查是否产生匹配
  state.grid[from.r][from.c].piece = pB;
  state.grid[to.r][to.c].piece = pA;
  const matched = findMatches(state).length > 0;
  state.grid[from.r][from.c].piece = pA;
  state.grid[to.r][to.c].piece = pB;
  return matched;
}

/**
 * 免费洗牌：保留障碍、餐垫、配送物和特殊棋子数量，重排可移动普通棋子。
 * 返回 { shuffled: boolean, deterministicFix: boolean }
 */
export function ensurePlayableBoard(state, rng, minMoves = 1) {
  const currentMoves = findValidSwaps(state);
  if (currentMoves.length >= minMoves) {
    return { shuffled: false, deterministicFix: false };
  }
  return shuffleMovablePieces(state, rng, minMoves);
}

export function shuffleMovablePieces(state, rng, minMoves = 1) {
  const slots = [];
  const originalPieces = [];
  for (let r = 0; r < state.rows; r++) {
    for (let c = 0; c < state.cols; c++) {
      const cell = state.grid[r][c];
      if (!cell.active || cell.shell > 0 || !cell.piece) continue;
      if (cell.piece.kind !== 'normal' || cell.piece.special !== SPECIAL.NONE) continue;
      slots.push({ r, c });
      originalPieces.push({ ...cell.piece });
    }
  }

  if (slots.length < 2) {
    return { shuffled: false, deterministicFix: false };
  }

  const restoreOriginal = () => {
    for (let i = 0; i < slots.length; i++) {
      state.grid[slots[i].r][slots[i].c].piece = { ...originalPieces[i] };
    }
  };

  // 尝试多次洗牌寻找无预消且 >= minMoves 个有效步的盘面
  let bestLayout = null;
  let bestCount = -1;

  for (let attempt = 0; attempt < 60; attempt++) {
    const shuffled = originalPieces.map((p) => ({ ...p }));
    rng.shuffleInPlace(shuffled);
    for (let i = 0; i < slots.length; i++) {
      state.grid[slots[i].r][slots[i].c].piece = shuffled[i];
    }
    if (findMatches(state).length > 0) continue;
    const moves = findValidSwaps(state).length;
    if (moves >= minMoves) {
      return { shuffled: true, deterministicFix: false };
    }
    if (moves > bestCount) {
      bestCount = moves;
      bestLayout = shuffled.map((p) => ({ ...p }));
    }
  }

  if (bestLayout && bestCount >= 1) {
    for (let i = 0; i < slots.length; i++) {
      state.grid[slots[i].r][slots[i].c].piece = bestLayout[i];
    }
    if (findMatches(state).length === 0 && findValidSwaps(state).length >= 1) {
      return { shuffled: true, deterministicFix: false };
    }
  }

  // 随机重排未命中时，先恢复原始稳定盘面，再尝试确定性重填 + 构造合法操作
  restoreOriginal();
  // 先清空普通格按无预消规则重新着色（保持原 pieceId 不变），再确保至少 1 步可用
  for (let i = 0; i < slots.length; i++) {
    state.grid[slots[i].r][slots[i].c].piece = null;
  }
  const colorPool = [...state.colors];
  for (let i = 0; i < slots.length; i++) {
    const { r, c } = slots[i];
    rng.shuffleInPlace(colorPool);
    let chosen = colorPool[0];
    for (const col of colorPool) {
      if (!wouldFormImmediateMatch(state, r, c, col)) {
        chosen = col;
        break;
      }
    }
    state.grid[r][c].piece = { ...originalPieces[i], color: chosen };
  }

  if (findMatches(state).length === 0 && findValidSwaps(state).length >= 1) {
    return { shuffled: true, deterministicFix: true };
  }

  // 再尝试局部确定性四格构造
  const fixed = forceOneValidMove(state, rng);
  if (fixed && findMatches(state).length === 0 && findValidSwaps(state).length >= 1) {
    return { shuffled: true, deterministicFix: true };
  }

  // 极端结构性封锁时无损恢复原盘，返回失败不消耗洗牌次数
  restoreOriginal();
  return { shuffled: false, deterministicFix: false };
}

function forceOneValidMove(state, rng) {
  // 扫描所有可能的“一步成三连”四格模式：3格同色 + 1格相邻换入
  const patterns = [
    // 横向： (r,c) (r,c+1) 与 (r-1,c+2) 换到 (r,c+2)
    [[0, 0], [0, 1], [-1, 2], [0, 2]],
    [[0, 0], [0, 1], [1, 2], [0, 2]],
    [[0, 0], [0, 2], [-1, 1], [0, 1]],
    [[0, 0], [0, 2], [1, 1], [0, 1]],
    // 纵向
    [[0, 0], [1, 0], [2, -1], [2, 0]],
    [[0, 0], [1, 0], [2, 1], [2, 0]],
    [[0, 0], [2, 0], [1, -1], [1, 0]],
    [[0, 0], [2, 0], [1, 1], [1, 0]],
  ];

  const isPlain = (r, c) => {
    const cell = getCell(state, r, c);
    return (
      cell &&
      cell.active &&
      cell.shell === 0 &&
      cell.piece &&
      cell.piece.kind === 'normal' &&
      cell.piece.special === SPECIAL.NONE
    );
  };

  for (let r = 0; r < state.rows; r++) {
    for (let c = 0; c < state.cols; c++) {
      for (const pat of patterns) {
        const coords = pat.map(([dr, dc]) => ({ r: r + dr, c: c + dc }));
        if (!coords.every((p) => isPlain(p.r, p.c))) continue;
        // 前3个设为同一颜色，第4个设为不同颜色
        const targetColor = rng.pick(state.colors);
        const altColor = state.colors.find((col) => col !== targetColor) ?? 0;
        const saved = coords.map((p) => state.grid[p.r][p.c].piece.color);
        state.grid[coords[0].r][coords[0].c].piece.color = targetColor;
        state.grid[coords[1].r][coords[1].c].piece.color = targetColor;
        state.grid[coords[2].r][coords[2].c].piece.color = targetColor;
        state.grid[coords[3].r][coords[3].c].piece.color = altColor;
        if (findMatches(state).length === 0 && findValidSwaps(state).length > 0) {
          return true;
        }
        // 回滚继续试
        for (let i = 0; i < coords.length; i++) {
          state.grid[coords[i].r][coords[i].c].piece.color = saved[i];
        }
      }
    }
  }
  return false;
}

export function isAdjacent(a, b) {
  return Math.abs(a.r - b.r) + Math.abs(a.c - b.c) === 1;
}

export function getOrthogonalNeighbors(state, r, c) {
  const out = [];
  for (const [dr, dc] of DIRS) {
    const nr = r + dr;
    const nc = c + dc;
    if (isActiveCell(state, nr, nc)) {
      out.push({ r: nr, c: nc });
    }
  }
  return out;
}
