import test from 'node:test';
import assert from 'node:assert/strict';
import { SeededRng } from '../src/engine/rng.js';
import {
  createBoardState,
  enumerateActions,
  cloneState,
  ensurePlayableBoard,
  isLocked,
  moveLayer,
} from '../src/engine/board.js';
import { findMatches } from '../src/engine/match.js';
import {
  executeAction,
  executeRadialSwap,
  executeSpecialCombo,
  executeActivateSpecial,
  executeRotate,
  previewAction,
  executeBonusFinish,
  computeStars,
  grantExtraMoves,
} from '../src/engine/resolve.js';
import { executeChopsticks, executeShareHalf, executeFan } from '../src/engine/tools.js';
import { findBestHint } from '../src/engine/hints.js';
import { CAMPAIGN_LEVELS as L } from '../src/levels/campaign.js';
import { PUZZLE_LEVELS as P } from '../src/levels/puzzles.js';
import { createDailyLevel, createZenLevel } from '../src/levels/daily.js';
import { validateBoardSnapshot } from '../src/storage/save.js';

const puzzle = (k) => createBoardState(P[k - 1]);
const special = (b, i, s, color = 0) => {
  b.cells[i].piece = { ...b.cells[i].piece, special: s, color: s === 'king' ? null : color };
};
function formation(indices, n = 8) {
  const b = puzzle(n === 8 ? 1 : 5);
  for (const [i, c] of b.cells.entries()) c.piece = indices.includes(i) ? { ...c.piece, color: 0 } : null;
  return findMatches(b);
}
test('跨零弧线、整圈只数一次、扇形、L/T/十字及优先级', () => {
  assert.equal(formation([7, 0, 1])[0].shape, 'arc');
  assert.equal(formation([9, 0, 1, 2], 10)[0].special, 'wind');
  assert.equal(formation([7, 0, 15, 8])[0].special, 'fly');
  assert.equal(formation([9, 0, 19, 10], 10)[0].special, 'fly');
  assert.equal(formation([7, 0, 1, 2, 15, 23])[0].special, 'bomb');
  assert.equal(formation([7, 0, 1, 8, 16])[0].special, 'bomb');
  assert.equal(formation([7, 0, 8, 16, 9, 15])[0].special, 'bomb');
  assert.equal(formation([6, 7, 0, 1, 2, 8, 16])[0].special, 'king');
  const all = formation([0, 1, 2, 3, 4, 5, 6, 7]);
  assert.equal(all.length, 1);
  assert.equal(all[0].cells.length, 8);
  assert.equal(all[0].special, 'king');
  assert.equal(formation([0, 10, 20, 5, 15, 25], 10)[0].shape, 'diameter');
  assert.equal(formation([0, 8, 16, 3, 11, 19]).length, 2);
});
test('双向穿心允许不同味，整组只做一只爆浆猪', () => {
  const b = puzzle(2),
    r = executeRotate(b, 0, -3);
  assert.equal(r.state.status, 'won');
  assert.deepEqual(r.firstWave.spawns, [{ i: 10, special: 'bomb' }]);
  assert.deepEqual(r.firstWave.rays.sort(), [2, 6]);
  const mixed = formation([0, 8, 16, 4, 12, 20]);
  assert.equal(mixed.length, 1);
  assert.equal(mixed[0].special, 'bomb');
  const c = puzzle(1);
  c.cells.forEach((cell, i) => {
    if ([0, 8, 16, 4, 12, 20].includes(i)) special(c, i, null, i % 8 ? 1 : 0);
    else cell.piece = null;
  });
  assert.equal(findMatches(c)[0].shape, 'diameter');
});
test('双扣样板只有一手同时开扣，同心碟接内圈粉弧四，穷举全部 4^7 种补法', () => {
  const b = puzzle(1);
  assert.equal(isLocked(b, 1), true);
  assert.deepEqual(
    enumerateActions(b).filter((a) => previewAction(b, a).opened.length === 2),
    [{ type: 'rotate', ring: 2, delta: 1 }]
  );
  const a = { type: 'rotate', ring: 2, delta: 1 },
    p = previewAction(b, a);
  assert.deepEqual(p.paths, [{ kind: 'dish', from: 16, to: 4 }]);
  assert.deepEqual(p.next[0].cells, [2, 3, 4, 5]);
  const x = p.projected,
    holes = x.cells.flatMap((c, i) => (!c.piece ? [i] : []));
  assert.equal(holes.length, 7);
  for (let k = 0; k < 16384; k++) {
    holes.forEach((i, j) => (x.cells[i].piece = { color: (k >> (2 * j)) & 3 }));
    const m = findMatches(x).find((g) => g.cells.includes(4));
    assert.equal(m.special, 'wind');
    assert.equal(m.color, 0);
    assert.deepEqual(m.cells, [2, 3, 4, 5]);
  }
  const res = executeAction(b, a);
  const waves = res.events.filter((e) => e.type === 'wave');
  assert.equal(waves[1].spawns[0].special, 'wind');
  assert.equal(waves.flatMap((w) => w.paths.filter((f) => f.kind === 'dish')).length, 1);
  assert.equal(isLocked(res.state, 1), false);
  assert.equal(res.state.status, 'won');
});
test('固定碟、扣、叶不随圈走，糖盖、兔耳包跟圈走，禁止跨圈跳换', () => {
  const b = createBoardState(L[18]),
    w = cloneState(b);
  moveLayer(w, { type: 'rotate', ring: 2, delta: 2 });
  for (let i = 16; i < 24; i++) {
    const c = w.cells[i],
      before = b.cells[i],
      old = b.cells[16 + ((i - 16 + 6) % 8)];
    assert.equal(c.piece.id, old.piece.id);
    assert.equal(c.sugar, old.sugar);
    for (const k of ['leaf', 'lock', 'dish']) assert.equal(c[k], before[k]);
  }
  assert.equal(w.cells[19].piece.kind, 'carrot');
  assert.equal(executeRotate(b, 1, 1).ok, false);
  assert.equal(executeRadialSwap(b, 9, 17).ok, false);
  assert.equal(executeRadialSwap(b, 1, 9).ok, false);
  assert.equal(executeRadialSwap(b, 0, 16).ok, false);
  assert.equal(executeRadialSwap(b, 7, 0).ok, false);
  assert.equal(executeRotate(b, 0, 8).state, b);
  const pair = executeRotate(puzzle(2), 0, -3);
  assert.deepEqual(pair.state, executeRotate(puzzle(2), 0, 5).state);
  assert.equal(pair.state.turnsPlayed, 1);
});
test('同圈跨首尾可点合击，双向终点不同，单纯转过相邻特种不会合击', () => {
  const b = puzzle(1);
  special(b, 7, 'wind');
  special(b, 0, 'bomb');
  const x = executeSpecialCombo(b, 7, 0),
    y = executeSpecialCombo(b, 0, 7);
  assert.ok(x.ok && y.ok);
  assert.notDeepEqual(x.firstWave.hits.sort(), y.firstWave.hits.sort());
  assert.ok(enumerateActions(b).some((a) => a.type === 'combo' && a.from === 7 && a.to === 0));
  assert.equal(executeSpecialCombo(b, 7, 3).ok, false);
  const z = puzzle(1);
  special(z, 19, 'fly', 3);
  special(z, 20, 'bomb', 2);
  assert.equal(executeRotate(z, 2, 1).firstWave.combo, null);
  assert.equal(executeActivateSpecial(z, 19).firstWave.paths[0].kind, 'fly');
});
test('全部十种合击均有预览、命中范围和同源首波，双源各消费一次', () => {
  const types = ['bomb', 'fly', 'king', 'wind'],
    seen = new Set();
  for (const [k, u] of types.entries())
    for (const v of types.slice(k)) {
      const b = createBoardState(L[0]);
      special(b, 0, u);
      special(b, 8, v, 1);
      const a = { type: 'combo', from: 0, to: 8 },
        p = previewAction(b, a),
        x = executeRadialSwap(b, 0, 8);
      seen.add(p.combo);
      assert.ok(x.ok);
      assert.equal(x.state.movesLeft, 9);
      assert.deepEqual(p.hits, x.firstWave.hits);
      assert.deepEqual(p.paths, x.firstWave.paths);
      assert.equal(new Set(p.hits).size, p.hits.length);
      assert.deepEqual(p.fired, [0, 8]);
      const size = { 'bomb+bomb': 15, 'bomb+wind': 14, 'wind+wind': 16, 'king+king': 24, 'fly+fly': 5 };
      if (size[p.combo]) assert.equal(p.hits.length, size[p.combo]);
      if (p.combo === 'fly+fly') assert.equal(new Set(p.paths.map((t) => t.to)).size, 3);
      if (p.combo === 'bomb+fly') assert.ok(p.hits.length >= 9);
      if (p.combo === 'fly+wind') assert.ok(p.hits.length >= 8);
    }
  assert.equal(seen.size, 10);
});
test('脆盖每波一次、竹筷零步，复制仅限同味普通，蒲扇保留固定层和特种', () => {
  const b = createBoardState(L[7]),
    x = executeChopsticks(b, 6);
  assert.equal(x.events.find((e) => e.type === 'wave').after.cells[6].sugar, 1);
  assert.equal(x.state.tools.chopsticks, 0);
  assert.equal(x.state.movesLeft, b.movesLeft);
  const z = puzzle(4),
    w = executeShareHalf(z, 8, 16);
  assert.ok(w.ok);
  assert.equal(w.state.movesLeft, 1);
  assert.equal(w.state.cells[16].piece.special, 'wind');
  assert.equal(executeShareHalf(z, 8, 17).ok, false);
  assert.equal(executeSpecialCombo(w.state, 8, 16).state.status, 'won');
  assert.equal(z.cells[16].piece.special, null);
  special(z, 8, 'king');
  assert.equal(executeShareHalf(z, 8, 16).ok, false);
  const t = createBoardState(L[19]),
    y = executeFan(t).state;
  assert.equal(y.tools.fan, 0);
  t.cells.forEach((c, i) => {
    if (c.piece.special || c.piece.kind === 'carrot') assert.deepEqual(y.cells[i], c);
  });
  assert.equal(y.movesLeft, t.movesLeft);
  assert.ok(validateBoardSnapshot(y));
});
test('兔耳包免疫全笼命中，按本瓣压实、入碟、再补包，无跨瓣斜落', () => {
  const b = puzzle(6);
  special(b, 1, 'king');
  special(b, 2, 'king');
  const res = executeSpecialCombo(b, 1, 2),
    events = res.events;
  assert.equal(res.state.goals[0].current, 2);
  assert.ok(events.findIndex((e) => e.type === 'fall') < events.findIndex((e) => e.type === 'deliver'));
  assert.ok(events.findIndex((e) => e.type === 'deliver') < events.findIndex((e) => e.type === 'refill'));
  for (const e of events) for (const m of e.moves || []) assert.equal(m.from % 10, m.to % 10);
});
test('全部枚举动作的预览、正式首波命中和轨迹一致，预览不改盘、不偷看补包', () => {
  let count = 0;
  for (const l of [
    ...L,
    ...P,
    createDailyLevel('2026-12-13'),
    createDailyLevel('2026-12-14'),
    createZenLevel(42),
  ]) {
    const b = createBoardState(l),
      before = JSON.stringify(b);
    for (const a of enumerateActions(b)) {
      const p = previewAction(b, a),
        res = executeAction(b, a);
      assert.ok(p && res.ok);
      count++;
      for (const k of ['hits', 'splash', 'paths', 'opened', 'spawns']) assert.deepEqual(p[k], res.firstWave[k]);
      assert.ok(validateBoardSnapshot(res.state), '无效快照 ' + l.id);
    }
    assert.deepEqual(findBestHint(b), findBestHint({ ...b, rngState: 987654 }));
    assert.equal(JSON.stringify(b), before);
  }
  assert.ok(count > 200);
});
test('极端无解构造可恢复，单次旋转只耗一步，复制 RNG 后续一致', () => {
  const b = puzzle(1);
  b.cells.forEach((c) => (c.lock = 1));
  b.cells.forEach((c, i) => special(b, i, null, i % 4));
  assert.equal(enumerateActions(b).length, 0);
  const r = new SeededRng(0),
    q = r.clone();
  assert.equal(r.next(), q.next());
  assert.ok(ensurePlayableBoard(b, r));
  assert.ok(enumerateActions(b).length);
  assert.equal(findMatches(b).length, 0);
  const w = executeRotate(puzzle(1), 2, 1).state;
  assert.equal(w.status, 'won');
  assert.equal(computeStars(w), 3);
  assert.equal(computeStars({ ...w, mode: 'campaign' }), 1);
  const bonus = executeBonusFinish({ ...w, movesLeft: 2 });
  assert.equal(bonus.state.movesLeft, 0);
  const lost = { ...w, mode: 'campaign', status: 'lost' };
  assert.equal(grantExtraMoves(lost).movesLeft, 3);
});
test('竹筷先撬竹扣，保留原地猪包，不额外触发同心碟', () => {
  const b = createBoardState(L[11]);
  const result = executeChopsticks(b, 8);
  assert.equal(result.state.cells[8].lock, 0);
  assert.equal(result.state.cells[8].piece.id, b.cells[8].piece.id);
  assert.equal(result.state.tools.chopsticks, 0);
  assert.equal(result.firstWave.cleared.length, 0);
});
test('8/10瓣随机过程逐动作交叉核对快筛与真实判定，没有漏枚举或假合法', () => {
  let valid = 0;
  for (const base of [createZenLevel(31), { ...createZenLevel(81), sectors: 10 }]) {
    let b = createBoardState(base);
    const rng = new SeededRng(base.seed);
    for (let k = 0; k < 100; k++) {
      const list = enumerateActions(b),
        n = b.sectors;
      for (let ring = 0; ring < 3; ring++)
        for (let delta = 1; delta < n; delta++) {
          const a = { type: 'rotate', ring, delta };
          assert.equal(
            !!previewAction(b, a),
            list.some((x) => x.type === 'rotate' && x.ring === ring && x.delta === delta)
          );
        }
      for (let from = 0; from < 2 * n; from++) {
        const a = { type: 'swap', from, to: from + n };
        assert.equal(
          !!previewAction(b, a),
          list.some((x) => x.from === from && x.to === from + n)
        );
      }
      for (const a of list) {
        const p = previewAction(b, a),
          res = executeAction(b, a, { record: false });
        assert.deepEqual(res.firstWave.hits, p.hits);
        assert.deepEqual(res.firstWave.paths, p.paths);
        valid++;
      }
      b = executeAction(b, rng.pick(list)).state;
    }
  }
  assert.ok(valid > 1000);
  console.log('连续盘预览与实消逐项比对', valid, '手');
});
