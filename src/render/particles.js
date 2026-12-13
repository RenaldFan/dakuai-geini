/**
 * 暖萌粒子与视觉特效系统（有硬上限粒子池，支持减少动态效果模式）。
 * 包含：饼干碎屑、糖粉星光、上升小爱心、奶油波纹、糖霜光束、同桌餐垫糖心弧线、猫爪飞饼飞行、连消手绘飘字。
 */
import { PIECE_TYPES, PLACEMAT_STYLES, SPECIAL } from '../engine/constants.js';

export class ParticleSystem {
  constructor() {
    this.particles = [];
    this.rings = [];
    this.beams = [];
    this.arcs = [];
    this.texts = [];
    this.reducedMotion = false;
  }

  setReducedMotion(val) {
    this.reducedMotion = Boolean(val);
  }

  clear() {
    this.particles.length = 0;
    this.rings.length = 0;
    this.beams.length = 0;
    this.arcs.length = 0;
    this.texts.length = 0;
  }

  _maxParticles() {
    return this.reducedMotion ? 45 : 140;
  }

  _pushParticle(p) {
    if (this.particles.length >= this._maxParticles()) {
      this.particles.shift();
    }
    this.particles.push(p);
  }

  spawnCrumbs(x, y, colorId, count = 6) {
    const info = PIECE_TYPES[colorId] || { color: '#FFD778', light: '#FFF5D6' };
    const n = this.reducedMotion ? Math.max(2, Math.floor(count / 2)) : count;
    for (let i = 0; i < n; i++) {
      const angle = (Math.PI * 2 * i) / n + (Math.random() - 0.5) * 0.6;
      const speed = 45 + Math.random() * 115;
      this._pushParticle({
        kind: i % 3 === 0 ? 'star' : 'crumb',
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 35,
        gravity: 280,
        size: 3.5 + Math.random() * 4,
        color: i % 2 === 0 ? info.color : info.light,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 7,
        age: 0,
        life: 0.38 + Math.random() * 0.25,
      });
    }
  }

  spawnShellShards(x, y, count = 7) {
    const n = this.reducedMotion ? 3 : count;
    for (let i = 0; i < n; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 60 + Math.random() * 110;
      this._pushParticle({
        kind: 'shard',
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 50,
        gravity: 340,
        size: 4 + Math.random() * 4,
        color: i % 2 === 0 ? '#E8A556' : '#FFF4DC',
        rot: Math.random() * Math.PI,
        vrot: (Math.random() - 0.5) * 9,
        age: 0,
        life: 0.42 + Math.random() * 0.2,
      });
    }
  }

  spawnHearts(x, y, count = 5, color = '#F56676') {
    const n = this.reducedMotion ? 2 : count;
    for (let i = 0; i < n; i++) {
      this._pushParticle({
        kind: 'heart',
        x: x + (Math.random() - 0.5) * 28,
        y: y + (Math.random() - 0.5) * 14,
        vx: (Math.random() - 0.5) * 40,
        vy: -55 - Math.random() * 65,
        gravity: -15,
        size: 5 + Math.random() * 4.5,
        color,
        rot: (Math.random() - 0.5) * 0.4,
        vrot: 0,
        age: 0,
        life: 0.55 + Math.random() * 0.3,
      });
    }
  }

  spawnRing(x, y, maxR, color = '#FFD778', lineWidth = 5) {
    this.rings.push({ x, y, r: 8, maxR, color, lineWidth, age: 0, life: 0.34 });
  }

  spawnLineBeam(x1, y1, x2, y2, color = '#FFF5D8', thickness = 18) {
    this.beams.push({ x1, y1, x2, y2, color, thickness, age: 0, life: 0.28 });
  }

  spawnArc({ kind = 'placemat', fromX, fromY, toX, toY, color = '#F38B9E', duration = 0.34 }) {
    const midX = (fromX + toX) / 2;
    const midY = Math.min(fromY, toY) - 42 - Math.abs(toX - fromX) * 0.12;
    this.arcs.push({ kind, fromX, fromY, midX, midY, toX, toY, color, age: 0, life: duration });
  }

  spawnFloatingText(x, y, text, color = '#694536', scale = 1) {
    this.texts.push({ x, y, text, color, scale, age: 0, life: 0.85 });
  }

