import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { driver, fixture, pause } from './browser.mjs';
import { chrome } from '../scripts/chrome.mjs';
import { CAMPAIGN } from '../src/levels/campaign.js';
import { deal, playable } from '../src/engine/board.js';
import { SaveStore, replay, PRIMARY_KEY, BACKUP_KEY } from '../src/storage/save.js';
import { daily } from '../src/levels/daily.js';

test('构建同步、体积、离线资源、无系统表情图标', () => {
  execFileSync(process.execPath, ['scripts/build.mjs', '--check']);
  const html = readFileSync('docs/index.html', 'utf8');
  assert(Buffer.byteLength(html) < 220 * 1024 && gzipSync(html).length < 70 * 1024);
  assert(!/<script [^>]*src=|<link rel="stylesheet"|\p{Extended_Pictographic}/u.test(html));
  assert(!/\bfetch\s*\(|\bXMLHttpRequest\b/.test(html));
});
test('发布包真实 Chromium', async (t) => {
  await chrome(async (browser) => {
    const { js, send, errors } = browser;
    const { load, click, read, wait, tap } = driver(browser);
    const screen = () => js('document.querySelector("#app").className');
    const disabled = (k) => js('document.getElementById("' + k + '").disabled');
    const reload = async () => {
      await send('Page.reload');
      await pause(180);
      await wait('document.querySelector("#app")?.className');
    };
    await t.test('首屏直达、点牌飞行中 pagehide、恢复同一终态', async () => {
      await load();
      assert.equal(await screen(), 'home');
      await click('start');
      const { board, solution } = deal(CAMPAIGN[0]);
      await tap(solution[0], board);
      await js('window.dispatchEvent(new Event("pagehide"));true');
      const d = await read();
      assert.deepEqual(d.campaign.actions, [solution[0]]);
      await reload();
      assert.equal(await screen(), 'game');
      assert.deepEqual((await read()).campaign, d.campaign);
      assert.equal(await disabled('undo'), false);
    });
    await t.test('三消动画期间禁点、后台恢复、整组清除不可撤回', async () => {
      await load(fixture(1, 2));
      const { board, solution } = deal(CAMPAIGN[0]);
      await tap(solution[2], board);
      await click('home');
      await click('shuffle');
      assert.equal(await screen(), 'game');
      const d = await read();
      assert.equal(replay(d.campaign).cleared, 3);
      assert.equal(d.campaign.actions.length, 3);
      await js(
        'window.dispatchEvent(new Event("pagehide"));window.dispatchEvent(new Event("pageshow"));true'
      );
      assert(await disabled('undo'));
      assert(await disabled('move'));
      await pause(620);
      assert.deepEqual((await read()).campaign, d.campaign);
    });
    await t.test('胜局仅提交一次，连消中不能切关，下一局道具补齐', async () => {
      await load(fixture(1, 29));
      const { board, solution } = deal(CAMPAIGN[0]);
      await tap(solution[29], board);
      await click('restart');
      assert.equal((await read()).medals['1'], 2);
      await wait('document.querySelector("[data-act=next]")');
      await click('post-1');
      await click('result');
      await click('next');
      const d = await read();
      assert.equal(d.campaign.id, 2);
      assert.deepEqual(d.campaign.actions, []);
      assert.deepEqual(replay(d.campaign).tools, { move: 1, undo: 1, shuffle: 1, rescue: 1 });
      await pause(600);
      assert(await js('document.querySelector("#modal").hidden'));
    });
    await t.test('撤回、移出、洗牌边界与双份持久化', async () => {
      await load(fixture(1, 1));
      assert(await disabled('move'));
      await click('undo');
      await pause(240);
      assert(await disabled('undo'));
      assert.equal(replay((await read()).campaign).steps, 0);
      await load(fixture(10, 'deep'));
      assert(await disabled('move'));
      const before = replay((await read()).campaign);
      await click('shuffle');
      await pause(400);
      assert(await disabled('shuffle'));
      assert(await disabled('undo'));
      const after = replay((await read()).campaign);
      assert.deepEqual(before.basket, after.basket);
      assert.deepEqual(before.tray, after.tray);
      await js('localStorage.setItem("' + PRIMARY_KEY + '","bad")');
      await reload();
      assert.deepEqual(replay((await read()).campaign), after);
      assert(
        await js('localStorage.getItem("' + PRIMARY_KEY + '")===localStorage.getItem("' + BACKUP_KEY + '")')
      );
    });
    await t.test('实际满槽、救急叠篮和重新挑战', async () => {
      await load(fixture(10, 'deep'));
      const b = replay((await read()).campaign);
      const t = b.tiles.find(
        (t) => playable(t) && b.tray.filter((id) => b.tiles[id].kind === t.kind).length < 2
      );
      await tap(t.id, b);
      await wait('document.querySelector("[data-act=rescue]")');
      await click('rescue');
      await pause(240);
      const after = replay((await read()).campaign);
      assert.equal(after.tray.length, 4);
      assert(after.basket.every((a) => a.length === 2));
      assert.equal(after.tools.rescue, 0);
      await click('restart');
      await click('again');
      assert.equal(replay((await read()).campaign).tray.length, 0);
    });
    await t.test('切换每日和主线不覆盖进度，首次每日盖章', async () => {
      await load(fixture(3, 4));
      const campaign = (await read()).campaign;
      await click('home');
      await click('daily');
      const l = daily(),
        { board, solution } = deal(l);
      await tap(solution[0], board);
      await pause(240);
      const d = await read();
      assert.equal(d.daily.id, l.id);
      assert.deepEqual(d.daily.actions, [solution[0]]);
      await click('home');
      await click('start');
      const back = await read();
      assert.deepEqual(back.campaign, campaign);
      assert.deepEqual(back.daily, d.daily);
      const records = fixture(3, 4),
        store = new SaveStore({ getItem: (k) => records[k], setItem: (k, v) => (records[k] = v) });
      store.data.active = 'daily';
      store.data.daily = { id: l.id, seed: l.seed, vision: 0, actions: solution.slice(0, -1) };
      store.persist();
      await load(records);
      await tap(solution.at(-1), board);
      const won = await read();
      assert.equal(won.calendar[l.id], 2);
      assert.deepEqual(won.campaign, campaign);
      await pause(650);
      await click('home');
      await click('calendar');
      assert(await js('!!document.querySelector(".today svg")'));
    });
    await t.test('明信片十二幅独立 SVG，可打开逐张收藏', async () => {
      await load(fixture(13));
      await click('gallery');
      const arts = await js('Array.from(document.querySelectorAll(".card>svg"),el=>el.outerHTML)');
      assert.equal(new Set(arts).size, 12);
      for (let i = 1; i <= 12; i++) {
        await click('post-' + i);
        assert.equal(await js('document.querySelector(".post svg").outerHTML'), arts[i - 1]);
        await click('close');
      }
    });
    await t.test('第225张通关到互动终章，恶意留言显示纯文本', async () => {
      const note = '<img src=x onerror="window.injected=true">';
      await load(fixture(12, 224), 390, 844, '?from=甲&to=乙&note=' + encodeURIComponent(note));
      const { board, solution } = deal(CAMPAIGN[11]);
      await tap(solution.at(-1), board);
      await wait('document.querySelector(".gem")');
      await click('flip');
      const words = await js('document.querySelector(".letter").textContent');
      assert(words.includes(note) && words.includes('甲永远替乙'));
      assert(!(await js('Boolean(document.querySelector(".letter img")||window.injected)')));
      assert.equal(Object.keys((await read()).medals).length, 12);
      await click('gallery');
      await click('finale');
      assert.equal(await screen(), 'finale');
    });
    await t.test('360 宽触屏从首页完整点通首关，减动效和进度导出', async () => {
      await load(fixture(), 360, 780);
      await send('Emulation.setTouchEmulationEnabled', { enabled: true });
      await click('settings');
      await click('pref-reducedMotion');
      await click('close');
      await click('start');
      const { board, solution } = deal(CAMPAIGN[0]);
      // Sample the board alone, excluding the tray and HUD. The final field must be clear.
      const hasTiles = () =>
        js(`(()=>{const c=document.querySelector('canvas'),ctx=c.getContext('2d');
          return ctx.getImageData(0,260,c.width,820).data.some((v,i)=>i%4===3&&v>240)})()`);
      assert(await hasTiles());
      for (const id of solution) await tap(id, board, true);
      assert.equal(await hasTiles(), false);
      assert.equal((await read()).medals['1'], 2);
      await click('home');
      await click('settings');
      assert.match(await js('document.querySelector("#code").value'), /^PZ3-2/);
      await send('Emulation.setTouchEmulationEnabled', { enabled: false });
    });
    await t.test('六格时从盲笼取兔兔逆转，正式页面清掉三张', async () => {
      await load(fixture(10, 'deep'));
      const b = replay((await read()).campaign);
      const t = b.tiles.find(
        (t) => t.stack >= 0 && playable(t) && b.tray.filter((id) => b.tiles[id].kind === t.kind).length === 2
      );
      await tap(t.id, b);
      const after = replay((await read()).campaign);
      assert.equal(after.tray.length, 4);
      assert.equal(after.cleared, 3);
      assert.equal(after.status, 'playing');
      await wait('document.querySelector("#toast").textContent.includes("神级救场")');
    });
    await t.test('横屏提示与零脚本、控制台报错', async () => {
      await browser.size(844, 390);
      await pause(120);
      assert.equal(await js('getComputedStyle(document.querySelector("aside")).display'), 'grid');
      assert.deepEqual(errors, []);
    });
  });
});
