import { CAMPAIGN } from './levels/campaign.js';
import { daily, localDate } from './levels/daily.js';
import { deal } from './engine/board.js';
import { pick, gold } from './engine/resolve.js';
import { available, useTool } from './engine/tools.js';
import { SaveStore, levelFor, replay, modeOf } from './storage/save.js';
import { audio } from './audio/synth.js';
import { svg, group, pet, logo, palette, many } from './render/mascot.js';
import { garden, picnic, petals } from './render/cottage.js';
import { icon } from './render/icons.js';
import { postcard } from './render/gallery.js';
import { ending, dedication } from './render/finale.js';
import { BoardView } from './render/boardView.js';

const $ = (id) => document.getElementById(id);
const app = $('app'),
  modal = $('modal'),
  stage = $('stage');
const store = new SaveStore(),
  data = store.data;
let height = 844,
  board,
  view,
  screenName = '',
  dialog = '',
  anim = null,
  frame = 0,
  toastTimer,
  beat = 0,
  gesture;
const button = (act, text, cls = 'smallBtn', extra = '') =>
  `<button class="${cls}" data-act="${act}" ${extra}>${text}</button>`;
const circle = (act, name, label) => button(act, icon(name), 'circle', 'aria-label="' + label + '"');
const scene = () => svg('0 0 390 844', garden(), 'class="scene" preserveAspectRatio="none"');
const nextLevel = () => CAMPAIGN.find((l) => !data.medals[l.id]) || CAMPAIGN[11];
const allDone = () => CAMPAIGN.every((l) => data.medals[l.id]);
const flags = (marks) => [2, 1].map((n) => (marks & n ? icon(n === 2 ? 'gold' : 'silver') : '')).join('');
const todayTitle = (date) =>
  data.calendar[date] & 2
    ? '零道具通关大师'
    : ['茶园摘星手', '今日最聪明兔兔', '叠叠小天才'][+date.slice(-2) % 3];
