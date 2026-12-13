import { sprite } from './sprites.js';
import { openTile } from '../engine/board.js';
import { burst } from './particles.js';

const mix = (a, b, t) => a + (b - a) * t;
const clamp = (t) => Math.min(1, Math.max(t, 0));
const ease = (t) => 1 - (1 - clamp(t)) ** 3;
export function geometry(b, h) {
  const hill = b.tiles.filter((t) => t.stack < 0);
  const xs = hill.map((t) => t.x / 2),
    ys = hill.map((t) => t.y / 2 - t.z * 0.062);
  const minX = Math.min(...xs),
    maxX = Math.max(...xs),
    minY = Math.min(...ys),
    maxY = Math.max(...ys);
  const unit = Math.min(68, 370 / (maxX - minX + 1), (h - 387) / (maxY - minY + 1.16));
  const four = b.tiles.some((t) => t.stack === 3);
  const field = b.tiles.map((t) => {
    if (t.stack >= 0) {
      const sign = t.stack % 2 ? 1 : -1,
        size = four ? 42 : 53;
      return { x: 195 + sign * (four ? (t.stack >= 2 ? 164 : 117) : 137), y: h - 213 - t.z * 1.65, size };
    }
    return {
      x: 195 + ((t.x - minX - maxX) * unit) / 2,
      y: (h - 160) / 2 + (t.y / 2 - t.z * 0.062 - (minY + maxY) / 2) * unit,
      size: unit,
    };
  });
  const tray = (i) => ({ x: 195 + (i - 3) * 49.8, y: h - 140, size: 48 });
  const basket = (i, n) => ({ x: 195 + (i - 1) * 48, y: h - 217 - n * 14, size: 43 });
  return { field, tray, basket, unit };
}
export function positions(b, g) {
  const pos = g.field.slice();
  b.tray.forEach((id, i) => (pos[id] = g.tray(i)));
  b.basket.forEach((slot, i) => slot.forEach((id, n) => (pos[id] = g.basket(i, n))));
  return pos;
}
const hit = (p, x, y) =>
  Math.abs(p.x - x) < p.size * 0.495 && y > p.y - p.size * 0.49 && y < p.y + p.size * 0.55;
