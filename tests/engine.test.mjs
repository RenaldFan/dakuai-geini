import test from 'node:test';
import assert from 'node:assert/strict';
import { deal, linkTiles, covers, playable, openTile } from '../src/engine/board.js';
import { pick, canPick, gold } from '../src/engine/resolve.js';
import { useTool, available } from '../src/engine/tools.js';
import { CAMPAIGN } from '../src/levels/campaign.js';
import { daily, localDate } from '../src/levels/daily.js';
import { SaveStore, PRIMARY_KEY, BACKUP_KEY, replay, recordFor } from '../src/storage/save.js';
import { geometry, hitTest } from '../src/render/boardView.js';
import { dedication } from '../src/render/finale.js';

function flat(kinds) {
  const b = deal(CAMPAIGN[0]).board;
  b.tiles = linkTiles(
    kinds.map((kind, id) => ({
      id,
      kind,
      x: 2 * id,
      y: 0,
      z: 0,
      stack: -1,
      zone: 'field',
      ice: 0,
      leaf: false,
    }))
  );
  return b;
}
const step = (b, ...ids) =>
  ids
    .map((id) => {
      const e = pick(b, id, 1000);
      assert(e);
      return e;
    })
    .at(-1);
function memory() {
  const map = new Map();
  return { getItem: (k) => map.get(k), setItem: (k, v) => map.set(k, v) };
}
test('严格半格边界，所有更高层都遮挡，最后一张移走才解封', () => {
  const b = flat([0, 0, 0, 1, 1, 1]);
  Object.assign(b.tiles[1], { x: 0.5, y: 1.5, z: 1 });
  Object.assign(b.tiles[2], { x: -1.5, y: 1, z: 3 });
  linkTiles(b.tiles);
  assert.equal(b.tiles[0].block, 2);
  assert(!covers({ x: 2, y: 0, z: 1 }, b.tiles[0]));
  assert(!covers({ x: 0, y: 0, z: 0 }, b.tiles[0]));
  assert(!pick(b, 0));
  step(b, 2);
  assert(!pick(b, 0));
  step(b, 1);
  assert(canPick(b, 0));
});
test('四笼各露一张，按顺序挖，撤回还原顶牌', () => {
  const b = deal(CAMPAIGN[7]).board;
  const stack = b.tiles.filter((t) => t.stack === 2);
  assert.equal(stack.length, 9);
  assert.deepEqual(stack.filter(openTile), [stack[8]]);
  step(b, stack[8].id);
  assert.deepEqual(stack.filter(openTile), [stack[7]]);
  useTool(b, 'undo');
  assert.deepEqual(stack.filter(openTile), [stack[8]]);
  for (let i = 8; i >= 6; i--) {
    assert.deepEqual(stack.filter(openTile), [stack[i]]);
    step(b, stack[i].id);
  }
});
test('同图案紧挨插入，成组即消，消除不可撤回', () => {
  const b = flat([0, 1, 0, 2, 0, 2]);
  step(b, 0, 1, 2, 3);
  assert.deepEqual(b.tray, [0, 2, 1, 3]);
  const e = step(b, 4);
  assert.deepEqual(e.inserted, [0, 2, 4, 1, 3]);
  assert.deepEqual(b.tray, [1, 3]);
  assert(!useTool(b, 'undo'));
  assert.equal(b.cleared, 3);
});
test('第七格先结算三消，再判满槽', () => {
  const b = flat([0, 1, 2, 3, 4, 0, 0, 1, 3]);
  const e = step(b, 0, 1, 2, 3, 4, 5, 6);
  assert(e.clutch);
  assert.equal(b.tray.length, 4);
  assert.equal(b.status, 'playing');
});
test('满七锁盘，一次免费救急，二次满槽不再救急', () => {
  const b = flat(Array.from({ length: 13 }, (_, i) => i));
  step(b, 0, 1, 2, 3, 4, 5, 6);
  assert.equal(b.status, 'full');
  assert(!pick(b, 7));
  assert(!available(b, 'move'));
  assert(useTool(b, 'rescue'));
  assert.deepEqual(b.basket, [[0], [1], [2]]);
  assert(!gold(b));
  step(b, 7, 8, 9);
  assert.equal(b.status, 'full');
  assert(!useTool(b, 'rescue'));
});
test('左三移出、救急叠到第二层，竹篮只可取顶层，撤回和取回三消', () => {
  const b = flat([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 3, 3]);
  assert(!useTool(b, 'move'));
  step(b, 0, 1, 2);
  useTool(b, 'move');
  assert(!useTool(b, 'move'));
  step(b, 3, 4, 5, 6, 7, 8, 9);
  useTool(b, 'rescue');
  assert.deepEqual(b.basket, [
    [0, 3],
    [1, 4],
    [2, 5],
  ]);
  assert(!pick(b, 0));
  step(b, 3);
  assert(canPick(b, 0));
  useTool(b, 'undo');
  assert(!canPick(b, 0));
  step(b, 10, 11, 3);
  assert.equal(b.cleared, 3);
  assert(canPick(b, 0));
  assert.equal(b.tray.length, 4);
});
test('撤回取牌恢复完整覆盖关系与连消计步，不能重复', () => {
  const { board: b, solution } = deal(CAMPAIGN[11]);
  const baseline = structuredClone(b);
  step(b, solution[0]);
  assert(useTool(b, 'undo'));
  baseline.tools.undo = 0;
  assert.deepEqual(b, baseline);
  assert(!useTool(b, 'undo'));
});
test('洗牌仅重排场上图案，守恒、结构、冰糖和竹篮均不变', () => {
  const { board: b, solution } = deal(CAMPAIGN[10]);
  for (const id of solution) {
    step(b, id);
    if (b.tray.length >= 3) break;
  }
  assert(useTool(b, 'move'));
  const structure = () => b.tiles.map(({ kind, ...rest }) => rest),
    faces = () => b.tiles.map((t) => t.kind);
  const before = structure(),
    f = faces(),
    basket = b.basket.flat().map((i) => f[i]);
  assert(useTool(b, 'shuffle'));
  assert(!useTool(b, 'shuffle'));
  assert(!useTool(b, 'undo'));
  assert.deepEqual(before, structure());
  assert.notDeepEqual(f, faces());
  assert.deepEqual(
    basket,
    b.basket.flat().map((i) => b.tiles[i].kind)
  );
  assert.deepEqual(f.sort(), faces().sort());
  assert(!available(flat([1, 1, 1]), 'shuffle'));
});
test('三消全场融冰，每组一层', () => {
  const b = flat([0, 0, 0, 1, 1, 1, 2, 2, 2]);
  b.tiles[6].ice = 2;
  b.tiles[7].ice = 1;
  assert(!pick(b, 6));
  step(b, 0, 1, 2);
  assert.equal(b.tiles[6].ice, 1);
  assert(canPick(b, 7));
  step(b, 3, 4, 5);
  assert(canPick(b, 6));
  step(b, 6, 7, 8);
  assert.equal(b.status, 'won');
});
test('荷叶压住时隐藏，露空可选，撤回重新盖上', () => {
  const b = flat([1, 1, 1]);
  b.tiles[0].leaf = true;
  Object.assign(b.tiles[2], { x: 0, z: 1 });
  linkTiles(b.tiles);
  assert(!openTile(b.tiles[0]));
  step(b, 2);
  assert(openTile(b.tiles[0]));
  useTool(b, 'undo');
  assert(!openTile(b.tiles[0]));
});
test('猪兔同心两种顺序均生效，三组连消四秒透视，超三步断连', () => {
  for (const first of [0, 1]) {
    const b = flat([first, first, first, 1 - first, 1 - first, 1 - first]);
    const e = step(b, 0, 1, 2, 3, 4, 5);
    assert(e.love && e.vision);
    assert.equal(b.vision, 5000);
    assert.equal(b.combo, 2);
  }
  const b = flat([2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 6, 6, 6]);
  const e = step(b, 0, 1, 2, 3, 4, 5, 6, 7, 8);
  assert(!e.love && e.vision);
  assert.equal(b.combo, 3);
  step(b, 9, 10, 11, 12);
  assert.equal(b.combo, 1);
});
test('本地日期、同日确定性、异日重排', () => {
  assert.equal(localDate(new Date(2026, 0, 2, 0, 1)), '2026-01-02');
  const a = daily('2026-02-28'),
    b = daily('2026-03-01');
  assert.deepEqual(deal(a), deal(a));
  assert.notDeepEqual(deal(a).solution, deal(b).solution);
});
test('损坏主档、损坏备份均能自愈，旧音效偏好迁移', () => {
  const storage = memory();
  storage.setItem('dakuai_piggy_save_v2', JSON.stringify({ settings: { sfx: false, bgm: true } }));
  const store = new SaveStore(storage);
  assert(!store.data.settings.sfx && store.data.settings.bgm);
  const { board: b, solution } = deal(CAMPAIGN[0]);
  store.commit(b);
  step(b, solution[0]);
  store.commit(b, solution[0]);
  for (const key of [PRIMARY_KEY, BACKUP_KEY]) {
    storage.setItem(key, '{}');
    const d = new SaveStore(storage).data;
    assert.deepEqual(replay(d.campaign), b);
    assert.equal(storage.getItem(PRIMARY_KEY), storage.getItem(BACKUP_KEY));
  }
});
test('拒绝无效回放，存储受限仍可玩', () => {
  const rec = recordFor(CAMPAIGN[1]);
  rec.actions.push(999);
  assert.throws(() => replay(rec));
  assert.throws(() => replay({ ...rec, id: '2026-02-30' }));
  const store = new SaveStore({
    setItem() {
      throw Error('quota');
    },
  });
  store.commit(deal(CAMPAIGN[0]).board);
  assert(store.memoryFallback);
});
test('PZ3 校验、合并、双奖章与每日印章', () => {
  const a = new SaveStore(memory()),
    b = new SaveStore(memory());
  for (const l of [CAMPAIGN[0], daily('2026-12-13')]) {
    const { board, solution } = deal(l);
    a.commit(board);
    for (const id of solution) {
      step(board, id);
      a.commit(board, id);
    }
  }
  b.data.medals[1] = 1;
  b.data.medals[3] = 2;
  const code = a.exportProgressCode();
  assert(code.startsWith('PZ3-'));
  assert(!b.importProgressCode(code + 'A'));
  assert(b.importProgressCode(code));
  assert.deepEqual(b.data.medals, { 1: 3, 3: 2 });
  assert.equal(b.data.calendar['2026-12-13'], 2);
});
test('短屏、长屏点击中心和遮挡一致', () => {
  for (const l of CAMPAIGN)
    for (const h of [700, 844, 900]) {
      const { board: b, solution } = deal(l),
        g = geometry(b, h);
      for (const id of solution) {
        const p = g.field[id];
        assert(playable(b.tiles[id]));
        assert.equal(hitTest(b, g, p.x, p.y), id);
        step(b, id);
      }
    }
});
test('告白按 Unicode 字符截断且保留纯文本', () => {
  const lines = dedication('?from=星星&to=月亮&note=' + encodeURIComponent('<b>晚安</b>'));
  assert.equal(lines[4], '星星永远替月亮留着空位，');
  assert.equal(lines[6], '<b>晚安</b>');
});
