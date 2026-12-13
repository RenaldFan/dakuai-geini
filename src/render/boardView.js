import { mod, ringOf, neighbors, SPECIAL_NAMES } from '../engine/constants.js';
import { isLocked, movable } from '../engine/board.js';
import { previewAction } from '../engine/resolve.js';
import { TAU, oval } from './sprites.js';
import { geometry, anchor, bakeBasket, drawFloor, drawSteam, track } from './particles.js';
import { audio } from '../audio/synth.js';

export const unwrapAngle = (v) => Math.atan2(Math.sin(v), Math.cos(v));
export function hitSlot(g, x, y) {
  const dx = x - g.center,
    dy = y - g.center,
    t = Math.atan2(dx, -dy),
    radius = Math.hypot(dx, dy);
  const r = Math.floor((radius - g.inner) / g.step);
  return r < 0 || r > 2 ? -1 : r * g.n + mod(Math.round(t / g.angle), g.n);
}
export function gestureAt(p, x, y, g) {
  const dx = x - g.center,
    dy = y - g.center,
    r = Math.hypot(dx, dy),
    angle = Math.atan2(dx, -dy);
  p.max = Math.max(p.max, Math.hypot(x - p.x, y - p.y));
  if (r < g.inner * 0.58 && p.axis === 'arc') return;
  p.turn += unwrapAngle(angle - p.last);
  p.last = angle;
  const radial = r - p.radius,
    arc = Math.abs(p.turn * p.radius);
  if (!p.axis && p.max >= 8) {
    if (arc > Math.abs(radial) * 1.35) p.axis = 'arc';
    else if (Math.abs(radial) > arc * 1.35) p.axis = 'push';
  }
  if (p.axis === 'arc') {
    const value = p.turn / g.angle;
    if (Math.abs(value - p.delta) > 0.56) p.delta = Math.round(value);
  }
  if (p.axis === 'push') p.target = Math.abs(radial) > g.step * 0.45 ? p.from + Math.sign(radial) * g.n : -1;
}