export function hitTest(b, g, x, y) {
  for (const [i, a] of b.basket.entries())
    if (a.length && hit(g.basket(i, a.length - 1), x, y)) return a[a.length - 1];
  for (let i = b.tiles.length - 1; i >= 0; i--) {
    const t = b.tiles[i];
    if (t.zone === 'field' && hit(g.field[t.id], x, y)) return i;
  }
  return -1;
}
function rounded(c, x, y, w, h, r, fill, line, sw = 2) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
  c.fillStyle = fill;
  c.fill();
  if (line) {
    c.lineWidth = sw;
    c.strokeStyle = line;
    c.stroke();
  }
}
function finish(c, y, h, ...cols) {
  const g = c.createLinearGradient(0, y, 0, y + h);
  cols.forEach((v, i) => g.addColorStop(i / (cols.length - 1), v));
  return g;
}
function wood(c, g, h, alarm) {
  for (const basket of [true, false]) {
    const width = basket ? 162 : 374,
      x = 195 - width / 2,
      y = h - (basket ? 246 : 175),
      height = basket ? 62 : 75;
    c.save();
    c.shadowBlur = alarm && !basket ? alarm * 23 : 6;
    c.shadowColor = alarm && !basket ? '#ff3728' : '#5433198c';
    c.shadowOffsetY = 5;
    rounded(c, x, y + 5, width, height, 16, '#a85324', '#6c3218', 3);
    c.restore();
    rounded(
      c,
      x,
      y,
      width,
      height,
      16,
      finish(c, y, height, '#ffdf83', '#d98433', '#efb74c', '#c06c2b'),
      '#743815',
      3
    );
    rounded(
      c,
      x + 4,
      y + 3,
      width - 8,
      height - 9,
      13,
      '#0000',
      alarm && !basket ? 'rgba(255,60,27,' + alarm + ')' : '#ffea91',
      alarm && !basket ? 5 : 2
    );
    if (basket) {
      for (let i = 0; i < 13; i++) rounded(c, x + 10 + i * 11.4, y + 55, 7, 8, 2, '#ffe192', '#a95628', 1.6);
    } else {
      for (let i = 0; i < 7; i++) {
        c.save();
        c.translate(45.5 + 49.8 * i, y + 73);
        c.rotate(Math.PI / 4);
        rounded(c, -3, -3, 6, 6, 1, '#ffdc89', '#99491f', 1);
        c.restore();
      }
      for (let i = 0; i < 2; i++)
        for (let j = 0; j < 3; j++)
          rounded(c, 12 + i * 359, y + 21 + j * 13, 6, 8, 3, '#ffe3a3', '#9e5323', 1.4);
    }
    for (let i = 0; i < (basket ? 3 : 7); i++) {
      const { x: cx, y: cy } = basket ? g.basket(i, 0) : g.tray(i),
        w = basket ? 44 : 48;
      rounded(
        c,
        cx - w / 2,
        cy - w / 2,
        w,
        w + 5,
        8,
        finish(c, cy - w / 2, w, '#783717', '#b46831', '#d78e49'),
        '#ffcb6c',
        1.4
      );
      rounded(c, cx - w / 2 + 1, cy - w / 2, w - 2, w + 3, 8, '#0000', '#83411f', 2);
      c.fillStyle = '#83401f60';
      for (const [dx, dy, r] of [
        [0, 5, 5],
        [-6, 0, 2.3],
        [-2, -4, 2.5],
        [3, -4, 2.5],
        [7, 0, 2.2],
      ]) {
        c.beginPath();
        c.arc(cx + dx, cy + dy, r, 0, Math.PI * 2);
        c.fill();
      }
    }
  }
}
export class BoardView {
  constructor(canvas, b, h) {
    this.b = b;
    this.canvas = canvas;
    this.g = geometry(b, h);
    this.h = h;
    this.dpr = Math.max(2, Math.min(3, Math.ceil(window.devicePixelRatio || 1)));
    canvas.width = 390 * this.dpr;
    canvas.height = Math.round(h * this.dpr);
    this.ctx = canvas.getContext('2d');
    this.ctx.scale(this.dpr, this.dpr);
  }
  target(e) {
    const r = this.canvas.getBoundingClientRect();
    return hitTest(
      this.b,
      this.g,
      ((e.clientX - r.left) * 390) / r.width,
      ((e.clientY - r.top) * this.h) / r.height
    );
  }
  snapshot() {
    // Even a zero-duration action must invalidate the cached mountain.
    this.idle = false;
    return {
      pos: positions(this.b, this.g),
      open: this.b.tiles.map(openTile),
      kinds: this.b.tiles.map((t) => t.kind),
    };
  }
  draw(anim = null, now = performance.now()) {
    // When only the tray breathes, keep the static mountain and repaint the bottom band.
    const { ctx: c, b, g, h, dpr } = this,
      after = positions(b, g);
    const onlyTray = !anim && this.idle && b.vision <= Date.now() && !this.vision;
    this.idle = !anim;
    this.vision = b.vision > Date.now();
    const e = anim?.event,
      dt = anim ? now - anim.start : 9999;
    const phase = clamp(dt / 190),
      gathered = dt >= 235;
    const top = onlyTray ? h - 265 : 0;
    c.save();
    c.beginPath();
    c.rect(0, top, 390, h - top);
    c.clip();
    c.clearRect(0, top, 390, h - top);
    wood(c, g, h, b.tray.length >= 6 ? 0.65 + 0.32 * Math.sin(now * 0.006) : 0);
    function draw(t, pos, shade = '', face = t.kind, scale = 1, sx = 1) {
      const s = pos.size * scale;
      c.drawImage(
        sprite(face, shade, t.ice, dpr),
        pos.x - s * 0.65 * sx,
        pos.y - s * 0.6,
        s * 1.3 * sx,
        s * 1.3
      );
    }
    const moving = e?.ids || [e?.id];
    const stacks = [];
    for (const t of b.tiles) {
      if ((onlyTray && t.stack < 0) || t.zone !== 'field' || (moving.includes(t.id) && phase < 1)) continue;
      const pos = g.field[t.id],
        covered = !!t.block;
      if (t.stack >= 0 && !covered) stacks.push(t);
      if (t.stack >= 0 && covered) {
        // Thin bamboo bands leave a readable stack without showing buried faces.
        const w = pos.size;
        rounded(c, pos.x - w * 0.5, pos.y - w * 0.43, w, w * 0.98, 7, '#f5ae4c', '#70331c', 1.5);
        if (t.z % 2 === 0) rounded(c, pos.x - w * 0.39, pos.y + w * 0.5, w * 0.78, 1, 1, '#ffdb8c');
        continue;
      }
      const hidden = covered && t.leaf;
      const shade = covered ? (t.block > 3 ? 'deep' : 'low') : '';
      const reveal = anim && !anim.before.open[t.id] && !covered && dt < 180;
      const q = dt / 180;
      const shuffle = e?.type === 'shuffle' && dt < 320;
      const flip = shuffle ? dt / 320 : reveal && (t.leaf || t.stack >= 0) ? q : 1;
      const face = hidden ? 16 : flip < 0.5 ? (shuffle ? anim.before.kinds[t.id] : 16) : t.kind;
      if (reveal) {
        c.save();
        c.shadowColor = '#fff9ad';
        c.shadowBlur = 18 * (1 - q);
      }
      draw(
        t,
        pos,
        shade,
        face,
        reveal ? 1 + 0.09 * Math.sin(Math.PI * q) : 1,
        Math.max(0.025, Math.abs(Math.cos(flip * Math.PI)))
      );
      if (reveal) c.restore();
    }
    for (const t of stacks) {
      const p = g.field[t.id],
        n = b.tiles.filter((a) => a.stack === t.stack && a.zone === 'field').length;
      rounded(c, p.x - 15, h - 196, 30, 15, 7, '#663721', '#ffe399', 1.4);
      c.textAlign = 'center';
      c.font = 'bold 12px sans-serif';
      c.fillStyle = '#ffefbd';
      c.fillText('×' + n, p.x, h - 184);
      if (b.vision > Date.now() && n > 1) {
        const next = b.tiles[t.id - 1];
        c.save();
        c.shadowBlur = 10;
        c.shadowColor = '#fff';
        draw(next, { x: p.x, y: p.y - p.size * 0.86, size: p.size * 0.68 });
        c.restore();
      }
    }
    for (const a of b.basket)
      for (const id of a)
        if (!moving.includes(id) || phase === 1)
          draw(b.tiles[id], after[id], id === a[a.length - 1] ? '' : 'low');
    const row = e?.removed?.length && !gathered ? e.inserted : b.tray;
    function fly(id, to, t, arc = 0) {
      const from = anim.before.pos[id];
      const u = ease(t),
        lift = Math.sin(Math.PI * clamp(t));
      draw(b.tiles[id], {
        x: mix(from.x, to.x, u),
        y: mix(from.y, to.y, u) - arc * lift,
        size: mix(from.size, to.size, u) + lift * 5,
      });
    }
    row.forEach((id, i) => {
      if (moving.includes(id) && phase < 1) return;
      const to = g.tray(i);
      if (e?.removed?.length && gathered) {
        const from = g.tray(e.inserted.indexOf(id));
        to.x = mix(from.x, to.x, ease((dt - 235) / 145));
        draw(b.tiles[id], to);
      } else if (e?.removed?.includes(id) && phase === 1) {
        to.x += (e.at - 1 - i) * clamp((dt - 190) / 45) * 7;
        draw(b.tiles[id], to, '', b.tiles[id].kind, 1.08);
      } else if (phase < 1) fly(id, to, phase);
      else draw(b.tiles[id], to);
    });
    if (e && phase < 1)
      for (const id of moving) {
        if (id !== undefined)
          fly(id, e.type === 'pick' ? g.tray(e.at) : after[id], phase, e.type === 'pick' ? 40 : 22);
      }
    if (e?.removed?.length && gathered) burst(c, g.tray(e.at - 1), dt - 235, e.love);
    c.restore();
  }
}
