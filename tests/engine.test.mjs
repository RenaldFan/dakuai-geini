import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, simulateMove, playRoute, DIR, C_STEPPED } from '../src/engine/sim.js';
import { solve, search, canonicalKey, heuristic, lowerBound } from '../src/engine/solver.js';
import { think } from '../src/engine/advice.js';
import { CAMPAIGN } from '../src/levels/campaign.js';
import { daily } from '../src/levels/daily.js';
import { SaveStore, PRIMARY_KEY, BACKUP_KEY, stars } from '../src/storage/save.js';

const move = (board, id = 'hero', d = 'R') =>
  simulateMove(typeof board === 'string' ? createState(board.split(' ')) : board, id, d);
const at = (s, id = 'hero') => {
  const p = s.pigs.find((x) => x.id === id);
  return [p.r, p.c];
};
const hits = (m, type) => m.events.filter((e) => e.type === type).length;
test('越界、墙与莲叶只停在前一格，撞死墙不计步', () => {
  for (const wall of ['#', 'L']) {
    const m = move('@..' + wall + 'R');
    assert.deepEqual(at(m.state), [0, 2]);
    assert.equal(hits(m, 'stopBonk'), 1);
    assert(!move(m.state).moved);
  }
  assert.deepEqual(at(move('R@...').state), [0, 4]);
});
test('预演完全纯净、静默搜索与可视回放同态', () => {
  for (const level of CAMPAIGN) {
    const s = createState(level),
      snapshot = JSON.stringify(s);
    for (const p of s.pigs)
      for (const d of Object.keys(DIR)) {
        const m = move(s, p.id, d);
        assert.deepEqual(m.state, simulateMove(s, p.id, d, false).state);
      }
    assert.equal(JSON.stringify(s), snapshot);
  }
});
test('异装与本命猪相互借力，双胞胎消除后失去挡位', () => {
  const s = createState(['@..aa.R']);
  const m = move(s);
  assert.deepEqual(at(m.state), [0, 2]);
  assert.equal(m.events.at(-1).target, 'a0');
  assert.deepEqual(at(move(s, 'a0', 'L').state, 'a0'), [0, 1]);
  const pair = move(s, 'a0');
  assert.equal(hits(pair, 'pairBoop'), 1);
  assert.equal(pair.state.pigs.length, 1);
  assert(move(pair.state).state.huggedBunny);
});
for (const [mirror, turns] of Object.entries({
  '/': { U: 'R', D: 'L', L: 'D', R: 'U' },
  '\\': { U: 'L', D: 'R', L: 'U', R: 'D' },
})) {
  for (const [d, target] of Object.entries(turns)) {
    test('圆菇 ' + mirror + ' ' + d + ' 转 ' + target + '，堵塞时原地刹车', () => {
      const map = ['R....', '.....', '.....', '.....', '.....'].map((s) => [...s]);
      const [dr, dc] = DIR[d],
        [a, b] = DIR[target];
      map[2][2] = mirror;
      map[2 - dr][2 - dc] = '@';
      const run = () => move(createState(map.map((row) => row.join(''))), 'hero', d);
      const m = run();
      assert.deepEqual(at(m.state), [2 + 2 * a, 2 + 2 * b]);
      assert.equal(hits(m, 'boing'), 1);
      map[2 + a][2 + b] = '#';
      assert(!run().moved);
    });
  }
}
test('蘑菇串行预检与闭环保护，无角色滞留', () => {
  assert(!move('@\\R# #/#.').moved);
  const m = move('/@\\# ...R \\./#');
  assert(m.events.length < 100);
  const [r, c] = at(m.state);
  assert.equal(m.state.grid[r][c], '.');
  assert.equal(hits(m, 'boing'), 4);
});
test('双洞穿射、异种猪、草垛和墙体堵洞', () => {
  const s = move('@1#12#2.R');
  assert(s.state.huggedBunny);
  assert.equal(hits(s, 'burrow'), 2);
  for (const map of ['@.1#1#R', '@.1#1*.R', '@.1#1aaR', '@.1#1/R']) {
    const m = move(map);
    assert.deepEqual(at(m.state), [0, 1]);
    assert.equal(hits(m, 'blockedBurrow'), 1);
    assert.equal(hits(m, 'burrow'), 0);
  }
  assert.equal(hits(move('a1#1a@R', 'a0'), 'pairBoop'), 1);
});
test('紧贴草垛也可拱动，草垛只进空冰面或蜜洼', () => {
  for (const t of ['.', 'H']) {
    const m = move('@*' + t + 'R');
    assert(m.moved);
    assert.deepEqual(at(m.state), [0, 0]);
    assert.equal(m.state.haystacks[0].c, 2);
    assert.equal(hits(m, 'haystackNudge'), 1);
  }
  for (const t of ['#', 'C', '/', 'B', 'L', '*', 'aa', '1.1', '']) assert(!move('@*' + t + 'R').moved);
});
test('充能只在当前滑行生效，紧贴死墙不传递', () => {
  const m = move('@Ba#aR');
  assert.equal(hits(m, 'relayClack'), 0);
  assert.deepEqual(at(m.state), [0, 1]);
  assert(!move(m.state).moved);
  const a = move('@Ba..aR');
  assert.equal(hits(a, 'relayClack'), 1);
  assert.equal(a.state.pairsRemaining, 0);
});
test('双、三连接力至末端，单回合只消一对', () => {
  for (const [map, n] of [
    ['@BaBb.b.aR', 2],
    ['@BaBbBc.cbaR', 3],
  ]) {
    const m = move(map);
    assert.equal(hits(m, 'relayClack'), n);
    assert.equal(hits(m, 'pairBoop'), 1);
    assert.equal(m.state.pairsRemaining, n - 1);
    assert.deepEqual(at(m.state, 'a0'), [0, 3]);
  }
});
test('星垫跨洞保持充能，接力可拱草垛', () => {
  const m = move('@B1#1.a*..aR');
  for (const type of ['burrow', 'relayClack', 'haystackNudge']) assert.equal(hits(m, type), 1);
  assert(!move('@B1#1a.aR').state.huggedBunny);
  assert.equal(hits(move('@B1#1a.aR'), 'blockedBurrow'), 1);
});
test('蜜洼立即停靠，停在蜜洼上的双胞胎仍然能贴贴', () => {
  const m = move('a.H.a@R', 'a0');
  assert.deepEqual(at(m.state, 'a0'), [0, 2]);
  assert.equal(hits(move(m.state, 'a1', 'L'), 'pairBoop'), 1);
});
test('糖霜冰穿过即封，停下微裂，离开再封', () => {
  assert.equal(move('@C.R').state.grid[0], '.L.R');
  const s = move('@CaaR').state;
  assert.equal(s.grid[0][1], C_STEPPED);
  assert.equal(move(s, 'hero', 'L').state.grid[0][1], 'L');
  const p = move('aC@aR', 'a0').state;
  const q = move(createState(['aC.aR', '.#@##']), 'a0').state;
  assert.equal(p.grid[0][1], 'c');
  assert.equal(q.grid[0][1], 'L');
});
test('停在糖冰的猪被消除后也立即生莲', () => {
  const m = move('aC@aR .....', 'a0');
  const b = move(m.state, 'hero', 'D');
  const end = move(b.state, 'a1', 'L');
  assert.equal(end.state.grid[0][1], 'L');
  assert(end.state.nestUnlocked);
});
test('兔窝提前碰肩、最后解锁、红围巾入窝与胜利冻结', () => {
  const m = move('@.R.aa');
  assert.equal(m.events.at(-1).reason, 'nest');
  const n = move(m.state, 'a0');
  assert.equal(hits(n, 'nestUnlocked'), 1);
  const h = move(n.state);
  assert.equal(hits(h, 'victoryHug'), 1);
  assert.equal(heuristic(h.state), 0);
  assert(!move(h.state, 'hero', 'L').moved);
});
test('规范键归并双胞胎、草垛顺序，保留糖冰与本命猪', () => {
  const s = createState(['aa.@**C.R']),
    copy = structuredClone(s);
  copy.pigs.reverse();
  copy.haystacks.reverse();
  assert.equal(canonicalKey(s), canonicalKey(copy));
  for (const t of ['c', 'L']) {
    copy.grid = [s.grid[0].replace('C', t)];
    assert.notEqual(canonicalKey(s), canonicalKey(copy));
  }
  assert.notEqual(canonicalKey(s), canonicalKey(move(s, 'hero', 'L').state));
});
test('活解、结构死局、穷尽死局和预算未知严格区分', () => {
  const live = createState(CAMPAIGN[1]);
  const next = search(live);
  assert.equal(next(0).status, 'unknown');
  assert.equal(next(1, 0).status, 'unknown');
  assert.equal(next().route.length, 7);
  assert.equal(solve(live, { maxDepth: 6 }).status, 'overBudget');
  assert.equal(solve(createState(['@#R'])).status, 'dead');
  assert.equal(solve(createState(['a.#a@R'])).status, 'dead');
  const trapped = createState(['@*R']);
  assert.equal(lowerBound(trapped), 1);
  assert.equal(solve(trapped).status, 'dead');
});
test('最近可解步跳过连续死局，恢复到真实历史', async () => {
  const start = createState(['@..R']),
    one = move('@H.R').state,
    dead = createState(['@#R']);
  const answers = [];
  await new Promise((resolve) =>
    think(
      { states: [start, one, dead, dead], token: 1 },
      (x) => {
        answers.push([x.index, x.status]);
        if (x.status === 'solved') resolve();
      },
      () => true,
    ),
  );
  assert.deepEqual(answers, [
    [3, 'dead'],
    [2, 'dead'],
    [1, 'solved'],
  ]);
});
test('严格下界未超过小盘广搜真实最优代价', () => {
  for (const map of ['@Ba.aR', '@Baa.R', 'a.1#1a @...R.', 'a.Bb.a @.Hb.R', '@C.aR .a...']) {
    const s = createState(map.split(' ')),
      q = [[s, 0]],
      visited = new Set();
    let cost = Infinity;
    for (const [st, g] of q) {
      if (st.huggedBunny) {
        cost = g;
        break;
      }
      const k = canonicalKey(st);
      if (visited.has(k)) continue;
      visited.add(k);
      for (const p of st.pigs)
        for (const d of Object.keys(DIR)) {
          const m = move(st, p.id, d);
          if (m.moved) q.push([m.state, g + 1]);
        }
    }
    assert(lowerBound(s) <= cost);
    assert.equal(solve(s).route?.length ?? Infinity, cost);
  }
});
test('撤销重置、分关存档、损坏恢复、结算防降星', () => {
  const buf = {},
    storage = { getItem: (k) => buf[k], setItem: (k, v) => (buf[k] = v) };
  const save = new SaveStore(storage),
    level = CAMPAIGN[0],
    route = solve(createState(level)).route;
  save.open(level);
  save.move(...route[0]);
  save.open(CAMPAIGN[1]);
  save.open(level);
  assert.equal(save.route.length, 1);
  save.undo();
  assert.deepEqual(save.state, createState(level));
  for (const step of route) save.move(...step);
  assert.equal(buf[PRIMARY_KEY], buf[BACKUP_KEY]);
  buf[PRIMARY_KEY] = 'corrupt';
  const recovered = new SaveStore(storage);
  recovered.open(level);
  assert(recovered.state.huggedBunny);
  recovered.reset();
  assert.equal(recovered.route.length, 0);
  assert.equal(recovered.data.best[1], 6);
  assert.deepEqual(
    [6, 10, 11].map((x) => stars(x, 6)),
    [3, 2, 1],
  );
});
test('存储禁用时仍可玩，每日首通只收一张卡', () => {
  const save = new SaveStore({
    setItem() {
      throw Error('denied');
    },
  });
  const level = daily('2026-12-13');
  assert.deepEqual(level, daily('2026-12-13'));
  save.open(level);
  for (let i = 0; i < 2; i++) {
    save.reset();
    const route = solve(save.state).route;
    assert(playRoute(save.state, route).at(-1).huggedBunny);
    for (const step of route) save.move(...step);
  }
  assert(save.limited);
  assert.deepEqual(save.data.cards, [4]);
});
test('18关从每一个标杆中间态重新提示，仍可在三星内抱抱', async () => {
  let count = 0;
  for (const level of CAMPAIGN) {
    const initial = createState(level);
    const path = playRoute(initial, solve(initial).route);
    for (let i = 0; i < level.par; i++) {
      const advice = await new Promise((resolve) =>
        think({ states: path.slice(0, i + 1), token: 1, par: level.par }, resolve, () => true),
      );
      assert.equal(advice.status, 'solved');
      assert.equal(advice.route.length, level.par - i);
      assert(playRoute(path[i], advice.route).at(-1).huggedBunny);
      count++;
    }
  }
  console.log('逐步活解提示', count);
});
test('已超三星仍给出能到终点的提示', async () => {
  const s = createState(CAMPAIGN[0]);
  const advice = await new Promise((resolve) =>
    think({ states: [s], token: 3, par: 2 }, resolve, () => true),
  );
  assert.equal(advice.status, 'solved');
  assert(playRoute(s, advice.route).at(-1).huggedBunny);
});
test('兔洞出入口紧邻同一块微裂糖冰时，不能把猪封进莲叶', () => {
  const s = move('a@a 1C1 #R#', 'hero', 'D').state;
  assert.equal(s.grid[1][1], C_STEPPED);
  const m = move(s);
  assert(!m.moved);
  assert.equal(hits(m, 'blockedBurrow'), 1);
  assert.equal(m.state.grid[1][1], C_STEPPED);
});
test('第二关先消草莓后即使改用最优策略也不能七步通关', () => {
  const s = createState(CAMPAIGN[1]);
  for (const [id, dir] of [
    ['a0', 'D'],
    ['a1', 'U'],
  ]) {
    const pair = move(s, id, dir);
    assert.equal(hits(pair, 'pairBoop'), 1);
    const result = solve(pair.state, { maxDepth: 6 });
    assert(['dead', 'overBudget'].includes(result.status));
  }
});
