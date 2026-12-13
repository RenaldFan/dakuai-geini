import { DIR, simulateMove } from './engine/sim.js';
import { adviser } from './engine/advice.js';
import { SaveStore, stars } from './storage/save.js';
import { CAMPAIGN, CHAPTERS, CARDS } from './levels/campaign.js';
import { daily, dateKey } from './levels/daily.js';
import { svg, group, pet, many, oval, heart } from './render/mascot.js';
import { sceneDefs, landscape, lights, snowTitle, welcome } from './render/cottage.js';
import { surface, skaters, geometry, pond, trail, arrows } from './render/boardView.js';
import { icon } from './render/icons.js';
import { prop } from './render/sprites.js';
import { animateTurn } from './render/particles.js';
import { album, cardView } from './render/gallery.js';
import { finale } from './render/finale.js';
import { Synth } from './audio/synth.js';

const $ = (selector) => document.querySelector(selector);
const stage = $('#stage'),
  app = $('#app'),
  modal = $('#modal');
const store = new SaveStore(),
  data = store.data,
  sound = new Synth();
sound.muted = data.muted;
$('#paints').innerHTML = sceneDefs();
const params = new URLSearchParams(location.search);
function personal(key, fallback, n) {
  const clean = (params.get(key) || '')
    .normalize('NFC')
    .replace(
      /[\p{Extended_Pictographic}\p{Regional_Indicator}\p{Emoji_Modifier}\p{Cc}\p{Cf}\u20e3\ufe0f<>]/gu,
      '',
    )
    .trim();
  return [...clean].slice(0, n).join('') || fallback;
}
const from = personal('from', '猪猪', 8),
  toName = personal('to', '兔兔', 8);
const note = personal('note', '冬天的风有一点冷，还好我每次滑到最后，都有你在等我。', 80);
const esc = (s) => s.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
const dedication = `给${esc(toName)}<p>${esc(note)}</p><div class="sign">来自${esc(from)}</div>`;
let H = 844,
  busy = false,
  chosen = null,
  preview = null,
  pointer = null,
  tip = null,
  rewind = null,
  wantsHint = false,
  unresolved = false;
let combo = 0,
  speechTimer,
  toastTimer,
  lastTap = 0,
  taps = 0,
  dayLevel;
