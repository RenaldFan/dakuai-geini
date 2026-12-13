import test from 'node:test';
import assert from 'node:assert/strict';

import { SPECIAL } from '../src/engine/constants.js';
import { createBoardState, findValidSwaps, countRemainingCream, countRemainingShells } from '../src/engine/board.js';
import { findMatches } from '../src/engine/match.js';
import { getComboKind, previewSpecialEffect } from '../src/engine/specials.js';
import { executeSwap, executeActivateSpecial, executeBonusFinish, computeStars, grantExtraMoves } from '../src/engine/resolve.js';
import { executeShareHalf, executeSpoon, executeShuffleTool, getShareTargets } from '../src/engine/tools.js';
import { findBestHint } from '../src/engine/hints.js';
import { BOARD_TEMPLATES } from '../src/levels/templates.js';

function makeCustomBoard(presetGrid, extra = {}) {
  return createBoardState({
    id: 'test',
    template: extra.template || Array(presetGrid.length).fill('.'.repeat(presetGrid[0].trim().split(/\s+/).length)),
    colors: extra.colors || [0, 1, 2, 3, 4],
    moves: extra.moves ?? 10,
    goals: extra.goals || [{ type: 'color', color: 0, target: 99 }],
    presetGrid,
    cream: extra.cream,
    shells: extra.shells,
    placemats: extra.placemats,
    milk: extra.milk,
    exits: extra.exits,
    tools: extra.tools || { spoon: 1, shuffle: 1, share: 1 },
    seed: extra.seed || 42,
  });
}

test('匹配识别与优先级：5连 > L/T > 4连 > 2×2 > 3连', () => {
  // 5 连生成彩虹
  const b5 = makeCustomBoard([
    'R R R R R',
    'Y G B P Y',
    'G B P Y G',
    'B P Y G B',
    'P Y G B P',
  ]);
  const m5 = findMatches(b5);
  assert.equal(m5.length, 1);
  assert.equal(m5[0].special, SPECIAL.RAINBOW);

  // T 形生成泡芙
  const bT = makeCustomBoard([
    'R R R B Y',
    'Y R G P B',
    'G R B Y P',
    'B Y P G Y',
    'P G Y B G',
  ]);
  const mT = findMatches(bT);
  assert.equal(mT.length, 1);
  assert.equal(mT[0].special, SPECIAL.BOMB);

  // 横 4 连生成横擀面棒
  const b4 = makeCustomBoard([
    'Y Y Y Y G',
    'R G B P Y',
    'G B P R G',
    'B P R Y B',
    'P R Y G P',
  ]);
  const m4 = findMatches(b4);
  assert.equal(m4.length, 1);
  assert.equal(m4[0].special, SPECIAL.LINE_H);

  // 2×2 生成猫爪飞饼
  const b2 = makeCustomBoard([
    'B B R Y G',
    'B B G R Y',
    'R Y B G P',
    'G R Y P B',
    'Y G P B R',
  ]);
  const m2 = findMatches(b2);
  assert.equal(m2.length, 1);
  assert.equal(m2[0].special, SPECIAL.PLANE);
});

test('10 种双特殊棋子组合全部正常触发且不报错', () => {
  const specs = ['RH', 'RB', 'RP', 'W'];
  const pairs = [];
  for (let i = 0; i < specs.length; i++) {
    for (let j = i; j < specs.length; j++) {
      pairs.push([specs[i], specs[j]]);
    }
  }
  assert.equal(pairs.length, 10);

  const seenKinds = new Set();
  for (const [a, b] of pairs) {
    const board = makeCustomBoard([
      'R Y G B P',
      'Y G B P R',
      `G ${a} ${b} R Y`,
      'B P R Y G',
      'P R Y G B',
    ], {
      cream: [{ r: 0, c: 0, layers: 1 }, { r: 4, c: 4, layers: 1 }],
    });

    const pA = board.grid[2][1].piece.special;
    const pB = board.grid[2][2].piece.special;
    seenKinds.add(getComboKind(pA, pB));

    const preview = previewSpecialEffect(board, { r: 2, c: 1 }, { r: 2, c: 2 });
    assert.ok(preview && preview.cells.length > 0, `预览应返回覆盖范围: ${a}+${b}`);

    const res = executeSwap(board, { r: 2, c: 1 }, { r: 2, c: 2 });
    assert.equal(res.ok, true, `组合 ${a}+${b} 应成功执行`);
    assert.equal(res.state.movesLeft, 9);
    // 棋盘填满无黑洞
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 5; c++) {
        assert.ok(res.state.grid[r][c].piece !== null, `组合 ${a}+${b} 后 (${r},${c}) 不应为空`);
      }
    }
  }
  assert.equal(seenKinds.size, 10);
});

