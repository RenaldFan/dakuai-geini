import { stamped, pigment, oval, lineArt, TAU } from './sprites.js';

export function geometry(size, n) {
  const center = size / 2,
    inner = size * (n === 10 ? 0.127 : 0.099),
    step = (size * 0.463 - inner) / 3;
  return { size, center, step, inner, n, angle: TAU / n };
}
export function anchor(g, i, offset = 0) {
  const r = Math.floor(i / g.n);
  const a = (i % g.n) * g.angle + offset;
  const radius = g.inner + (r + 0.5) * g.step;
  return { x: g.center + Math.sin(a) * radius, y: g.center - Math.cos(a) * radius, radius, a };
}

function strokeArc(c, r, start, end, color, w) {
  c.beginPath();
  c.arc(0, 0, r, start, end);
  c.lineWidth = w;
  c.strokeStyle = color;
  c.stroke();
}

// 静态纹理只在画布尺寸变化时生成，竹节在各圈独立的贴图上。
export function bakeBasket(g, dpr) {
  const px = Math.round(g.size * dpr),
    scale = 100 / g.size;
  const wood = stamped(px, (c) => {
    c.translate(50, 50);
    oval(c, 0, 0.7, 49.6, 49.2, '#874226', '#672d1a', 0.6);
    oval(c, 0, 0, 48.8, 48.8, pigment(c, -12, -20, 71, '#ffe4a1', '#efb35b', '#b97036'), '#ffd48a', 1.1);
    c.lineCap = 'butt';
    for (let j = 0; j < 108; j++) {
      const a = (j * TAU) / 108;
      strokeArc(c, 47.7, a, a + 0.054, ['#ffe093', '#eaa655', '#ffca72', '#dc904c'][j % 4], 2.3);
      strokeArc(c, 47.6, a, a + 0.009, '#9f532c60', 2.5);
      if (j % 9 === 4)
        for (let k = -1; k <= 1; k++) {
          const t = a + k * 0.018;
          strokeArc(c, 47.55, t, t + 0.017, '#743a21', 4.2);
          strokeArc(c, 47.7, t, t + 0.011, '#a9aa51', 4);
          strokeArc(c, 48.1, t, t + 0.006, '#fff2aa', 3.1);
        }
    }
    strokeArc(c, 46.3, 0, TAU, '#8b4e24', 0.7);
    strokeArc(c, 49, 0, TAU, '#ffe29d', 0.4);
    oval(c, 0, 0, 46, 46, '#c4864c');
    const r = g.inner * scale;
    oval(c, 0, 0, r, r, '#8b461c', '#ffd172', 1);
    oval(c, 0, 0, r * 0.91, r * 0.91, '#fff0be', '#fff8dd', 0.7);
    oval(c, 0, 0, r * 0.78, r * 0.78, pigment(c, 0, 0, r, '#fffdf0', '#f9e8bf', '#d69950'), '#5a9c89', 0.6);
    c.scale(r / 10, r / 10);
    for (const x of [-2.1, 2.1]) {
      oval(c, x, -2.8, 1.4, 3.35, '#fff7e4', '#985d35', 0.5, x * 0.12);
      oval(c, x, -3, 0.55, 1.9, '#fa9770', null, 0, x * 0.12);
    }
    oval(c, 0, 1.4, 4.6, 3.5, '#fffaf1', '#985d35', 0.55);
    for (const x of [-1.9, 1.9]) oval(c, x, 1.2, 0.48, 0.6, '#63382b');
    lineArt(c, 'M-.7 2 L0 2.6 L.7 2', null, '#b65845', 0.5);
    for (const x of [-3, 3]) oval(c, x, 2, 0.75, 0.48, '#fa9d90');
  });
  const rings = [0, 1, 2].map((r) =>
    stamped(px, (c) => {
      c.translate(50, 50);
      const lo = (g.inner + r * g.step) * scale,
        hi = lo + g.step * scale,
        mid = (lo + hi) / 2;
      c.lineCap = 'butt';
      strokeArc(c, mid, 0, TAU, '#d59045', hi - lo);
      const p = new Path2D();
      p.arc(0, 0, hi - 0.36, 0, TAU);
      p.arc(0, 0, lo + 0.36, 0, TAU, true);
      c.save();
      c.clip(p, 'evenodd');
      c.rotate(0.31 + r * 0.9);
      for (let y = -48; y < 48; y += 2.35) {
        c.fillStyle = '#f9c876';
        c.fillRect(-50, y, 100, 2.2);
        c.fillStyle = '#ffe3a6';
        c.fillRect(-50, y, 100, 0.23);
        for (let x = -48 + (Math.round(y / 2.35) % 2) * 2.35; x < 48; x += 4.7) {
          c.fillStyle = '#edaf62';
          c.fillRect(x, y, 2.2, 2.25);
          c.fillStyle = '#ffd589';
          c.fillRect(x + 0.15, y, 1.65, 2.23);
        }
      }
      c.restore();
      strokeArc(c, lo + 0.45, 0, TAU, '#9a5b3266', 0.85);
      strokeArc(c, hi - 0.47, 0, TAU, '#fff0b7', 0.8);
      for (let i = 0; i < g.n; i++) {
        c.save();
        c.rotate(i * g.angle);
        const rx = (hi - lo) * 0.45;
        oval(c, 0, -mid + 0.45, rx, rx * 0.88, '#a3622c3d');
        c.rotate(g.angle / 2);
        lineArt(c, `M0 -${lo + 0.3} L0 -${hi - 0.45}`, null, '#b7733847', 0.4);
        for (const x of [-0.47, 0.47]) lineArt(c, `M${x} -${hi + 0.18} l-.18 1.6`, null, '#975828', 0.47);
        c.restore();
      }
    })
  );
  return { wood, rings };
}
export function drawFloor(c, b, g, atlas, front) {
  const step = g.step;
  for (const [i, cell] of b.cells.entries()) {
    if (!cell.leaf && !cell.dish && !cell.lock) continue;
    const { x, y, a } = anchor(g, i);
    c.save();
    c.translate(x, y);
    if (!front && cell.leaf) {
      c.drawImage(atlas.layer('leaf', cell.leaf), -0.54 * step, -0.54 * step, step * 1.08, step * 1.08);
    }
    if (cell.dish) {
      const color = ['', '#c73b48', '#147d85', '#743ca1'][cell.dish];
      if (!front) oval(c, 0, 0, step * 0.49, step * 0.49, '#fffde7', color, 2.5);
      else {
        c.rotate(a);
        strokeArc(c, 0.47 * step, 0.15, 2.95, color, 2.6);
        c.translate(0, 0.37 * step);
        c.rotate(-a);
        c.scale(step / 42, step / 42);
        oval(c, 0, 0, 7, 7, color, '#ffefcc', 1.4);
        lineArt(
          c,
          [
            '',
            'M0 4 Q-8 -2 -4 -4 Q-2 -6 0 -3 Q4 -7 5 -3 Q6 0 0 4Z',
            'M-4 -3 L3 -3 L-1 5Z M0 -2 L1 -5',
            'M4 3 A5 5 0 1 1 -1 -5 Q-3 3 4 3Z',
          ][cell.dish],
          '#fff8cb',
          '#fff8cb',
          0.8
        );
      }
    }
    c.restore();
    if (front && cell.lock) {
      const sz = step * 0.58;
      c.drawImage(atlas.layer('lock'), x - sz * 0.5, y + step * 0.05, sz, sz);
    }
    if (front && cell.leaf) {
      for (let k = 0; k < cell.leaf; k++)
        oval(c, x - step * 0.35 + k * 5, y - step * 0.28, 3, 5, '#76ac31', '#f6ffb8', 1, -0.55);
    }
  }
}

