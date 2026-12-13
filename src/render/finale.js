import { svg, path, oval, group, many, heart, sparkle, star, pet } from './mascot.js';
export function embrace() {
  return (
    oval(0, 44, 99, 12, '#61334333') +
    group(-45, 0, 1, pet('hero', 'happy'), 13, 'class="snuggle"') +
    group(42, -3, 1.05, pet('bunny', 'happy'), -12, 'class="snuggle-right"') +
    path('M33 24Q12 43 -15 26Q-23 9 -6 13L11 17', 'url(#milk)', '#814335', 2.7) +
    group(4, 13, 0.93, heart(), 14) +
    group(-4, -58, 1.6, heart(), -8, 'class="love"')
  );
}
export function finale(count, last) {
  return svg(
    '0 0 312 212',
    oval(156, 100, 173, 155, 'url(#glow)') +
      many(4, (j) =>
        group(
          [44, 250, 72, 282][j],
          [66, 100, 164, 45][j],
          1,
          many(12, (i) =>
            group(
              0,
              0,
              1,
              path('M0 -13V-29', 'none', i % 2 ? '#ff8e41' : '#ffd030', 2.6) +
                group(0, -37, 0.46, i % 2 ? sparkle : heart()),
              30 * i,
            ),
          ),
          0,
          `class="burst" style="animation-delay:-${j * 0.62}s"`,
        ),
      ) +
      group(156, 144, 1, embrace()) +
      many(3, (i) =>
        group(
          156 + (i - 1) * 62,
          i === 1 ? 31 : 46,
          i === 1 ? 2.15 : 1.8,
          i < count ? star() : star('#e2c9b3', '#cca88c'),
          (i - 1) * 14,
          'class="prize"',
        ),
      ) +
      (last
        ? many(14, (i) => group(7 + i * 23, 112 + 76 * Math.cos(i * 4), 0.5, star(), 0, 'class="love"'))
        : ''),
  );
}