test('分你一半 + 同桌餐垫经典 7×7 一手通关验证', () => {
  const board = makeCustomBoard(
    [
      'B Y G P R B G',
      'G P B Y G P R',
      'Y R G P B G P',
      'P B RH R Y B G',
      'G Y R B P Y R',
      'B R P G B P Y',
      'Y B G Y R G B',
    ],
    {
      moves: 1,
      goals: [{ type: 'cream', target: 3 }],
      cream: [
        { r: 3, c: 0, layers: 1 },
        { r: 3, c: 6, layers: 1 },
        { r: 5, c: 5, layers: 1 },
      ],
      placemats: [{ pairId: 1, a: [1, 3], b: [5, 5] }],
      tools: { spoon: 0, shuffle: 0, share: 1 },
    }
  );

  // 确认开局无预消
  assert.equal(findMatches(board).length, 0);

  // 验证分你一半可选目标只包含同色普通红棋
  const targets = getShareTargets(board, { r: 3, c: 2 });
  assert.ok(targets.some((t) => t.r === 3 && t.c === 3));

  // 复制 (3,2) 横擀面棒给 (3,3) 红棋（不消耗步数）
  const shared = executeShareHalf(board, { r: 3, c: 2 }, { r: 3, c: 3 });
  assert.equal(shared.ok, true);
  assert.equal(shared.state.movesLeft, 1);
  assert.equal(shared.state.tools.share, 0);
  assert.equal(shared.state.grid[3][3].piece.special, SPECIAL.LINE_H);

  // 互换 (3,2) 和 (3,3) 组成大十字（中心落在 (3,3) → 清第 3 行与第 3 列 → 触发 (1,3) 餐垫传到 (5,5)）
  const res = executeSwap(shared.state, { r: 3, c: 2 }, { r: 3, c: 3 });
  assert.equal(res.ok, true);
  assert.equal(countRemainingCream(res.state), 0);
  assert.equal(res.state.status, 'won');

  // 确认事件流里确实发生了餐垫传播且每对仅传递一次
  const relays = res.events
    .filter((e) => e.type === 'wave')
    .flatMap((e) => e.fx)
    .filter((f) => f.type === 'placemat_relay');
  assert.equal(relays.length, 1);
  assert.deepEqual(relays[0].from, { r: 1, c: 3 });
  assert.deepEqual(relays[0].to, { r: 5, c: 5 });
});

test('双层糖壳单波最多减 1 层，需要两个波次或两次操作破除', () => {
  const board = makeCustomBoard(
    [
      'R Y G B',
      'Y RH RB G',
      'G B R Y',
      'B R Y G',
    ],
    {
      shells: [{ r: 1, c: 3, layers: 2 }],
      goals: [{ type: 'shell', target: 1 }],
    }
  );
  // 互换 (1,1) 横擀面棒和 (1,2) 泡芙：巨型 3×3 十字同时覆盖 (1,3) 多次，但单波只能削减 1 层！
  const res = executeSwap(board, { r: 1, c: 1 }, { r: 1, c: 2 });
  assert.equal(res.ok, true);
  assert.equal(res.state.grid[1][3].shell, 1, '双层糖壳单波最多降 1 层');
  assert.equal(countRemainingShells(res.state), 1);

  // 用小木勺再敲一下，完全破壳并通关
  const res2 = executeSpoon(res.state, { r: 1, c: 3 });
  assert.equal(res2.ok, true);
  assert.equal(res2.state.grid[1][3].shell, 0);
  assert.equal(res2.state.status, 'won');
});

