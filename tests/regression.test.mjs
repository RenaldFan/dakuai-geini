import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { chrome } from '../scripts/chrome.mjs';
import { driver, fixture, pause } from './browser.mjs';
import { CAMPAIGN } from '../src/levels/campaign.js';
import { daily } from '../src/levels/daily.js';
import { createState, simulateMove, playRoute } from '../src/engine/sim.js';
import { solve } from '../src/engine/solver.js';
import { SaveStore, PRIMARY_KEY } from '../src/storage/save.js';
import { geometry } from '../src/render/boardView.js';

test('构建同步、完全内联与画面字符', () => {
  execFileSync(process.execPath, ['scripts/build.mjs', '--check']);
  const html = readFileSync('docs/index.html', 'utf8');
  assert(
    !/<script[^>]+src=|<link rel="stylesheet"|\bfetch\s*\(|XMLHttpRequest|@import|url\(https?:/i.test(html),
  );
  for (const body of [
    html,
    readFileSync('share-cover.svg', 'utf8'),
    readFileSync('docs/favicon.svg', 'utf8'),
  ])
    assert(!/\p{Extended_Pictographic}/u.test(body));
  assert(html.includes('https://renaldfan.github.io/dakuai-geini/share-cover.jpg'));
});
test('移动端真实 Chrome', async (t) => {
  await chrome(async (browser) => {
    const { js, errors } = browser;
    const { load, click, touch, wait, tap, read, drag, settled, reload, point } = driver(browser);
    const s = createState(CAMPAIGN[0]),
      route = solve(s).route;
    const steps = playRoute(s, route);
    const align = async (state) => {
      const r = await js('document.querySelector("#board").getBoundingClientRect().toJSON()');
      const centers = await js(
        `[...document.querySelectorAll('[data-pig] .puck')].map(el=>{const b=el.getBoundingClientRect();return [el.closest('[data-pig]').dataset.pig,b.x+b.width/2,b.y+b.height/2]})`,
      );
      assert.equal(centers.length, state.pigs.length);
      for (const [id, x, y] of centers) {
        const [u, v] = geometry(state).point(state.pigs.find((p) => p.id === id));
        assert(
          Math.abs(r.x + (u * r.width) / 390 - x) < 6 && Math.abs(r.y + (v * r.height) / 416 - y) < 8,
          id + ' 图形与触点偏移',
        );
      }
    };
    await t.test('首页、静音、五击围巾、参数过滤与长度上限', async () => {
      const query =
        '?from=小小小小小小小小超限&to=白兔&note=' +
        encodeURIComponent('<img src=x onerror=alert(1)>很开心&再见');
      await load({}, 390, 844, query);
      await click('sound');
      assert((await read()).muted);
      for (let i = 0; i < 5; i++) await click('pet');
      await wait('document.querySelector(".note")');
      assert(await js('document.querySelector(".note").textContent.includes("很开心&再见")'));
      assert(!(await js('document.querySelector("img") || document.body.innerText.includes("超限")')));
      await click('close');
      await reload();
      assert((await read()).muted);
    });
    await t.test('浏览器内联求解器从主线初盘求解并回放', async () => {
      const times = await js(`(()=>{
        const measure=new Function(document.querySelector('#solver-code').textContent.replace(/let active;[\\s\\S]*$/, '')+
        'return levels=>levels.map(l=>{const s=createState(l),t=performance.now();const r=solve(s,{maxDepth:l.par});const ms=performance.now()-t;return [ms,playRoute(s,r.route).at(-1).huggedBunny,r.route.length]})')();
        return measure(${JSON.stringify(CAMPAIGN)});
      })()`);
      assert(times.every((v, i) => v[1] && v[2] === CAMPAIGN[i].par));
      console.log('Chrome 初盘同步求解最长耗时', Math.max(...times.map((v) => v[0])).toFixed(1), 'ms');
    });
    await t.test('390×844 按住拖出真实虚线，划回取消，点选四向操作', async () => {
      await load();
      await click('start');
      await align(s);
      const [x, y] = await point(s, 'a0');
      await drag(s, 'a0', 'R', true);
      assert(
        await js('document.querySelectorAll("#aim .dash").length>=3 && !!document.querySelector(".lock")'),
      );
      assert.equal((await read()).runs[1].length, 0);
      await touch('touchMove', x, y);
      await touch('touchEnd');
      await pause(80);
      assert.equal((await read()).runs[1].length, 0);
      await tap(x, y);
      await wait('document.querySelectorAll("#aim [data-dir]").length===4');
      await tap(x + 33, y);
      await settled();
      assert.deepEqual((await read()).runs[1], [route[0]]);
    });
    await t.test('撤销、提示、重来，动画未结束即刷新恢复', async () => {
      await click('undo');
      assert.deepEqual((await read()).runs[1], []);
      await click('hint');
      await wait('document.querySelector("#say").innerText.includes("箭头")');
      assert(await js('document.querySelector("#aim .guide")!==null'));
      await drag(s, ...route[0], true);
      await touch('touchEnd');
      assert(await js('document.querySelector("#app").dataset.busy==="yes"'));
      assert.deepEqual((await read()).runs[1], [route[0]]);
      await reload();
      await align(steps[1]);
      await click('reset');
      await align(s);
    });
    await t.test('每日奇遇、手账与主线分别保存，损坏主档从副本恢复', async () => {
      await drag(s, ...route[0]);
      await click('home');
      await click('daily');
      const key = (await read()).active,
        initial = createState(daily(key));
      const [step] = solve(initial).route;
      await drag(initial, ...step);
      await js('localStorage.setItem("' + PRIMARY_KEY + '","broken")');
      await reload();
      const data = await read();
      assert.equal(data.active, key);
      assert.deepEqual(data.runs[key], [step]);
      await click('gallery');
      await wait('document.querySelectorAll(".print").length===5');
      await click('close');
      await click('home');
      await click('start');
      assert.deepEqual((await read()).runs[1], [route[0]]);
    });
    await t.test('提示跟随当前局面，证实死局后退到最近可解步', async () => {
      await load(fixture(1, 5));
      await click('hint');
      await wait('document.querySelector("#say").innerText.includes("往右")');
      await drag(steps[5], 'hero', 'U');
      await wait('document.querySelector("#rewind:not([hidden])")');
      await click('rewind');
      assert.deepEqual((await read()).runs[1], route.slice(0, 5));
      await align(steps[5]);
    });
    await t.test('首关逐步真实触控直至三星拥抱，胜利页面可恢复', async () => {
      await load();
      await click('start');
      for (const [i, step] of route.entries()) {
        await drag(steps[i], ...step);
        assert.deepEqual((await read()).runs[1], route.slice(0, i + 1));
      }
      await wait('document.querySelector(".win .medal")');
      assert.equal((await read()).best[1], 6);
      assert.equal(await js('document.querySelectorAll(".prize").length'), 3);
      await reload();
      await wait('document.querySelector(".win")');
      await click('next');
      assert.equal((await read()).active, 2);
    });
    await t.test('多机制动画、真实接力转向与后期密集盘面的命中位置', async () => {
      for (const id of [8, 13, 15, 18]) {
        const init = createState(CAMPAIGN[id - 1]),
          plan = solve(init).route;
        const states = playRoute(init, plan);
        const kind = { 8: 'haystackNudge', 13: 'relayClack', 15: 'bloom', 18: 'burrow' }[id];
        const n = plan.findIndex((step, k) =>
          simulateMove(states[k], ...step).events.some((e) => e.type === kind),
        );
        await load(fixture(id, n));
        await align(states[n]);
        await drag(states[n], ...plan[n], true);
        assert(await js('!!document.querySelector("#aim .guide")'));
        await touch('touchEnd');
        await settled();
        assert.deepEqual((await read()).runs[id], plan.slice(0, n + 1));
      }
    });
    await t.test('每日首通、最终告白、相册五张放大及小屏适配', async () => {
      const buf = fixture(18, 18);
      const save = new SaveStore({ getItem: (k) => buf[k], setItem: (k, v) => (buf[k] = v) });
      const level = daily();
      save.open(level);
      const init = createState(level),
        plan = solve(init).route;
      for (const step of plan.slice(0, -1)) save.move(...step);
      await load(buf);
      await drag(save.state, ...plan.at(-1));
      await wait('document.querySelector("[data-act=share]")');
      assert.equal((await read()).cards.length, 5);
      // Exercise the copy button without changing the device clipboard.
      await js(
        "Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async t=>{window.copied=t}}});true",
      );
      await click('share');
      assert.equal(
        await js('window.copied'),
        '猪猪滑滑贴 · 今日奇遇 ' + level.par + '步三星通关！兔兔今天超神！',
      );
      await click('home');
      await click('levels');
      await click('[data-level="18"]');
      await wait('document.querySelector(".confess")');
      await click('gallery');
      for (let i = 0; i < 5; i++) {
        await click('[data-card="' + i + '"]');
        await wait('document.querySelector(".letter svg")');
        await click('gallery');
      }
      for (const [w, h] of [
        [320, 568],
        [375, 667],
        [430, 932],
      ]) {
        await load(fixture(1), w, h);
        assert(
          await js(
            'document.querySelector("nav").getBoundingClientRect().bottom<=innerHeight && document.querySelector("header").getBoundingClientRect().top>=0',
          ),
        );
        await align(s);
      }
    });
    assert.deepEqual(errors, []);
  });
});
