/**
 * Canvas 2D 棋盘视图与动画时间线播放器：
 * - 严格分离逻辑棋盘与渲染表现，支持 playToken 中断保护（绝不跨关覆盖）
 * - 精准手势区分（防斜滑误触发原地引爆、道具在 pointerup 确认、pointercancel 安全取消）
 * - 双特殊组合大范围预览窗口（15% 显示覆盖预览，松手或 >58% 触发，拉回取消）
 * - 餐垫双层渲染（底色在奶油下，虚线边框与角标在奶油之上，终章双层奶油绝不遮挡）
 * - 弹窗打开自动暂停底层循环、特殊预览结果缓存省电
 */
import { PIECE_TYPES, PLACEMAT_STYLES, SPECIAL, cellKey } from '../engine/constants.js';
import { cloneState, isAdjacent, isMovableCell } from '../engine/board.js';
import { previewSpecialEffect } from '../engine/specials.js';
import { ParticleSystem, placematColor, comboCalloutText, isMegaFx } from './particles.js';
import { audio } from '../audio/synth.js';

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function easeOutBack(t) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

export class BoardView {
  constructor(canvas, atlas, callbacks) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.atlas = atlas;
    this.cb = callbacks;
    this.particles = new ParticleSystem();

    this.state = null;
    this.stateVersion = 0;
    this.logicalSize = 360;
    this.dpr = 1;
    this.pad = 10;
    this.cellSize = 48;
    this.offsetX = 10;
    this.offsetY = 10;

    // 交互与会话状态
    this.busy = false;
    this.paused = false;
    this.playToken = 0;
    this.selected = null;       // { r, c }
    this.pressed = null;        // { r, c, pointerId, startX, startY, maxDist, swiped, isToolPress }
    this.hoverCell = null;      // 按住拖向的相邻格（用于特种组合范围预览）
    this.toolMode = null;       // null | 'spoon' | 'share_pick_src' | 'share_pick_dst'
    this.shareSource = null;
    this.shareHighlights = [];
    this.tutorialHighlight = null; // [{ r, c }, { r, c }]（from → to 单向示意）
    this.hintMove = null;       // { from, to }
    this.hintStage = 0;

    // 预览缓存（避免静止时每帧重复扫描全盘）
    this._previewCacheKey = '';
    this._previewCacheVal = null;

    // 动画覆盖层
    this.swapAnim = null;
    this.popAnim = null;
    this.fallAnim = null;
    this.shuffleAnim = null;
    this.spoonAnim = null;
    this.shakeTime = 0;
    this.shakeAmp = 0;
    this.reducedMotion = false;
    this.skipBonusRequested = false;

    this.rafId = null;
    this.lastTime = 0;
    this.now = 0;