test('牛奶瓶直落配送到达出口后完成目标且不被特效销毁', () => {
  const board = makeCustomBoard(
    [
      'R Y G B',
      'Y M G R',
      'G R RH B',
      'B R Y G',
    ],
    {
      exits: [[3, 1]],
      goals: [{ type: 'milk', target: 1 }],
    }
  );

  // 牛奶瓶不能交换
  const bad = executeSwap(board, { r: 1, c: 1 }, { r: 1, c: 2 });
  assert.equal(bad.ok, false);

  // 原地触发 (2,2) 横擀面棒清掉 (2,1)，牛奶瓶向下落 1 格到 (2,1)
  const r1 = executeActivateSpecial(board, { r: 2, c: 2 });
  assert.equal(r1.ok, true);
  assert.equal(r1.state.grid[2][1].piece.kind, 'milk');

  // 用小木勺清掉 (3,1)，牛奶瓶直落到出口 (3,1) 自动完成配送！
  const r2 = executeSpoon(r1.state, { r: 3, c: 1 });
  assert.equal(r2.ok, true);
  assert.equal(r2.state.goals[0].current, 1);
  assert.equal(r2.state.status, 'won');
});

test('糖壳正下方清空后能通过斜滑补位，不产生永久黑洞', () => {
  const board = makeCustomBoard(
    [
      'R Y G B',
      'Y G B R',
      'G R Y B',
      'B Y R G',
    ],
    {
      shells: [{ r: 1, c: 1, layers: 1 }],
      tools: { spoon: 1, shuffle: 0, share: 0 },
    }
  );
  // 用小木勺敲掉糖壳 (1,1) 下方的 (2,1)
  const res = executeSpoon(board, { r: 2, c: 1 });
  assert.equal(res.ok, true);
  assert.equal(res.state.grid[1][1].shell, 1, '糖壳本身未被直接命中');
  assert.ok(res.state.grid[2][1].piece !== null, '糖壳下方应通过斜滑补满，不留空洞');
});

test('搅一搅、提示、赠步与星级结算规则', () => {
  const board = createBoardState({
    id: 'shuffle-test',
    template: BOARD_TEMPLATES.A_6x6,
    colors: [0, 1, 2, 3],
    moves: 10,
    goals: [{ type: 'color', color: 0, target: 10 }],
    tools: { spoon: 1, shuffle: 1, share: 0 },
    seed: 77,
  });

  const hint = findBestHint(board);
  assert.ok(hint !== null, '正常棋盘应存在推荐步');

  const sh = executeShuffleTool(board);
  assert.equal(sh.ok, true);
  assert.equal(sh.state.tools.shuffle, 0);
  assert.equal(findMatches(sh.state).length, 0);
  assert.ok(findValidSwaps(sh.state).length >= 1);

  // 星级结算扣除赠送步数
  const wonClean = { ...board, status: 'won', initialMoves: 10, movesLeft: 4, bonusMovesGranted: 0 };
  assert.equal(computeStars(wonClean), 3);

  const lost = { ...board, status: 'lost', initialMoves: 10, movesLeft: 0, bonusMovesGranted: 0 };
  const resumed = grantExtraMoves(lost, 3);
  assert.equal(resumed.status, 'playing');
  assert.equal(resumed.movesLeft, 3);
  const wonWithBonus = { ...resumed, status: 'won', movesLeft: 2 };
  assert.equal(computeStars(wonWithBonus), 1, '扣除 3 步赠步后有效余步为 0，评 1 星');

  // 余步加餐转换
  const bonusRes = executeBonusFinish(wonClean);
  assert.equal(bonusRes.state.movesLeft, 0);
  assert.ok(bonusRes.converted >= 1);
});
