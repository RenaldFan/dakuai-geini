import {
  oval,
  path,
  group,
  flower,
  clover,
  sparkle,
  heart,
  pet,
  teaCup,
  many,
  logo,
  svg,
  palette,
} from './mascot.js';

function cloud(x, y, s) {
  return group(
    x,
    y,
    s,
    path('M-74 3Q-74 -10 -52 -8Q-46 -32 -20 -25C-7 -64 44 -59 46 -22Q70 -29 72 -8Q98 -9 96 3Z', '#fffef0') +
      path('M-64 5Q10 2 77 5L58 9H-42Z', '#fffcde'),
    0,
    'class="cloud"'
  );
}
function pavilion() {
  let frame =
    path('M-41 0H40V8H-41ZM-32 -49H-25V2H-32ZM27 -49H34V2H27ZM-10 -48H-6V0H-10Z', '#b2592b', '#834023') +
    path('M-43 -42H43L38 -32H-39Z', '#ffc569', '#a8552d') +
    path('M-56 -46Q-33 -39 -1 -78Q30 -43 56 -46Q51 -36 0 -39Q-50 -36 -56 -46Z', 'url(#bush)', '#377057', 3);
  return (
    frame +
    many(7, (i) => path('M0 -72L' + (i - 3) * 13 + ' -45', 'none', '#94ca5e', 1.7)) +
    oval(0, -79, 4, 7, '#eb9543') +
    path('M-42 -16H42V-12H-42Z', '#f78a42', '#914a2e') +
    many(2, (i) =>
      group(i ? 38 : -38, -25, 1, oval(0, 0, 6, 8, 'url(#scarf)') + path('M0 8v4', 'none', '#eba437'))
    )
  );
}
function bloomTree() {
  return (
    path(
      'M-20 240Q41 90 -19 -5L18 -12Q56 60 47 92Q55 62 108 48L110 59Q43 85 57 171L66 231Z',
      '#a45c32',
      '#80462a',
      3
    ) +
    path('M30 210Q53 166 29 89M48 143Q51 91 87 65', 'none', '#c78140', 6) +
    many(15, (i) =>
      oval(i * 11 - 35, Math.sin(i * 0.82) * 22 + 20 - i * 0.29, 41 - i * 0.65, 42 - i * 0.9, 'url(#cherry)')
    ) +
    many(33, (i) =>
      group(
        (i * 41) % 155,
        ((i * 73) % 93) - 24,
        0.24 + (i % 4) * 0.18,
        flower(i % 3 ? '#fff1ce' : '#ff8994'),
        i * 19
      )
    )
  );
}
export function garden(night = false) {
  const sky =
    path('M0 0H390V844H0Z', night ? 'url(#twilight)' : 'url(#sky)') +
    (night
      ? oval(300, 103, 63, 63, '#ffffce15') +
        oval(300, 103, 49, 49, '#ffffce19') +
        oval(300, 103, 36, 36, '#fff5be') +
        many(57, (i) => group((i * 137) % 390, (i * 73) % 339, 0.12 + (i % 5) * 0.06, sparkle))
      : oval(280, 161, 97, 97, '#fff9cb33') +
        oval(280, 161, 82, 82, '#fff9cb4d') +
        oval(280, 161, 61, 61, '#fff7c1') +
        cloud(59, 150, 0.88) +
        cloud(325, 215, 0.88) +
        cloud(202, 224, 0.47) +
        cloud(346, 55, 0.5) +
        cloud(-10, 65, 0.37) +
        path('M217 61q7 -2 10 5q1 -7 9 -8M241 77q5 -2 8 3q0 -6 6 -7', 'none', '#fffef3', 2.5));
  const hills =
    path('M0 182Q63 178 130 250Q215 166 318 257Q366 198 390 180V471H0Z', 'url(#distant)') +
    path('M0 325Q123 242 216 296Q315 244 390 272V844H0Z', 'url(#meadow)') +
    many(14, (i) =>
      group(
        i * 32 - 10,
        282 + Math.sin(i) * 17,
        0.56 + (i % 4) * 0.11,
        oval(0, 0, 25, 23, 'url(#hedge)') + oval(15, 5, 16, 13, '#8ecf4c')
      )
    ) +
    group(307, 288, 0.93, pavilion()) +
    many(4, (i) =>
      path(
        `M-10 ${278 + i * 32} Q124 ${261 + i * 33} 248 ${374 + i * 40} L229 ${404 + i * 42} Q102 ${296 + i * 31} -10 ${296 + i * 32}Z`,
        i % 2 ? 'url(#bush)' : 'url(#hedge)',
        '#c6e450',
        3
      )
    ) +
    many(3, (i) =>
      path(
        `M410 ${288 + i * 32} Q280 ${262 + i * 38} 101 ${387 + i * 52} L112 ${423 + i * 42} Q248 ${316 + i * 33} 405 ${309 + i * 34}Z`,
        'url(#hedge)',
        '#d7ec6a',
        4
      )
    ) +
    path('M0 366Q195 295 390 365V844H0Z', 'url(#meadow)') +
    path('M0 646Q228 538 390 649V844H0Z', 'url(#hedge)') +
    path('M0 730Q181 656 390 765V844H0Z', '#a2ce46') +
    many(96, (i) =>
      group(
        (i * 89) % 390,
        355 + ((i * 107) % 484),
        0.38 + (i % 4) * 0.22,
        path('M-6 -4L-2 0L0 -9L2 0L6 -4', 'none', i % 2 ? '#fff29988' : '#5ea3375e', 2.4),
        (i % 7) - 3
      )
    ) +
    group(-14, 129, 0.89, bloomTree()) +
    group(393, 116, '-.6 .6', bloomTree()) +
    many(18, (i) => group(i % 2 ? 393 : -3, 376 + i * 29, 1, oval(0, 0, 20 + i * 2.9, 45, 'url(#bush)'))) +
    many(46, (i) =>
      group(
        i % 2 ? 388 - ((i * 47) % 69) : (i * 43) % 67,
        357 + ((i * 137) % 479),
        0.38 + (i % 6) * 0.14,
        i % 3 ? flower(['#ffb8af', '#fffbe6', '#fffcd7', '#fff38b'][i % 4]) : clover(),
        i * 27
      )
    ) +
    many(28, (i) => group((i * 89) % 390, (i * 137) % 844, 0.12 + (i % 6) * 0.12, sparkle));
  return (
    sky + hills + (night ? path('M0 248Q65 211 138 248Q220 199 304 247L390 194V844H0Z', '#1a255b70') : '')
  );
}
export function picnic() {
  const rug =
    oval(0, 54, 154, 28, '#46742855') +
    path('M-114 13L104 11L157 62L-142 74Z', '#fff8d5', '#cf7145', 2) +
    many(14, (i) => path('M' + (-109 + i * 16) + ' 15L' + (-130 + i * 21) + ' 68', 'none', '#fa706b75', 8)) +
    many(4, (i) =>
      path('M' + (-113 - 7 * i) + ' ' + (24 + i * 14) + 'l' + (230 + 18 * i) + ' -6', 'none', '#ff79707a', 7)
    );
  return (
    rug +
    group(-55, -35, 1.18, '<g class="bounce">' + pet(false, 'joy', true) + '</g>', -7) +
    group(58, -39, 1.12, '<g class="bounce bunny">' + pet(true) + '</g>', 9) +
    group(4, -129, 1.42, '<g class="pulse">' + heart('#ff5165') + '</g>', -9) +
    group(-8, -108, 0.63, heart('#ff8f85'), 13) +
    group(-53, 48, 1, teaCup()) +
    group(59, 48, 1, teaCup()) +
    oval(0, 58, 35, 10, '#b06833') +
    oval(0, 55, 35, 9, '#ffcf66') +
    many(3, (i) =>
      group(
        [0, -12, 12][i],
        [37, 48, 48][i],
        0.82,
        oval(0, 0, 16, 13, ['#ff96a6', '#fff7d5', '#a7ce4c'][i], 'stroke="#994222" stroke-width="2.5"') +
          oval(-5, -6, 4, 2, '#fffcec')
      )
    ) +
    group(112, -108, 0.84, sparkle) +
    group(-130, -37, 1, sparkle)
  );
}
export function petals() {
  return (
    '<div class="petals">' +
    many(
      12,
      (i) =>
        `<i style="left:${(i * 71) % 100}%;animation-duration:${8 + (i % 6)}s;animation-delay:-${i * 1.79}s"></i>`
    ) +
    '</div>'
  );
}
export function coverArt() {
  return svg(
    '0 0 390 390',
    palette() +
      group(0, -40, '1 .79', garden()) +
      group(18, 108, 0.91, logo()) +
      group(195, 308, 1, picnic()),
    'width="960" height="960"'
  );
}
