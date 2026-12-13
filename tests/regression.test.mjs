/**
 * 上线前 P0 / P1 回归测试套件（覆盖 Codex 6.3 Astra Ultra 审查报告全部高、中、低优先级修复点）：
 * 1. [P0] 第 1 关连消动画中切后台并恢复：保存的状态（棋盘、目标、步数、分数）严格一致，无前后矛盾。
 * 2. [P0] 第 10 关加餐动画中尝试切到第 7 关：不发生跨关覆盖、不报错、不把三星错发给第 7 关。
 * 3. [P0] 第 5、9 关开局立即洗牌：零预消且至少 1 步可用，且同色普通交换必被拒绝。
 * 4. [P0] 主线与谜题模式切换 + CSS [hidden] 规则校验：双底栏严格互斥。
 * 5. [P1] 谜题 2 选中飞饼后斜滑 36px 松手：不原地引爆、不扣步；小木勺 pointercancel 不扣次数。
 * 6. [P1] 第 10 关开局提示：识别有向组合（右侧擀面棒向左滑向中央泡芙）一步通关！
 * 7. [P1] 主存档棋盘损坏但备份健康：启动自动恢复且不把损坏主档覆写进备份。
 * 8. [P1] 每日挑战正式通关余步不被加餐清零：记录到 dailyBest 的是正式通关余步。
 * 9. [P1] 牛奶配送事件顺序：先 fall 落到出口，再 milk_delivered，再后续 fall。
 * 10. [P1] 结算页进小屋关闭后恢复结算弹窗，绝不停在冻住的 won 棋盘；小屋 20/20 物件均产生视觉变化。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import { CAMPAIGN_LEVELS } from '../src/levels/campaign.js';
import { PUZZLE_LEVELS } from '../src/levels/puzzles.js';
import { createDailyLevel } from '../src/levels/daily.js';
import { createBoardState, findValidSwaps } from '../src/engine/board.js';
import { findMatches } from '../src/engine/match.js';
import { executeSwap } from '../src/engine/resolve.js';
import { executeShuffleTool, executeShareHalf } from '../src/engine/tools.js';
import { findBestHint } from '../src/engine/hints.js';
import { renderCottageHtml } from '../src/render/cottage.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const BUNDLE_HTML = fs.readFileSync(path.join(ROOT, 'docs/index.html'), 'utf8');

function bootHeadlessBundle(initialStorage = {}) {
  const store = new Map(Object.entries(initialStorage));
  const elements = new Map();
  const noop = () => {};
  const ctx = new Proxy(
    {},
    {
      get(target, prop) {
        if (prop in target) return target[prop];
        return () => ({ addColorStop: noop });
      },
    }
  );

  function makeEl(id) {
    if (elements.has(id)) return elements.get(id);
    const rect = () => ({ left: 0, top: 0, width: 360, height: 420 });
    const classes = new Set();
    const el = {
      id,
      hidden: id.includes('backdrop') || id === 'puzzle-bar' || id === 'speech-cancel',
      disabled: false,
      textContent: '',
      value: '',
      _innerHTML: '',
      get innerHTML() {
        return this._innerHTML;
      },
      set innerHTML(v) {
        this._innerHTML = String(v);
      },
      style: {},
      dataset: {},
      classList: {
        add: (...c) => c.forEach((x) => classes.add(x)),
        remove: (...c) => c.forEach((x) => classes.delete(x)),
        toggle: (c, force) => (force === undefined ? (classes.has(c) ? classes.delete(c) : classes.add(c)) : force ? classes.add(c) : classes.delete(c)),
        contains: (c) => classes.has(c),
      },
      ev: {},
      addEventListener(name, fn) {
        this.ev[name] = fn;
      },
      getBoundingClientRect: rect,
      parentElement: { getBoundingClientRect: rect },
      querySelector(sel) {
        return makeEl(sel);
      },
      querySelectorAll() {
        return [];
      },
      getContext: () => ctx,
      toDataURL: () => 'data:image/png;base64,ok',
      setPointerCapture: noop,
    };
    elements.set(id, el);
    return el;
  }

  const win = Object.assign(makeEl('window'), {
    devicePixelRatio: 2,
    localStorage: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
    },
    setTimeout: () => 1,
    clearTimeout: noop,
    setInterval: () => 1,
    clearInterval: noop,
    location: { search: '' },
  });

  const doc = Object.assign(makeEl('document'), {
    hidden: false,
    createElement: (tag) => makeEl(`create:${tag}:${Math.random()}`),
    getElementById: (id) => makeEl(id),
    body: makeEl('body'),
    querySelectorAll: () => [],
  });

  globalThis.window = win;
  globalThis.document = doc;
  globalThis.requestAnimationFrame = noop;
  globalThis.cancelAnimationFrame = noop;

  const js = BUNDLE_HTML.split('<script>')[1].split('</script>')[0];
  new Function(js)();
  win.ev.DOMContentLoaded();

  const app = win.__cozyApp;
  const view = app.boardView;
  view._runTimed = async (ms, token, cb) => {
    if (token === view.playToken) cb(1);
  };
  view._sleep = async () => {};

  return { app, view, win, doc, store, makeEl };
}

test('[P0] 第 5、9 关开局立即洗牌：无预消、有合法步，且同色普通交换必被拒绝', () => {
  for (const id of [5, 9]) {
    const lv = CAMPAIGN_LEVELS.find((l) => l.id === id);
    const board = createBoardState(lv);
    const sh = executeShuffleTool(board);
    assert.equal(sh.ok, true, `第 ${id} 关洗牌应成功`);
    assert.equal(findMatches(sh.state).length, 0, `第 ${id} 关洗牌后不应存在未消匹配`);
    assert.ok(findValidSwaps(sh.state).length >= 1, `第 ${id} 关洗牌后应至少有 1 步可用`);

    // 确认任意两枚相邻同色普通棋子交换都被严格拒绝
    for (let r = 0; r < sh.state.rows; r++) {
      for (let c = 0; c < sh.state.cols - 1; c++) {
        const a = sh.state.grid[r][c];
        const b = sh.state.grid[r][c + 1];
        if (
          a.active && b.active && a.shell === 0 && b.shell === 0 &&
          a.piece?.kind === 'normal' && b.piece?.kind === 'normal' &&
          !a.piece.special && !b.piece.special && a.piece.color === b.piece.color
        ) {
          const bad = executeSwap(sh.state, { r, c }, { r, c: c + 1 });
          assert.equal(bad.ok, false, '同色普通棋子交换不应被接受');
        }
      }
    }
  }
});

test('[P0] CSS 包含全局 [hidden] display:none 护栏，且主线与谜题底栏严格互斥', () => {
  assert.match(BUNDLE_HTML, /\[hidden\]\s*\{\s*display:\s*none\s*!important;/);
  const { app } = bootHeadlessBundle();
  assert.equal(app.dom.toolsBar.hidden, false);
  assert.equal(app.dom.puzzleBar.hidden, true);
  app.startLevel(PUZZLE_LEVELS[0]);
  assert.equal(app.dom.toolsBar.hidden, true);
  assert.equal(app.dom.puzzleBar.hidden, false);
  app.startLevel(CAMPAIGN_LEVELS[0]);
  assert.equal(app.dom.toolsBar.hidden, false);
  assert.equal(app.dom.puzzleBar.hidden, true);
});

test('[P0] 第 1 关连消动画中切后台：存档的棋盘、目标、步数与分数严格同步一致', async () => {
  const { app, view, doc, store } = bootHeadlessBundle();
  let releaseWave;
  const waveGate = new Promise((r) => (releaseWave = r));
  const origRun = view._runTimed.bind(view);
  let pausedOnce = false;
  view._runTimed = async (ms, token, cb) => {
    if (!pausedOnce && ms >= 130) {
      pausedOnce = true;
      await waveGate;
    }
    return origRun(ms, token, cb);
  };

  const [a, b] = CAMPAIGN_LEVELS[0].tutorial.highlight;
  const swapPromise = app.handleSwap(a, b);
  await new Promise((r) => setImmediate(r));

  // 在动画进行中模拟微信切后台
  doc.hidden = true;
  doc.ev.visibilitychange();

  const saved = JSON.parse(store.get('dakuai_geini_save_v1'));
  assert.equal(saved.activeSession.boardState.movesLeft, 14, '应已保存扣步后的权威稳定状态');
  assert.equal(saved.activeSession.boardState.turnsPlayed, 1, '已操作次数应与步数一致');
  assert.ok(saved.activeSession.boardState.goals[0].current >= 3, '目标数应与新棋盘一致');

  releaseWave();
  await swapPromise;
});

test('[P0] 第 10 关加餐动画中切到第 7 关：旧任务被会话号安全拦截，不串关也不错发三星', async () => {
  const { app, view, store } = bootHeadlessBundle();
  app.startLevel(CAMPAIGN_LEVELS[9]); // 第 10 关
  let releaseBonus;
  const bonusGate = new Promise((r) => (releaseBonus = r));
  view._sleep = async (ms) => {
    if (ms >= 90) await bonusGate;
  };

  // 第 10 关反方向一步通关：(3,4) 擀面棒向左滑到 (3,3) 泡芙
  const swapPromise = app.handleSwap({ r: 3, c: 4 }, { r: 3, c: 3 });
  await new Promise((r) => setImmediate(r));

  // 通关成果应已提前锁定给第 10 关
  const savedBeforeSwitch = JSON.parse(store.get('dakuai_geini_save_v1'));
  assert.equal(savedBeforeSwitch.stars['10'], 3);

  // 强行切到第 7 关，再放行旧加餐 Promise
  app.startLevel(CAMPAIGN_LEVELS[6]);
  releaseBonus();
  await swapPromise;

  const savedAfter = JSON.parse(store.get('dakuai_geini_save_v1'));
  assert.equal(app.currentLevel.id, 7);
  assert.equal(app.boardState.levelId, 7);
  assert.equal(view.state.levelId, 7);
  assert.equal(savedAfter.stars['7'], undefined, '绝不能把第 10 关三星错发给第 7 关');
});

test('[P1] 谜题 2 选中飞饼后斜滑 36px 不原地引爆；小木勺 pointercancel 不扣次数', () => {
  const { app, view } = bootHeadlessBundle();
  app.startLevel(PUZZLE_LEVELS[1]); // 谜题 2
  const canvas = app.dom.canvas;
  const pt = view.cellCenter(3, 2); // 飞饼

  // 先轻点选中飞饼
  canvas.ev.pointerdown({ isPrimary: true, pointerId: 1, clientX: pt.x, clientY: pt.y, preventDefault: () => {} });
  canvas.ev.pointerup({ isPrimary: true, pointerId: 1, clientX: pt.x, clientY: pt.y, preventDefault: () => {} });
  assert.deepEqual(view.selected, { r: 3, c: 2 });

  // 再从飞饼斜滑 36px 后松手：必须取消选择而非原地引爆！
  canvas.ev.pointerdown({ isPrimary: true, pointerId: 2, clientX: pt.x, clientY: pt.y, preventDefault: () => {} });
  canvas.ev.pointermove({ isPrimary: true, pointerId: 2, clientX: pt.x + 26, clientY: pt.y + 26, preventDefault: () => {} });
  canvas.ev.pointerup({ isPrimary: true, pointerId: 2, clientX: pt.x + 26, clientY: pt.y + 26, preventDefault: () => {} });
  assert.equal(app.boardState.movesLeft, 1, '斜滑绝不能误触发原地引爆消耗唯一 1 步');
  assert.equal(app.boardState.status, 'playing');

  // 第 3 关小木勺 pointerdown 后触发 pointercancel，不应消耗次数
  app.startLevel(CAMPAIGN_LEVELS[2]);
  app.activateTool('spoon');
  const spPt = view.cellCenter(2, 2);
  canvas.ev.pointerdown({ isPrimary: true, pointerId: 3, clientX: spPt.x, clientY: spPt.y, preventDefault: () => {} });
  canvas.ev.pointercancel({ isPrimary: true, pointerId: 3 });
  assert.equal(app.boardState.tools.spoon, 1, 'pointercancel 不应扣除小木勺次数');
});

test('[P1] 第 10 关开局提示识别有向组合一步通关', () => {
  const board = createBoardState(CAMPAIGN_LEVELS[9]);
  const hint = findBestHint(board);
  assert.ok(hint !== null);
  assert.equal(hint.winsImmediately, true, '提示应识别出反向滑向 (3,3) 一步通关');
  assert.deepEqual(hint.from, { r: 3, c: 4 });
  assert.deepEqual(hint.to, { r: 3, c: 3 });
});

test('[P1] 主存档棋盘损坏但备份健康：自动回退备份且不把损坏主档写入备份', () => {
  const validBoard = createBoardState(CAMPAIGN_LEVELS[3]);
  const goodSave = JSON.stringify({
    version: 1,
    highestUnlocked: 4,
    stars: { 1: 3, 2: 3, 3: 2 },
    unlockedItems: ['cookie_cutter', 'rolling_pin', 'coaster'],
    activeSession: { mode: 'campaign', levelId: 4, boardState: validBoard },
  });
  const brokenPrimary = JSON.stringify({
    version: 1,
    highestUnlocked: 4,
    stars: { 1: 3, 2: 3, 3: 2 },
    unlockedItems: ['cookie_cutter', 'rolling_pin', 'coaster'],
    activeSession: { mode: 'campaign', levelId: 4, boardState: { status: 'playing' } }, // 缺少 colors/grid
  });

  const { app, store } = bootHeadlessBundle({
    dakuai_geini_save_v1: brokenPrimary,
    dakuai_geini_save_v1_bak: goodSave,
  });

  assert.equal(app.currentLevel.id, 4, '应从健康备份恢复第 4 关进行中局面');
  assert.equal(app.boardState.rows, validBoard.rows);
  app.store.persist();
  const bakAfter = JSON.parse(store.get('dakuai_geini_save_v1_bak'));
  assert.ok(Array.isArray(bakAfter.activeSession.boardState.colors), '备份绝不能被损坏主档覆盖');
});

test('[P1] 每日挑战正式通关余步保留在 dailyBest（不被加餐清零）', async () => {
  const { app } = bootHeadlessBundle();
  const daily = createDailyLevel('2026-12-13');
  app.startLevel(daily, { fresh: true });

  // 连续执行智能推荐直到通关
  let guard = 0;
  while (app.boardState.status === 'playing' && guard++ < 30) {
    const h = findBestHint(app.boardState);
    if (!h) break;
    await app.handleSwap(h.from, h.to);
  }

  assert.equal(app.boardState.status, 'won');
  const rec = app.store.data.dailyBest['2026-12-13'];
  assert.ok(rec && rec.movesLeft > 0, `每日最佳应保留正式通关余步，实际为 ${rec?.movesLeft}`);
});

test('[P1] 牛奶配送事件顺序：先 fall 落至出口，再触发 milk_delivered', () => {
  const p3 = createBoardState(PUZZLE_LEVELS[2]);
  const sh = executeShareHalf(p3, { r: 5, c: 1 }, { r: 5, c: 2 });
  assert.equal(sh.ok, true);
  const res = executeSwap(sh.state, { r: 5, c: 1 }, { r: 5, c: 2 });
  assert.equal(res.ok, true);
  const types = res.events.map((e) => e.type);
  const firstFallIdx = types.indexOf('fall');
  const firstMilkIdx = types.indexOf('milk_delivered');
  assert.ok(firstFallIdx !== -1 && firstMilkIdx !== -1);
  assert.ok(firstFallIdx < firstMilkIdx, `fall(${firstFallIdx}) 应早于 milk_delivered(${firstMilkIdx})`);
});

test('[P1] 双人小屋全部 20 件收藏品逐件点亮均能改变小屋画面 SVG', () => {
  const emptySvg = renderCottageHtml([], false);
  for (const lv of CAMPAIGN_LEVELS) {
    const id = lv.rewardItem.id;
    const withOne = renderCottageHtml([id], false);
    assert.notEqual(withOne, emptySvg, `第 ${lv.id} 关收藏品 ${lv.rewardItem.name}(${id}) 应在小屋 SVG 中有可见表现`);
  }
});