    this._bindInput();
    this._startLoop();
  }

  setReducedMotion(val) {
    this.reducedMotion = Boolean(val);
    this.particles.setReducedMotion(val);
  }

  setPaused(val) {
    this.paused = Boolean(val);
    if (!this.paused) {
      this.lastTime = 0;
      this.draw();
    }
  }

  cancelAnimations() {
    this.playToken += 1;
    this.busy = false;
    this.swapAnim = null;
    this.popAnim = null;
    this.fallAnim = null;
    this.shuffleAnim = null;
    this.spoonAnim = null;
    this.pressed = null;
    this.hoverCell = null;
  }

  setState(boardState) {
    this.cancelAnimations();
    this.state = cloneState(boardState);
    this.stateVersion += 1;
    this._previewCacheKey = '';
    this._previewCacheVal = null;
    this.selected = null;
    this.tutorialHighlight = null;
    this.clearHint();
    this.particles.clear();
    this.resize();
    this.draw();
  }

  setToolOverlay(mode, highlights = [], shareSource = null) {
    this.toolMode = mode;
    this.shareHighlights = highlights;
    this.shareSource = shareSource;
    this.pressed = null;
    if (mode) {
      this.selected = null;
      this.hoverCell = null;
    }
  }

  setTutorialHighlight(pair) {
    this.tutorialHighlight = pair ? [{ ...pair[0] }, { ...pair[1] }] : null;
  }

  setHint(hintMove, stage = 1) {
    this.hintMove = hintMove;
    this.hintStage = hintMove ? stage : 0;
  }

  clearHint() {
    this.hintMove = null;
    this.hintStage = 0;
  }

  resize() {
    if (!this.state) return;
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const rect = parent.getBoundingClientRect();
    const availW = Math.max(240, rect.width);
    const availH = Math.max(240, rect.height);
    const size = Math.floor(Math.min(availW, availH, 460));

    this.logicalSize = size;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.style.width = `${size}px`;
    this.canvas.style.height = `${size}px`;
    this.canvas.width = Math.round(size * this.dpr);
    this.canvas.height = Math.round(size * this.dpr);

    this.pad = Math.max(8, Math.floor(size * 0.026));
    const inner = size - this.pad * 2;
    const gridMax = Math.max(this.state.rows, this.state.cols);
    this.cellSize = inner / gridMax;
    this.offsetX = (size - this.cellSize * this.state.cols) / 2;
    this.offsetY = (size - this.cellSize * this.state.rows) / 2;
  }

  cellCenter(r, c) {
    return {
      x: this.offsetX + (c + 0.5) * this.cellSize,
      y: this.offsetY + (r + 0.5) * this.cellSize,
    };
  }

  pointToCell(clientX, clientY) {
    if (!this.state) return null;
    const rect = this.canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    const c = Math.floor((x - this.offsetX) / this.cellSize);
    const r = Math.floor((y - this.offsetY) / this.cellSize);
    if (r < 0 || r >= this.state.rows || c < 0 || c >= this.state.cols) return null;
    if (!this.state.grid[r][c].active) return null;
    return { r, c };
  }

  _isSpecialCell(pos) {
    if (!pos || !this.state) return false;
    const cell = this.state.grid[pos.r]?.[pos.c];
    return Boolean(cell && cell.active && cell.shell === 0 && cell.piece && cell.piece.special);
  }

  _bindInput() {
    const el = this.canvas;
    const cancelPress = () => {
      this.pressed = null;
      this.hoverCell = null;
    };

    el.addEventListener('pointerdown', (e) => {
      if (!e.isPrimary) return;
      e.preventDefault();
      audio.unlock();

      if (this.busy) {
        this.skipBonusRequested = true;
        return;
      }
      this.cb.onUserInteract?.();
      this.clearHint();

      const cell = this.pointToCell(e.clientX, e.clientY);
      if (!cell) {
        this.selected = null;
        return;
      }

      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        // 兼容不支持 pointer capture 的 WebView
      }

      // 道具模式改在 pointerup 确认，避免 pointercancel 或误滑消耗次数
      if (this.toolMode) {
        this.pressed = {
          r: cell.r,
          c: cell.c,
          pointerId: e.pointerId,
          startX: e.clientX,
          startY: e.clientY,
          maxDist: 0,
          swiped: false,
          isToolPress: true,
        };
        return;
      }

      if (!isMovableCell(this.state, cell.r, cell.c)) {
        audio.playInvalid();
        this.selected = null;
        return;
      }

      this.pressed = {
        r: cell.r,
        c: cell.c,
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        maxDist: 0,
        swiped: false,
        isToolPress: false,
      };
      audio.playSelect();
    });

    el.addEventListener('pointermove', (e) => {
      if (!this.pressed || e.pointerId !== this.pressed.pointerId || this.pressed.swiped || this.busy) return;
      e.preventDefault();
      const dx = e.clientX - this.pressed.startX;
      const dy = e.clientY - this.pressed.startY;
      const dist = Math.hypot(dx, dy);
      if (dist > this.pressed.maxDist) this.pressed.maxDist = dist;

      if (this.pressed.isToolPress) return;

      const previewThresh = Math.max(7, this.cellSize * 0.15);
      const normalTriggerThresh = Math.max(12, this.cellSize * 0.24);
      const comboTriggerThresh = Math.max(24, this.cellSize * 0.58);

      if (dist >= previewThresh) {
        const absX = Math.abs(dx);
        const absY = Math.abs(dy);
        if (Math.max(absX, absY) >= Math.min(absX, absY) * 1.3) {
          const dr = absY > absX ? Math.sign(dy) : 0;
          const dc = absX >= absY ? Math.sign(dx) : 0;
          const nr = this.pressed.r + dr;
          const nc = this.pressed.c + dc;
          if (isMovableCell(this.state, nr, nc)) {
            const from = { r: this.pressed.r, c: this.pressed.c };
            const to = { r: nr, c: nc };
            const isSpecialCombo = this._isSpecialCell(from) && this._isSpecialCell(to);
            this.hoverCell = to;

            // 双特殊组合留出宽裕预览区间（15% ~ 58% 格宽可从容查看范围，松手或拉过 58% 触发，拉回原格取消）
            const thresh = isSpecialCombo ? comboTriggerThresh : normalTriggerThresh;
            if (dist >= thresh) {
              this.pressed.swiped = true;
              this.selected = null;
              this.hoverCell = null;
              this.pressed = null;
              this.cb.onSwap?.(from, to);
            }
          } else {
            this.hoverCell = null;
          }
        } else {
          this.hoverCell = null;
        }
      } else {
        this.hoverCell = null;
      }
    });

    el.addEventListener('pointerup', (e) => {
      if (!this.pressed || e.pointerId !== this.pressed.pointerId) return;
      const press = this.pressed;
      const hover = this.hoverCell;
      this.pressed = null;
      this.hoverCell = null;
      if (press.swiped || this.busy) return;

      // 道具确认（未大幅滑离且松手仍在同一格）
      if (press.isToolPress) {
        const upCell = this.pointToCell(e.clientX, e.clientY);
        if (press.maxDist <= 14 && upCell && upCell.r === press.r && upCell.c === press.c) {
          this.cb.onToolTap?.(upCell);
        }
        return;
      }

      const from = { r: press.r, c: press.c };

      // 双特殊组合预览状态下松手 → 直接按预览方向确认组合！
      if (hover && this._isSpecialCell(from) && this._isSpecialCell(hover)) {
        this.selected = null;
        this.cb.onSwap?.(from, hover);
        return;
      }

      // 若手指已明显滑动（> 9px）却未达成有效交换，绝不退回为点击或原地引爆特种
      if (press.maxDist > 9) {
        this.selected = null;
        return;
      }

      const tapCell = from;
      if (!this.selected) {
        this.selected = tapCell;
        return;
      }

      if (this.selected.r === tapCell.r && this.selected.c === tapCell.c) {
        const piece = this.state.grid[tapCell.r][tapCell.c].piece;
        this.selected = null;
        if (piece && piece.special) {
          this.cb.onActivateSpecial?.(tapCell);
        }
        return;
      }

      if (isAdjacent(this.selected, tapCell)) {
        const sel = this.selected;
        this.selected = null;
        this.cb.onSwap?.(sel, tapCell);
      } else {
        this.selected = tapCell;
      }
    });

    el.addEventListener('pointercancel', cancelPress);
    el.addEventListener('lostpointercapture', cancelPress);
    el.addEventListener(
      'touchmove',
      (e) => {
        if (this.pressed || this.busy) e.preventDefault();
      },
      { passive: false }
    );
  }

  _sleep(ms) {
    return new Promise((resolve) => window.setTimeout(resolve, ms));
  }

  _runTimed(durationMs, token, onFrame) {
    if (durationMs <= 0) {
      if (token === this.playToken) onFrame(1);
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      const start = performance.now();
      const step = (now) => {
        if (token !== this.playToken) {
          resolve();
          return;
        }
        const t = Math.min(1, (now - start) / durationMs);
        onFrame(t);
        if (t < 1) {
          requestAnimationFrame(step);
        } else {
          resolve();
        }
      };
      requestAnimationFrame(step);
    });
  }

  /**
   * 播放一整套逻辑事件流。若中途因切关触发 cancelAnimations()，立即干净退出且绝不覆写新关卡棋盘。
   */
  async playEvents(events, finalState, { skippable = false } = {}) {
    const token = ++this.playToken;
    this.busy = true;
    this.selected = null;
    this.hoverCell = null;
    this.skipBonusRequested = false;

    const speedBase = this.reducedMotion ? 0.72 : 1.0;

    try {
      for (const ev of events) {
        if (token !== this.playToken) return false;
        if (skippable && this.skipBonusRequested) break;

        if (ev.type === 'swap') {
          if (ev.valid) {
            audio.playSwap();
            const dur = 125 * speedBase;
            await this._runTimed(dur, token, (t) => {
              this.swapAnim = { from: ev.from, to: ev.to, t, valid: true, combo: Boolean(ev.comboKind) };
            });
            if (token !== this.playToken) return false;
            this.swapAnim = null;
            if (!ev.comboKind) {
              const pA = this.state.grid[ev.from.r][ev.from.c].piece;
              const pB = this.state.grid[ev.to.r][ev.to.c].piece;
              this.state.grid[ev.from.r][ev.from.c].piece = pB;
              this.state.grid[ev.to.r][ev.to.c].piece = pA;
            }
          } else {
            audio.playInvalid();
            const dur = 180 * speedBase;
            await this._runTimed(dur, token, (t) => {
              this.swapAnim = { from: ev.from, to: ev.to, t, valid: false };
            });
            if (token !== this.playToken) return false;
            this.swapAnim = null;
          }
        } else if (ev.type === 'share_half') {
          audio.playShareHalf();
          const a = this.cellCenter(ev.from.r, ev.from.c);
          const b = this.cellCenter(ev.to.r, ev.to.c);
          this.particles.spawnArc({
            kind: 'placemat',
            fromX: a.x,
            fromY: a.y,
            toX: b.x,
            toY: b.y,
            color: '#FFD778',
            duration: 0.34,
          });
          await this._sleep(320 * speedBase);
          if (token !== this.playToken) return false;
          const dstCell = this.state.grid[ev.to.r]?.[ev.to.c];
          if (dstCell?.piece) dstCell.piece.special = ev.special;
          this.particles.spawnRing(b.x, b.y, this.cellSize * 0.9, '#FFD778', 5);
          this.particles.spawnHearts(b.x, b.y, 6, '#F56676');
          this.cb.onMascotEvent?.('share');
          await this._sleep(140 * speedBase);
        } else if (ev.type === 'tool_spoon') {
          audio.playSelect();
          const pt = this.cellCenter(ev.r, ev.c);
          await this._runTimed(180 * speedBase, token, (t) => {
            this.spoonAnim = { x: pt.x, y: pt.y, t };
          });
          if (token !== this.playToken) return false;
          this.spoonAnim = null;
        } else if (ev.type === 'bonus_convert') {
          for (const item of ev.converted) {
            if (token !== this.playToken) return false;
            if (skippable && this.skipBonusRequested) break;
            const cell = this.state.grid[item.r]?.[item.c];
            if (cell?.piece) {
              cell.piece.special = item.special;
              const pt = this.cellCenter(item.r, item.c);
              this.particles.spawnRing(pt.x, pt.y, this.cellSize * 0.7, '#FFD778', 4);
              audio.playSpecialCreate();
              await this._sleep(95 * speedBase);
            }
          }
        } else if (ev.type === 'wave') {
          const ok = await this._playWaveEvent(ev, speedBase, token);
          if (!ok) return false;
        } else if (ev.type === 'milk_delivered') {
          audio.playMilkDelivered();
          const pt = this.cellCenter(ev.r, ev.c);
          this.particles.spawnHearts(pt.x, pt.y, 6, '#7FB6F0');
          this.particles.spawnFloatingText(pt.x, pt.y - 8, '送达啦！', '#376CB5', 0.95);
          if (this.state.grid[ev.r]?.[ev.c]) {
            this.state.grid[ev.r][ev.c].piece = null;
          }
          await this._sleep(160 * speedBase);
        } else if (ev.type === 'fall') {
          const ok = await this._playFallEvent(ev, speedBase, token);
          if (!ok) return false;
        } else if (ev.type === 'shuffle') {
          audio.playShuffle();
          this.cb.onMascotEvent?.('shuffle');
          const dur = 340 * speedBase;
          let applied = false;
          await this._runTimed(dur, token, (t) => {
            this.shuffleAnim = { t };
            if (t >= 0.5 && !applied) {
              applied = true;
              this._applyPiecesSnapshot(ev.afterPieces);
            }
          });
          if (token !== this.playToken) return false;
          this._applyPiecesSnapshot(ev.afterPieces);
          this.shuffleAnim = null;
        }
      }
      return token === this.playToken;
    } finally {
      if (token === this.playToken) {
        this.state = cloneState(finalState);
        this.stateVersion += 1;
        this._previewCacheKey = '';
        this.swapAnim = null;
        this.popAnim = null;
        this.fallAnim = null;
        this.shuffleAnim = null;
        this.spoonAnim = null;
        this.busy = false;
      }
    }
  }

  async _playWaveEvent(ev, speedBase, token) {
    if (token !== this.playToken) return false;
    const tempo =
      ev.comboStep >= 4 ? 0.72 : ev.comboStep === 3 ? 0.8 : ev.comboStep === 2 ? 0.9 : 1.0;

    let hasMega = false;
    let hasPlacemat = false;
    let hasSpecialFx = false;

    for (const f of ev.fx) {
      if (isMegaFx(f)) hasMega = true;
      if (f.type === 'line_blast') {
        hasSpecialFx = true;
        audio.playLineBlast();
        const pt = this.cellCenter(f.r, f.c);
        if (f.orientation === SPECIAL.LINE_H) {
          this.particles.spawnLineBeam(this.offsetX, pt.y, this.offsetX + this.cellSize * this.state.cols, pt.y, '#FFF2C2', this.cellSize * 0.45);
        } else {
          this.particles.spawnLineBeam(pt.x, this.offsetY, pt.x, this.offsetY + this.cellSize * this.state.rows, '#FFF2C2', this.cellSize * 0.45);
        }
      } else if (f.type === 'combo_cross') {
        hasSpecialFx = true;
        audio.playLineBlast();
        audio.playBombBlast();
        const pt = this.cellCenter(f.r, f.c);
        const thick = this.cellSize * (f.width === 3 ? 1.8 : 0.65);
        this.particles.spawnLineBeam(this.offsetX, pt.y, this.offsetX + this.cellSize * this.state.cols, pt.y, '#FFE59E', thick);
        this.particles.spawnLineBeam(pt.x, this.offsetY, pt.x, this.offsetY + this.cellSize * this.state.rows, '#FFE59E', thick);
      } else if (f.type === 'bomb_blast' || f.type === 'combo_bomb') {
        hasSpecialFx = true;
        audio.playBombBlast();
        const pt = this.cellCenter(f.r, f.c);
        this.particles.spawnRing(pt.x, pt.y, this.cellSize * (f.radius === 2 ? 2.7 : 1.7), '#FFB86B', 8);
      } else if (f.type === 'plane_flight') {
        hasSpecialFx = true;
        audio.playPlaneFlight();
        const a = this.cellCenter(f.from.r, f.from.c);
        for (const t of f.targets) {
          const b = this.cellCenter(t.r, t.c);
          this.particles.spawnArc({ kind: 'plane', fromX: a.x, fromY: a.y, toX: b.x, toY: b.y, color: '#F4BC39', duration: 0.32 * tempo });
        }
      } else if (f.type === 'rainbow_beam') {
        hasSpecialFx = true;
        audio.playRainbow();
        const a = this.cellCenter(f.from.r, f.from.c);
        const col = PIECE_TYPES[f.color]?.color || '#FFD778';
        for (const t of f.targets.slice(0, 12)) {
          const b = this.cellCenter(t.r, t.c);
          this.particles.spawnLineBeam(a.x, a.y, b.x, b.y, col, 7);
        }
      } else if (f.type === 'combo_supernova') {
        hasSpecialFx = true;
        audio.playRainbow();
        audio.playBombBlast();
        const pt = this.cellCenter(f.r, f.c);
        this.particles.spawnRing(pt.x, pt.y, this.logicalSize * 0.72, '#FFD778', 12);
      } else if (f.type === 'placemat_relay') {
        hasPlacemat = true;
        audio.playPlacematRelay();
        const a = this.cellCenter(f.from.r, f.from.c);
        const b = this.cellCenter(f.to.r, f.to.c);
        this.particles.spawnArc({
          kind: 'placemat',
          fromX: a.x,
          fromY: a.y,
          toX: b.x,
          toY: b.y,
          color: placematColor(f.pairId),
          duration: 0.3 * tempo,
        });
      }
    }

    if (!hasSpecialFx && ev.clearedCells.length > 0) {
      audio.playMatch(ev.comboStep);
    } else if (ev.clearedCells.length > 0) {
      audio.playMatch(Math.max(2, ev.comboStep));
    }

    if (ev.damagedShells.length > 0) {
      audio.playShellCrack(ev.damagedShells.some((s) => s.remaining === 0));
    }

    if (hasMega && !this.reducedMotion) {
      this.shakeTime = 0.14;
      this.shakeAmp = 2.8;
      await this._sleep(38);
      if (token !== this.playToken) return false;
    }

    const popKeys = new Set(ev.clearedCells.map((c) => cellKey(c.r, c.c)));
    await this._runTimed(135 * tempo * speedBase, token, (t) => {
      this.popAnim = { keys: popKeys, t };
    });
    if (token !== this.playToken) return false;
    this.popAnim = null;

    let sumX = 0;
    let sumY = 0;
    for (const c of ev.clearedCells) {
      const pt = this.cellCenter(c.r, c.c);
      sumX += pt.x;
      sumY += pt.y;
      this.particles.spawnCrumbs(pt.x, pt.y, c.color ?? 1, ev.clearedCells.length > 10 ? 3 : 6);
      if (this.state.grid[c.r]?.[c.c]) this.state.grid[c.r][c.c].piece = null;
    }

    for (const s of ev.damagedShells) {
      const pt = this.cellCenter(s.r, s.c);
      if (this.state.grid[s.r]?.[s.c]) this.state.grid[s.r][s.c].shell = s.remaining;
      this.particles.spawnShellShards(pt.x, pt.y, s.remaining === 0 ? 8 : 5);
    }

    for (const cr of ev.damagedCreams) {
      const pt = this.cellCenter(cr.r, cr.c);
      if (this.state.grid[cr.r]?.[cr.c]) this.state.grid[cr.r][cr.c].cream = cr.remaining;
      this.particles.spawnCrumbs(pt.x, pt.y, 1, 3);
    }

    for (const sp of ev.spawnedSpecials) {
      if (this.state.grid[sp.r]?.[sp.c]) {
        this.state.grid[sp.r][sp.c].piece = {
          id: sp.pieceId,
          kind: 'normal',
          color: sp.color,
          special: sp.special,
        };
      }
      const pt = this.cellCenter(sp.r, sp.c);
      this.particles.spawnRing(pt.x, pt.y, this.cellSize * 0.78, '#FFD778', 4);
      audio.playSpecialCreate();
    }

    if (ev.comboStep >= 2 && ev.clearedCells.length > 0) {
      const cx = sumX / ev.clearedCells.length;
      const cy = sumY / ev.clearedCells.length;
      const label = comboCalloutText(ev.comboStep);
      const col = ev.comboStep >= 4 ? '#E14E64' : '#8A4F38';
      this.particles.spawnFloatingText(cx, cy, label, col, ev.comboStep >= 4 ? 1.15 : 1.0);
      if (ev.comboStep >= 4) {
        this.particles.spawnHearts(cx, cy, 7, '#FFD778');
      }
    }

    this.cb.onWaveHud?.(ev.goalsSnapshot, ev.score, ev.comboStep);
    if (hasMega) this.cb.onMascotEvent?.('comboSpecial');
    else if (hasPlacemat) this.cb.onMascotEvent?.('placemat');
    else if (ev.comboStep >= 4) this.cb.onMascotEvent?.('combo4');
    else if (ev.comboStep === 3) this.cb.onMascotEvent?.('combo3');
    else if (ev.spawnedSpecials.length > 0) this.cb.onMascotEvent?.('special');
    else if (ev.comboStep === 2) this.cb.onMascotEvent?.('combo2');

    if (hasPlacemat) {
      await this._sleep(110 * tempo * speedBase);
    }
    return token === this.playToken;
  }

  _applyPiecesSnapshot(afterPieces) {
    if (!afterPieces || !this.state) return;
    for (let r = 0; r < this.state.rows; r++) {
      for (let c = 0; c < this.state.cols; c++) {
        if (this.state.grid[r][c].active) this.state.grid[r][c].piece = null;
      }
    }
    for (const item of afterPieces) {
      if (this.state.grid[item.r]?.[item.c]) {
        this.state.grid[item.r][item.c].piece = { ...item.piece };
      }
    }
  }

  async _playFallEvent(ev, speedBase, token) {
    if (token !== this.playToken) return false;
    const oldPos = new Map();
    for (let r = 0; r < this.state.rows; r++) {
      for (let c = 0; c < this.state.cols; c++) {
        const p = this.state.grid[r][c].piece;
        if (p) oldPos.set(p.id, { r, c });
      }
    }
    const spawnOrigin = new Map();
    for (const sp of ev.spawns || []) {
      spawnOrigin.set(sp.pieceId, { r: sp.fromRow, c: sp.to.c });
    }

    this._applyPiecesSnapshot(ev.afterPieces);

    const tracks = new Map();
    let maxDist = 1;
    for (let r = 0; r < this.state.rows; r++) {
      for (let c = 0; c < this.state.cols; c++) {
        const p = this.state.grid[r][c].piece;
        if (!p) continue;
        const prev = oldPos.get(p.id) || spawnOrigin.get(p.id);
        if (prev && (prev.r !== r || prev.c !== c)) {
          tracks.set(p.id, { fromR: prev.r, fromC: prev.c, toR: r, toC: c });
          maxDist = Math.max(maxDist, Math.abs(r - prev.r) + Math.abs(c - prev.c));
        }
      }
    }

    if (tracks.size === 0) return true;
    const dur = Math.min(230, 95 + maxDist * 28) * speedBase;
    await this._runTimed(dur, token, (t) => {
      this.fallAnim = { tracks, t };
    });
    if (token !== this.playToken) return false;
    this.fallAnim = null;
    return true;
  }

  _startLoop() {
    const tick = (ts) => {
      if (!this.paused) {
        const dt = this.lastTime ? Math.min(0.05, (ts - this.lastTime) / 1000) : 0.016;
        this.lastTime = ts;
        this.now = ts / 1000;
        if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - dt);
        this.particles.update(dt);
        this.draw();
      }
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  draw() {
    const ctx = this.ctx;
    const size = this.logicalSize;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);
    ctx.clearRect(0, 0, size, size);

    if (!this.state) {
      ctx.restore();
      return;
    }

    if (this.shakeTime > 0 && !this.reducedMotion) {
      const amp = this.shakeAmp * (this.shakeTime / 0.14);
      ctx.translate((Math.random() - 0.5) * amp * 2, (Math.random() - 0.5) * amp * 2);
    }

    this._drawTrayAndCells(ctx);
    this._drawPreviews(ctx);
    this._drawPiecesAndShells(ctx);
    this._drawToolSpotlights(ctx);
    this._drawHintOverlay(ctx);
    this.particles.draw(ctx);

    if (this.spoonAnim) {
      this._drawSpoonSwing(ctx, this.spoonAnim);
    }

    ctx.restore();
  }

  _drawTrayAndCells(ctx) {
    const { rows, cols, grid } = this.state;
    const cs = this.cellSize;

    ctx.save();
    ctx.fillStyle = '#E6C2A0';
    this._roundRect(ctx, 2, 4, this.logicalSize - 4, this.logicalSize - 4, 22);
    ctx.fill();
    ctx.fillStyle = '#EBC9AA';
    ctx.strokeStyle = '#C99E79';
    ctx.lineWidth = 2.5;
    this._roundRect(ctx, 2, 2, this.logicalSize - 4, this.logicalSize - 6, 22);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    let activePlacematId = 0;
    const focus = this.pressed || this.selected;
    if (focus) {
      activePlacematId = grid[focus.r]?.[focus.c]?.placemat || 0;
    }

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cell = grid[r][c];
        if (!cell.active) continue;
        const x = this.offsetX + c * cs;
        const y = this.offsetY + r * cs;
        const pad = 2.2;

        ctx.fillStyle = (r + c) % 2 === 0 ? '#FFF2DD' : '#FBE9CE';
        this._roundRect(ctx, x + pad, y + pad, cs - pad * 2, cs - pad * 2, Math.max(8, cs * 0.2));
        ctx.fill();

        // 1. 餐垫底层底色（在奶油下方）
        if (cell.placemat > 0) {
          const bg = this.atlas.get(`placemat_bg_${cell.placemat}`);
          if (bg) ctx.drawImage(bg, x + 1, y + 1, cs - 2, cs - 2);
        }

        // 2. 奶油层
        if (cell.cream > 0) {
          const crSprite = this.atlas.get(cell.cream >= 2 ? 'cream_2' : 'cream_1');
          if (crSprite) ctx.drawImage(crSprite, x + 1, y + 1, cs - 2, cs - 2);
        }

        // 3. 餐垫虚线边框、双角徽章与选中呼吸高亮（画在奶油之上，双层奶油绝不遮挡！）
        if (cell.placemat > 0) {
          const frame = this.atlas.get(`placemat_frame_${cell.placemat}`);
          if (frame) ctx.drawImage(frame, x + 1, y + 1, cs - 2, cs - 2);

          if (activePlacematId === cell.placemat) {
            const pulse = 0.55 + 0.45 * Math.sin(this.now * 7);
            ctx.save();
            ctx.strokeStyle = PLACEMAT_STYLES[cell.placemat]?.border || '#D45770';
            ctx.lineWidth = 3.2;
            ctx.globalAlpha = pulse;
            this._roundRect(ctx, x + 3, y + 3, cs - 6, cs - 6, Math.max(8, cs * 0.2));
            ctx.stroke();
            ctx.restore();
          }
        }

        // 4. 牛奶瓶底部托盘出口
        if (cell.exit) {
          const bob = Math.sin(this.now * 5) * 2;
          ctx.save();
          ctx.fillStyle = '#91D4B3';
          ctx.strokeStyle = '#4B9673';
          ctx.lineWidth = 2;
          this._roundRect(ctx, x + cs * 0.16, y + cs - 9, cs * 0.68, 7, 3.5);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#4B9673';
          ctx.beginPath();
          ctx.moveTo(x + cs * 0.5, y + cs + 3 + bob);
          ctx.lineTo(x + cs * 0.36, y + cs - 4 + bob);
          ctx.lineTo(x + cs * 0.64, y + cs - 4 + bob);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      }
    }
  }

  _getCachedPreview(origin, target) {
    const key = `${this.stateVersion}|${origin.r},${origin.c}|${target ? `${target.r},${target.c}` : 'single'}`;
    if (key !== this._previewCacheKey) {
      this._previewCacheKey = key;
      this._previewCacheVal = previewSpecialEffect(this.state, origin, target);
    }
    return this._previewCacheVal;
  }

  _drawPreviews(ctx) {
    if (this.busy || this.toolMode) return;
    const cs = this.cellSize;

    // 按住特殊棋子但尚未滑向邻格时，柔和提示相邻可组合的特殊棋子
    if (this.pressed && !this.hoverCell && !this.pressed.isToolPress) {
      const origin = { r: this.pressed.r, c: this.pressed.c };
      if (this._isSpecialCell(origin)) {
        const pulse = 0.5 + 0.5 * Math.sin(this.now * 8);
        for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
          const nb = { r: origin.r + dr, c: origin.c + dc };
          if (this._isSpecialCell(nb)) {
            const x = this.offsetX + nb.c * cs;
            const y = this.offsetY + nb.r * cs;
            ctx.save();
            ctx.strokeStyle = '#F56676';
            ctx.lineWidth = 3;
            ctx.globalAlpha = 0.55 + pulse * 0.4;
            this._roundRect(ctx, x + 3, y + 3, cs - 6, cs - 6, Math.max(8, cs * 0.2));
            ctx.stroke();
            ctx.restore();
          }
        }
      }
    }

    let preview = null;
    let origin = null;
    if (this.pressed && this.hoverCell && !this.pressed.isToolPress) {
      origin = { r: this.pressed.r, c: this.pressed.c };
      preview = this._getCachedPreview(origin, this.hoverCell);
    } else if (this.selected) {
      origin = this.selected;
      preview = this._getCachedPreview(origin, null);
    }

    if (!preview) return;

    const pulse = 0.34 + 0.16 * Math.sin(this.now * 7);
    ctx.save();
    for (const pt of preview.cells) {
      const x = this.offsetX + pt.c * cs;
      const y = this.offsetY + pt.r * cs;
      ctx.fillStyle = `rgba(255, 215, 120, ${pulse})`;
      this._roundRect(ctx, x + 3, y + 3, cs - 6, cs - 6, Math.max(8, cs * 0.2));
      ctx.fill();
      ctx.strokeStyle = '#E09A2B';
      ctx.lineWidth = 2.2;
      ctx.stroke();
    }

    if (origin && preview.planeTargets && preview.planeTargets.length > 0) {
      const a = this.cellCenter(origin.r, origin.c);
      ctx.strokeStyle = '#E07B3C';
      ctx.lineWidth = 2.6;
      ctx.setLineDash([6, 5]);
      for (const t of preview.planeTargets) {
        const b = this.cellCenter(t.r, t.c);
        const mx = (a.x + b.x) / 2;
        const my = Math.min(a.y, b.y) - 24;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.quadraticCurveTo(mx, my, b.x, b.y);
        ctx.stroke();

        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.arc(b.x, b.y, cs * 0.34, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([6, 5]);
      }
      ctx.setLineDash([]);
    }
    ctx.restore();
  }

  _drawPiecesAndShells(ctx) {
    const { rows, cols, grid } = this.state;
    const cs = this.cellSize;
    const centerBoardX = this.logicalSize / 2;
    const centerBoardY = this.logicalSize / 2;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cell = grid[r][c];
        if (!cell.active) continue;
        const piece = cell.piece;

        if (piece) {
          const sprite = this.atlas.getPieceSprite(piece);
          if (sprite) {
            let drawX = this.offsetX + (c + 0.5) * cs;
            let drawY = this.offsetY + (r + 0.5) * cs;
            let scaleX = 1;
            let scaleY = 1;
            let alpha = 1;
            let rot = 0;

            if (this.swapAnim) {
              const { from, to, t, valid, combo } = this.swapAnim;
              const isFrom = r === from.r && c === from.c;
              const isTo = r === to.r && c === to.c;
              if (isFrom || isTo) {
                const prog = valid ? easeOutCubic(t) : Math.sin(t * Math.PI) * 0.45;
                const pA = this.cellCenter(from.r, from.c);
                const pB = this.cellCenter(to.r, to.c);
                if (isFrom) {
                  drawX = pA.x + (pB.x - pA.x) * prog;
                  drawY = pA.y + (pB.y - pA.y) * prog - Math.sin(prog * Math.PI) * 6;
                } else if (!combo) {
                  drawX = pB.x + (pA.x - pB.x) * prog;
                  drawY = pB.y + (pA.y - pB.y) * prog + Math.sin(prog * Math.PI) * 6;
                }
              }
            }

            if (this.fallAnim && this.fallAnim.tracks.has(piece.id)) {
              const tr = this.fallAnim.tracks.get(piece.id);
              const t = this.fallAnim.t;
              const fallPart = Math.min(1, t / 0.82);
              const ease = fallPart * fallPart;
              const curR = tr.fromR + (tr.toR - tr.fromR) * ease;
              const curC = tr.fromC + (tr.toC - tr.fromC) * ease;
              drawX = this.offsetX + (curC + 0.5) * cs;
              drawY = this.offsetY + (curR + 0.5) * cs;
              if (t > 0.82 && !this.reducedMotion) {
                const bounceT = (t - 0.82) / 0.18;
                const sq = Math.sin(bounceT * Math.PI) * 0.12;
                scaleX = 1 + sq;
                scaleY = 1 - sq;
              }
            }

            if (this.popAnim && this.popAnim.keys.has(cellKey(r, c))) {
              const t = this.popAnim.t;
              const s = t < 0.28 ? 1 + (t / 0.28) * 0.18 : Math.max(0, 1.18 * (1 - (t - 0.28) / 0.72));
              scaleX *= s;
              scaleY *= s;
              alpha = Math.max(0, 1 - t * 0.85);
            }

            if (this.shuffleAnim && cell.shell === 0 && piece.kind === 'normal' && !piece.special) {
              const swirl = Math.sin(this.shuffleAnim.t * Math.PI);
              drawX += (centerBoardX - drawX) * swirl * 0.65;
              drawY += (centerBoardY - drawY) * swirl * 0.65;
              rot = swirl * 0.6;
              scaleX *= 1 - swirl * 0.22;
              scaleY *= 1 - swirl * 0.22;
            }

            const isPressed = this.pressed && !this.pressed.isToolPress && this.pressed.r === r && this.pressed.c === c;
            const isSelected = this.selected && this.selected.r === r && this.selected.c === c;
            if (isPressed) {
              scaleX *= 0.92;
              scaleY *= 0.92;
            } else if (isSelected) {
              const pulse = 1.06 + Math.sin(this.now * 8) * 0.035;
              scaleX *= pulse;
              scaleY *= pulse;
            }

            if (piece.special && !isPressed && !this.popAnim) {
              const glow = 1 + Math.sin(this.now * 5 + r + c) * 0.03;
              scaleX *= glow;
              scaleY *= glow;
            }

            if (this.hintMove && this.hintStage >= 1 && !this.busy) {
              const isA = this.hintMove.from.r === r && this.hintMove.from.c === c;
              const isB = this.hintMove.to.r === r && this.hintMove.to.c === c;
              if (isA || isB) {
                const breathe = 1 + Math.sin(this.now * 6) * 0.06;
                scaleX *= breathe;
                scaleY *= breathe;
                if (this.hintStage >= 2 && isA) {
                  const nudge = Math.max(0, Math.sin(this.now * 5)) * cs * 0.16;
                  drawX += (this.hintMove.to.c - this.hintMove.from.c) * nudge;
                  drawY += (this.hintMove.to.r - this.hintMove.from.r) * nudge;
                }
              }
            }

            if (this.tutorialHighlight && !this.busy) {
              const [ta, tb] = this.tutorialHighlight;
              if ((ta.r === r && ta.c === c) || (tb.r === r && tb.c === c)) {
                const hop = 1 + Math.sin(this.now * 7) * 0.07;
                scaleX *= hop;
                scaleY *= hop;
              }
            }

            ctx.save();
            ctx.globalAlpha = cell.shell > 0 ? alpha * 0.78 : alpha;
            ctx.translate(drawX, drawY);
            ctx.rotate(rot);
            ctx.scale(scaleX, scaleY);

            if (isSelected) {
              ctx.strokeStyle = '#FFFDF5';
              ctx.lineWidth = 4;
              ctx.beginPath();
              ctx.arc(0, 0, cs * 0.44, 0, Math.PI * 2);
              ctx.stroke();
            }

            const drawSize = cs * 0.94;
            ctx.drawImage(sprite, -drawSize / 2, -drawSize / 2, drawSize, drawSize);

            if (isSelected && piece.kind === 'normal' && !piece.special) {
              ctx.fillStyle = '#694536';
              ctx.beginPath();
              ctx.arc(-cs * 0.1, -cs * 0.02, 2.2, 0, Math.PI * 2);
              ctx.arc(cs * 0.1, -cs * 0.02, 2.2, 0, Math.PI * 2);
              ctx.fill();
              ctx.strokeStyle = '#694536';
              ctx.lineWidth = 1.8;
              ctx.lineCap = 'round';
              ctx.beginPath();
              ctx.arc(0, cs * 0.03, cs * 0.06, 0.2, Math.PI - 0.2);
              ctx.stroke();
            }

            ctx.restore();
          }
        }

        if (cell.shell > 0) {
          const shSprite = this.atlas.get(cell.shell >= 2 ? 'shell_2' : 'shell_1');
          if (shSprite) {
            ctx.drawImage(shSprite, this.offsetX + c * cs, this.offsetY + r * cs, cs, cs);
          }
        }
      }
    }
  }

  _drawToolSpotlights(ctx) {
    if (!this.toolMode || this.busy) return;
    const cs = this.cellSize;
    const highlightSet = new Set(this.shareHighlights.map((p) => cellKey(p.r, p.c)));
    const pulse = 0.65 + 0.35 * Math.sin(this.now * 7);

    ctx.save();
    for (let r = 0; r < this.state.rows; r++) {
      for (let c = 0; c < this.state.cols; c++) {
        const cell = this.state.grid[r][c];
        if (!cell.active) continue;
        const x = this.offsetX + c * cs;
        const y = this.offsetY + r * cs;
        const k = cellKey(r, c);

        if (this.toolMode === 'spoon') {
          if (cell.piece?.kind === 'milk' && cell.cream === 0) {
            ctx.fillStyle = 'rgba(105, 69, 54, 0.25)';
            this._roundRect(ctx, x + 2, y + 2, cs - 4, cs - 4, 10);
            ctx.fill();
          }
          continue;
        }

        const isSrc = this.shareSource && this.shareSource.r === r && this.shareSource.c === c;
        if (isSrc) {
          ctx.strokeStyle = '#F56676';
          ctx.lineWidth = 3.5;
          this._roundRect(ctx, x + 3, y + 3, cs - 6, cs - 6, 12);
          ctx.stroke();
        } else if (highlightSet.has(k)) {
          ctx.strokeStyle = '#FFB732';
          ctx.fillStyle = `rgba(255, 224, 130, ${0.22 * pulse})`;
          ctx.lineWidth = 3.5;
          this._roundRect(ctx, x + 3, y + 3, cs - 6, cs - 6, 12);
          ctx.fill();
          ctx.stroke();
        } else {
          ctx.fillStyle = 'rgba(105, 69, 54, 0.32)';
          this._roundRect(ctx, x + 2, y + 2, cs - 4, cs - 4, 10);
          ctx.fill();
        }
      }
    }
    ctx.restore();
  }

  _drawHintOverlay(ctx) {
    if (this.busy || this.toolMode) return;
    const cs = this.cellSize;

    const targetPair = this.tutorialHighlight
      ? { from: this.tutorialHighlight[0], to: this.tutorialHighlight[1], isTutorial: true }
      : this.hintMove && this.hintStage >= 3
      ? { from: this.hintMove.from, to: this.hintMove.to, isTutorial: false }
      : null;

    if (!targetPair) return;

    const a = this.cellCenter(targetPair.from.r, targetPair.from.c);
    const b = this.cellCenter(targetPair.to.r, targetPair.to.c);
    // 单向滑动动画（清晰标出从 from 滑向 to 的方向，特别适合有向双特殊组合）
    const cycle = (this.now * 0.95) % 1;
    const slide = easeOutCubic(Math.min(1, cycle / 0.72));
    const pawAlpha = cycle > 0.78 ? Math.max(0, 1 - (cycle - 0.78) / 0.22) : 1;
    const px = a.x + (b.x - a.x) * slide;
    const py = a.y + (b.y - a.y) * slide;

    ctx.save();
    ctx.strokeStyle = targetPair.isTutorial ? '#F56676' : '#58B887';
    ctx.lineWidth = 3.2;
    for (const cell of [targetPair.from, targetPair.to]) {
      this._roundRect(
        ctx,
        this.offsetX + cell.c * cs + 3,
        this.offsetY + cell.r * cs + 3,
        cs - 6,
        cs - 6,
        11
      );
      ctx.stroke();
    }

    ctx.globalAlpha = pawAlpha;
    ctx.translate(px, py + cs * 0.22);
    ctx.fillStyle = '#FFF7EC';
    ctx.strokeStyle = '#694536';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#F58A9B';
    ctx.beginPath();
    ctx.ellipse(0, 3, 5, 3.6, 0, 0, Math.PI * 2);
    ctx.fill();
    for (const [dx, dy] of [[-5, -3], [0, -5], [5, -3]]) {
      ctx.beginPath();
      ctx.arc(dx, dy, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawSpoonSwing(ctx, anim) {
    const t = anim.t;
    const angle = -0.6 + easeOutBack(t) * 0.9;
    ctx.save();
    ctx.translate(anim.x + 12, anim.y - 12);
    ctx.rotate(angle);
    ctx.fillStyle = '#D69B66';
    ctx.strokeStyle = '#694536';
    ctx.lineWidth = 2.5;
    this._roundRect(ctx, -4, -36, 8, 28, 4);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, 0, 11, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  _roundRect(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }
}
