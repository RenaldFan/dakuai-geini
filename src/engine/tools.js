/**
 * 三件免费道具纯逻辑：小木勺（单点打击）、搅一搅（免费重排）、分你一半（特殊能力复制）。
 */
import { SeededRng } from './rng.js';
import { SPECIAL, isShareableSpecial, cellKey } from './constants.js';
import { cloneState, getCell, shuffleMovablePieces } from './board.js';
import { resolveWave, runCascadeLoop } from './resolve.js';

/**
 * 检查「分你一半」可选源棋子列表（场内未被锁住的擀面棒、泡芙或飞饼，不含彩虹糖罐）。
 */
export function getShareSources(state) {
  const sources = [];
  for (let r = 0; r < state.rows; r++) {
    for (let c = 0; c < state.cols; c++) {
      const cell = state.grid[r][c];
      if (!cell.active || cell.shell > 0 || !cell.piece) continue;
      if (cell.piece.kind !== 'normal') continue;
      if (isShareableSpecial(cell.piece.special) && cell.piece.color !== null) {
        // 至少要有 1 个同色普通棋子可接收
        const targets = getShareTargets(state, { r, c });
        if (targets.length > 0) {
          sources.push({ r, c, color: cell.piece.color, special: cell.piece.special });
        }
      }
    }
  }
  return sources;
}

/**
 * 给定源特殊棋子，列出所有符合规则的「分你一半」接收目标格：
 * - 同色普通棋子
 * - 未被糖壳锁住
 * - 当前无特殊能力
 */
export function getShareTargets(state, srcPos) {
  const srcCell = getCell(state, srcPos.r, srcPos.c);
  if (
    !srcCell ||
    !srcCell.active ||
    srcCell.shell > 0 ||
    !srcCell.piece ||
    !isShareableSpecial(srcCell.piece.special) ||
    srcCell.piece.color === null
  ) {
    return [];
  }

  const targetColor = srcCell.piece.color;
  const targets = [];
  for (let r = 0; r < state.rows; r++) {
    for (let c = 0; c < state.cols; c++) {
      if (r === srcPos.r && c === srcPos.c) continue;
      const cell = state.grid[r][c];
      if (!cell.active || cell.shell > 0 || !cell.piece) continue;
      if (
        cell.piece.kind === 'normal' &&
        cell.piece.special === SPECIAL.NONE &&
        cell.piece.color === targetColor
      ) {
        targets.push({ r, c });
      }
    }
  }
  return targets;
}

/**
 * 执行「分你一半」：复制特殊能力给另一枚同色普通棋子。不消耗步数，不立即引爆。
 */
export function executeShareHalf(prevState, srcPos, dstPos) {
  if (prevState.status !== 'playing') {
    return { ok: false, invalidReason: 'not_playing', state: prevState, events: [] };
  }
  if ((prevState.tools.share || 0) <= 0) {
    return { ok: false, invalidReason: 'no_charges', state: prevState, events: [] };
  }

  const validTargets = getShareTargets(prevState, srcPos);
  const allowed = validTargets.some((t) => t.r === dstPos.r && t.c === dstPos.c);
  if (!allowed) {
    return { ok: false, invalidReason: 'invalid_target', state: prevState, events: [] };
  }

  const state = cloneState(prevState);
  const srcPiece = state.grid[srcPos.r][srcPos.c].piece;
  const dstPiece = state.grid[dstPos.r][dstPos.c].piece;

  dstPiece.special = srcPiece.special;
  state.tools.share -= 1;

  const events = [
    {
      type: 'share_half',
      from: { r: srcPos.r, c: srcPos.c },
      to: { r: dstPos.r, c: dstPos.c },
      special: srcPiece.special,
      color: srcPiece.color,
    },
  ];

  return { ok: true, state, events };
}

/**
 * 执行「小木勺」：定点直接命中 1 格（敲掉一层糖壳、消除棋子与奶油、引爆特种、可触发餐垫）。不消耗步数。
 */
export function executeSpoon(prevState, pos) {
  if (prevState.status !== 'playing') {
    return { ok: false, invalidReason: 'not_playing', state: prevState, events: [] };
  }
  if ((prevState.tools.spoon || 0) <= 0) {
    return { ok: false, invalidReason: 'no_charges', state: prevState, events: [] };
  }
  const cell = getCell(prevState, pos.r, pos.c);
  if (!cell || !cell.active) {
    return { ok: false, invalidReason: 'inactive', state: prevState, events: [] };
  }
  // 牛奶瓶且下方无奶油时不允许浪费小木勺
  if (cell.piece && cell.piece.kind === 'milk' && cell.cream === 0) {
    return { ok: false, invalidReason: 'milk_immune', state: prevState, events: [] };
  }
  if (!cell.piece && cell.shell === 0 && cell.cream === 0) {
    return { ok: false, invalidReason: 'empty', state: prevState, events: [] };
  }

  const state = cloneState(prevState);
  const rng = new SeededRng(state.rngState);
  const events = [{ type: 'tool_spoon', r: pos.r, c: pos.c }];
  const relayedPlacemats = new Set();

  state.tools.spoon -= 1;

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
 * 执行「搅一搅」：免费重排所有可移动普通棋子。不消耗步数。
 */
export function executeShuffleTool(prevState) {
  if (prevState.status !== 'playing') {
    return { ok: false, invalidReason: 'not_playing', state: prevState, events: [] };
  }
  if ((prevState.tools.shuffle || 0) <= 0) {
    return { ok: false, invalidReason: 'no_charges', state: prevState, events: [] };
  }

  const state = cloneState(prevState);
  const rng = new SeededRng(state.rngState);
  const res = shuffleMovablePieces(state, rng, 2);
  if (!res.shuffled) {
    return { ok: false, invalidReason: 'cannot_shuffle', state: prevState, events: [] };
  }

  state.tools.shuffle -= 1;
  state.rngState = rng.getState();

  const afterPieces = [];
  for (let r = 0; r < state.rows; r++) {
    for (let c = 0; c < state.cols; c++) {
      if (state.grid[r][c].active && state.grid[r][c].piece) {
        afterPieces.push({ r, c, piece: { ...state.grid[r][c].piece } });
      }
    }
  }

  return {
    ok: true,
    state,
    events: [{ type: 'shuffle', reason: 'tool', deterministicFix: res.deterministicFix, afterPieces }],
  };
}