export class BoardView {
  constructor(canvas, atlas, cb) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.atlas = atlas;
    this.cb = cb;
    this.playToken = 0;
    this.paused = true;
    this.busy = false;
    this.reduced = false;
    this.frame = 0;
    this.cancelPress();
    this.bind();
  }
  setState(b) {
    const changed = this.state?.sectors !== b.sectors;
    this.state = b;
    this.hint = null;
    this.tool = null;
    this.selected = -1;
    this.cancelPress();
    if (changed) this.resize();
    this.wake();
  }
  resize() {
    if (!this.state) return;
    const rect = this.canvas.parentElement.getBoundingClientRect();
    const size = Math.floor(Math.min(rect.width, rect.height, 500));
    if (size < 1) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2.5);
    if (this.g?.size === size && this.g.n === this.state.sectors && this.ratio === ratio) return;
    this.ratio = ratio;
    this.canvas.style.width = this.canvas.style.height = size + 'px';
    this.canvas.width = this.canvas.height = Math.round(size * ratio);
    this.ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    this.g = geometry(size, this.state.sectors);
    this.art = bakeBasket(this.g, ratio);
    this.cancelPress();
    this.wake();
  }
  setPaused(paused) {
    this.paused = paused;
    if (paused) {
      cancelAnimationFrame(this.frame);
      this.frame = 0;
      this.cancelPress();
      if (this.animation) this.animation.last = null;
    } else this.wake();
  }
  setHint(a) {
    this.hint = a;
    this.wake();
  }
  setTool(t) {
    this.tool = t;
    this.selected = -1;
    this.hint = null;
    this.cancelPress();
    this.wake();
  }
  cancelPress() {
    this.press = null;
    this.preview = null;
    this.rollback = null;
    this.cb.look?.(0);
  }
  point(e) {
    const rect = this.canvas.getBoundingClientRect();
    return [
      ((e.clientX - rect.left) * this.g.size) / rect.width,
      ((e.clientY - rect.top) * this.g.size) / rect.height,
    ];
  }
  bind() {
    const el = this.canvas;
    el.addEventListener('pointerdown', (e) => {
      if (!e.isPrimary || this.press || this.busy || this.paused || !this.g || this.state.status !== 'playing')
        return;
      e.preventDefault();
      audio.unlock();
      this.rollback = null;
      const [x, y] = this.point(e),
        g = this.g,
        i = hitSlot(g, x, y);
      if (i < 0) {
        this.selected = -1;
        this.preview = null;
        this.wake();
        return;
      }
      this.cb.interact?.();
      this.hint = null;
      try {
        el.setPointerCapture(e.pointerId);
      } catch {}
      const radius = Math.hypot(x - g.center, y - g.center);
      this.press = {
        pointerId: e.pointerId,
        x,
        y,
        radius,
        from: i,
        ring: ringOf(this.state, i),
        last: Math.atan2(x - g.center, g.center - y),
        max: 0,
        turn: 0,
        delta: 0,
        target: -1,
        axis: null,
        cache: new Map(),
      };
      if (this.selected >= 0 && this.selected !== i && !this.tool)
        this.preview = this.tapPreview(this.selected, i);
      this.wake();
    });
    el.addEventListener('pointermove', (e) => this.motion(e));
    el.addEventListener('pointerup', (e) => this.release(e));
    for (const name of ['pointercancel', 'lostpointercapture'])
      el.addEventListener(name, (e) => {
        if (this.press?.pointerId === e.pointerId) {
          this.cancelPress();
          this.selected = -1;
          this.cb.message(this.tool ? '工具还在，点亮起的位置。' : '已松开竹圈，没有扣步。');
          this.wake();
        }
      });
  }
  motion(e) {
    const p = this.press;
    if (!p || p.pointerId !== e.pointerId) return;
    const [x, y] = this.point(e),
      b = this.state;
    const last = p.delta;
    gestureAt(p, x, y, this.g);
    this.wake();
    if (this.tool || !p.axis) return;
    this.selected = -1;
    const arc = p.axis === 'arc';
    if (arc) {
      p.locked = isLocked(b, p.ring);
      this.cb.look?.(Math.sin(p.last));
      if (last !== p.delta && !p.locked) audio.playTick();
    }
    const a = arc
      ? { type: 'rotate', ring: p.ring, delta: p.delta }
      : { type: 'swap', from: p.from, to: p.target };
    const key = arc ? mod(p.delta, b.sectors) : p.target;
    if (!p.cache.has(key)) p.cache.set(key, previewAction(b, a));
    const old = this.preview;
    this.preview = p.cache.get(key);
    if (this.preview && old !== this.preview) {
      const fx = this.preview;
      const parts = [];
      if (fx.combo) parts.push('特种合击');
      if (fx.rays.length > 1)
        parts.push(fx.groups.some((g) => g.diameter) ? '双向穿心' : fx.rays.length + ' 条径向');
      if (fx.opened.length) parts.push('开 ' + fx.opened.length + ' 扣');
      if (fx.deliveries.length) parts.push('送达 ' + fx.deliveries.length + ' 只');
      if (fx.spawns.length) parts.push('做出' + SPECIAL_NAMES[fx.spawns[0].special]);
      if (fx.next.length) parts.push('落下再连' + (fx.next[0].shape === 'four' ? '弧四' : '消'));
      if (!parts.length) parts.push('夹起 ' + fx.cleared.length + ' 只', '松手开笼');
      this.cb.message(parts.join(' · '));
    } else if (!this.preview && old) this.cb.message('继续拨一拨，金圈亮起再松手。');
  }
  tapPreview(from, to) {
    const b = this.state;
    if (from === to) return previewAction(b, { type: 'activate', from });
    if (!neighbors(b, from).includes(to)) return null;
    const double = b.cells[from].piece.special && b.cells[to].piece.special;
    return previewAction(b, { type: double ? 'combo' : 'swap', from, to });
  }
  release(e) {
    const p = this.press;
    if (!p || p.pointerId !== e.pointerId) return;
    this.motion(e);
    const [x, y] = this.point(e),
      b = this.state,
      i = p.from,
      up = hitSlot(this.g, x, y);
    const dragged = p.max >= 8;
    const pre = this.preview;
    this.press = null;
    this.preview = null;
    this.cb.look?.(0);
    this.wake();
    if (this.tool) {
      if (!dragged && up === i) this.cb.tool(i);
      return;
    }
    if (dragged) {
      this.selected = -1;
      if (p.axis && pre) {
        this.startAngle = p.axis === 'arc' ? this.dragAngle(p) : null;
        this.cb.action(pre.action);
      } else if (p.axis) {
        if (p.axis === 'arc' && !this.reduced)
          this.rollback = { ring: p.ring, angle: unwrapAngle(this.dragAngle(p)), time: performance.now() };
        audio.playInvalid();
        this.cb.message(p.locked ? '竹扣还在，转另外两圈试试。' : '换个位置试试，这次不扣步。');
      }
      return;
    }
    if (up !== i) return;
    if (this.selected >= 0) {
      const plan = this.tapPreview(this.selected, i);
      if (plan) {
        this.selected = -1;
        this.cb.action(plan.action);
        return;
      }
      if (this.selected === i) {
        this.selected = -1;
        return;
      }
    }
    if (!movable(b.cells[i])) {
      this.selected = -1;
      this.cb.message(b.cells[i].sugar ? '消掉邻居能敲开脆盖。' : '清开靠近圆心的路，兔耳包就会滚进去。');
      return;
    }
    this.selected = i;
    audio.playSelect();
    this.preview = this.tapPreview(i, i);
    if (this.preview) this.cb.message('再点一次发动，或点相邻的特种猪合击。');
  }
  dragAngle(p) {
    if (p.locked) return Math.sin(p.turn) * 0.045;
    // 连续阻尼，跨过吸附阈值时避免整圈瞬移。
    return p.turn - 0.055 * this.g.angle * Math.sin((TAU * p.turn) / this.g.angle);
  }
  cancelAnimations() {
    this.playToken++;
    this.busy = false;
    this.startAngle = null;
    this.cancelPress();
    const old = this.animation;
    this.animation = null;
    old?.resolve(false);
  }
  async playEvents(events, end) {
    const token = ++this.playToken;
    this.busy = true;
    this.hint = null;
    this.selected = -1;
    this.preview = null;
    for (const event of events) {
      if (token !== this.playToken) return false;
      this.cb.event(event, this.state);
      const ms = {
        move: 160,
        fall: 165,
        deliver: 280,
        refill: 210,
        wave: Math.max(165, 320 - event.depth * 22),
        shuffle: 350,
        share: 350,
        bonus: 540,
      }[event.type];
      if (!this.reduced)
        await new Promise((resolve) => {
          this.animation = { event, resolve, ms, progress: 0, last: null };
          this.wake();
        });
      if (token !== this.playToken) return false;
      this.startAngle = null;
      this.state = event.after;
    }
    this.busy = false;
    this.setState(end);
    return true;
  }
  wake() {
    if (!this.frame && !this.paused && this.g) this.frame = requestAnimationFrame((t) => this.tick(t));
  }
  tick(now) {
    this.frame = 0;
    if (this.paused) return;
    const anim = this.animation;
    if (anim) {
      anim.progress = Math.min(
        1,
        anim.progress + (anim.last == null ? 0 : Math.min(65, now - anim.last)) / anim.ms
      );
      anim.last = now;
    }
    this.draw(now);
    if (anim?.progress >= 1) {
      this.animation = null;
      anim.resolve(true);
    }
    if (!this.reduced || this.animation) this.wake();
  }
  draw(now) {
    const c = this.ctx,
      b = this.state,
      g = this.g,
      { size, center, step } = g;
    const anim = this.animation,
      ev = anim?.event,
      u = anim?.progress || 0,
      t = 1 - (1 - u) ** 3;
    const pre = this.preview,
      p = this.press;
    const amounts = [0, 0, 0];
    if (p?.axis === 'arc' && !this.tool) amounts[p.ring] = this.dragAngle(p);
    if (this.rollback) {
      const k = Math.min(1, (now - this.rollback.time) / 190);
      amounts[this.rollback.ring] = this.rollback.angle * (1 - k) ** 3;
      if (k >= 1) this.rollback = null;
    }
    const a = ev?.action;
    if (a?.type === 'rotate') {
      const start = this.startAngle || 0;
      amounts[a.ring] = start + unwrapAngle(a.delta * g.angle - start) * t;
    }
    if (ev?.type === 'shuffle')
      amounts.forEach((_, r) => (amounts[r] = Math.sin(Math.PI * u) * 0.45 * (r === 1 ? -1 : 1)));
    c.clearRect(0, 0, size, size);
    c.drawImage(this.art.wood, 0, 0, size, size);
    for (let r = 0; r < 3; r++) {
      c.save();
      c.translate(center, center);
      c.rotate(amounts[r]);
      c.drawImage(this.art.rings[r], -center, -center, size, size);
      c.restore();
      if (isLocked(b, r)) {
        c.save();
        c.setLineDash([4, 3]);
        oval(
          c,
          center,
          center,
          g.inner + step * (r + 1) - 1,
          g.inner + step * (r + 1) - 1,
          null,
          '#ac4932',
          2.5
        );
        c.restore();
      }
    }
    drawFloor(c, b, g, this.atlas, false);
    const move = ev?.moves;
    const pieces = move ? ev.after : b;
    const pulse = this.reduced ? 1 : 0.76 + 0.24 * Math.sin(now * 0.006);
    for (let i = 0; i < b.cells.length; i++) {
      const cell = pieces.cells[i],
        piece = cell.piece;
      if (!piece) continue;
      const r = ringOf(b, i),
        base = anchor(g, i, amounts[r]);
      let { x, y } = base,
        alpha = 1;
      let sz = step * (r === 0 ? 0.99 : 1.075);
      const from = move?.find((m) => m.to === i)?.from;
      if (from != null) {
        const s = anchor(g, from);
        x += (s.x - x) * (1 - t);
        y += (s.y - y) * (1 - t);
        if (ev.type === 'refill') alpha = t;
      }
      if (a?.type === 'swap' || a?.type === 'combo') {
        if (i === a.from || i === a.to) {
          const target = anchor(g, i === a.to ? a.from : a.to);
          const v = a.type === 'combo' ? t * 0.5 : t;
          x += (target.x - x) * v;
          y += (target.y - y) * v;
        }
      }
      if (p?.axis === 'push' && p.from === i && !this.tool) {
        sz *= 1.09;
        if (pre) {
          const z = anchor(g, p.target);
          x += (z.x - x) * 0.36;
          y += (z.y - y) * 0.36;
        }
      }
      if (ev?.type === 'deliver' && ev.deliveries.includes(i)) {
        x += (center - x) * t;
        y += (center - y) * t;
        sz *= 1 - u * 0.8;
        alpha = 1 - u;
      }
      const popping = ev?.type === 'wave' && ev.cleared.includes(i);
      if (popping) {
        sz *= Math.max(0.01, 1 + 0.22 * Math.sin(u * Math.PI * 1.6) - u * u);
        alpha = 1 - u * u;
      }
      if (i === this.selected || (p?.from === i && !p.axis)) sz *= 1.1;
      if (cell.leaf || cell.dish) sz *= 0.89;
      c.save();
      c.globalAlpha = alpha;
      c.translate(x, y);
      if (popping || (p?.ring === r && p.axis === 'arc' && !this.reduced))
        c.rotate(Math.sin(now * 0.025 + i) * 0.1);
      if (piece.special) oval(c, 0, 0, sz * 0.5, sz * 0.5, '#fff388a0', '#fff5bf', 2);
      c.drawImage(this.atlas.piece(piece, !!popping), -sz / 2, -sz / 2, sz, sz);
      if (cell.sugar) c.drawImage(this.atlas.layer('sugar', cell.sugar), -sz / 2, -sz / 2, sz, sz);
      c.restore();
    }
    drawFloor(c, b, g, this.atlas, true);
    const circle = (i, color, w = 2.5, dashed = false) => {
      const { x, y } = anchor(g, i);
      c.save();
      if (dashed) c.setLineDash([4, 3]);
      oval(c, x, y, step * 0.46, step * 0.46, null, '#59401d77', w + 2);
      oval(c, x, y, step * 0.46, step * 0.46, null, color, w);
      c.restore();
    };
    if (this.selected >= 0) circle(this.selected, '#fffbe0', 3);
    if (this.tool)
      for (const i of this.tool.slots) circle(i, i === this.tool.src ? '#ffe575' : '#fcffdf', 2, true);
    const fx = pre || (ev?.type === 'wave' ? ev : null);
    if (fx) {
      for (const i of fx.hits) circle(i, '#fff375', 3.4);
      for (const i of fx.splash) circle(i, '#fffbdb', 1.8, true);
      for (const match of fx.next || []) for (const i of match.cells) circle(i, '#ddffff', 2.8, true);
      for (const fall of fx.falls || []) {
        if (!fx.next.some((m) => m.cells.includes(fall.to))) continue;
        const ghost = fx.projected.cells[fall.to].piece;
        if (ghost) {
          const pos = anchor(g, fall.to);
          c.save();
          c.globalAlpha = 0.85;
          c.drawImage(
            this.atlas.piece(ghost),
            pos.x - step * 0.47,
            pos.y - step * 0.47,
            step * 0.94,
            step * 0.94
          );
          c.restore();
        }
      }
      for (const path of fx.paths)
        track(c, g, path.from, path.to, path.kind === 'fly' ? '#fffbe8' : '#ffd3e5', pre ? 1 : t);
      for (const i of fx.deliveries || []) track(c, g, i, -1, '#fff9aa');
      if (fx.combo && pre) track(c, g, pre.action.from, pre.action.to, '#fffce8');
      if (!pre) {
        for (const i of fx.cleared) {
          const z = anchor(g, i);
          for (let j = 0; j < 6; j++) {
            const dist = step * 0.64 * t,
              ang = (j * TAU) / 6 + i;
            oval(
              c,
              z.x + Math.cos(ang) * dist,
              z.y + Math.sin(ang) * dist,
              3 * (1 - u),
              3 * (1 - u),
              '#fff8c4'
            );
          }
        }
      }
    }
    if (ev?.type === 'share') track(c, g, ev.from, ev.to, '#fff8ce', t);
    if (ev?.type === 'bonus') {
      for (let i = 0; i < Math.min(8, ev.portions); i++) track(c, g, 2 * g.n + i, -1, '#fff6a4', t);
    }
    if (!p && !pre && this.hint && !this.tool) this.drawHint(c, g, this.hint, circle, pulse);
    if (!this.reduced) drawSteam(c, g, now, ev?.type === 'refill' ? 1.5 : 0.52);
  }
  drawHint(c, g, a, circle, pulse) {
    c.save();
    c.globalAlpha = pulse;
    if (a.type === 'rotate') {
      const r = g.inner + g.step * (a.ring + 0.5),
        dir = mod(a.delta, g.n) > g.n / 2 ? -1 : 1;
      const end = dir * 0.44;
      c.translate(g.center, g.center);
      for (const [w, col] of [
        [7, '#864119'],
        [4, '#fffba6'],
      ]) {
        c.beginPath();
        c.arc(0, 0, r, -end, end, dir < 0);
        c.lineWidth = w;
        c.lineCap = 'round';
        c.strokeStyle = col;
        c.stroke();
        c.save();
        c.rotate(end);
        c.beginPath();
        c.moveTo(r - 8, -dir * 9);
        c.lineTo(r, 0);
        c.lineTo(r + 8, -dir * 9);
        c.stroke();
        c.restore();
      }
    } else {
      circle(a.from, '#fff881', 3);
      if (a.to != null) {
        circle(a.to, '#fffab8', 3);
        track(c, g, a.from, a.to, '#fffadd');
      }
    }
    c.restore();
  }
}
