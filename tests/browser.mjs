import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { PRIMARY_KEY, SaveStore } from '../src/storage/save.js';
import { CAMPAIGN } from '../src/levels/campaign.js';
import { DIR } from '../src/engine/sim.js';
import { solve } from '../src/engine/solver.js';
import { geometry } from '../src/render/boardView.js';

export const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
export function fixture(id = 0, steps = 0) {
  const records = {};
  if (!id) return records;
  const store = new SaveStore({ getItem: (k) => records[k], setItem: (k, v) => (records[k] = v) });
  for (let i = 1; i <= id; i++) {
    store.open(CAMPAIGN[i - 1]);
    const proof = solve(store.state);
    for (const [p, d] of proof.route.slice(0, i === id ? steps : Infinity)) store.move(p, d);
  }
  return records;
}
export function driver({ js, send, size, errors }) {
  const read = () => js(`JSON.parse(JSON.parse(localStorage.getItem("${PRIMARY_KEY}")).body)`);
  async function wait(expr) {
    for (let i = 0; i < 120; i++) {
      if (await js('Boolean(' + expr + ')')) return;
      await pause(45);
    }
    throw Error(
      expr + ' ' + JSON.stringify(errors).slice(0, 600) + ' ' + (await js('document.body.innerText')),
    );
  }
  async function load(records = {}, width = 390, height = 844, query = '') {
    await size(width, height);
    await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 2 });
    const { identifier } = await send('Page.addScriptToEvaluateOnNewDocument', {
      source:
        'localStorage.clear();Object.entries(' +
        JSON.stringify(records) +
        ').forEach(([k,v])=>localStorage.setItem(k,v))',
    });
    await send('Page.navigate', { url: pathToFileURL(resolve('docs/index.html')).href + query });
    await pause(160);
    await wait('document.querySelector("#app")?.className');
    await send('Page.removeScriptToEvaluateOnNewDocument', { identifier });
  }
  const touch = (type, x, y) =>
    send('Input.dispatchTouchEvent', { type, touchPoints: x === undefined ? [] : [{ x, y }] });
  const tap = async (x, y) => {
    await touch('touchStart', x, y);
    await touch('touchEnd');
    await pause(70);
  };
  async function click(act) {
    const s = act.startsWith('[') ? act : `[data-act="${act}"]`;
    const expr = `document.querySelector(':is(#modal:not([hidden]),#app:not([inert])) ${s}')`;
    await wait(expr);
    // Wait for the sheet entrance before measuring the touch point.
    await js(
      'Promise.all((document.querySelector(".sheet")?.getAnimations()||[]).map(a=>a.finished.catch(()=>{}))).then(()=>true)',
    );
    const pt = await js(
      `(()=>{let r=${expr}.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()`,
    );
    await tap(...pt);
  }
  const point = async (s, id) => {
    const [x, y] = geometry(s).point(s.pigs.find((p) => p.id === id));
    return js(
      `(()=>{let r=document.querySelector('#board').getBoundingClientRect();return [r.x+${x}*r.width/390,r.y+${y}*r.height/416]})()`,
    );
  };
  async function drag(s, id, d, hold = false) {
    const [x, y] = await point(s, id),
      [dr, dc] = DIR[d];
    await touch('touchStart', x, y);
    await touch('touchMove', x + dc * 30, y + dr * 30);
    if (hold) {
      await pause(110);
      return;
    }
    await touch('touchEnd');
    await settled();
  }
  async function settled() {
    await wait('!document.querySelector("#app").dataset.busy');
    await pause(45);
  }
  async function reload() {
    await send('Page.reload');
    await pause(220);
    await wait('document.querySelector("#app")?.className');
  }
  return { load, read, wait, click, tap, touch, point, drag, settled, reload };
}