const isDaily = () => typeof store.level?.id === 'string';
const nowDaily = () => {
  const key = dateKey();
  if (dayLevel?.id !== key) dayLevel = daily(key);
  return dayLevel;
};
function button(act, label, symbol = act, cls = '', size = 26) {
  return `<button class="${cls}" data-act="${act}">${symbol ? icon(symbol, size) : ''}${label ? '<span>' + label + '</span>' : ''}</button>`;
}
function roundBtn(act, title, key = act) {
  return `<button class="round" data-act="${act}" aria-label="${title}">${icon(key)}</button>`;
}
const muteButton = () => roundBtn('sound', data.muted ? '开启声音' : '静音', data.muted ? 'mute' : 'sound');
function toast(text) {
  const node = $('#toast');
  node.hidden = false;
  node.textContent = text;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (node.hidden = true), 2100);
}
function say(text, hold = false) {
  clearTimeout(speechTimer);
  const el = $('#say');
  if (!el) return;
  el.textContent = text;
  if (!hold)
    speechTimer = setTimeout(() => {
      if (el.isConnected) el.textContent = opening();
    }, 2600);
}
function opening() {
  const s = store.state;
  if (s.nestUnlocked) return '来抱抱啦！把红围巾滑到我这里。';
  if (!store.route.length) return store.level.line;
  if (store.level.id === 1) return '相同装扮碰鼻尖，不同装扮能刹车。';
  return '先别急着贴贴，看看谁能帮你停下来。';
}
function sheet(title, body, cls = '', close = 'close') {
  clearSelection();
  app.inert = true;
  modal.hidden = false;
  modal.classList.remove('starry');
  modal.innerHTML = `<section class="sheet ${cls}">${roundBtn(close, '关闭', 'close')}<h2>${title}</h2>${body}</section>`;
}
function dismiss() {
  modal.classList.remove('starry');
  app.inert = false;
  modal.hidden = true;
  modal.innerHTML = '';
}
function scene(home = false) {
  return svg(
    `0 0 390 ${H}`,
    landscape(H, !home && store.level?.chapter === 3, home) +
      lights(-20) +
      (home ? snowTitle(H * 0.188) + welcome(H * 0.516) : '') +
      many(30, (i) =>
        oval(
          (17 + 97 * i) % 390,
          -8,
          (i % 3) + 1,
          (i % 3) + 1,
          i % 4 ? '#ffffffc9' : '#ffeba0',
          `class="snow" style="animation-duration:${6 + (i % 8)}s;animation-delay:-${(i * 7) % 13}s"`,
        ),
      ),
    'class="scene" aria-hidden="true"',
  );
}
function storageStatus() {
  $('#storage').hidden = !store.limited;
}
function home() {
  store.home();
  check(null);
  dismiss();
  clearSelection();
  taps = 0;
  busy = false;
  app.className = 'home';
  const next = CAMPAIGN.find((l) => !data.best[l.id])?.id || 18;
  const target = data.best[data.last] ? next : data.last;
  const resume = data.runs[target]?.length && !data.best[target];
  app.innerHTML =
    scene(true) +
    `<div class="top">${roundBtn('help', '玩法')}${muteButton()}</div>
     <div class="ribbon">${esc(from)} ${icon('love', 19)} ${esc(toName)}</div>
     <button data-act="pet" aria-label="兔兔" class="secret"></button>
     <div class="launch">
     <button class="primary start" data-act="start" data-target="${target}">${icon('play', 34)}${resume ? '继续滑滑' : '开始滑滑'}</button>
     <div class="shortcuts">${button('daily', '每日奇遇')}${button('gallery', '冬日手账')}</div>
     <button class="link" data-act="levels">${icon('levels', 21)} 选关 · 已完成 ${CAMPAIGN.filter((l) => data.best[l.id]).length} / 18</button>
     </div>`;
  storageStatus();
}
function showLevels() {
  sheet(
    '冰塘旅行地图',
    CHAPTERS.map(
      (title, i) =>
        `<div class="chapter">${title}</div><div class="levels">` +
        CAMPAIGN.filter((l) => l.chapter === i)
          .map((l) => {
            const n = data.best[l.id],
              locked = l.id > 1 && !data.best[l.id - 1];
            return `<button data-level="${l.id}" aria-label="${l.name}" ${locked ? 'disabled' : ''}>${locked ? icon('locked', 20) : l.id}${n ? '<small>' + many(stars(n, l.par), () => icon('star', 13)) + '</small>' : ''}</button>`;
          })
          .join('') +
        '</div>',
    ).join('') + button('gallery', '冬日手账', 'gallery', 'wide'),
  );
}
function victory(fresh) {
  const level = store.level,
    count = stars(store.route.length, level.par),
    last = level.id === 18;
  const reward =
    fresh !== undefined
      ? `<button class="reward" data-card="${fresh}">${icon('gallery', 19)} 新明信片 · ${CARDS[fresh]}</button>`
      : '';
  sheet(
    last ? '星夜滑进你怀里' : '抱到兔兔啦！',
    finale(count, last) +
      `<div class="score">${store.route.length} 步 · ${level.name}</div>` +
      (count === 3
        ? '<div class="medal">' + icon('crown', 23) + '神滑连击勋章</div>'
        : '<p>再滑一次，挑战 ' + level.par + ' 步三星</p>') +
      (last ? '<div class="confess">' + dedication + '</div>' : '') +
      reward +
      (isDaily()
        ? button('share', '复制今日战绩', 'love', 'primary wide')
        : last
          ? button('gallery', '重温冬日手账', 'gallery', 'primary wide')
          : button('next', '下一关', 'play', 'primary wide')) +
      '<div class="row">' +
      button('again', '再玩一次', 'reset') +
      button('home', '回首页', 'home') +
      '</div>',
    last ? 'win last' : 'win',
    'home',
  );
  if (last) modal.classList.add('starry');
}
function showAlbum() {
  sheet(
    '猪猪与兔兔的冬日手账',
    '<p>收集了 ' + data.cards.length + ' / 5 张明信片</p>' + album(data.cards),
    'scrap',
  );
}
function help() {
  const stages = [
    ['/', '弹弹圆菇', '沿斜纹转弯，出口被挡就停下。'],
    ['*', '拱草垛', '拱动一格，留作下次的挡板。'],
    ['1', '兔兔暖洞', '同色洞口一进一出，方向不变。'],
    ['B', '焦糖星垫', '下一次碰肩，把冲劲传给伙伴。'],
    ['H', '蜂蜜洼', '踩进来就能稳稳停住。'],
    ['C', '糖霜冰', '离开后会变成挡路的莲叶。'],
  ];
  sheet(
    '冰塘小贴士',
    '<p>按住小猪轻划，松手滑到底。划回来取消。<br>也可以点猪，再点箭头。</p><p>同装扮贴贴回家，不同装扮会碰肩刹车。<br>留只小猪借力，最后让红围巾滑进兔窝。</p>' +
      stages
        .map(
          ([type, name, txt]) =>
            '<div class="explain">' +
            svg('-23 -23 46 46', prop(type)) +
            '<div><b>' +
            name +
            '</b><br>' +
            txt +
            '</div></div>',
        )
        .join('') +
      button('close', '去滑滑', 'play', 'primary wide'),
  );
}
function warn() {
  if (!$('#say') || busy) return;
  say('哎呀，借力的小猪被消掉啦～', true);
  $('#rewind').hidden = false;
  $('#bunny')?.classList.add('warn');
}
const check = adviser((result) => {
  if (result.status === 'dead') {
    say('兔兔在找上一个有解的位置…', true);
    return;
  }
  if (result.status === 'unknown') {
    unresolved = true;
    if (wantsHint) say('这里弯道有点多，兔兔还没找到路线。');
    return;
  }
  if (result.index !== store.route.length) {
    rewind = result.index;
    warn();
    return;
  }
  tip = result.route[0];
  if (wantsHint && !busy) hint();
});
function analyze() {
  tip = rewind = null;
  wantsHint = unresolved = false;
  check(store.state.huggedBunny ? null : store.history, store.level.par);
}
function start(level, retry = false) {
  dismiss();
  clearSelection();
  combo = 0;
  busy = false;
  store.open(level);
  if (retry) store.reset();
  drawGame();
  analyze();
  if (store.state.huggedBunny) victory();
}
function drawGame() {
  const l = store.level,
    s = store.state,
    n = store.route.length;
  app.className = 'game';
  const dailyMode = isDaily();
  app.innerHTML =
    scene() +
    `<header>${roundBtn('home', '回首页', 'back')}<div><small>${dailyMode ? l.id : '第 ' + l.id + ' 关  ·  ' + CHAPTERS[l.chapter]}</small><h1>${l.name}</h1></div>${muteButton()}</header>
    <div class="stats"><span>${icon('love', 22)}还剩 <b>${s.pairsRemaining}</b> 对</span><i></i><span>已滑 <b>${n}</b> 步</span><i></i><span>${icon('star', 22)}三星 <b>${l.par}</b> 步</span></div>
    ${svg(
      '0 0 390 416',
      pond(s) +
        group(339, 18, 0.87, prop('basket')) +
        '<g id="terrain">' +
        surface(s) +
        '</g><g id="pigs">' +
        skaters(s) +
        '</g><g id="aim"></g><g id="fx"></g><g id="moving"></g>',
      'id="board" aria-label="蜜糖冰塘"',
    )}
    <div class="talk">${svg('-59 -91 122 144', pet('bunny', 'happy'))}<div id="say">${opening()}</div><button id="rewind" data-act="rewind" hidden>退回可解步</button></div>
    <nav>${button('undo', '撤销')}${button('reset', '重来')}${button('hint', '提示', 'hint', 'honey')}${button('levels', '选关')}${button('gallery', '手账')}</nav>`;
  $('[data-act="undo"]').disabled = !n;
  if (!n && l.id === 1) $('#aim').innerHTML = trail(s, simulateMove(s, 'a0', 'R'), true);
  storageStatus();
}
function clearSelection() {
  chosen = pointer = preview = null;
  if ($('#aim')) {
    $('#aim').innerHTML = '';
    $('#pigs').innerHTML = skaters(store.state);
  }
}
function select(p, dir = null, gold = false) {
  chosen = p;
  preview = dir;
  const s = store.state;
  $('#pigs').innerHTML = skaters(s, p.id, dir);
  $('#aim').innerHTML = dir ? trail(s, simulateMove(s, p.id, dir), gold) : arrows(s, p);
}
function hint() {
  if (rewind !== null) {
    warn();
    return;
  }
  if (unresolved) {
    say('暂时没找到路线，可以试试撤销一步。');
    return;
  }
  if (!tip) {
    wantsHint = true;
    say('兔兔在冰面上找路…', true);
    return;
  }
  wantsHint = false;
  select(
    store.state.pigs.find((p) => p.id === tip[0]),
    tip[1],
    true,
  );
  $('#bunny').classList.add('clap');
  say('看金色箭头，往' + { U: '上', D: '下', L: '左', R: '右' }[tip[1]] + '滑！');
}
function movePig(p, d) {
  clearSelection();
  const before = store.state,
    m = store.move(p.id, d);
  busy = true;
  app.dataset.busy = 'yes';
  if (m.moved) {
    combo = m.state.pairsRemaining < before.pairsRemaining ? combo + 1 : 0;
    analyze();
  }
  storageStatus();
  animateTurn($('#board'), before, m, sound, combo, say, () => {
    const savedSpeech = $('#say').textContent;
    busy = false;
    delete app.dataset.busy;
    drawGame();
    if (m.state.huggedBunny) victory(m.newCard);
    else if (rewind !== null) warn();
    else if (m.events.some((e) => e.reason === 'nest') || m.events.some((e) => e.type === 'nestUnlocked'))
      say(savedSpeech);
    else if (!m.moved) say('这里被挡住啦，换个方向试试。');
  });
}
function coords(e) {
  const rect = $('#board').getBoundingClientRect();
  return [((e.clientX - rect.left) * 390) / rect.width, ((e.clientY - rect.top) * 416) / rect.height];
}
const direction = (x, y) => (Math.abs(x) > Math.abs(y) ? (x > 0 ? 'R' : 'L') : y > 0 ? 'D' : 'U');
stage.addEventListener('pointerdown', (e) => {
  sound.unlock();
  if (busy || !modal.hidden || !e.isPrimary || !e.target.closest('#board')) return;
  const [x, y] = coords(e),
    { point, size } = geometry(store.state);
  const dist = (point0) => Math.hypot(x - point0[0], y - point0[1]);
  const pig = store.state.pigs.find((p) => dist(point(p)) < size * 0.52);
  let d = null;
  if (chosen) {
    const [u, v] = point(chosen);
    for (const [key, [dr, dc]] of Object.entries(DIR)) {
      if (dist([u + dc * size * 0.66, v + dr * size * 0.66]) < Math.min(15, size * 0.3)) d = key;
    }
    if (
      !d &&
      dist([u, v]) > size * 0.45 &&
      (!pig || (pig.kind === chosen.kind && Math.min(Math.abs(x - u), Math.abs(y - v)) < size * 0.4))
    )
      d = direction(x - u, y - v);
  }
  if (!d && !pig) {
    clearSelection();
    return;
  }
  pointer = { x, y, id: e.pointerId, p: d ? chosen : pig, d, dragged: false };
  $('#board').setPointerCapture(e.pointerId);
  select(pointer.p, d);
});
stage.addEventListener('pointermove', (e) => {
  if (!pointer || pointer.id !== e.pointerId) return;
  if (pointer.d) {
    const [x, y] = coords(e);
    if (Math.hypot(x - pointer.x, y - pointer.y) > 17) {
      pointer.d = null;
      pointer.dragged = true;
      select(pointer.p);
    }
    return;
  }
  const [x, y] = coords(e),
    dx = x - pointer.x,
    dy = y - pointer.y;
  const d = Math.hypot(dx, dy) > 10 ? direction(dx, dy) : null;
  if (d) pointer.dragged = true;
  if (d !== preview) select(pointer.p, d);
});
stage.addEventListener('pointercancel', () => {
  if (pointer) clearSelection();
});
stage.addEventListener('pointerup', (e) => {
  if (!pointer || pointer.id !== e.pointerId) return;
  const { p, d, dragged } = pointer;
  pointer = null;
  if (d || preview) movePig(p, d || preview);
  else if (dragged) clearSelection();
});
function restore(n) {
  clearSelection();
  store.undo(n);
  combo = 0;
  drawGame();
  analyze();
}
function surprise() {
  if (Date.now() - lastTap > 1300) taps = 0;
  lastTap = Date.now();
  taps++;
  $('#homeBunny').animate?.([{ translate: '0 0' }, { translate: '0 -9px' }, { translate: '0 0' }], {
    duration: 300,
  });
  if (taps !== 5) return;
  taps = 0;
  $('.greet').classList.add('gift');
  sound.play('victoryHug');
  const bunny = $('#homeBunny');
  setTimeout(() => {
    if (bunny.isConnected) bunny.innerHTML = pet('bunny', 'gift');
  }, 520);
  setTimeout(() => {
    if (bunny.isConnected && modal.hidden)
      sheet('给你的小纸条', '<div class="note">' + dedication + '</div>');
  }, 1150);
}
async function share() {
  const n = store.route.length;
  const text =
    '猪猪滑滑贴 · 今日奇遇 ' +
    n +
    '步' +
    ['', '一', '二', '三'][stars(n, store.level.par)] +
    '星通关！' +
    toName +
    '今天超神！';
  try {
    await navigator.clipboard.writeText(text);
    toast('战绩已复制');
  } catch {
    sheet('长按复制战绩', '<p class="copy">' + esc(text) + '</p>', '', 'home');
  }
}
stage.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b || b.disabled || busy || (!modal.hidden && !modal.contains(b))) return;
  const act = b.dataset.act;
  sound.play('tap');
  if (b.dataset.level) {
    start(CAMPAIGN[Number(b.dataset.level) - 1]);
    return;
  }
  if (b.dataset.card) {
    const i = Number(b.dataset.card);
    sheet(CARDS[i], cardView(i) + button('gallery', '返回手账', 'gallery', 'wide'), 'postcard', 'gallery');
    return;
  }
  switch (act) {
    case 'start':
      start(CAMPAIGN[Number(b.dataset.target) - 1]);
      break;
    case 'daily':
      start(nowDaily());
      break;
    case 'next':
      start(CAMPAIGN[store.level.id]);
      break;
    case 'again':
      start(store.level, true);
      break;
    case 'share':
      share();
      break;
    case 'sound':
      sound.muted = data.muted = !data.muted;
      store.persist();
      b.outerHTML = muteButton();
      break;
    case 'pet':
      surprise();
      break;
    case 'home':
      home();
      break;
    case 'close':
      dismiss();
      if (app.classList.contains('game') && store.state.huggedBunny) victory();
      break;
    case 'levels':
      showLevels();
      break;
    case 'gallery':
      showAlbum();
      break;
    case 'help':
      help();
      break;
    case 'undo':
      restore(store.route.length - 1);
      break;
    case 'reset':
      restore(0);
      break;
    case 'hint':
      hint();
      break;
    case 'rewind':
      if (rewind !== null) restore(rewind);
      break;
  }
});
function fit() {
  const style = getComputedStyle(document.body);
  const height =
    document.body.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
  const scale = Math.min(innerWidth / 390, height / 700, 1.5);
  H = Math.min(940, Math.max(700, height / scale));
  stage.style.height = H + 'px';
  stage.style.transform = 'scale(' + scale + ')';
  if (app.firstChild) {
    $('.scene').outerHTML = scene(app.classList.contains('home'));
  }
}
window.addEventListener('resize', fit);
window.addEventListener('pagehide', () => {
  store.persist();
  if (pointer) clearSelection();
});
document.addEventListener('contextmenu', (e) => e.preventDefault());
fit();
if (typeof data.active === 'number' && CAMPAIGN[data.active - 1]) start(CAMPAIGN[data.active - 1]);
else if (data.active === dateKey()) start(nowDaily());
else home();
