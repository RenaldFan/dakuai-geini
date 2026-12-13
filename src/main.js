import { actionLabel, goalName } from './engine/constants.js';
import { createBoardState } from './engine/board.js';
import {
  executeAction,
  computeStars,
  grantExtraMoves,
  executeBonusFinish,
  previewAction,
} from './engine/resolve.js';
import {
  executeChopsticks,
  executeFan,
  executeShareHalf,
  getShareTargets,
  getShareSources,
} from './engine/tools.js';
import { findBestHint } from './engine/hints.js';
import { CAMPAIGN_LEVELS, CHAPTERS, TABLE_ITEMS } from './levels/campaign.js';
import { PUZZLE_LEVELS } from './levels/puzzles.js';
import { createDailyLevel, createZenLevel, getTodayKey } from './levels/daily.js';
import { audio } from './audio/synth.js';
import { SaveStore, levelFor } from './storage/save.js';
import { SpriteAtlas } from './render/sprites.js';
import { BoardView } from './render/boardView.js';
import { anchor } from './render/particles.js';
import { icon, toolArt, renderMascot } from './render/mascot.js';
import { renderCottageHtml } from './render/cottage.js';
import { mountFinaleOverlay } from './render/finale.js';

const byId = (id) => document.getElementById(id);
const toolNames = { chopsticks: '兔兔竹筷', share: '分兔兔一半', fan: '猪猪大蒲扇' };
const toolButton = (k) =>
  `<button data-cmd="${k}">${toolArt(k)}<b data-count="${k}"></b><span>${toolNames[k]}</span></button>`;
const buttonHtml = (cmd, label, primary = false) =>
  `<button data-cmd="${cmd}" class="${primary ? 'primary' : 'soft'}">${label}</button>`;
function scores(n) {
  return `<div class="stamps">${[1, 2, 3].map((i) => `<i class="${i <= n ? 'earned' : ''}">${icon('stamp')}</i>`).join('')}</div>`;
}
const intro = '转动竹圈，或向里向外推猪包。三只同味就能开吃。';

