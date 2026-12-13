import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createBoardState, enumerateActions } from '../src/engine/board.js';
import { executeAction } from '../src/engine/resolve.js';
import { findBestHint } from '../src/engine/hints.js';
import { CAMPAIGN_LEVELS as L } from '../src/levels/campaign.js';
import { PUZZLE_LEVELS as P } from '../src/levels/puzzles.js';
import { createDailyLevel, createZenLevel } from '../src/levels/daily.js';
import { renderCottageHtml } from '../src/render/cottage.js';
import { getFinaleDedication } from '../src/render/finale.js';
import { geometry, anchor } from '../src/render/particles.js';
import { gestureAt, hitSlot, unwrapAngle } from '../src/render/boardView.js';
import { SaveStore, PRIMARY_KEY, BACKUP_KEY, validateBoardSnapshot } from '../src/storage/save.js';

const root = import.meta.dirname + '/../';
const html = fs.readFileSync(root + 'docs/index.html', 'utf8');
const bundle = html.split('<script>')[1].split('</script>')[0];
function memory() {
  const records = new Map();
  return { getItem: (k) => records.get(k) ?? null, setItem: (k, v) => records.set(k, v) };
}
// 直接执行发布包。只替换宿主 DOM、绘图和时钟，动作和存档走真实入口。
function boot(storage = memory()) {
  const noop = () => {},
    ctx = new Proxy({}, { get: () => () => ({ addColorStop: noop }) });
  class Path {
    ellipse() {}
    arc() {}
  }
  const els = new Map(),
    rect = () => ({ left: 0, top: 0, width: 332, height: 332 });
  function element(id) {
    if (els.has(id)) return els.get(id);
    const e = {
      events: {},
      hidden: false,
      dataset: {},
      classList: { toggle: noop, add: noop, remove: noop },
      addEventListener(k, f) {
        this.events[k] = f;
      },
      style: { setProperty: noop },
      parentElement: { getBoundingClientRect: rect },
      append: noop,
      setAttribute: noop,
      replaceChildren: noop,
      getContext: () => ctx,
      toDataURL: () => '',
      getBoundingClientRect: rect,
      setPointerCapture: noop,
      querySelectorAll: () => [],
      querySelector: () => element('stub'),
    };
    els.set(id, e);
    return e;
  }
  const win = Object.assign(element('window'), {
    localStorage: storage,
    location: { search: '' },
    devicePixelRatio: 2,
  });
  const doc = Object.assign(element('doc'), {
    body: element('body'),
    getElementById: element,
    createElement: () => element(Symbol()),
  });
  new Function(
    'window',
    'document',
    'Path2D',
    'requestAnimationFrame',
    'cancelAnimationFrame',
    'setTimeout',
    'clearTimeout',
    bundle
  )(
    win,
    doc,
    Path,
    () => 1,
    noop,
    () => 1,
    noop
  );
  win.events.DOMContentLoaded();
  const app = win.__cozyApp;
  if (app.top() === 'welcome') app.command('enter');
  const view = app.boardView;
  function point(kind, x, y) {
    element('board-canvas').events['pointer' + kind]({
      isPrimary: true,
      pointerId: 7,
      clientX: x,
      clientY: y,
      preventDefault: noop,
    });
  }
  const read = () => JSON.parse(storage.getItem(PRIMARY_KEY));
  return { app, view, read, storage, element, doc, point };
}

