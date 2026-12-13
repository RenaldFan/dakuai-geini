import { geometry } from './boardView.js';
import { group, oval, pet, heart, star, many, sparkle } from './mascot.js';
import { prop } from './sprites.js';

const labels = {
  boing: '曲径神弹！',
  relayClack: '接力连撞！',
  haystackNudge: '拱一拱！',
  honey: '甜蜜急刹',
  blockedBurrow: '洞口堵住啦',
  bloom: '一步生莲',
  burrow: '穿过去啦！',
};
export function animateTurn(root, before, move, sound, combo, say, done) {
  const { point, size } = geometry(before);
  const layer = root.querySelector('#moving'),
    fx = root.querySelector('#fx');
  const find = (id) => root.querySelector('[data-pig="' + id + '"]');
  const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const run = (duration, draw) =>
    new Promise((resolve) => {
      const start = performance.now();
      function frame(t) {
        const p = Math.max(0, Math.min(1, (t - start) / duration));
        if (!root.isConnected) return resolve();
        draw(p);
        if (p === 1) resolve();
        else requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    });
  const at = (id) => before.pigs.find((p) => p.id === id);
  const dust = (x, y, text = '') => {
    const cloud = many(13, (i) => {
      const a = i * 2.4,
        r = 23 + (i % 4) * 13;
      return group(
        0,
        0,
        0.5 + (i % 4) * 0.1,
        i % 3 === 1 ? star() : i % 3 ? heart() : sparkle,
        0,
        `class="spark" style="--x:${Math.cos(a) * r}px;--y:${Math.sin(a) * r}px"`,
      );
    });
    const stamp = text
      ? group(
          Math.max(65, Math.min(325, x)),
          y < 80 ? y + 48 : y - 29,
          1,
          `<text text-anchor="middle" fill="#d95126" stroke="white" stroke-width="6" paint-order="stroke" class="stamp">${text}</text>`,
          -7,
        )
      : '';
    fx.insertAdjacentHTML('beforeend', group(x, y, 1, cloud) + stamp);
  };
  function bounce(node) {
    if (node)
      node.animate?.([{ scale: '1' }, { scale: '1.17 .79' }, { scale: '.9 1.1' }, { scale: '1' }], {
        duration: 310,
      });
  }
  async function sequence() {
    let p = at(move.events[0].id),
      [x, y] = point(p),
      flights = 0;
    const scale = size / 116;
    find(p.id).style.visibility = 'hidden';
    let actor;
    const fly = (a, b, sx = 1, sy = 1) => {
      if (actor !== p) {
        actor = p;
        layer.innerHTML =
          oval(0, size * 0.37, size * 0.4, size * 0.12, '#4584a544') + group(0, 0, scale, pet(p.kind));
      }
      layer.setAttribute('transform', `translate(${a} ${b}) scale(${sx} ${sy})`);
      const eyes = root.querySelector('#bunny .eyes');
      if (eyes) {
        const [u, v] = point(before.nest);
        eyes.style.translate = Math.sign(a - u) * 3 + 'px ' + Math.sign(b - v) * 2 + 'px';
      }
    };
    const to = async (a, b, fast = false) => {
      const horizontal = Math.abs(a - x) > Math.abs(b - y);
      if (flights++ % 4 === 0) sound.play('slide');
      fx.insertAdjacentHTML('beforeend', group(x, y, 1, oval(0, 0, 9, 6, '#ffffffaa'), 0, 'class="trace"'));
      await run(fast ? 51 : 78, (t) =>
        fly(x + (a - x) * t, y + (b - y) * t, horizontal ? 1.15 : 0.86, horizontal ? 0.86 : 1.15),
      );
      x = a;
      y = b;
    };
    fly(x, y);
    for (const e of move.events) {
      if (!root.isConnected) return;
      const [a, b] = point(e);
      if (e.type === 'slide') {
        await to(a, b, e.boosted);
        continue;
      }
      sound.play(e.type, combo);
      if (labels[e.type]) dust(a, b, labels[e.type]);
      if (['relayClack', 'pairBoop', 'victoryHug'].includes(e.type)) {
        navigator.vibrate?.(e.type === 'victoryHug' ? [18, 40, 18] : 12);
        await pause(50);
      }
      switch (e.type) {
        case 'burrow':
          await to(a, b);
          await run(76, (t) => fly(a, b, 1 - t, 1 - t));
          [x, y] = point(e.exit);
          await run(85, (t) => fly(x, y, t, t));
          break;
        case 'boing':
          await to(a, b);
          await run(90, (t) =>
            fly(x, y, 1 + 0.3 * Math.sin(t * Math.PI), 1 - 0.33 * Math.sin(t * Math.PI)),
          );
          break;
        case 'boost':
          dust(a, b);
          break;
        case 'bloom':
          fx.insertAdjacentHTML('beforeend', group(a, b, size / 45, prop('L')));
          break;
        case 'haystackNudge': {
          const [u, v] = point(e.to),
            hay = root.querySelector('#' + e.target);
          await run(
            180,
            (t) =>
              (hay.style.translate =
                (u - a) * t + 'px ' + ((v - b) * t - 5 * Math.sin(t * Math.PI)) + 'px'),
          );
          break;
        }
        case 'relayClack':
          find(p.id).style.visibility = '';
          find(p.id).setAttribute('transform', 'translate(' + point(e.rest).join(' ') + ')');
          bounce(find(p.id));
          p = at(e.target);
          find(p.id).style.visibility = 'hidden';
          x = a;
          y = b;
          fly(x, y);
          break;
        case 'blockedBurrow':
        case 'stopBonk':
          if (e.reason === 'nest' && p.kind === 'hero')
            say(Math.random() < 0.5 ? '先把小伙伴送回家呀～' : '急着抱抱的小馋猪！');
          if (e.reason === 'pig') {
            dust(a, b, '借力！');
            bounce(find(e.target));
            for (const node of [layer, find(e.target)])
              node.animate?.([{ filter: 'none' }, { filter: 'saturate(1.8)' }, { filter: 'none' }], {
                duration: 280,
              });
          }
          await run(170, (t) => fly(a, b, 1 + 0.25 * Math.sin(t * 6.28), 1 - 0.2 * Math.sin(t * 6.28)));
          break;
        case 'pairBoop':
          find(e.target).style.visibility = 'hidden';
          layer.removeAttribute('transform');
          dust(x, y, combo > 3 ? '超神！' : combo > 1 ? '连贴 ×' + combo : '贴贴！');
          root.querySelector('#bunny').classList.add('clap');
          layer.innerHTML = [-1, 1].map((k) => group(k * 24, 0, 1, pet(p.kind, 'happy'), k * -18)).join('');
          await run(380, (t) => {
            const fade = (1 - 0.87 * t) * scale * 0.78;
            layer.setAttribute(
              'transform',
              `translate(${x + (339 - x) * t} ${y + (18 - y) * t - Math.sin(t * Math.PI) * 58}) scale(${fade})`,
            );
          });
          break;
        case 'nestUnlocked':
          dust(a, b);
          say('来抱抱啦！');
          break;
        case 'victoryHug':
          dust(a, b, '抱抱！');
          await pause(250);
          break;
      }
    }
    if (root.isConnected) {
      await pause(100);
      done();
    }
  }
  sequence();
}