export class TeaHouse {
  constructor() {
    this.store = new SaveStore();
    this.atlas = new SpriteAtlas();
    this.sessionId = 0;
    this.stack = [];
    this.tool = null;
    this.boardView = new BoardView(byId('board-canvas'), this.atlas, {
      action: (a) => this.take(executeAction(this.boardState, a)),
      tool: (i) => this.toolTap(i),
      event: (e, b) => this.onEvent(e, b),
      message: (s) => this.say(s),
      interact: () => this.idle(),
      look: (x) => byId('chef').style.setProperty('--look', 3 * x + 'px'),
    });
    byId('chef').innerHTML = renderMascot('pig');
    byId('guest').innerHTML = renderMascot('rabbit');
    document.querySelectorAll('[data-icon]').forEach((el) => (el.innerHTML = icon(el.dataset.icon)));
    byId('tools-bar').innerHTML = Object.keys(toolNames).map(toolButton).join('');
    byId('puzzle-bar').innerHTML =
      toolButton('share') +
      buttonHtml('hint', icon('hint') + '看思路') +
      buttonHtml('again', icon('reset') + '重摆');
    document.addEventListener('click', (e) => {
      const cmd = e.target.closest('[data-cmd]')?.dataset.cmd;
      if (cmd) {
        audio.unlock();
        this.command(cmd);
      } else if (e.target === byId('backdrop') && !['welcome', 'win', 'loss', 'finale'].includes(this.top()))
        this.pop();
    });
    window.addEventListener('resize', () => this.boardView.resize());
    document.addEventListener('visibilitychange', () => this.visibility(document.hidden));
    window.addEventListener('pagehide', () => this.visibility(true));
    window.addEventListener('pageshow', () => this.visibility(document.hidden));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !['welcome', 'loss', 'win', 'finale'].includes(this.top())) this.pop();
    });
    this.settings();
    const b = this.store.data.activeSession?.boardState;
    if (b) this.startLevel(levelFor(b), b);
    else this.startLevel(CAMPAIGN_LEVELS[0]);
    if (!this.store.data.welcomeSeen) this.push('welcome');
    if (this.store.memoryFallback) this.toast('本机暂时无法保存，请到设置复制进度码。');
  }
  settings() {
    const s = this.store.data.settings;
    document.body.classList.toggle('quiet', s.reducedMotion);
    this.boardView.reduced = s.reducedMotion;
    audio.configure(s);
    this.boardView.wake();
  }
  visibility(hidden) {
    if (hidden) {
      if (this.boardView.press) this.say(this.currentLevel.tip || intro);
      this.store.persist();
      this.boardView.selected = -1;
      this.boardView.cancelPress();
      byId('flights').replaceChildren();
    }
    audio.onVisibilityChange(hidden);
    this.boardView.setPaused(!!hidden || !!this.stack.length);
  }
  startLevel(level, resume = null) {
    this.sessionId++;
    this.boardView.cancelAnimations();
    this.tool = null;
    byId('flights').replaceChildren();
    byId('app').classList.remove('happy', 'lifted');
    this.currentLevel = level;
    const b = resume || createBoardState(level);
    this.boardState = b;
    this.boardView.setState(b);
    this.stack = [];
    this.showPanel();
    this.hud(b);
    this.syncTools();
    this.say(level.tip || intro);
    this.boardView.resize();
    if (!resume) this.save(b);
    if (b.status !== 'playing') this.push(b.status === 'won' ? 'win' : 'loss');
    else {
      if (b.mode === 'campaign') this.boardView.setHint(this.openingHint());
      this.idle();
    }
  }
  save(b) {
    if (!this.store.commit(b, computeStars(b))) this.toast('存档空间不足，请在设置中复制进度码。');
  }
  hud(b) {
    const l = this.currentLevel;
    byId('level-title').textContent = l.name;
    byId('chapter').textContent =
      b.mode === 'campaign'
        ? CHAPTERS[l.chapter - 1] + ' · 第 ' + l.id + ' 关'
        : b.mode === 'puzzle'
          ? '转笼谜题 · 第 ' + l.id.slice(1) + ' 题'
          : b.mode === 'daily'
            ? '每日早茶 · ' + b.sectors + ' 瓣'
            : '猪兔小茶楼';
    byId('moves').textContent = b.mode === 'zen' ? '∞' : b.movesLeft;
    byId('unit').textContent = b.mode === 'zen' ? '慢慢转' : '步';
    byId('dial').classList.toggle('low', b.mode !== 'zen' && b.movesLeft <= 3);
    byId('chef').classList.toggle('cheer', b.mode !== 'zen' && b.movesLeft <= 3);
    byId('goals').innerHTML =
      b.mode === 'zen'
        ? `<strong>${b.score} 分</strong>`
        : b.goals
            .map((g) => {
              const left = g.target - g.current;
              const art = ['double', 'diameter', 'combo'].includes(g.type)
                ? icon(g.type)
                : `<img src="${this.goalUrl(g)}" alt="">`;
              return `<div class="goal ${!left ? 'done' : ''}" aria-label="${goalName(g)}还剩${left}">${art}<b>${left || '好'}</b><small>${goalName(g)}</small></div>`;
            })
            .join('');
  }
  goalUrl(g) {
    const tile = this.atlas.goal(g);
    return (tile.cachedUrl ??= tile.toDataURL());
  }
  syncTools() {
    const b = this.boardState,
      puzzle = b.mode === 'puzzle';
    byId('tools-bar').hidden = puzzle;
    byId('puzzle-bar').hidden = !puzzle;
    for (const badge of document.querySelectorAll('[data-count]')) {
      const key = badge.dataset.count,
        button = badge.parentElement;
      badge.textContent = b.tools[key];
      button.disabled = !b.tools[key];
      button.classList.toggle('chosen', key === this.tool?.type);
    }
    byId('hint').innerHTML = icon(this.tool ? 'close' : 'hint');
    byId('hint').setAttribute('aria-label', this.tool ? '退出工具' : '提示');
  }
  say(s) {
    byId('message').textContent = s;
  }
  toast(s) {
    const el = byId('toast');
    el.textContent = s;
    el.hidden = false;
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => (el.hidden = true), 2500);
  }
  idle() {
    clearTimeout(this.idleTimer);
    this.idleTimer = setTimeout(() => {
      if (
        this.stack.length ||
        this.boardView.busy ||
        this.boardView.press ||
        this.boardView.selected >= 0 ||
        this.tool ||
        this.boardState.status !== 'playing' ||
        this.boardState.mode !== 'campaign'
      )
        return;
      this.boardView.setHint(this.openingHint() || findBestHint(this.boardState));
    }, 14500);
  }
  openingHint() {
    const b = this.boardState;
    let a = this.currentLevel.guide;
    if (!a || b.turnsPlayed) return null;
    if (a.type === 'share') {
      if (b.tools.share) return getShareTargets(b, a.from).includes(a.to) ? a : null;
      a = { ...a, type: 'combo' };
    }
    return previewAction(b, a) ? a : null;
  }
  hint() {
    if (this.tool) {
      this.setTool(null);
      return;
    }
    const b = this.boardState,
      a = this.openingHint() || findBestHint(b);
    this.boardView.selected = -1;
    this.boardView.cancelPress();
    this.boardView.setHint(a);
    this.say(actionLabel(b, a) + '。正上方起，顺时针数。');
  }
  setTool(tool) {
    this.tool = tool;
    this.boardView.setTool(tool);
    this.syncTools();
    this.say(
      !tool
        ? this.currentLevel.tip || intro
        : tool.type === 'chopsticks'
          ? '点一下，夹走猪包或敲掉一层。'
          : tool.src != null
            ? '点亮起的同味猪包，把本领分给它。'
            : '先选一只旋风、流沙或飞天猪。'
    );
  }
  toolTap(i) {
    const b = this.boardState,
      t = this.tool;
    if (!t || !t.slots.includes(i)) {
      this.toast('选亮起的位置试试。');
      return;
    }
    if (t.type === 'chopsticks') this.take(executeChopsticks(b, i));
    else if (t.src == null) this.setTool({ type: 'share', src: i, slots: getShareTargets(b, i) });
    else this.take(executeShareHalf(b, t.src, i));
  }
  async take(result) {
    if (this.boardView.busy || this.stack.length || !result.ok) return;
    const id = this.sessionId,
      b = result.state;
    this.boardState = b;
    // 包含通关奖励和正式余步的一次写入在任何动画之前完成。
    this.save(b);
    this.setTool(null);
    if (b.mode !== 'zen') byId('moves').textContent = b.movesLeft;
    const ok = await this.boardView.playEvents(result.events, b);
    if (!ok || id !== this.sessionId) return;
    this.hud(b);
    if (b.status === 'won') {
      const bonus = executeBonusFinish(b);
      if (bonus.ok) {
        this.say('余下 ' + b.movesLeft + ' 步，全给兔兔加餐。');
        if (!(await this.boardView.playEvents(bonus.events, b)) || id !== this.sessionId) return;
      }
      audio.playWin();
      this.push('win');
    } else if (b.status === 'lost') this.push('loss');
    else {
      if (result.recovery) this.say('猪猪免费扇匀了这一笼，继续吧。');
      else if (result.events[0]?.type === 'share') this.say('两份都准备好啦，点相邻特种猪合击。');
      else if (b.mode === 'puzzle') this.say(this.currentLevel.tip);
      else if (b.movesLeft <= 3 && b.mode !== 'zen')
        this.say('还有 ' + b.movesLeft + ' 步，桌边的小工具都不扣步。');
      else
        this.say(
          result.maxComboThisTurn >= 3 ? '兔兔，碗捧好！又来一笼！' : '轻点特种猪看范围，再点一次发动。'
        );
      this.idle();
    }
  }
  flyToBowl(i, piece) {
    if (this.boardView.reduced || !piece) return;
    const v = this.boardView,
      z = anchor(v.g, i),
      from = v.canvas.getBoundingClientRect(),
      to = byId('guest').getBoundingClientRect();
    const fly = document.createElement('canvas');
    fly.width = fly.height = 88;
    fly.className = 'flying';
    fly.getContext('2d').drawImage(this.atlas.piece(piece), 0, 0, 88, 88);
    const x = from.left + z.x,
      y = from.top + z.y,
      dx = to.left + to.width * 0.5 - x,
      dy = to.top + to.height * 0.78 - y;
    fly.style.cssText = `left:${x - 20}px;top:${y - 20}px;--x:${dx}px;--y:${dy}px;--mx:${dx * 0.54 - 42}px;--my:${dy * 0.72 - 50}px`;
    fly.onanimationend = () => fly.remove();
    byId('flights').append(fly);
  }
  onEvent(e, b) {
    const app = byId('app');
    if (e.type === 'move') audio.playSwap();
    if (e.type === 'wave') {
      this.hud(e.after);
      audio.playMatch(e.depth);
      if (e.cracked.length) audio.playShellCrack();
      if (e.opened.length) audio.playUnlock();
      if (e.spawns.length) audio.playSpecialCreate();
      if (e.paths.some((v) => v.kind === 'dish')) audio.playPlacematRelay();
      if (e.paths.some((v) => v.kind === 'fly')) audio.playPlaneFlight();
      if (e.fired.length) {
        const s = b.cells[e.fired[0]].piece.special;
        if (s === 'wind') audio.playLineBlast();
        if (s === 'bomb') audio.playBombBlast();
        if (s === 'king') audio.playRainbow();
      }
      if (e.rays.length >= 2) app.classList.add('lifted');
      app.classList.add('happy');
      if (e.depth >= 2 || e.rays.length > 1)
        this.say(e.rays.length > 1 ? '一拨双开，猪猪托笼！' : '第 ' + e.depth + ' 笼，趁热吃。');
      if (e.cleared.length) this.flyToBowl(e.cleared[0], b.cells[e.cleared[0]].piece);
      this.relax();
    }
    if (e.type === 'deliver') {
      audio.playMilkDelivered();
      this.hud(e.after);
      this.say('兔耳包送到啦！');
      this.flyToBowl(e.deliveries[0], b.cells[e.deliveries[0]].piece);
    }
    if (e.type === 'refill') audio.playSteam();
    if (e.type === 'share') audio.playShareHalf();
    if (e.type === 'shuffle') audio.playShuffle();
  }
  relax() {
    clearTimeout(this.moodTimer);
    this.moodTimer = setTimeout(() => byId('app').classList.remove('happy', 'lifted'), 1050);
  }
  command(cmd) {
    if (this.boardView.busy) return;
    const [type, arg] = cmd.split('/'),
      d = this.store.data,
      b = this.boardState;
    switch (type) {
      case 'enter':
        d.welcomeSeen = true;
        this.store.persist();
        this.pop();
        break;
      case 'back':
        this.pop();
        break;
      case 'again':
        this.startLevel(this.currentLevel);
        break;
      case 'level':
        if (+arg <= d.highestUnlocked) this.startLevel(CAMPAIGN_LEVELS[+arg - 1]);
        break;
      case 'puzzle':
        this.startLevel(PUZZLE_LEVELS[+arg]);
        break;
      case 'daily':
        this.startLevel(createDailyLevel());
        break;
      case 'zen':
        this.startLevel(createZenLevel());
        break;
      case 'more':
        this.startLevel(this.currentLevel, grantExtraMoves(b));
        this.save(this.boardState);
        break;
      case 'hint':
        this.hint();
        break;
      case 'toggle':
        d.settings[arg] = !d.settings[arg];
        this.settings();
        this.store.persist();
        this.showPanel();
        break;
      case 'import': {
        const ok = this.store.importProgressCode(byId('code').value);
        if (ok) this.showPanel();
        this.toast(ok ? '已合并茶楼进度。' : '进度码有误，请检查。');
        break;
      }
      case 'fan':
        this.take(executeFan(b));
        break;
      case 'share':
      case 'chopsticks': {
        if (type === this.tool?.type) {
          this.setTool(null);
          break;
        }
        const slots =
          type === 'share'
            ? getShareSources(b)
            : b.cells.flatMap((c, i) => (c.lock || c.piece.kind === 'pig' ? [i] : []));
        if (!slots.length) this.say('先合成同味可分享的旋风、流沙或飞天猪。');
        else this.setTool({ type, slots });
        break;
      }
      default:
        this.push(type);
    }
  }
  top() {
    return this.stack.at(-1);
  }
  push(key) {
    this.stack.push(key);
    this.showPanel();
  }
  pop() {
    this.stack.pop();
    this.showPanel();
    this.idle();
  }
  showPanel() {
    const key = this.top(),
      el = byId('sheet'),
      b = this.boardState,
      l = this.currentLevel,
      d = this.store.data;
    const node = byId('backdrop');
    node.hidden = !key;
    byId('app').inert = !!key;
    this.boardView.setPaused(!!key || document.hidden);
    el.className = key || '';
    el.replaceChildren();
    el.scrollTop = 0;
    if (!key) return;
    if (key === 'finale') {
      mountFinaleOverlay(el, () => {
        d.finaleSeen = true;
        this.store.persist();
        this.pop();
        if (this.top() === 'win') this.push('collection');
      });
      return;
    }
    const button = buttonHtml;
    let html = '';
    if (key === 'welcome')
      html = `<img class="cover" src="./share-cover.jpg" alt="猪猪转转笼"><h2>猪猪给兔兔的暖心小茶楼</h2>
      <p>沿着竹圈拨一拨，转几格都只算一步。<br>向里向外推一推，凑齐三只同味猪包。</p>${button('enter', '给兔兔开笼', true)}`;
    if (key === 'hub')
      html = `<h2>猪兔小茶楼</h2><div class="tabs">${button('collection', '茶桌 ' + d.unlockedItems.length + '/20')}${button('modes', '更多玩法')}${button('rules', '玩法')}</div>
      ${CHAPTERS.map(
        (ch, j) =>
          `<h3>${ch}</h3><div class="chapter">${CAMPAIGN_LEVELS.slice(j * 5, j * 5 + 5)
            .map((level) => {
              const n = level.id,
                locked = n > d.highestUnlocked;
              return `<button data-cmd="level/${n}" aria-label="第${n}关 ${level.name}" class="${n === b.levelId ? 'here' : ''}" ${locked ? 'disabled' : ''}><span>${locked ? icon('lock') : n}</span>${scores(d.stars[n] || 0)}</button>`;
            })
            .join('')}</div>`
      ).join('')}
      ${button('settings', icon('settings') + '设置与进度码')}`;
    if (key === 'modes')
      html = `<h2>加一笼小点心</h2>${button('daily', '每日限定 · ' + createDailyLevel().sectors + ' 瓣', true)}
       <p>${d.dailyBest[getTodayKey()] ? '今日最佳还剩 ' + d.dailyBest[getTodayKey()].movesLeft + ' 步' : '每天一份新茶单'}</p>
       ${button('zen', '慢慢转 · 最高 ' + d.zenBest + ' 分')}<h3>猪猪的转笼谜题盒</h3>
       <div class="list">${PUZZLE_LEVELS.map((p, i) => button('puzzle/' + i, (d.puzzlesSolved.includes(p.id) ? icon('stamp') : '') + (i + 1) + '  ' + p.name + ' · ' + p.moves + ' 步')).join('')}</div>`;
    if (key === 'collection')
      html = `<h2>我们的茶桌 · ${d.unlockedItems.length}/20</h2>${renderCottageHtml(d.unlockedItems)}
      <div class="items">${TABLE_ITEMS.map((name, i) => `<span class="${d.unlockedItems.includes(i + 1) ? 'earned' : ''}">${name}</span>`).join('')}</div>
      ${d.stars[20] ? button('finale', '再揭一次蒸笼盖', true) : ''}`;
    if (key === 'settings')
      html = `<h2>茶楼设置</h2><div class="list">${[
        ['sfx', '音效'],
        ['bgm', '轻音乐'],
        ['reducedMotion', '减少动效'],
      ]
        .map(([k, name]) => button('toggle/' + k, name + '　' + (d.settings[k] ? '开' : '关')))
        .join('')}</div>
      ${button('rules', '看看玩法')}<h3>进度恢复码</h3><p>长按复制保存。可恢复闯关、收藏和谜题进度。</p>
      <input id="code" aria-label="进度码" value="${this.store.exportProgressCode()}">${button('import', '合并进度', true)}
      <p>${this.store.memoryFallback ? '存储受限，本次只在内存中保存。' : '进度保存在本机。'}</p>`;
    if (key === 'rules')
      html = `<h2>蒸笼小诀窍</h2><div class="notes">
      <h3>转圈穿心，推包连弧</h3>沿竹圈转任意格只算一步。沿同一瓣推相邻两圈，可以凑弧线。三只同味就能消，顶端也连通。松手前看金圈与虚线，转回原位取消。
      <h3>特种猪</h3>弧四做旋风，扫整圈。弧五做金王，清同味。相邻两圈两瓣同味做飞猪，直飞目标。弧线交叉或两条径向相隔半圈做流沙，扫三瓣。<br>
      轻点预览，再点发动。依次点相邻特种猪合击，终点决定范围。
      <h3>竹扣和小碟</h3>竹扣锁圈，消掉扣位解锁。同纹碟每步隔空传一次。荷叶随上方猪包消除，脆盖要靠相邻消除或热浪敲开。兔耳包只随圈转，清出向心的路就能送到。<h3>桌边工具</h3>
      竹筷夹一只，分一半复制给同味猪包，蒲扇摇匀普通猪包。每关免费补满。每道谜题只可用指定的工具。</div>`;
    if (key === 'restart')
      html = `<h2>重新开一笼？</h2><p>本局会从头开始，工具也会补满。</p>${button('again', '重新开始', true)}${button('back', '继续玩')}`;
    if (key === 'win') {
      const next =
        b.mode === 'campaign'
          ? l.id === 20
            ? button('finale', '亲手揭开最后一笼', true)
            : button('level/' + (l.id + 1), '下一笼', true)
          : b.mode === 'puzzle' && l !== PUZZLE_LEVELS.at(-1)
            ? button('puzzle/' + (PUZZLE_LEVELS.indexOf(l) + 1), '下一题', true)
            : button('modes', '更多玩法', true);
      html = `<h2>${b.mode === 'puzzle' ? '谜题解开啦' : '兔兔吃到啦！'}</h2>${scores(computeStars(b))}
       <div class="pair">${renderMascot('pig')}${renderMascot('rabbit')}</div>
       <p>${l.rewardItem ? '茶桌添了' + l.rewardItem.name + ' · ' : ''}剩余 ${b.movesLeft} 步 · ${b.score + 100 * b.movesLeft} 分</p>
       ${next}${button('hub', '回茶楼')}${button('again', '再来一次')}`;
    }
    if (key === 'loss')
      html = `<h2>还差一点点</h2><p>${b.goals
        .filter((g) => g.current < g.target)
        .map((g) => goalName(g) + '还差 ' + (g.target - g.current))
        .join(' · ')}</p>
      ${b.mode === 'campaign' ? button('more', '猪猪再送 3 步', true) : ''}${button('again', '再试一次', b.mode !== 'campaign')}${button('hub', '回茶楼')}`;
    el.innerHTML =
      (!['win', 'loss', 'welcome'].includes(key)
        ? `<button class="return" data-cmd="back" aria-label="返回">${icon(this.stack.length > 1 ? 'back' : 'close')}</button>`
        : '') + html;
  }
}
window.addEventListener('DOMContentLoaded', () => {
  window.__cozyApp = new TeaHouse();
});