  update(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += dt;
      if (p.age >= p.life) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vrot * dt;
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.age += dt;
      if (r.age >= r.life) this.rings.splice(i, 1);
    }

    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      b.age += dt;
      if (b.age >= b.life) this.beams.splice(i, 1);
    }

    for (let i = this.arcs.length - 1; i >= 0; i--) {
      const a = this.arcs[i];
      a.age += dt;
      if (a.age >= a.life) this.arcs.splice(i, 1);
    }

    for (let i = this.texts.length - 1; i >= 0; i--) {
      const t = this.texts[i];
      t.age += dt;
      t.y -= 28 * dt;
      if (t.age >= t.life) this.texts.splice(i, 1);
    }
  }

  draw(ctx) {
    // 光束
    for (const b of this.beams) {
      const t = b.age / b.life;
      const alpha = Math.max(0, 1 - t);
      ctx.save();
      ctx.globalAlpha = alpha * 0.9;
      ctx.strokeStyle = b.color;
      ctx.lineWidth = b.thickness * (1 - t * 0.45);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(b.x1, b.y1);
      ctx.lineTo(b.x2, b.y2);
      ctx.stroke();

      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = b.thickness * 0.35 * (1 - t * 0.4);
      ctx.stroke();
      ctx.restore();
    }

    // 冲击波光环
    for (const r of this.rings) {
      const t = r.age / r.life;
      const ease = 1 - Math.pow(1 - t, 3);
      const radius = r.r + (r.maxR - r.r) * ease;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - t);
      ctx.strokeStyle = r.color;
      ctx.lineWidth = r.lineWidth * (1 - t * 0.5);
      ctx.beginPath();
      ctx.arc(r.x, r.y, radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 弧线飞行物（餐垫糖心 / 猫爪飞饼 / 分你一半光线）
    for (const a of this.arcs) {
      const t = Math.min(1, a.age / a.life);
      const inv = 1 - t;
      const x = inv * inv * a.fromX + 2 * inv * t * a.midX + t * t * a.toX;
      const y = inv * inv * a.fromY + 2 * inv * t * a.midY + t * t * a.toY;

      ctx.save();
      // 柔和虚线尾迹
      ctx.globalAlpha = 0.5 * (1 - t * 0.4);
      ctx.strokeStyle = a.color;
      ctx.lineWidth = 3;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(a.fromX, a.fromY);
      ctx.quadraticCurveTo(a.midX, a.midY, x, y);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.globalAlpha = 1;
      ctx.translate(x, y);
      if (a.kind === 'plane') {
        // 小飞饼翅膀
        ctx.fillStyle = '#FFF7EA';
        ctx.strokeStyle = '#694536';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(-11, 0, 8, 5, -0.3, 0, Math.PI * 2);
        ctx.ellipse(11, 0, 8, 5, 0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FFD778';
        ctx.beginPath();
        ctx.arc(0, 0, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        // 小糖心
        ctx.fillStyle = a.color;
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2;
        this._drawHeartShape(ctx, 10);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    // 碎屑 / 星星 / 爱心粒子
    for (const p of this.particles) {
      const t = p.age / p.life;
      const alpha = Math.max(0, 1 - t * t);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      if (p.kind === 'star') {
        const s = p.size;
        ctx.beginPath();
        ctx.moveTo(0, -s);
        ctx.lineTo(s * 0.32, -s * 0.32);
        ctx.lineTo(s, 0);
        ctx.lineTo(s * 0.32, s * 0.32);
        ctx.lineTo(0, s);
        ctx.lineTo(-s * 0.32, s * 0.32);
        ctx.lineTo(-s, 0);
        ctx.lineTo(-s * 0.32, -s * 0.32);
        ctx.closePath();
        ctx.fill();
      } else if (p.kind === 'heart') {
        this._drawHeartShape(ctx, p.size);
        ctx.fill();
      } else if (p.kind === 'shard') {
        const s = p.size;
        ctx.beginPath();
        ctx.moveTo(-s, -s * 0.5);
        ctx.lineTo(s * 0.8, -s * 0.7);
        ctx.lineTo(s * 0.5, s);
        ctx.lineTo(-s * 0.7, s * 0.6);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, p.size * 0.65, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 飘字
    for (const t of this.texts) {
      const p = t.age / t.life;
      const alpha = p < 0.15 ? p / 0.15 : Math.max(0, 1 - (p - 0.15) / 0.85);
      const pop = p < 0.2 ? 0.75 + (p / 0.2) * 0.35 : 1.05 - Math.min(0.1, (p - 0.2) * 0.2);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(t.x, t.y);
      ctx.scale(pop * t.scale, pop * t.scale);
      ctx.font = '800 18px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#FFF9F0';
      ctx.lineJoin = 'round';
      ctx.strokeText(t.text, 0, 0);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, 0, 0);
      ctx.restore();
    }
  }

  _drawHeartShape(ctx, size) {
    const s = size * 0.1;
    ctx.beginPath();
    ctx.moveTo(0, 6 * s);
    ctx.bezierCurveTo(-10 * s, 0, -10 * s, -8 * s, -4 * s, -8 * s);
    ctx.bezierCurveTo(-1.5 * s, -8 * s, 0, -5 * s, 0, -4 * s);
    ctx.bezierCurveTo(0, -5 * s, 1.5 * s, -8 * s, 4 * s, -8 * s);
    ctx.bezierCurveTo(10 * s, -8 * s, 10 * s, 0, 0, 6 * s);
    ctx.closePath();
  }
}

export function placematColor(pairId) {
  return PLACEMAT_STYLES[pairId]?.color || '#F38B9E';
}

export function comboCalloutText(comboStep) {
  if (comboStep === 2) return '2连！';
  if (comboStep === 3) return '3连 · 好甜！';
  if (comboStep === 4) return '4连 · 再来一层！';
  if (comboStep === 5) return '5连 · 绝妙！';
  if (comboStep >= 6) return `${comboStep}连 · 这一盘全是你的！`;
  return '';
}

export function isMegaFx(fx) {
  return (
    fx.type === 'combo_cross' ||
    fx.type === 'combo_bomb' ||
    fx.type === 'combo_supernova' ||
    fx.type === 'bomb_blast'
  );
}
