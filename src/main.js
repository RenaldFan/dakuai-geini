/**
 * 《大块给你 · 小猫的晚安点心铺》主控制器
 * - 逻辑状态在操作确认瞬间原子提交并持久化，动画期间仅更新独立 displayGoals/displayScore（切后台绝不写脏存档）
 * - 单调递增 sessionId + 动画锁，杜绝任何跨关竞态或奖励错发
 * - 完整的导航返回栈（从结算/终章打开小屋后关闭，绝不退回冻住的已通关棋盘）
 */
import { PIECE_TYPES, SPECIAL } from './engine/constants.js';
import { createBoardState } from './engine/board.js';
import {
  executeSwap,
  executeActivateSpecial,
  executeBonusFinish,
  computeStars,
  grantExtraMoves,
} from './engine/resolve.js';
import {
  getShareSources,
  getShareTargets,
  executeShareHalf,
  executeSpoon,
  executeShuffleTool,
} from './engine/tools.js';
import { findBestHint } from './engine/hints.js';
import { CAMPAIGN_LEVELS, CHAPTERS, getLevelById, getChapterById } from './levels/campaign.js';
import { PUZZLE_LEVELS } from './levels/puzzles.js';
import { createDailyLevel, createZenLevel, getTodayKey } from './levels/daily.js';
import { audio } from './audio/synth.js';
import { SaveStore, validateBoardSnapshot } from './storage/save.js';
import { SpriteAtlas, getIconDataUrl } from './render/sprites.js';
import { renderCatSvg, pickCatLine } from './render/mascot.js';
import { BoardView } from './render/boardView.js';
import { renderCottageHtml } from './render/cottage.js';
import { mountFinaleOverlay } from './render/finale.js';

class CozyMatchApp {
  constructor() {
    this.store = new SaveStore();
    this.atlas = new SpriteAtlas();
    this.iconCache = this._buildIconCache();

    this.sessionId = 0;
    this.currentLevel = null;
    this.boardState = null;      // 权威逻辑状态（操作瞬间提交，绝不在动画中被局部篡改）
    this.displayGoals = null;    // 仅用于连消动画中逐波跳动的 HUD 显示副本
    this.displayScore = 0;
    this.toolMode = null;
    this.shareSource = null;
    this.lastCatLine = '';
    this.lastCatSpeechAt = 0;
    this.idleTimers = [];
    this.hubTab = 'map';
    this.hubReturnCallback = null; // 从胜利弹窗/终章进入小屋后的返回动作
    this.cleanupFinale = null;

    this._cacheDom();
    this._applySettings();

    this.boardView = new BoardView(this.dom.canvas, this.atlas, {
      onSwap: (from, to) => this.handleSwap(from, to),
      onActivateSpecial: (pos) => this.handleActivateSpecial(pos),
      onToolTap: (cell) => this.handleToolTap(cell),
      onUserInteract: () => this.resetIdleHintTimers(),
      onWaveHud: (goals, score, combo) => this.updateHudProgress(goals, score, combo),
      onMascotEvent: (evt) => this.reactMascot(evt),
    });

    this._bindEvents();
    this._boot();
  }

  _buildIconCache() {
    const map = {};
    for (let i = 0; i < PIECE_TYPES.length; i++) {
      map[`color_${i}`] = getIconDataUrl(this.atlas, `p_${i}_none`);
    }
    map.cream = getIconDataUrl(this.atlas, 'cream_2');
    map.shell = getIconDataUrl(this.atlas, 'shell_1');
    map.milk = getIconDataUrl(this.atlas, 'milk');
    return map;
  }

  _cacheDom() {
    const q = (id) => document.getElementById(id);
    this.dom = {
      canvas: q('board-canvas'),
      levelTitle: q('level-title'),
      chapterSub: q('chapter-sub'),
      mascotBtn: q('mascot-btn'),
      goalsLabel: q('goals-label'),
      goalsList: q('goals-list'),
      movesBox: q('moves-box'),
      movesNum: q('moves-num'),
      movesLabel: q('moves-label'),
      speechStrip: q('speech-strip'),
      speechText: q('speech-text'),
      speechCancel: q('speech-cancel'),
      toolsBar: q('tools-bar'),
      toolSpoon: q('tool-spoon'),
      toolShare: q('tool-share'),
      toolShuffle: q('tool-shuffle'),
      badgeSpoon: q('badge-spoon'),
      badgeShare: q('badge-share'),
      badgeShuffle: q('badge-shuffle'),
      subSpoon: q('sub-spoon'),
      subShare: q('sub-share'),
      subShuffle: q('sub-shuffle'),
      puzzleBar: q('puzzle-bar'),
      puzzleShareBtn: q('puzzle-share-btn'),
      puzzleShareBadge: q('puzzle-share-badge'),
      puzzleHintBtn: q('puzzle-hint-btn'),
      puzzleResetBtn: q('puzzle-reset-btn'),
      btnHub: q('btn-hub'),
      btnSfx: q('btn-sfx'),
      btnRestart: q('btn-restart'),
      modalBackdrop: q('modal-backdrop'),
      modalCard: q('modal-card'),
      hubBackdrop: q('hub-backdrop'),
      hubClose: q('hub-close'),
      hubBody: q('hub-body'),
      finaleBackdrop: q('finale-backdrop'),
      toast: q('toast'),
    };
  }

  _applySettings() {
    const s = this.store.data.settings;
    audio.configure({ sfx: s.sfx, bgm: s.bgm });
    this.dom.btnSfx.textContent = s.sfx ? '🔊' : '🔇';
    if (this.boardView) this.boardView.setReducedMotion(s.reducedMotion);
  }

  _syncCanvasPause() {
    if (!this.boardView) return;
    const hasOverlay =
      !this.dom.modalBackdrop.hidden ||
      !this.dom.hubBackdrop.hidden ||
      !this.dom.finaleBackdrop.hidden;
    this.boardView.setPaused(hasOverlay);
  }