const sayings = [
  '点亮牌，集齐三个相同茶点',
  '先找对子，再挖下一层',
  '两边的竹笼一次只露一张',
  '每次三消，冰糖融化一层',
  '荷叶下藏着什么呢？',
  '先挖塔尖，别忘了两边',
  '双塔轮着挖，给槽留点空',
  '四笼藏茶点，别急着掏空',
  '连消三次，兔兔帮你看牌',
  '六格时，下一张要凑成三消',
  '双层冰糖要消两组哦',
  '最后一块下面藏着悄悄话',
];
function configure() {
  audio.configure(data.settings);
  stage.classList.toggle('still', data.settings.reducedMotion);
  $('storage').hidden = !store.memoryFallback;
}
function resize() {
  const r = $('viewport').getBoundingClientRect();
  const scale = Math.min(r.width / 390, r.height / 700, 1.38);
  height = Math.max(700, Math.min(900, Math.floor(r.height / scale)));
  stage.style.height = height + 'px';
  stage.style.transform = 'translate(-50%,-50%) scale(' + scale + ')';
  if (screenName === 'game') {
    view = new BoardView($('table'), board, height);
    if (anim) finishAction();
    else redraw();
  }
}
function toast(message, ms = 1450) {
  const t = $('toast');
  clearTimeout(toastTimer);
  t.textContent = message;
  t.hidden = false;
  toastTimer = setTimeout(() => (t.hidden = true), ms);
}
function closeDialog() {
  modal.hidden = true;
  modal.innerHTML = '';
  dialog = '';
  app.inert = false;
}
function show(title, content, type, back = true) {
  dialog = type;
  modal.hidden = false;
  app.inert = true;
  modal.innerHTML =
    '<section role="dialog" aria-modal="true">' +
    (back ? circle('close', 'close', '关闭') : '') +
    '<h2>' +
    title +
    '</h2>' +
    content +
    '</section>';
}
function change(name, html) {
  cancelAnimationFrame(frame);
  frame = 0;
  anim = null;
  view = null;
  gesture = null;
  closeDialog();
  $('toast').hidden = true;
  screenName = name;
  app.className = name;
  app.innerHTML = html;
}
function home() {
  if (data.active) {
    data.active = null;
    store.persist();
  }
  const active = data.campaign && replay(data.campaign).status !== 'won';
  const n = active ? data.campaign.id : nextLevel().id;
  const start = active ? '继续闯关' : allDone() ? '重游茶园' : n === 1 ? '开始第一关' : '继续闯关 · ' + n;
  const badge = data.calendar[localDate()] ? '<small>已盖章</small>' : '';
  change(
    'home',
    scene() +
      '<div class="homeTop">' +
      circle('help', 'help', '玩法说明') +
      circle('settings', 'settings', '设置') +
      '</div>' +
      svg('0 -80 390 150', logo(), 'class="logo" role="img" aria-label="猪了个猪 · 猪猪叠叠大茶园"') +
      '<button data-act="pet" class="picnic" aria-label="和猪猪兔兔打招呼">' +
      svg('-195 -175 390 265', picnic()) +
      '</button>' +
      petals() +
      '<div class="actions">' +
      button('start', icon('play') + start, 'bigBtn') +
      button('daily', icon('calendar') + '今日猪了个猪' + badge, 'bigBtn mint') +
      '</div>' +
      '<nav>' +
      button('levels', icon('levels') + '闯关录', 'shortcut') +
      button(
        'gallery',
        icon('gallery') + '明信片<sup>' + Object.keys(data.medals).length + '/12</sup>',
        'shortcut'
      ) +
      button('calendar', icon('pig') + '印章册', 'shortcut') +
      '</nav>'
  );
}
function collection(which) {
  const cards = which === 'gallery';
  const content = CAMPAIGN.map((l, i) => {
    const p = postcard(i),
      marks = data.medals[l.id],
      locked = cards ? !marks : i > 0 && !data.medals[i];
    const number = String(l.id).padStart(2, '0');
    return button(
      (cards ? 'post-' : 'level-') + l.id,
      (cards
        ? marks
          ? p.art
          : '<div class="backCard">' + icon('lock') + '</div>'
        : '<strong>' + number + '</strong>') +
        '<span>' +
        (cards ? p.name : l.title.replace('猪了个猪·', '')) +
        '</span><em>' +
        flags(marks) +
        '</em>',
      'card',
      locked ? 'disabled' : ''
    );
  }).join('');
  change(
    which,
    scene() +
      petals() +
      '<section class="book">' +
      circle('home', 'back', '返回茶园') +
      '<h1>' +
      (cards ? '茶园明信片' : '猪猪叠叠闯关录') +
      '</h1><p>已收藏 ' +
      Object.keys(data.medals).length +
      ' / 12' +
      (cards ? '　·　轻点欣赏大图' : '　·　每关都有一张明信片') +
      '</p><div class="grid">' +
      content +
      '</div>' +
      (cards && allDone()
        ? button('finale', '重温终章', 'smallBtn')
        : button(cards ? 'levels' : 'gallery', cards ? '去闯关' : '看明信片')) +
      '</section>'
  );
}
function calendar(month = localDate().slice(0, 7)) {
  const [y, m] = month.split('-').map(Number),
    weekday = new Date(y, m - 1, 1).getDay();
  const count = new Date(y, m, 0).getDate(),
    today = localDate();
  const arrow = (delta) =>
    button('month-' + localDate(new Date(y, m - 1 + delta, 1)).slice(0, 7), delta < 0 ? '‹' : '›', 'arrow');
  show(
    '猪猪印章册',
    '<div class="months">' +
      arrow(-1) +
      month +
      arrow(1) +
      '</div><div class="dates">' +
      [...'日一二三四五六'].map((s) => '<b>' + s + '</b>').join('') +
      many(weekday, () => '<i></i>') +
      many(count, (i) => {
        const d = month + '-' + String(i + 1).padStart(2, '0');
        return (
          '<span class="' +
          (d === today ? 'today' : '') +
          '">' +
          (data.calendar[d] ? icon('pig') : '') +
          (i + 1) +
          '</span>'
        );
      }) +
      '</div><p>' +
      (data.calendar[today] ? todayTitle(today) : '今天的印章等你来拿') +
      '</p>' +
      button('daily', '今日猪了个猪'),
    'calendar'
  );
}
function settings() {
  show(
    '茶园设置',
    ['音效', '音乐', '减动效']
      .map((name, i) => {
        const k = ['sfx', 'bgm', 'reducedMotion'][i];
        return button('pref-' + k, name + '<b>' + (data.settings[k] ? '开' : '关') + '</b>', 'option');
      })
      .join('') +
      '<p>进度码保存奖章、明信片和每日印章</p><textarea id="code" aria-label="进度码" spellcheck="false"></textarea>' +
      '<div class="pair">' +
      button('copy', '选中复制') +
      button('import', '合并进度') +
      '</div>',
    'settings'
  );
  $('code').value = store.exportProgressCode();
}
function help() {
  show(
    '来喝一杯茶',
    '<div class="guide"><p>点亮起的茶点，三个相同就消除。木槽只有七格，留一格给第三张！</p><p>从第三关起，竹笼只露顶牌。三消能融一层冰糖，掀开上层牌才能看见荷叶下的茶点。</p><p>三步内再消就能连击。连消三次，或接连消掉猪猪和兔兔，能透视竹笼四秒。</p><p>移出把左边三张送进竹篮，轻点能取回。撤回上一步未消的牌，洗牌只换场上图案。满槽还有一次救急。</p><p>不用道具和救急，赢金猪皇冠。巧用道具，得银猪徽章。</p></div>' +
      button('close', '知道啦'),
    'help'
  );
}
function start(l, force = false, seed = l.seed) {
  const m = modeOf(l.id),
    rec = data[m];
  board = !force && rec?.id === l.id ? replay(rec) : null;
  if (!board || board.status === 'won') {
    board = deal(l, seed).board;
    store.commit(board);
  } else {
    data.active = m;
    store.persist();
  }
  mountBoard();
}
function mountBoard() {
  const l = levelFor(board.level),
    dailyMode = typeof l.id === 'string';
  change(
    'game',
    scene() +
      petals() +
      '<canvas id="table" aria-label="点三张相同的亮牌消除"></canvas>' +
      '<header>' +
      circle('home', 'home', '茶园首页') +
      '<div><small>' +
      (dailyMode ? l.id : '第 ' + l.id + ' 关') +
      '</small><h1>' +
      l.title +
      '</h1></div>' +
      circle('restart', 'reset', '重新挑战') +
      circle('settings', 'settings', '设置') +
      '</header>' +
      '<button class="heads" data-act="pet" aria-label="茶园小提示"></button>' +
      '<div class="meter"><i></i><span></span></div><div id="tip"></div>' +
      '<div id="heat"></div><div class="tools">' +
      ['move', 'undo', 'shuffle']
        .map((k, i) =>
          button(k, icon(k) + ['移出 3 张', '撤回一步', '蒲扇洗牌'][i] + '<b></b>', 'tool', 'id="' + k + '"')
        )
        .join('') +
      '</div>'
  );
  view = new BoardView($('table'), board, height);
  syncHud();
  redraw();
  settle();
}
function syncHud(cheer = false) {
  const b = board,
    alarm = b.tray.length >= 6,
    mood = cheer ? 'cheer' : alarm ? 'worry' : 'joy';
  app.classList.toggle('alarm', alarm);
  const heads = app.querySelector('.heads');
  heads.classList.toggle('cheer', cheer);
  heads.innerHTML = svg(
    '0 0 250 80',
    group(18, 50, 0.48, pet(false, mood)) + group(232, 55, 0.41, pet(true, mood))
  );
  app.querySelector('.meter i').style.width = (b.cleared / b.tiles.length) * 100 + '%';
  app.querySelector('.meter span').textContent = '已消 ' + b.cleared + ' / ' + b.tiles.length;
  $('tip').textContent = alarm ? '6 / 7　找第三张！' : sayings[b.level - 1] || '每日挑战 · 三消融冰糖';
  $('heat').textContent =
    b.combo >= 2 ? '连消 ×' + b.combo : b.basket.some((a) => a.length) ? '轻点取回' : '暂放竹篮';
  for (const k of ['move', 'undo', 'shuffle']) {
    $(k).disabled = !available(b, k);
    $(k).querySelector('b').textContent = b.tools[k];
  }
  configure();
}
function settle() {
  if (board.status === 'full') {
    const more = available(board, 'rescue');
    show(
      '木槽装满啦',
      '<div class="reward">' +
        icon('move') +
        '</div><p>' +
        (more ? '猪猪帮你把左边三张抬进竹篮。' : '歇口气，换个顺序再来一次。') +
        '</p>' +
        (more ? button('rescue', '猪猪救急 · 移出 3 张再战') : '') +
        '<div class="pair">' +
        button('again', '重新挑战') +
        button('home', '回茶园') +
        '</div>',
      'full',
      false
    );
  }
  if (board.status !== 'won') return;
  audio.playWin();
  const dailyMode = typeof board.level === 'string';
  if (board.level === 12 && allDone()) {
    finale(false);
    toast(gold(board) ? '纯脑力金猪皇冠' : '机智银猪徽章');
    return;
  }
  show(
    gold(board) ? '纯脑力金猪皇冠' : '机智银猪徽章',
    '<div class="reward">' +
      icon(gold(board) ? 'gold' : 'silver') +
      '</div>' +
      (dailyMode
        ? '<p>' +
          board.level +
          ' 已盖章</p><h3>' +
          todayTitle(board.level) +
          '</h3>' +
          button('home', '回茶园')
        : '<p>收到了《' +
          postcard(board.level - 1).name +
          '》</p>' +
          button('post-' + board.level, '欣赏明信片') +
          '<div class="pair">' +
          button('home', '回茶园') +
          button('next', '下一关') +
          '</div>'),
    'won',
    false
  );
}
function finale(open) {
  if (!allDone()) return;
  data.active = null;
  store.persist();
  change('finale', ending(open));
  if (open) {
    const letter = app.querySelector('.letter');
    const lines = dedication(location.search);
    if (lines.length > 6 || lines.some((s) => s.length > 18)) letter.classList.add('custom');
    lines.forEach((s, i) => {
      const line = document.createElement('div');
      line.textContent = s;
      line.style.animationDelay = i * 0.42 + 's';
      letter.append(line);
    });
    audio.playWin();
  }
}
function finishAction() {
  anim = null;
  syncHud();
  redraw();
  settle();
}
function redraw() {
  cancelAnimationFrame(frame);
  frame = 0;
  if (!view || document.hidden) return;
  const now = performance.now();
  if (anim) {
    const e = anim.event,
      age = now - anim.start;
    if (e.removed?.length && (age >= 235 || !anim.duration) && !anim.popped) {
      anim.popped = true;
      audio.playMatch(board.combo);
      if (e.vision) audio.playSpecialCreate();
      const label = e.love
        ? '猪兔同心 · 天生一对！'
        : e.clutch
          ? '神级救场！'
          : board.combo >= 2
            ? '连消 ×' + board.combo + '！'
            : '';
      if (label || e.vision) toast(label + (e.vision ? '  透视 4 秒' : ''), 900);
    }
    if (age >= anim.duration) {
      finishAction();
      return;
    }
  }
  view.draw(anim, now);
  if (!anim && board.status === 'playing' && board.tray.length === 6 && now - beat > 1420 && !dialog) {
    audio.heartbeat();
    beat = now;
  }
  if (anim || (board.status === 'playing' && (board.vision > Date.now() || board.tray.length >= 6)))
    frame = requestAnimationFrame(redraw);
}
function act(action) {
  if (!view || anim || document.hidden || (dialog && !(dialog === 'full' && action === 'rescue'))) return;
  const before = view.snapshot();
  const event = typeof action === 'number' ? pick(board, action) : useTool(board, action);
  if (!event) {
    if (board.tiles[action]?.ice) toast('再消 ' + board.tiles[action].ice + ' 组就解冻啦');
    audio.playInvalid();
    return;
  }
  store.commit(board, action);
  closeDialog();
  syncHud(!!event.removed?.length);
  if (event.type === 'shuffle') audio.playShuffle();
  else audio.playTick();
  const duration = event.removed?.length ? 575 : event.type === 'shuffle' ? 330 : 195;
  anim = { before, event, start: performance.now(), duration: data.settings.reducedMotion ? 0 : duration };
  redraw();
}
function command(k) {
  if (anim) return;
  const num = Number(k.split('-')[1]);
  switch (k) {
    case 'start':
      return start(
        data.campaign && replay(data.campaign).status !== 'won' ? levelFor(data.campaign.id) : nextLevel()
      );
    case 'daily':
      return start(daily());
    case 'levels':
    case 'gallery':
      return collection(k);
    case 'home':
      return home();
    case 'calendar':
      return calendar();
    case 'settings':
      return settings();
    case 'help':
      return help();
    case 'close':
      return closeDialog();
    case 'pet':
      audio.playSelect();
      return toast(screenName === 'game' ? '三次连消，兔兔帮你看下一张' : '最好吃的那块，给兔兔留着。');
    case 'restart':
      return show(
        '重新挑战？',
        '<p>本局会从头开始，所有道具补满。</p><div class="pair">' +
          button('close', '继续玩') +
          button('again', '重新开始') +
          '</div>',
        'restart'
      );
    case 'again':
      return start(levelFor(board.level), true, board.seed);
    case 'next':
      if (dialog === 'won') start(CAMPAIGN[board.level]);
      return;
    case 'move':
    case 'undo':
    case 'shuffle':
    case 'rescue':
      return act(k);
    case 'copy':
      $('code').select();
      try {
        if (document.execCommand('copy')) {
          toast('进度码已复制');
          return;
        }
      } catch {}
      toast('长按选中文字复制');
      return;
    case 'import':
      if (!store.importProgressCode($('code').value)) return toast('进度码不完整，请检查');
      if (screenName === 'home') home();
      settings();
      return toast('收藏与印章已合并');
    case 'flip':
      if (screenName === 'finale' && !app.querySelector('.letter')) finale(true);
      return;
    case 'finale':
      return finale(false);
    case 'result':
      return settle();
  }
  if (k.startsWith('month-')) calendar(k.slice(6));
  if (k.startsWith('pref-')) {
    const key = k.slice(5);
    data.settings[key] = !data.settings[key];
    store.persist();
    configure();
    settings();
  }
  if (k.startsWith('level-')) {
    const rec = data.campaign;
    if (rec && rec.id !== num && replay(rec).status !== 'won')
      show(
        '换一座茶山？',
        '<p>当前主线的未完牌局会被替换。</p>' + button('switch-' + num, '进入第 ' + num + ' 关'),
        'switch'
      );
    else start(CAMPAIGN[num - 1], false, data.medals[num] ? Date.now() >>> 0 : CAMPAIGN[num - 1].seed);
  }
  if (k.startsWith('switch-')) start(CAMPAIGN[num - 1]);
  if (k.startsWith('post-') && data.medals[num]) {
    const p = postcard(num - 1),
      won = dialog === 'won';
    show(
      p.name,
      '<div class="post">' +
        p.art +
        '</div><p>' +
        p.note +
        '</p>' +
        button(won ? 'result' : 'close', '收好明信片'),
      'post',
      !won
    );
  }
}
function wake() {
  if (document.hidden) return;
  audio.unlock();
}
stage.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-act]');
  if (!btn || !stage.contains(btn) || btn.disabled || (dialog && !modal.contains(btn))) return;
  wake();
  command(btn.dataset.act);
});
stage.addEventListener('pointerdown', (e) => {
  if (!e.isPrimary || e.button !== 0) return;
  wake();
  gesture = null;
  if (anim || dialog) return;
  if (e.target.id === 'table' || e.target.closest('.gem'))
    gesture = { id: e.pointerId, x: e.clientX, y: e.clientY, table: e.target.id === 'table' };
});
stage.addEventListener('pointercancel', () => (gesture = null));
stage.addEventListener('pointerup', (e) => {
  if (gesture?.id !== e.pointerId) return;
  const g = gesture;
  gesture = null;
  if (g.table && view && Math.hypot(e.clientX - g.x, e.clientY - g.y) < 18) {
    const id = view.target(e);
    if (id >= 0) act(id);
  } else if (!g.table) command('flip');
});
function visibility(hidden) {
  gesture = null;
  audio.onVisibilityChange(hidden);
  if (hidden) {
    cancelAnimationFrame(frame);
    frame = 0;
  } else if (view) {
    if (anim) finishAction();
    else redraw();
  }
}
document.addEventListener('visibilitychange', () => visibility(document.hidden));
window.addEventListener('pagehide', () => visibility(true));
window.addEventListener('pageshow', () => visibility(false));
window.addEventListener('resize', resize);
$('paints').innerHTML = palette();
configure();
resize();
if (data.active) {
  board = replay(data[data.active]);
  mountBoard();
} else home();
