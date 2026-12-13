export function burst(c, p, dt, love) {
  const t = Math.min(1, dt / 420);
  for (let i = 0; i < (love ? 44 : 26); i++) {
    const a = i * 2.4,
      r = (45 + (i % 6) * 14) * (1 - (1 - t) ** 3);
    c.save();
    c.translate(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r * 0.72 - 68 * t + 60 * t * t);
    c.rotate(a * t);
    c.globalAlpha = 1 - t * t;
    c.fillStyle = ['#fffabb', '#ffc525', '#ff6283', '#fff'][i % 4];
    c.fill(
      new Path2D(
        i % 3 === 2 || (love && i % 2)
          ? 'M0 6C-14 -3 -4 -10 0 -4C4 -10 14 -3 0 6Z'
          : 'M0 -8L2 -2L7 0L2 2L0 8L-2 2L-7 0L-2 -2Z'
      )
    );
    c.restore();
  }
}