  _bindEvents() {
    window.addEventListener('resize', () => this.boardView.resize());
    window.addEventListener('orientationchange', () => window.setTimeout(() => this.boardView.resize(), 120));

    document.addEventListener('visibilitychange', () => {
      audio.onVisibilityChange(document.hidden);
      if (document.hidden && this.boardState && this.boardState.status === 'playing') {
        this._persistSession();
      }
    });

    this.dom.btnSfx.addEventListener('click', () => {
      audio.unlock();
      this.store.data.settings.sfx = !this.store.data.settings.sfx;
      this.store.persist();
      this._applySettings();
      if (this.store.data.settings.sfx) audio.playSelect();
      this.showToast(this.store.data.settings.sfx ? '已开启暖萌音效' : '已静音');
    });

    this.dom.btnRestart.addEventListener('click', () => {
      audio.unlock();
      if (this.boardView.busy) return;
      this.startLevel(this.currentLevel, { fresh: true });
      this.showToast('重新烤了一盘热乎乎的点心～');
    });

    this.dom.btnHub.addEventListener('click', () => {
      audio.unlock();
      if (this.boardView.busy) return;
      this.openHub('map');
    });

    this.dom.hubClose.addEventListener('click', () => this.closeHub({ allowReturn: true }));
    this.dom.hubBackdrop.addEventListener('click', (e) => {
      if (e.target === this.dom.hubBackdrop) this.closeHub({ allowReturn: true });
    });

    document.querySelectorAll('.hub-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        audio.unlock();
        this.hubTab = btn.dataset.tab;
        this.renderHubContent();
      });
    });

    this.dom.mascotBtn.addEventListener('click', () => {
      audio.unlock();
      if (this.boardView.busy || !this.boardState || this.boardState.status !== 'playing') return;
      if (this.currentLevel.mode === 'puzzle') {
        this.setSpeech(this.currentLevel.hintText, { force: true });
        this.setMascotMood('happy');
        return;
      }
      const hint = findBestHint(this.boardState);
      if (hint) {
        this.boardView.setHint(hint, 3);
        this.setMascotMood('happy');
        this.setSpeech(pickCatLine('hint', this.lastCatLine), { force: true });
        audio.playSelect();
      }
    });

    this.dom.speechCancel.addEventListener('click', () => this.cancelToolMode({ userTriggered: true }));

    this.dom.toolSpoon.addEventListener('click', () => this.activateTool('spoon'));
    this.dom.toolShare.addEventListener('click', () => this.activateTool('share'));
    this.dom.toolShuffle.addEventListener('click', () => this.useShuffleTool());

    this.dom.puzzleShareBtn.addEventListener('click', () => this.activateTool('share'));
    this.dom.puzzleHintBtn.addEventListener('click', () => {
      audio.unlock();
      this.setSpeech(this.currentLevel.hintText, { force: true });
      this.setMascotMood('happy');
    });
    this.dom.puzzleResetBtn.addEventListener('click', () => {
      audio.unlock();
      if (this.boardView.busy) return;
      this.startLevel(this.currentLevel, { fresh: true });
    });
  }

  _boot() {
    this.boardView.setReducedMotion(this.store.data.settings.reducedMotion);

    // 严密校验并尝试恢复切后台存档，任何异常均安全回退，保证启动必成功
    const saved = this.store.data.activeSession;
    if (saved && validateBoardSnapshot(saved.boardState) && saved.boardState.status === 'playing') {
      try {
        const level = this._resolveLevelFromSession(saved);
        if (level) {
          this.sessionId += 1;
          this.currentLevel = level;
          this.boardState = saved.boardState;
          this._syncDisplayFromBoard();
          this._mountCurrentBoard();
          this.setSpeech('给你留着热乎乎的这一盘，接着玩吧～', { force: true });
          return;
        }
      } catch {
        this.store.clearActiveSession();
      }
    } else if (saved) {
      this.store.clearActiveSession();
    }

    const targetLevel = getLevelById(this.store.data.highestUnlocked);
    const isBrandNew =
      this.store.data.highestUnlocked === 1 &&
      Object.keys(this.store.data.stars).length === 0 &&
      !this.store.data.tutorialSeen[1];

    this.startLevel(targetLevel, { fresh: true });

    if (isBrandNew) {
      this.showWelcomeModal();
    }
  }

  _resolveLevelFromSession(session) {
    if (session.mode === 'campaign') return getLevelById(session.levelId);
    if (session.mode === 'puzzle') return PUZZLE_LEVELS.find((p) => p.id === session.levelId);
    if (session.mode === 'daily') return createDailyLevel(session.dateKey || getTodayKey());
    if (session.mode === 'zen') return createZenLevel(session.chapter || 1);
    return null;
  }

  _syncDisplayFromBoard() {
    if (!this.boardState) return;
    this.displayGoals = this.boardState.goals.map((g) => ({ ...g }));
    this.displayScore = this.boardState.score;
  }

  startLevel(level, { fresh = true } = {}) {
    this.sessionId += 1;
    this.hubReturnCallback = null;
    this.boardView.cancelAnimations();
    this.cancelToolMode({ userTriggered: false });
    this.clearIdleHintTimers();
    this.closeModal();
    this.closeHub({ allowReturn: false });

    this.currentLevel = level;
    const isCampaign = !level.mode || level.mode === 'campaign';
    const failCount = isCampaign ? (this.store.data.failStreaks[level.id] || 0) : 0;

    const seed =
      level.presetGrid || level.presetPieces || level.mode === 'daily'
        ? level.seed
        : level.seed + (fresh ? Math.floor(Math.random() * 5) * 17 : 0);

    let state = createBoardState(level, seed);

    // 温柔兜底：上一局失败过时赠送开局擀面棒；连败 2 次以上额外通过 grantExtraMoves 增步（严格计入 bonusMovesGranted）
    if (isCampaign && failCount >= 1) {
      state = this._grantGentleStartGift(state, failCount);
    }

    this.boardState = state;
    this._syncDisplayFromBoard();
    this._mountCurrentBoard();

    if (level.tutorial?.highlight && !this.store.data.tutorialSeen[level.id]) {
      this.boardView.setTutorialHighlight(level.tutorial.highlight);
      this.setSpeech(level.tutorial.text, { force: true });
    } else if (level.tutorial?.text && !this.store.data.tutorialSeen[level.id]) {
      this.setSpeech(level.tutorial.text, { force: true });
    } else if (failCount >= 1) {
      this.setSpeech('阿酥偷偷给你多准备了一份点心助力，这次一定顺顺利利～', { force: true });
    } else {
      this.setSpeech(level.catIntro || '慢慢选，阿酥陪着你～', { force: true });
    }

    this._persistSession();
  }

  _grantGentleStartGift(state, failCount) {
    let next = state;
    for (let r = Math.floor(next.rows / 2); r < next.rows; r++) {
      for (let c = 1; c < next.cols - 1; c++) {
        const cell = next.grid[r][c];
        if (cell.active && cell.shell === 0 && cell.piece && cell.piece.kind === 'normal' && !cell.piece.special) {
          cell.piece.special = SPECIAL.LINE_H;
          if (failCount >= 2) {
            next = grantExtraMoves(next, 3, 0);
          }
          return next;
        }
      }
    }
    return next;
  }

  _mountCurrentBoard() {
    const level = this.currentLevel;
    const ch = getChapterById(level.chapter || 1);
    document.body.className = `chapter-${ch.id}`;

    if (level.mode === 'puzzle') {
      this.dom.levelTitle.textContent = level.name;
      this.dom.chapterSub.textContent = `小猫的谜题盒 · ${level.subtitle}`;
    } else if (level.mode === 'daily') {
      this.dom.levelTitle.textContent = level.name;
      this.dom.chapterSub.textContent = '每天一道限定特调甜点';
    } else if (level.mode === 'zen') {
      this.dom.levelTitle.textContent = level.name;
      this.dom.chapterSub.textContent = `无限放松 · ${ch.name}`;
    } else {
      this.dom.levelTitle.textContent = `第 ${level.id} 关 · ${level.name}`;
      this.dom.chapterSub.textContent = `第 ${ch.id} 章 · ${ch.name}`;
    }

    this.boardView.setState(this.boardState);
    this.setMascotMood('idle');
    this.renderHud();
    this.renderTools();
    this.resetIdleHintTimers();
  }

  renderHud() {
    const st = this.boardState;
    if (!st) return;
    const goals = this.displayGoals || st.goals;
    const score = this.displayScore ?? st.score;

    if (st.mode === 'zen') {
      this.dom.goalsLabel.textContent = '慢慢消 · 甜蜜糖心';
      this.dom.goalsList.innerHTML = `
        <div class="goal-chip">
          <span>💛</span>
          <span>${score} 分</span>
        </div>
        <div class="goal-chip">
          <span>✨</span>
          <span>最高 ${st.maxCombo} 连</span>
        </div>
      `;
      this.dom.movesNum.textContent = '∞';
      this.dom.movesLabel.textContent = '无限步数';
      this.dom.movesBox.classList.remove('low');
      return;
    }

    this.dom.goalsLabel.textContent = '本关目标';
    this.dom.goalsList.innerHTML = goals
      .map((g, idx) => {
        const rem = Math.max(0, g.target - g.current);
        const done = rem === 0;
        const iconKey = g.type === 'color' ? `color_${g.color}` : g.type;
        const iconUrl = this.iconCache[iconKey] || '';
        return `
          <div class="goal-chip ${done ? 'done' : ''}" data-goal-idx="${idx}">
            <img class="goal-icon" src="${iconUrl}" alt="" />
            <span>${done ? '✓' : rem}</span>
          </div>
        `;
      })
      .join('');

    this.dom.movesNum.textContent = String(st.movesLeft);
    this.dom.movesLabel.textContent = '剩余步数';
    this.dom.movesBox.classList.toggle('low', st.movesLeft <= 3 && st.status === 'playing');
  }

  /**
   * 仅更新动画期间的 HUD 显示副本，绝不回写权威逻辑状态 this.boardState。
   */
  updateHudProgress(goalsSnapshot, score) {
    if (!this.boardState) return;
    const prev = this.displayGoals || [];
    this.displayGoals = goalsSnapshot.map((g) => ({ ...g }));
    this.displayScore = score;
    this.renderHud();

    if (this.boardState.mode !== 'zen') {
      goalsSnapshot.forEach((g, idx) => {
        if (prev[idx] && g.current > prev[idx].current) {
          const chip = this.dom.goalsList.querySelector(`[data-goal-idx="${idx}"]`);
          if (chip) {
            chip.classList.remove('pulse');
            void chip.offsetWidth;
            chip.classList.add('pulse');
          }
        }
      });
    }
  }

  renderTools() {
    const st = this.boardState;
    const isPuzzle = this.currentLevel?.mode === 'puzzle';
    this.dom.toolsBar.hidden = isPuzzle;
    this.dom.puzzleBar.hidden = !isPuzzle;

    if (isPuzzle) {
      const shareCount = st.tools.share || 0;
      const canShare = shareCount > 0 && getShareSources(st).length > 0;
      this.dom.puzzleShareBadge.textContent = String(shareCount);
      this.dom.puzzleShareBtn.disabled = !canShare;
      this.dom.puzzleShareBtn.classList.toggle('active', this.toolMode === 'share_pick_src' || this.toolMode === 'share_pick_dst');
      this.dom.puzzleShareBtn.classList.toggle('ready-glow', canShare && !this.toolMode);
      return;
    }

    const lvId = typeof this.currentLevel.id === 'number' ? this.currentLevel.id : 20;
    const spoonCount = st.tools.spoon || 0;
    const shuffleCount = st.tools.shuffle || 0;
    const shareCount = st.tools.share || 0;

    // 若连败助力提前赠送了某项道具，也允许立即可用
    const spoonUnlocked = lvId >= 3 || spoonCount > 0;
    const shuffleUnlocked = lvId >= 5 || shuffleCount > 0;
    const shareUnlocked = lvId >= 7 || shareCount > 0;
    const hasShareSrc = shareCount > 0 && getShareSources(st).length > 0;

    this.dom.badgeSpoon.textContent = spoonUnlocked ? String(spoonCount) : '锁';
    this.dom.subSpoon.textContent = spoonUnlocked ? '单点破障' : '第3关解锁';
    this.dom.toolSpoon.disabled = !spoonUnlocked || spoonCount <= 0;
    this.dom.toolSpoon.classList.toggle('active', this.toolMode === 'spoon');

    this.dom.badgeShare.textContent = shareUnlocked ? String(shareCount) : '锁';
    this.dom.subShare.textContent = shareUnlocked ? (hasShareSrc ? '复制特种!' : '需有特种') : '第7关解锁';
    this.dom.toolShare.disabled = !shareUnlocked || shareCount <= 0;
    this.dom.toolShare.classList.toggle('active', this.toolMode === 'share_pick_src' || this.toolMode === 'share_pick_dst');
    this.dom.toolShare.classList.toggle('ready-glow', shareUnlocked && hasShareSrc && !this.toolMode);

    this.dom.badgeShuffle.textContent = shuffleUnlocked ? String(shuffleCount) : '锁';
    this.dom.subShuffle.textContent = shuffleUnlocked ? '免费重排' : '第5关解锁';
    this.dom.toolShuffle.disabled = !shuffleUnlocked || shuffleCount <= 0;
  }

  setMascotMood(mood) {
    this.dom.mascotBtn.innerHTML = renderCatSvg({ who: 'asu', mood, size: 58 });
  }

  setSpeech(text, { force = false, tool = false } = {}) {
    const now = Date.now();
    if (!force && now - this.lastCatSpeechAt < 2600) return;
    this.lastCatSpeechAt = now;
    this.lastCatLine = text;
    this.dom.speechText.textContent = text;
    this.dom.speechStrip.classList.toggle('tool-active', tool);
    this.dom.speechCancel.hidden = !tool;
  }

  reactMascot(evt) {
    if (evt === 'combo4' || evt === 'comboSpecial') {
      this.setMascotMood('celebrate');
      this.setSpeech(pickCatLine(evt, this.lastCatLine));
    } else if (evt === 'combo3' || evt === 'special' || evt === 'placemat' || evt === 'share') {
      this.setMascotMood('excited');
      this.setSpeech(pickCatLine(evt, this.lastCatLine));
    } else if (evt === 'combo2') {
      this.setMascotMood('happy');
      this.setSpeech(pickCatLine('combo2', this.lastCatLine));
    } else if (evt === 'shuffle') {
      this.setMascotMood('happy');
      this.setSpeech(pickCatLine('shuffle', this.lastCatLine), { force: true });
    }
  }

  /**
   * 统一原子提交入口：在播放动画之前就立刻写入新逻辑状态并持久化，确保任何时机切后台都不会出现前后矛盾。
   */
  async _commitAndPlay(res, { marksTutorial = true } = {}) {
    const sid = this.sessionId;
    const prevDisplayGoals = this.boardState.goals.map((g) => ({ ...g }));
    const prevDisplayScore = this.boardState.score;

    // 1. 立刻原子提交权威状态，并按新状态分类持久化
    this.boardState = res.state;
    this.boardView.setTutorialHighlight(null);
    if (marksTutorial && typeof this.currentLevel.id === 'number') {
      this.store.data.tutorialSeen[this.currentLevel.id] = true;
    }

    // 保存预加餐前的精确结算数据（包含正式通关余步、星级与新收藏状态）
    const winMeta = this._preCommitOutcomeIfFinished();
    if (this.boardState.status === 'playing') {
      if (this.boardState.mode === 'zen') {
        this.store.data.zenStats.totalCleared += 1;
        if (this.boardState.maxCombo > this.store.data.zenStats.bestCombo) {
          this.store.data.zenStats.bestCombo = this.boardState.maxCombo;
        }
      }
      this._persistSession();
    }

    // 2. 步数立即刷新，目标与分数保持旧值以便连消动画逐波跳动
    this.displayGoals = prevDisplayGoals;
    this.displayScore = prevDisplayScore;
    this.renderHud();
    this.renderTools();

    // 3. 播放视觉事件流
    const completed = await this.boardView.playEvents(res.events, res.state);
    if (!completed || sid !== this.sessionId) return;

    this._syncDisplayFromBoard();
    await this._afterTurnSettled(sid, winMeta);
  }

  /**
   * 若本步已触发胜负，立即锁定并持久化星级/收藏/每日余步/失败次数，避免加餐中途切后台丢成绩。
   */
  _preCommitOutcomeIfFinished() {
    const st = this.boardState;
    const lv = this.currentLevel;
    if (st.mode === 'zen') return null;

    if (st.status === 'won') {
      const stars = computeStars(st, lv);
      const preBonusMoves = st.movesLeft;
      const preBonusMaxCombo = st.maxCombo;
      const wasNewItem = Boolean(
        (!lv.mode || lv.mode === 'campaign') &&
          lv.rewardItem?.id &&
          !this.store.data.unlockedItems.includes(lv.rewardItem.id)
      );

      if (lv.mode === 'puzzle') {
        this.store.recordPuzzleSolved(lv.id);
      } else if (lv.mode === 'daily') {
        this.store.recordDailyBest(lv.dateKey, {
          movesLeft: preBonusMoves,
          maxCombo: preBonusMaxCombo,
          score: st.score,
        });
      } else {
        this.store.recordCampaignWin(lv, stars);
      }

      return { stars, preBonusMoves, preBonusMaxCombo, wasNewItem };
    }

    if (st.status === 'lost') {
      if (!lv.mode || lv.mode === 'campaign') {
        this.store.recordCampaignFail(lv.id);
      } else {
        this.store.clearActiveSession();
      }
    }
    return null;
  }

  async handleSwap(from, to) {
    if (this.boardView.busy || !this.boardState || this.boardState.status !== 'playing') return;
    const sid = this.sessionId;
    this.clearIdleHintTimers();

    const res = executeSwap(this.boardState, from, to);
    if (!res.ok) {
      // 无效交换保留教学高亮，不扣步
      await this.boardView.playEvents(res.events, this.boardState);
      if (sid === this.sessionId) this.resetIdleHintTimers();
      return;
    }

    await this._commitAndPlay(res, { marksTutorial: true });
  }

  async handleActivateSpecial(pos) {
    if (this.boardView.busy || !this.boardState || this.boardState.status !== 'playing') return;
    this.clearIdleHintTimers();
    const res = executeActivateSpecial(this.boardState, pos);
    if (!res.ok) return;
    await this._commitAndPlay(res, { marksTutorial: true });
  }

  activateTool(kind) {
    audio.unlock();
    if (this.boardView.busy || !this.boardState || this.boardState.status !== 'playing') return;

    if (
      (kind === 'spoon' && this.toolMode === 'spoon') ||
      (kind === 'share' && (this.toolMode === 'share_pick_src' || this.toolMode === 'share_pick_dst'))
    ) {
      this.cancelToolMode({ userTriggered: true });
      return;
    }

    this.clearIdleHintTimers();

    if (kind === 'spoon') {
      if ((this.boardState.tools.spoon || 0) <= 0) return;
      this.toolMode = 'spoon';
      this.boardView.setToolOverlay('spoon', [], null);
      this.setSpeech('🥄 点选任意一枚点心或糖壳，轻轻敲掉它（不扣步）', { force: true, tool: true });
      this.renderTools();
      return;
    }

    if (kind === 'share') {
      if ((this.boardState.tools.share || 0) <= 0) return;
      const sources = getShareSources(this.boardState);
      if (sources.length === 0) {
        this.showToast('棋盘上先做出擀面棒、泡芙或飞饼，且有同色点心才能「分你一半」哦～');
        this.resetIdleHintTimers();
        return;
      }
      this.toolMode = 'share_pick_src';
      this.shareSource = null;
      this.boardView.setToolOverlay('share_pick_src', sources, null);
      this.setSpeech('💛 第 1 步：点选一枚亮着的特殊点心，准备掰一半给同伴', { force: true, tool: true });
      this.renderTools();
    }
  }

  async handleToolTap(cell) {
    if (this.boardView.busy) return;

    if (this.toolMode === 'spoon') {
      const res = executeSpoon(this.boardState, cell);
      if (!res.ok) {
        audio.playInvalid();
        this.showToast('牛奶瓶敲不动哦，点别的点心或障碍吧～');
        return;
      }
      this.cancelToolMode({ userTriggered: false });
      await this._commitAndPlay(res, { marksTutorial: false });
      return;
    }

    if (this.toolMode === 'share_pick_src') {
      const targets = getShareTargets(this.boardState, cell);
      if (targets.length === 0) {
        audio.playInvalid();
        this.showToast('请点选高亮的特殊点心（彩虹糖罐不能复制哦）');
        return;
      }
      this.shareSource = cell;
      this.toolMode = 'share_pick_dst';
      this.boardView.setToolOverlay('share_pick_dst', targets, cell);
      this.setSpeech('💛 第 2 步：再点选一枚高亮的同色普通点心，复制特殊能力！', { force: true, tool: true });
      audio.playSelect();
      return;
    }

    if (this.toolMode === 'share_pick_dst') {
      if (cell.r === this.shareSource.r && cell.c === this.shareSource.c) {
        this.activateTool('share');
        return;
      }
      const res = executeShareHalf(this.boardState, this.shareSource, cell);
      if (!res.ok) {
        audio.playInvalid();
        this.showToast('请点选高亮的同色普通点心接收「分你一半」');
        return;
      }
      this.cancelToolMode({ userTriggered: false });
      await this._commitAndPlay(res, { marksTutorial: false });
    }
  }

  async useShuffleTool() {
    audio.unlock();
    if (this.boardView.busy || !this.boardState || this.boardState.status !== 'playing') return;
    this.cancelToolMode({ userTriggered: false });
    const res = executeShuffleTool(this.boardState);
    if (!res.ok) {
      this.showToast('当前盘面暂时不需要洗牌哦～');
      return;
    }
    await this._commitAndPlay(res, { marksTutorial: false });
  }

  cancelToolMode({ userTriggered = false } = {}) {
    const wasTool = Boolean(this.toolMode);
    this.toolMode = null;
    this.shareSource = null;
    if (this.boardView) this.boardView.setToolOverlay(null, [], null);
    this.dom.speechStrip.classList.remove('tool-active');
    this.dom.speechCancel.hidden = true;
    if (this.boardState) this.renderTools();
    if (userTriggered && wasTool) {
      this.setSpeech('好哒，慢慢挑下一块点心吧～', { force: true });
      this.resetIdleHintTimers();
    }
  }

  async _afterTurnSettled(sid, winMeta) {
    if (sid !== this.sessionId) return;
    this.renderHud();
    this.renderTools();

    const st = this.boardState;
    if (st.mode === 'zen') {
      this.resetIdleHintTimers();
      return;
    }

    if (st.status === 'won') {
      this.clearIdleHintTimers();
      const meta = winMeta || {
        stars: computeStars(st, this.currentLevel),
        preBonusMoves: st.movesLeft,
        preBonusMaxCombo: st.maxCombo,
        wasNewItem: false,
      };

      // 余步转化加餐演出（星级与进度已提前持久化，点击棋盘随时可跳过）
      if (st.movesLeft > 0 && this.currentLevel.mode !== 'puzzle') {
        this.setMascotMood('celebrate');
        this.setSpeech('剩下的步数，做成小饼干加餐啦！（点棋盘可跳过）', { force: true });
        const bonus = executeBonusFinish(st);
        if (bonus.converted > 0) {
          this.boardState = bonus.state;
          const ok = await this.boardView.playEvents(bonus.events, bonus.state, { skippable: true });
          if (!ok || sid !== this.sessionId) return;
          this._syncDisplayFromBoard();
          this.renderHud();
          // 若每日甜点加餐带来更高分数，仅刷新分数同时保留正式通关余步！
          if (this.currentLevel.mode === 'daily') {
            this.store.recordDailyBest(this.currentLevel.dateKey, {
              movesLeft: meta.preBonusMoves,
              maxCombo: Math.max(meta.preBonusMaxCombo, this.boardState.maxCombo),
              score: this.boardState.score,
            });
          }
        }
      }

      if (sid !== this.sessionId) return;
      audio.playWin();
      this._showVictoryModal(meta);
      return;
    }

    if (st.status === 'lost') {
      this.clearIdleHintTimers();
      this.setMascotMood('nervous');
      if (this.currentLevel.mode === 'puzzle') {
        this.showPuzzleFailModal();
      } else {
        this.showOutOfMovesModal();
      }
      return;
    }

    if (st.movesLeft <= 3) {
      this.setMascotMood('nervous');
      this.setSpeech(pickCatLine('lowMoves', this.lastCatLine));
    } else {
      this.setMascotMood('idle');
    }

    this.resetIdleHintTimers();
  }

  _showVictoryModal(meta) {
    const lv = this.currentLevel;
    const { stars, preBonusMoves, wasNewItem } = meta;

    if (lv.mode === 'puzzle') {
      const nextIdx = PUZZLE_LEVELS.findIndex((p) => p.id === lv.id) + 1;
      const nextPz = PUZZLE_LEVELS[nextIdx];
      this.openModal(`
        ${renderCatSvg({ who: 'asu', mood: 'celebrate', size: 84 })}
        <h2 class="modal-title">解开啦！好聪明！</h2>
        <p class="modal-sub">「${lv.name}」一击即中，阿酥给你鼓掌～</p>
        <div class="modal-actions">
          ${nextPz ? `<button class="btn-primary" id="m-next-pz">挑战下一道谜题 →</button>` : ''}
          <button class="btn-secondary" id="m-back-hub">返回精选玩法</button>
        </div>
      `);
      const nextBtn = this.dom.modalCard.querySelector('#m-next-pz');
      if (nextBtn) nextBtn.addEventListener('click', () => this.startLevel(nextPz));
      this.dom.modalCard.querySelector('#m-back-hub').addEventListener('click', () => {
        this.closeModal();
        this.openHub('modes', { onReturn: () => this._showVictoryModal(meta) });
      });
      return;
    }

    if (lv.mode === 'daily') {
      this.openModal(`
        ${renderCatSvg({ who: 'asu', mood: 'celebrate', size: 84 })}
        <div class="stars-row">${[1, 2, 3].map((i) => `<span class="star-item ${i <= stars ? 'lit' : ''}">★</span>`).join('')}</div>
        <h2 class="modal-title">今日份甜蜜打卡完成！</h2>
        <p class="modal-sub">${lv.catWin}<br/>正式通关余 ${preBonusMoves} 步 · 得分 ${this.boardState.score} · 最高 ${this.boardState.maxCombo} 连消</p>
        <div class="modal-actions">
          <button class="btn-primary" id="m-daily-again">再玩一盘刷高分</button>
          <button class="btn-secondary" id="m-daily-home">回到主线关卡</button>
        </div>
      `);
      this.dom.modalCard.querySelector('#m-daily-again').addEventListener('click', () => this.startLevel(lv, { fresh: true }));
      this.dom.modalCard.querySelector('#m-daily-home').addEventListener('click', () => {
        this.startLevel(getLevelById(this.store.data.highestUnlocked));
      });
      return;
    }

    const isFinale = lv.id === 20;
    const isChapterEnd = lv.id % 5 === 0 && !isFinale;
    const nextLv = !isFinale ? getLevelById(lv.id + 1) : null;

    this.openModal(`
      ${renderCatSvg({ who: 'asu', mood: 'celebrate', size: 84 })}
      <div class="stars-row">
        ${[1, 2, 3].map((i) => `<span class="star-item ${i <= stars ? 'lit' : ''}" style="animation-delay:${i * 0.12}s">★</span>`).join('')}
      </div>
      <h2 class="modal-title">第 ${lv.id} 关 · 过关啦！</h2>
      <p class="modal-sub">${lv.catWin}</p>
      ${
        lv.rewardItem
          ? `<div class="reward-banner">🎁 ${wasNewItem ? '新收藏进双人小屋' : '小屋已收藏'}：<strong>${lv.rewardItem.name}</strong></div>`
          : ''
      }
      <div class="modal-actions">
        ${
          isFinale
            ? `<button class="btn-primary" id="m-open-finale">💛 打开最后一块心形饼干</button>`
            : `<button class="btn-primary" id="m-next-lv">继续第 ${nextLv.id} 关 · ${nextLv.name} →</button>`
        }
        ${isChapterEnd ? `<button class="btn-secondary" id="m-visit-cottage">🏠 看看刚布置好的双人小屋</button>` : ''}
        <button class="btn-ghost" id="m-replay-lv">重玩本关冲三星</button>
      </div>
    `);

    const finBtn = this.dom.modalCard.querySelector('#m-open-finale');
    if (finBtn) {
      finBtn.addEventListener('click', () => {
        this.closeModal();
        this.openFinale();
      });
    }
    const nextBtn = this.dom.modalCard.querySelector('#m-next-lv');
    if (nextBtn) nextBtn.addEventListener('click', () => this.startLevel(nextLv));
    const cotBtn = this.dom.modalCard.querySelector('#m-visit-cottage');
    if (cotBtn) {
      cotBtn.addEventListener('click', () => {
        this.closeModal();
        this.openHub('cottage', { onReturn: () => this._showVictoryModal(meta) });
      });
    }
    this.dom.modalCard.querySelector('#m-replay-lv').addEventListener('click', () => this.startLevel(lv, { fresh: true }));
  }

  showWelcomeModal() {
    this.openModal(`
      <img class="welcome-cover-img" src="./share-cover.jpg" alt="两只小猫分心形饼干" onerror="this.style.display='none'" />
      <h2 class="modal-title">大块给你</h2>
      <p class="modal-sub">
        <strong>小猫的晚安点心铺</strong><br/>
        两只小猫在傍晚开了一间暖暖的点心铺。<br/>
        20 关小甜点、一点点巧思，还有藏在最后的小惊喜，都留给你。
      </p>
      <div class="modal-actions">
        <button class="btn-primary" id="m-start-first">开始烤第一盘饼干 🍪</button>
      </div>
    `);
    this.dom.modalCard.querySelector('#m-start-first').addEventListener('click', () => {
      audio.unlock();
      audio.playWin();
      this.closeModal();
    });
  }

  showOutOfMovesModal() {
    const lv = this.currentLevel;
    const isCampaign = !lv.mode || lv.mode === 'campaign';
    const misses = isCampaign ? (this.store.data.failStreaks[lv.id] || 0) : 0;
    const canShareInAssist = !isCampaign || lv.id >= 7;

    this.openModal(`
      ${renderCatSvg({ who: 'asu', mood: 'happy', size: 80 })}
      <h2 class="modal-title">差一点点就好啦～</h2>
      <p class="modal-sub">再尝一口，烤盘里还有热乎乎的机会呢！没有体力限制，随时继续～</p>
      <div class="modal-actions">
        <button class="btn-primary" id="m-plus3">💛 再给我 3 步（免费继续）</button>
        ${
          misses >= 2
            ? `<button class="btn-secondary" id="m-cat-assist">${
                canShareInAssist
                  ? '🐾 小猫陪我过（+5步 + 1次分你一半）'
                  : '🐾 小猫陪我过（+5步 + 1次小木勺）'
              }</button>`
            : ''
        }
        <button class="btn-secondary" id="m-retry">🍪 重新烤一盘</button>
        ${
          isCampaign && misses >= 3 && lv.id < 20
            ? `<button class="btn-ghost" id="m-skip">先逛逛下一关，回头再来收尾 →</button>`
            : ''
        }
      </div>
    `);

    this.dom.modalCard.querySelector('#m-plus3').addEventListener('click', () => {
      audio.unlock();
      this.boardState = grantExtraMoves(this.boardState, 3, 0);
      this._syncDisplayFromBoard();
      this.boardView.setState(this.boardState);
      this.renderHud();
      this.renderTools();
      this.closeModal();
      this.setSpeech('阿酥又偷偷多塞了 3 步给你，加油呀！', { force: true });
      this._persistSession();
      this.resetIdleHintTimers();
    });

    const assistBtn = this.dom.modalCard.querySelector('#m-cat-assist');
    if (assistBtn) {
      assistBtn.addEventListener('click', () => {
        audio.unlock();
        this.boardState = grantExtraMoves(this.boardState, 5, canShareInAssist ? 1 : 0);
        if (!canShareInAssist) {
          this.boardState.tools.spoon = (this.boardState.tools.spoon || 0) + 1;
        }
        this._syncDisplayFromBoard();
        this.boardView.setState(this.boardState);
        this.renderHud();
        this.renderTools();
        this.closeModal();
        this.setSpeech(
          canShareInAssist
            ? '小猫陪你一起过！+5 步还有额外一次「分你一半」～'
            : '小猫陪你一起过！+5 步还有一把额外「小木勺」～',
          { force: true }
        );
        this._persistSession();
        this.resetIdleHintTimers();
      });
    }

    this.dom.modalCard.querySelector('#m-retry').addEventListener('click', () => this.startLevel(lv, { fresh: true }));

    const skipBtn = this.dom.modalCard.querySelector('#m-skip');
    if (skipBtn) {
      skipBtn.addEventListener('click', () => {
        this.store.skipLevel(lv.id);
        this.startLevel(getLevelById(lv.id + 1));
      });
    }
  }

  showPuzzleFailModal() {
    const lv = this.currentLevel;
    this.openModal(`
      ${renderCatSvg({ who: 'asu', mood: 'thinking', size: 80 })}
      <h2 class="modal-title">差一点点思路！</h2>
      <p class="modal-sub">这道残局藏着一个小巧思，再试一次或者看看阿酥的提示吧～</p>
      <div class="reward-banner">💡 思路：${lv.hintText}</div>
      <div class="modal-actions">
        <button class="btn-primary" id="m-pz-retry">↺ 立刻重来这一步</button>
        <button class="btn-secondary" id="m-pz-back">返回谜题盒</button>
      </div>
    `);
    this.dom.modalCard.querySelector('#m-pz-retry').addEventListener('click', () => this.startLevel(lv, { fresh: true }));
    this.dom.modalCard.querySelector('#m-pz-back').addEventListener('click', () => {
      this.closeModal();
      this.openHub('modes', { onReturn: () => this.showPuzzleFailModal() });
    });
  }

  openFinale() {
    this.store.data.finaleSeen = true;
    this.store.persist();
    this.dom.finaleBackdrop.hidden = false;
    this._syncCanvasPause();
    this.cleanupFinale = mountFinaleOverlay(this.dom.finaleBackdrop, {
      onClose: () => {
        this.dom.finaleBackdrop.hidden = true;
        if (this.cleanupFinale) {
          this.cleanupFinale();
          this.cleanupFinale = null;
        }
        this._syncCanvasPause();
        this.openHub('cottage', {
          onReturn: () => this.startLevel(getLevelById(this.store.data.highestUnlocked), { fresh: true }),
        });
      },
    });
  }

  openModal(html) {
    this.dom.modalCard.innerHTML = html;
    this.dom.modalBackdrop.hidden = false;
    this._syncCanvasPause();
  }

  closeModal() {
    this.dom.modalBackdrop.hidden = true;
    this._syncCanvasPause();
  }

  openHub(tab = 'map', { onReturn = null } = {}) {
    this.hubTab = tab;
    this.hubReturnCallback = onReturn;
    this.dom.hubBackdrop.hidden = false;
    this._syncCanvasPause();
    this.renderHubContent();
  }

  closeHub({ allowReturn = false } = {}) {
    const ret = this.hubReturnCallback;
    this.hubReturnCallback = null;
    this.dom.hubBackdrop.hidden = true;
    this._syncCanvasPause();
    if (allowReturn && typeof ret === 'function') {
      ret();
    } else if (allowReturn && this.boardState && this.boardState.status !== 'playing') {
      // 兜底：若底层棋盘已结束，关闭抽屉时自动回到最新可玩主线关，绝不停留在无法交互的棋盘上
      this.startLevel(getLevelById(this.store.data.highestUnlocked), { fresh: true });
    }
  }

  renderHubContent() {
    document.querySelectorAll('.hub-tab').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === this.hubTab);
    });

    const body = this.dom.hubBody;

    if (this.hubTab === 'map') {
      const highest = this.store.data.highestUnlocked;
      const totalStars = Object.values(this.store.data.stars).reduce((a, b) => a + b, 0);

      body.innerHTML = `
        <div class="cottage-progress-pill" style="text-align:center">
          ⭐ 已收集 ${totalStars} / 60 颗星星 · 小屋 ${this.store.data.unlockedItems.length} / 20 件
        </div>
        ${CHAPTERS.map((ch) => {
          const levels = CAMPAIGN_LEVELS.filter((l) => l.chapter === ch.id);
          return `
            <div class="chapter-card">
              <div class="chapter-head">
                <span class="chapter-name">第 ${ch.id} 章 · ${ch.name}</span>
                <span class="chapter-reward">🎁 ${ch.reward}</span>
              </div>
              <p class="chapter-intro">${ch.intro}</p>
              <div class="level-grid">
                ${levels
                  .map((l) => {
                    const unlocked = l.id <= highest;
                    const st = this.store.data.stars[l.id] || 0;
                    const isCurrent = this.currentLevel?.id === l.id;
                    const starStr = unlocked ? '★'.repeat(st) + '☆'.repeat(3 - st) : '🔒';
                    return `
                      <button class="level-tile ${isCurrent ? 'current' : ''} ${unlocked ? '' : 'locked'}"
                              data-lv="${l.id}" ${unlocked ? '' : 'disabled'}>
                        <span class="level-tile-num">${l.id}</span>
                        <span class="level-tile-stars">${starStr}</span>
                      </button>
                    `;
                  })
                  .join('')}
              </div>
            </div>
          `;
        }).join('')}
      `;

      body.querySelectorAll('[data-lv]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = Number(btn.dataset.lv);
          this.startLevel(getLevelById(id), { fresh: true });
        });
      });
      return;
    }

    if (this.hubTab === 'cottage') {
      body.innerHTML = renderCottageHtml(this.store.data.unlockedItems, this.store.data.finaleSeen);
      const replay = body.querySelector('[data-action="replay-finale"]');
      if (replay) {
        replay.addEventListener('click', () => {
          this.closeHub({ allowReturn: false });
          this.openFinale();
        });
      }
      return;
    }

    if (this.hubTab === 'modes') {
      const today = getTodayKey();
      const best = this.store.data.dailyBest[today];
      body.innerHTML = `
        <div class="mode-card">
          <h3>🍰 每日甜点（${today}）</h3>
          <p>每天按日期生成一盘专属特调，不限次数挑战，无断签焦虑。${
            best ? `<br/><strong>今日最佳：余 ${best.movesLeft} 步 · ${best.score} 分</strong>` : ''
          }</p>
          <button class="btn-primary" id="play-daily">开始今日限定甜点</button>
        </div>

        <div class="mode-card">
          <h3>🌙 慢慢消（无限放松模式）</h3>
          <p>没有步数限制的 4 色解压烤盘，适合睡前慢慢消、听听轻木琴声。已畅玩 ${this.store.data.zenStats.totalCleared} 步。</p>
          <button class="btn-secondary" id="play-zen">进入慢慢消</button>
        </div>

        <div class="mode-card">
          <h3>🧩 小猫的谜题盒（${this.store.data.puzzlesSolved.length} / ${PUZZLE_LEVELS.length}）</h3>
          <p>6 道 1 步神仙残局，专门体验「分你一半」「同桌餐垫」与特种组合的烧脑爽感！</p>
          <div class="puzzle-list">
            ${PUZZLE_LEVELS.map((p) => {
              const solved = this.store.data.puzzlesSolved.includes(p.id);
              return `
                <button class="puzzle-row" data-pz="${p.id}">
                  <div>
                    <div class="puzzle-row-title">${p.name}</div>
                    <div class="puzzle-row-sub">${p.subtitle}</div>
                  </div>
                  <span class="puzzle-badge ${solved ? 'solved' : ''}">${solved ? '✓ 已解' : '挑战'}</span>
                </button>
              `;
            }).join('')}
          </div>
        </div>
      `;

      body.querySelector('#play-daily').addEventListener('click', () => {
        this.startLevel(createDailyLevel(today), { fresh: true });
      });
      body.querySelector('#play-zen').addEventListener('click', () => {
        const ch = Math.min(4, Math.ceil(this.store.data.highestUnlocked / 5));
        this.startLevel(createZenLevel(ch), { fresh: true });
      });
      body.querySelectorAll('[data-pz]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const pz = PUZZLE_LEVELS.find((x) => x.id === btn.dataset.pz);
          if (pz) this.startLevel(pz, { fresh: true });
        });
      });
      return;
    }

    const s = this.store.data.settings;
    const code = this.store.exportProgressCode();
    body.innerHTML = `
      <div class="setting-row">
        <div>
          <strong>🔔 暖萌音效</strong>
          <small>C大调五声音阶卡林巴与饼干脆响</small>
        </div>
        <button class="toggle-btn ${s.sfx ? 'on' : ''}" id="set-sfx">${s.sfx ? '已开启' : '已关闭'}</button>
      </div>

      <div class="setting-row">
        <div>
          <strong>🎵 晚安八音盒旋律</strong>
          <small>轻柔循环背景音（默认关闭，随时可开）</small>
        </div>
        <button class="toggle-btn ${s.bgm ? 'on' : ''}" id="set-bgm">${s.bgm ? '已开启' : '已关闭'}</button>
      </div>

      <div class="setting-row">
        <div>
          <strong>🌿 减少动态效果</strong>
          <small>减弱粒子与震动，老手机更省电流畅</small>
        </div>
        <button class="toggle-btn ${s.reducedMotion ? 'on' : ''}" id="set-motion">${s.reducedMotion ? '已开启' : '已关闭'}</button>
      </div>

      <div class="code-box">
        <strong>🔑 进度恢复码（换手机或清理微信缓存备用）</strong>
        <input class="code-input" id="progress-code-input" value="${code}" aria-label="进度恢复码" />
        <div class="code-btn-row">
          <button class="btn-secondary" id="btn-copy-code">复制进度码</button>
          <button class="btn-secondary" id="btn-import-code">导入恢复</button>
        </div>
      </div>

      <div class="code-box" style="text-align:center">
        <small style="color:#A8755D">
          《大块给你 · 小猫的晚安点心铺》<br/>
          纯本地运行 · 零外部依赖 · 无广告无体力锁${this.store.memoryFallback ? '<br/>⚠️ 当前浏览器限制了本地存储，进度仅本次有效' : ''}
        </small>
      </div>
    `;

    body.querySelector('#set-sfx').addEventListener('click', () => {
      audio.unlock();
      this.store.data.settings.sfx = !this.store.data.settings.sfx;
      this.store.persist();
      this._applySettings();
      this.renderHubContent();
    });
    body.querySelector('#set-bgm').addEventListener('click', () => {
      audio.unlock();
      this.store.data.settings.bgm = !this.store.data.settings.bgm;
      this.store.persist();
      this._applySettings();
      this.renderHubContent();
    });
    body.querySelector('#set-motion').addEventListener('click', () => {
      this.store.data.settings.reducedMotion = !this.store.data.settings.reducedMotion;
      this.store.persist();
      this._applySettings();
      this.renderHubContent();
    });
    body.querySelector('#btn-copy-code').addEventListener('click', async () => {
      const inp = body.querySelector('#progress-code-input');
      try {
        await navigator.clipboard.writeText(inp.value);
        this.showToast('进度恢复码已复制！');
      } catch {
        inp.select();
        document.execCommand?.('copy');
        this.showToast('已选中恢复码，长按复制即可～');
      }
    });
    body.querySelector('#btn-import-code').addEventListener('click', () => {
      const inp = body.querySelector('#progress-code-input');
      const ok = this.store.importProgressCode(inp.value, CAMPAIGN_LEVELS);
      if (ok) {
        this.showToast('进度恢复成功！已解锁至第 ' + this.store.data.highestUnlocked + ' 关');
        this.renderHubContent();
      } else {
        this.showToast('恢复码格式不太对，请检查后重试～');
      }
    });
  }

  _persistSession() {
    if (!this.boardState || !this.currentLevel) return;
    if (this.boardState.status !== 'playing') return;
    this.store.saveActiveSession({
      mode: this.currentLevel.mode || 'campaign',
      levelId: this.currentLevel.id,
      dateKey: this.currentLevel.dateKey || null,
      chapter: this.currentLevel.chapter || 1,
      boardState: this.boardState,
    });
  }

  resetIdleHintTimers() {
    this.clearIdleHintTimers();
    if (!this.boardState || this.boardState.status !== 'playing') return;
    if (this.currentLevel?.mode === 'puzzle') return;

    const t1 = window.setTimeout(() => {
      if (this.boardView.busy || this.toolMode || this.boardState.status !== 'playing') return;
      const hint = findBestHint(this.boardState);
      if (hint) this.boardView.setHint(hint, 1);
    }, 6000);

    const t2 = window.setTimeout(() => {
      if (this.boardView.busy || this.toolMode || this.boardState.status !== 'playing') return;
      const hint = findBestHint(this.boardState);
      if (hint) this.boardView.setHint(hint, 2);
    }, 11000);

    const t3 = window.setTimeout(() => {
      if (this.boardView.busy || this.toolMode || this.boardState.status !== 'playing') return;
      const hint = findBestHint(this.boardState);
      if (hint) {
        this.boardView.setHint(hint, 3);
        this.setSpeech(pickCatLine('hint', this.lastCatLine));
      }
    }, 18000);

    this.idleTimers.push(t1, t2, t3);
  }

  clearIdleHintTimers() {
    for (const id of this.idleTimers) window.clearTimeout(id);
    this.idleTimers = [];
    if (this.boardView) this.boardView.clearHint();
  }

  showToast(msg) {
    const el = this.dom.toast;
    el.textContent = msg;
    el.classList.add('show');
    window.clearTimeout(this._toastTimer);
    this._toastTimer = window.setTimeout(() => el.classList.remove('show'), 2200);
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.__cozyApp = new CozyMatchApp();
});
