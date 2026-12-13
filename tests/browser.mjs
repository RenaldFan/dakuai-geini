import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
import { deal, playable } from '../src/engine/board.js';
import { pick } from '../src/engine/resolve.js';
import { useTool } from '../src/engine/tools.js';
import { SaveStore, PRIMARY_KEY, recordFor } from '../src/storage/save.js';
import { CAMPAIGN } from '../src/levels/campaign.js';
import { geometry } from '../src/render/boardView.js';

export const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
export function fixture(n = 0, length = 0) {
  const records = {};
  const store = new SaveStore({ getItem: (k) => records[k], setItem: (k, v) => (records[k] = v) });
  const d = store.data;
  for (let i = 1; i < n; i++) {
    const { board, solution } = deal(CAMPAIGN[i - 1]);
    if (i % 3 === 0) {
      assert(pick(board, solution[0]));
      assert(useTool(board, 'undo'));
    }
    for (const id of solution) assert(pick(board, id));
    assert.equal(board.status, 'won');
    store.commit(board);
  }
  d.active = null;
  d.campaign = null;
  if (n && n <= 12) {
    const l = CAMPAIGN[n - 1],
      { board, solution } = deal(l);
    d.active = 'campaign';
    d.campaign = recordFor(l);
    if (length === 'deep') {
      for (let i = 0; i < 9; i++) {
        if (i === 3) {
          assert(useTool(board, 'move'));
          d.campaign.actions.push('move');
        }
        const usable = board.tiles.filter(
          (t) => playable(t) && board.tray.filter((id) => board.tiles[id].kind === t.kind).length < 2
        );
        const t = usable[0];
        assert(pick(board, t.id));
        d.campaign.actions.push(t.id);
      }
      assert.equal(board.tray.length, 6);
      assert(
        board.tiles.some(
          (t) => playable(t) && board.tray.filter((id) => board.tiles[id].kind === t.kind).length === 2
        )
      );
      assert(board.tiles.some((t) => playable({ ...t, ice: 0 }) && t.ice));
    } else d.campaign.actions.push(...solution.slice(0, length));
  }
  store.persist();
  return records;
}
export function driver({ js, send, size, errors }) {
  const read = () => js('JSON.parse(JSON.parse(localStorage.getItem("' + PRIMARY_KEY + '")).body)');
  async function wait(expr) {
    for (let i = 0; i < 70; i++) {
      if (await js('Boolean(' + expr + ')')) return;
      await pause(50);
    }
    throw Error(
      '等待失败 ' +
        expr +
        ' ' +
        JSON.stringify(errors).slice(0, 400) +
        ' ' +
        (await js('document.body.innerText'))
    );
  }
  async function load(records = fixture(), width = 390, height = 844, query = '') {
    await size(width, height);
    const { identifier } = await send('Page.addScriptToEvaluateOnNewDocument', {
      source:
        'localStorage.clear();Object.entries(' +
        JSON.stringify(records) +
        ').forEach(([k,v])=>localStorage.setItem(k,v))',
    });
    await send('Page.navigate', { url: pathToFileURL(resolve('docs/index.html')).href + query });
    await pause(120);
    await wait('document.querySelector("#app")?.className');
    await send('Page.removeScriptToEvaluateOnNewDocument', { identifier });
  }
  const click = async (name) => {
    const selector = ':is(#app:not([inert]),#modal:not([hidden])) [data-act="' + name + '"]';
    await wait('document.querySelector(' + JSON.stringify(selector) + ')');
    await js('document.querySelector(' + JSON.stringify(selector) + ').click()');
  };
  async function tap(id, b, touch = false) {
    const point = geometry(b, await js("parseFloat(document.querySelector('#stage').style.height)")).field[
      id
    ];
    const { x, y } = await js(
      `(()=>{const r=document.querySelector('canvas').getBoundingClientRect();return {x:r.left+${point.x}*r.width/390,y:r.top+${point.y}*r.width/390}})()`
    );
    if (touch) {
      await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
      await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      return;
    }
    for (const type of ['mousePressed', 'mouseReleased'])
      await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
  }
  return { load, click, read, wait, tap };
}