test('[P0] 发布包所有模块与源码同步，样式及脚本内联，本地封面和图标完整', () => {
  assert.ok(html.includes('猪猪转转笼'));
  assert.ok(html.includes('id="board-canvas"') && html.includes('src="./share-cover.jpg"'));
  assert.ok(!html.includes('type="module"') && !html.includes('小猫'));
  assert.ok(html.includes(fs.readFileSync(root + 'styles/game.css', 'utf8')));
  assert.match(html, /\[hidden\]\s*\{\s*display:\s*none\s*!important/);
  const modules = [...bundle.matchAll(/\/\* ===== (src\/.+?\.js) ===== \*\//g)];
  assert.ok(modules.length >= 20);
  for (const [, path] of modules) {
    const raw = fs
      .readFileSync(root + path, 'utf8')
      .replace(/^\s*import\s+[\s\S]*?from\s+['"][^'"]+['"];?\s*$/gm, '')
      .replace(/^\s*export\s+(?=(?:async\s+)?(?:function|class|const|let|var)\b)/gm, '')
      .trim();
    assert.ok(bundle.includes(raw), '构建过期 ' + path);
  }
  for (const name of ['share-cover.jpg', 'favicon.svg'])
    assert.deepEqual(fs.readFileSync(root + name), fs.readFileSync(root + 'docs/' + name));
});
test('[P0] 连消动画开始前已写入完整终态，切后台再进入能恢复相同棋子与 RNG', async () => {
  const { app, view, read, doc, storage } = boot();
  const b = app.boardState,
    res = executeAction(b, L[0].guide);
  assert.equal(res.state.status, 'playing');
  const task = app.take(res);
  assert.equal(view.busy, true);
  assert.ok(view.animation);
  doc.hidden = true;
  doc.events.visibilitychange();
  assert.equal(view.paused, true);
  assert.equal(view.frame, 0);
  assert.deepEqual(read().activeSession.boardState, res.state);
  const recovered = boot(storage);
  assert.deepEqual(recovered.app.boardState, res.state);
  app.startLevel(L[2]);
  await task;
  assert.equal(read().activeSession.boardState.levelId, 3);
  assert.equal(app.top(), undefined);
});
test('[P0] 余步加餐时切关，sessionId 和 playToken 拦截旧任务，收藏不会错发', async () => {
  const { app, view, read } = boot();
  const b = createBoardState(L[0]),
    a = enumerateActions(b).find((a) => executeAction(b, a).state.status === 'won');
  assert.ok(a);
  const result = executeAction(b, a);
  view.reduced = true;
  const task = app.take(result);
  view.reduced = false;
  await Promise.resolve();
  assert.equal(view.animation.event.type, 'bonus');
  const old = view.playToken;
  app.startLevel(L[6]);
  await task;
  assert.ok(view.playToken > old);
  assert.deepEqual(read().unlockedItems, [1]);
  assert.equal(read().stars[7], undefined);
  assert.equal(app.currentLevel.id, 7);
  assert.equal(app.top(), undefined);
});
test('[P0] 主线与谜题底栏互斥，嵌套抽屉逐层退出，暂停画布直到最后一层', () => {
  const { app, view, element } = boot();
  for (const l of [L[0], P[0], createDailyLevel(), P[4], createZenLevel(4)]) {
    app.startLevel(l);
    assert.equal(element('tools-bar').hidden, l.mode === 'puzzle');
    assert.equal(element('puzzle-bar').hidden, l.mode !== 'puzzle');
    assert.equal(view.paused, false);
  }
  for (const k of ['hub', 'settings', 'rules']) app.command(k);
  for (const k of ['rules', 'settings', 'hub']) {
    assert.equal(app.top(), k);
    assert.equal(view.paused, true);
    app.pop();
  }
  assert.equal(view.paused, false);
});
test('[P0] 圆盘实拖预览只在放手时提交，锁圈拖动、取消事件、工具滑动均不扣费', () => {
  const { app, view, point, read } = boot();
  app.startLevel(P[0]);
  const g = view.g;
  function finger(kind, i, offset = 0) {
    const p = anchor(g, i, offset);
    point(kind, p.x, p.y);
  }
  finger('down', 8);
  finger('move', 8, g.angle);
  finger('up', 8, g.angle);
  assert.equal(app.boardState.turnsPlayed, 0);
  finger('down', 16);
  finger('move', 16, g.angle);
  assert.equal(view.preview.opened.length, 2);
  assert.equal(app.boardState.turnsPlayed, 0);
  finger('cancel', 16);
  finger('up', 16);
  assert.equal(app.boardState.turnsPlayed, 0);
  finger('down', 16);
  finger('move', 16, g.angle);
  finger('up', 16, g.angle);
  assert.equal(read().activeSession.boardState.status, 'won');
  assert.equal(read().activeSession.boardState.turnsPlayed, 1);
  app.startLevel(L[2]);
  app.command('chopsticks');
  finger('down', 0);
  finger('cancel', 0);
  finger('down', 0);
  finger('move', 8);
  finger('up', 8);
  assert.equal(app.boardState.tools.chopsticks, 1);
  assert.equal(app.boardState.turnsPlayed, 0);
});
test('[P1] 对角滑动不会误引爆，沿径向推包合成旋风，点击两次主动引爆', () => {
  const { app, view, point } = boot();
  app.startLevel(P[3]);
  const z = anchor(view.g, 8);
  point('down', z.x, z.y);
  point('up', z.x, z.y);
  assert.equal(view.selected, 8);
  point('down', z.x, z.y);
  point('move', z.x + 25, z.y - 20);
  point('up', z.x + 25, z.y - 20);
  assert.equal(app.boardState.turnsPlayed, 0);
  app.startLevel(L[1]);
  const x = anchor(view.g, 4),
    y = anchor(view.g, 12);
  point('down', x.x, x.y);
  point('move', y.x, y.y);
  assert.equal(view.preview.spawns[0].special, 'wind');
  point('up', y.x, y.y);
  assert.equal(app.boardState.turnsPlayed, 1);
  app.startLevel(P[3]);
  for (let k = 0; k < 2; k++) {
    point('down', z.x, z.y);
    point('up', z.x, z.y);
  }
  assert.equal(app.boardState.turnsPlayed, 1);
});
test('[P1] 8 / 10 瓣全槽双向映射，跨 ±π 连续，回拨零位取消', () => {
  for (const n of [8, 10]) {
    const g = geometry(332, n);
    for (let i = 0; i < 3 * n; i++) {
      const z = anchor(g, i);
      assert.equal(hitSlot(g, z.x, z.y), i);
    }
    assert.equal(hitSlot(g, g.center, g.center), -1);
    const a = anchor(g, n / 2),
      p = { ...a, from: n / 2, last: Math.PI, max: 0, delta: 0, turn: 0 };
    for (const d of [1, 2, 3, 2, 1, 0]) {
      const v = anchor(g, n / 2 + d);
      gestureAt(p, v.x, v.y, g);
      assert.equal(Math.abs(p.delta), d);
    }
  }
  assert.ok(Math.abs(unwrapAngle(-Math.PI * 2 + 0.03) - 0.03) < 1e-6);
});
test('[P1] V2 仅迁移旧版设置，严格校验损坏主档，用健康备份恢复且不污染备份', () => {
  const m = memory(),
    settings = { sfx: false, bgm: true, reducedMotion: true };
  m.setItem(
    'dakuai_geini_save_v1',
    JSON.stringify({ highestUnlocked: 20, settings, activeSession: { boardState: { rows: 7 } } })
  );
  const st = new SaveStore(m);
  assert.deepEqual(st.data.settings, settings);
  assert.equal(st.data.highestUnlocked, 1);
  assert.equal(st.data.activeSession, null);
  const b = createBoardState(L[1]);
  st.commit(b);
  st.commit(createBoardState(P[4]));
  const backup = m.getItem(BACKUP_KEY),
    bad = JSON.parse(m.getItem(PRIMARY_KEY));
  bad.activeSession.boardState.rings = 4;
  bad.stars[2] = 2;
  m.setItem(PRIMARY_KEY, JSON.stringify(bad));
  const restored = new SaveStore(m);
  assert.equal(restored.data.stars[2], 2);
  assert.deepEqual(restored.data.activeSession.boardState, b);
  restored.persist();
  assert.equal(m.getItem(BACKUP_KEY), backup);
  for (const mutate of [
    (b) => (b.sectors = 9),
    (b) => b.cells.pop(),
    (b) => (b.cells[2].piece.id = b.cells[0].piece.id),
    (b) => (b.cells[2].sugar = 3),
    (b) => (b.rngState = -1),
    (b) => (b.cells[1].dish = 2),
    (b) => (b.goals[0].current = 999),
    (b) => (b.tools.fan = 2),
    (b) => (b.cells[0].piece.color = 5),
  ]) {
    const bad = structuredClone(b);
    mutate(bad);
    assert.equal(validateBoardSnapshot(bad), false);
  }
  const broken = new SaveStore({
    getItem() {
      throw Error();
    },
    setItem() {
      throw Error();
    },
  });
  assert.equal(broken.commit(b), false);
  assert.equal(broken.memoryFallback, true);
});
test('[P1] PZ2 校验码恢复主线、收藏、谜题与终章，不降级已有成绩', () => {
  const s = new SaveStore(memory());
  Object.assign(s.data, {
    highestUnlocked: 20,
    stars: { 1: 2, 20: 3 },
    puzzlesSolved: ['p1', 'p6'],
    finaleSeen: true,
  });
  const code = s.exportProgressCode();
  assert.match(code, /^PZ2-/);
  const t = new SaveStore(memory());
  t.data.stars[1] = 3;
  assert.equal(t.importProgressCode(code + 'F'), false);
  assert.equal(t.importProgressCode(code), true);
  assert.deepEqual(t.data.stars, { 1: 3, 20: 3 });
  assert.deepEqual(t.data.unlockedItems, [1, 20]);
  assert.deepEqual(t.data.puzzlesSolved, ['p1', 'p6']);
  assert.ok(t.data.finaleSeen);
});
test('[P1] 每日 8/10 瓣的正式余步在加餐、切后台后保持', async () => {
  const { app, view, read } = boot();
  view.reduced = true;
  for (const key of ['2026-12-13', '2026-12-14']) {
    const lv = createDailyLevel(key);
    app.startLevel(lv);
    while (app.boardState.status === 'playing')
      await app.take(executeAction(app.boardState, findBestHint(app.boardState)));
    const b = app.boardState;
    assert.equal(b.status, 'won');
    assert.ok(b.movesLeft > 0);
    app.visibility(true);
    assert.equal(read().dailyBest[key].movesLeft, b.movesLeft);
    assert.equal(read().activeSession.boardState.movesLeft, b.movesLeft);
  }
});
test('[P1] 二十件茶桌收藏各自新增实际 SVG 几何，自定义称呼按文本传递', () => {
  const seen = new Set();
  let ids = [],
    art = renderCottageHtml(ids);
  for (let id = 1; id <= 20; id++) {
    ids.push(id);
    const next = renderCottageHtml(ids);
    assert.ok(next.includes('data-item="' + id + '"'));
    assert.ok(next.length > art.length + 60);
    art = next;
    const raw = renderCottageHtml([id])
      .replace(/<title>.*?<\/title>/, '')
      .replace(/data-item="\d+"/, '');
    seen.add(raw);
  }
  assert.equal(seen.size, 20);
  assert.deepEqual(getFinaleDedication(''), { to: '兔兔', from: '猪猪', note: '' });
  assert.deepEqual(getFinaleDedication('?to=你&from=我&note=今天'), { to: '你', from: '我', note: '今天' });
});
test('[P0] 主线全程在发布包完成，逐步校验快照、收藏及切关后解锁', async () => {
  const { app, view, read } = boot();
  view.reduced = true;
  for (const l of L) {
    app.command('level/' + l.id);
    assert.equal(app.currentLevel.id, l.id);
    if (l.guide) {
      let a = l.guide;
      if (a.type === 'share') {
        app.command('share');
        app.toolTap(a.from);
        app.toolTap(a.to);
        await Promise.resolve();
        a = { type: 'combo', from: a.from, to: a.to };
      }
      await app.take(executeAction(app.boardState, a));
    }
    while (app.boardState.status === 'playing') {
      const b = app.boardState;
      const result = executeAction(b, findBestHint(b));
      assert.ok(result.ok);
      await app.take(result);
      assert.ok(validateBoardSnapshot(read().activeSession.boardState));
    }
    assert.equal(app.top(), 'win');
    assert.equal(read().unlockedItems.length, l.id);
    assert.equal(read().highestUnlocked, Math.min(20, l.id + 1));
  }
});
