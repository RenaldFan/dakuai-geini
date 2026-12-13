import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { chrome } from '../scripts/chrome.mjs';
import { driver, fixture, pause } from './browser.mjs';

await chrome(async (browser) => {
  const { js, shot, errors } = browser;
  const { load, click } = driver(browser);
  for (const [width, height] of [
    [390, 844],
    [360, 780],
    [375, 812],
  ]) {
    async function check(name) {
      await pause(320);
      const info = await js(`(()=>{
        const outside=[...document.querySelectorAll('button,canvas,.letter,.grid,.logo,.meter,#tip,.book,.post')]
        .filter(el=>{const r=el.getBoundingClientRect();return r.left<-.51||r.right>innerWidth+.51||r.top<-.51||r.bottom>innerHeight+.51})
        .map(el=>el.outerHTML.slice(0,70));
        return [innerWidth,innerHeight,document.documentElement.scrollWidth,document.documentElement.scrollHeight,outside]
      })()`);
      assert.deepEqual(info, [width, height, width, height, []], name + ' ' + JSON.stringify(info));
      if (width === 390) writeFileSync('preview/' + name + '.png', await shot());
      console.log(name, width, height, 'ok');
    }
    await load(fixture(), width, height);
    await check('home');
    await click('start');
    await check('level1');
    await load(fixture(10, 'deep'), width, height);
    await check('deep-stack');
    await load(fixture(13), width, height);
    await click('gallery');
    await check('gallery');
    await click('finale');
    await pause(800);
    await click('flip');
    await pause(2800);
    await check('finale');
  }
  console.log('console errors:', errors.length);
});