export function drawSteam(c, g, time, power = 1) {
  c.save();
  c.lineCap = 'round';
  for (let j = 0; j < 7; j++) {
    const t = (time / 2400 + j * 0.37) % 1,
      wave = Math.sin(j + t * 5);
    const x = g.size * (0.22 + 0.095 * j) + wave * 3;
    const y = g.size * (0.16 + Math.abs(j - 3) * 0.022 - 0.158 * t);
    c.globalAlpha = 0.5 * Math.sin(t * Math.PI) * power;
    c.beginPath();
    c.moveTo(x, y);
    c.bezierCurveTo(x + 12 * wave, y - 9, x - 9, y - 15, x + 2, y - 25);
    c.strokeStyle = '#fffcdf';
    c.lineWidth = 2.5 + t * 4;
    c.stroke();
  }
  c.restore();
}
export function track(c, g, from, to, color, progress = 1) {
  const a = anchor(g, from),
    b = to === -1 ? { x: g.center, y: g.center } : anchor(g, to);
  const x = (a.x + b.x) / 2 + (a.y - b.y) * 0.2,
    y = (a.y + b.y) / 2 + (b.x - a.x) * 0.2;
  c.save();
  c.strokeStyle = color;
  c.lineWidth = 3;
  c.setLineDash([5, 5]);
  c.beginPath();
  c.moveTo(a.x, a.y);
  c.quadraticCurveTo(x, y, b.x, b.y);
  c.stroke();
  const t = progress,
    u = 1 - t;
  oval(
    c,
    a.x * u * u + 2 * x * t * u + b.x * t * t,
    a.y * u * u + 2 * y * t * u + b.y * t * t,
    5,
    5,
    '#fff5a4',
    color,
    2
  );
  c.restore();
}
