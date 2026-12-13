import {
  svg,
  palette,
  path,
  oval,
  group,
  edge,
  many,
  heart,
  star,
  sparkle,
  pet,
  useArt,
  sprig,
} from './mascot.js';
const bark = '#894633';
const iceEdge = '#86bad6';
function fir() {
  return (
    oval(0, 0, 33, 6, '#468dbb44') +
    path('M0 0V-64', 'none', bark, 9) +
    many(3, (i) =>
      group(
        0,
        -9 - i * 23,
        1 - 0.18 * i,
        path(
          'M-36 0Q-11 -43 0 -53Q18 -36 36 -1Q34 8 18 3Q10 11 -3 5Q-20 11 -36 0Z',
          'url(#pine)',
          '#347e84',
          2,
        ) +
          path(
            'M-35 -9Q-20 -25 -6 -52Q1 -63 8 -48Q17 -31 35 -12Q41 -2 27 -1Q21 0 17 -5Q10 6 0 -2Q-10 4 -18 -3Q-42 4 -35 -9Z',
            'url(#snow)',
            iceEdge,
            1.3,
          ) +
          oval(-14, -15, 7, 4, 'white') +
          oval(9, -21, 3, 3, 'white'),
      ),
    )
  );
}
export function lantern() {
  return (
    oval(0, 0, 32, 34, 'url(#glow)') +
    path('M-4 -10V-16Q0 -23 4 -16V-10', 'none', bark, 2) +
    path('M-9 -11H9L7 9H-7Z', 'url(#gold)', bark, 2) +
    path('M0 -8V7', 'none', '#fffbd5', 4) +
    path('M-12 -10L-6 -16H6L12 -10Z M-8 9H8L9 12H-9Z', 'url(#rose)', bark, 2) +
    oval(-1, -16, 8, 2.6, 'white')
  );
}
export function holly() {
  return (
    many(5, (i) => group(0, 0, 1, sprig(), i * 52 - 145)) +
    many(3, (i) =>
      group(
        [-6, 5, 0][i],
        [1, -1, -8][i],
        1,
        oval(0, 0, 6, 6, 'url(#berry)', edge('#a63636', 1.3)) + oval(-1, -3, 2, 1.5, 'white'),
      ),
    )
  );
}
function lodge() {
  const windowPane =
    path('M-12 0V-24Q-10 -32 0 -32Q12 -32 12 -24V0Z', 'url(#gold)', bark, 4) +
    path('M0 -30V0M-10 -14H10', 'none', bark, 2.8) +
    oval(0, -14, 32, 30, 'url(#glow)') +
    oval(0, 2, 18, 4, 'white');
  return (
    oval(5, 0, 83, 12, '#91bddc77') +
    many(3, (i) => oval(32 + i * 10, -117 - i * 10, 10 + i * 3, 8 + i * 2, '#fff9')) +
    path('M25 -60V-102H40V-55', 'url(#wood)', bark, 3) +
    oval(32, -102, 13, 5, 'white') +
    path('M-63 0V-47L-7 -99L66 -45V0Z', 'url(#wood)', bark, 3) +
    many(5, (i) => path('M-62 ' + (-4 - i * 10) + 'h127', 'none', '#9d482e', 2)) +
    path('M-75 -40L-13 -105Q-6 -112 3 -104L78 -43Q85 -28 63 -34L-7 -88L-62 -35Z', 'url(#rose)', bark, 4) +
    path(
      'M-78 -50L-17 -113Q-9 -120 1 -114L81 -54Q88 -42 75 -43L60 -51Q51 -48 46 -61L13 -87Q4 -83 -1 -96Q-8 -104 -13 -99L-50 -62Q-55 -47 -63 -51Q-85 -32 -78 -50Z',
      'url(#snow)',
      iceEdge,
      2,
    ) +
    group(-33, -10, 1, windowPane) +
    group(35, -9, 0.9, windowPane) +
    group(-6, -54, 0.64, windowPane) +
    path('M-11 1V-30Q0 -42 13 -31V1Z', '#b94737', bark, 3) +
    oval(6, -15, 2, 2, '#ffde4c') +
    group(0, -25, 0.55, holly()) +
    oval(-40, 0, 32, 6, 'url(#snow)') +
    oval(42, 1, 32, 6, 'url(#snow)')
  );
}
export function sceneDefs() {
  return (
    palette() +
    '<defs>' +
    Object.entries({ fir: fir(), lodge: lodge(), lamp: lantern(), holly: holly(), glint: sparkle })
      .map(([id, art]) => `<g id="${id}">${art}</g>`)
      .join('') +
    '</defs>'
  );
}
export function lights(y = 0) {
  return group(
    0,
    y,
    1,
    path('M-10 0Q194 84 400 0', 'none', '#715038', 2.5) +
      many(15, (i) => {
        const x = i * 28;
        return group(
          x,
          4 + 38 * (1 - ((x - 195) / 205) ** 2),
          1,
          path('M0 -1v9', 'none', bark, 2) +
            oval(0, 11, 17, 17, 'url(#glow)') +
            oval(0, 11, 4.6, 6, ['#fff199', '#fe8271', '#ffda58', '#fffef1'][i % 4], edge('#ffe398', 1.5)) +
            oval(-1, 9, 1.7, 2, 'white'),
          14 - i * 2,
        );
      }),
  );
}
export function landscape(h, night = false, home = false) {
  const y = home ? h * 0.46 : Math.min(h * 0.35, 275);
  return (
    `<path d="M0 0H390V${h}H0Z" fill="url(#snow)"/><rect width="390" height="${y + 40}" fill="url(#${night ? 'night' : 'day'})"/>` +
    oval(277, y - 70, 180, 184, 'url(#horizon)') +
    oval(280, y - 73, 33, 33, '#fff6cb') +
    many(36, (i) => group((i * 157) % 393, (i * 107) % (y - 50), 0.13 + (i % 5) * 0.05, sparkle)) +
    group(
      0,
      y,
      1,
      many(4, (k) =>
        group(
          20 + 113 * k,
          -110 - (k % 2) * 38,
          1,
          oval(3, 0, 55, 10, '#fff8') + oval(-14, -5, 22, 14, '#fff9') + oval(11, -9, 19, 15, '#fff8'),
        ),
      ) +
        path('M-10 0V-76Q61 -178 147 -68Q180 -123 235 -70Q333 -158 403 -62V20Z', 'url(#skyline)') +
        path(
          'M-10 -66Q58 -184 149 -68L99 -84L81 -74L63 -92L44 -75L26 -91Z M235 -70Q333 -158 403 -62L347 -78L335 -89L309 -79L291 -91Z',
          '#edfaff',
        ) +
        many(16, (i) =>
          group(i * 29, -27 + (i % 3) * 8, 0.46 + (i % 4) * 0.09, useArt('fir'), 0, 'opacity=".63"'),
        ) +
        path('M-10 -35Q120 -55 210 -18Q294 -50 400 -40V50H-10Z', 'url(#snow)') +
        useArt('lodge', 294, -13, home ? 0.99 : 0.74) +
        [
          [12, 3, 1.45],
          [61, -8, 1.12],
          [104, -15, 0.65],
          [365, -3, 1.3],
          [391, 14, 1],
          [238, -14, 0.68],
        ]
          .map((a) => useArt('fir', ...a))
          .join('') +
        path('M-23 -12Q60 -25 123 1T315 0Q373 -20 413 -3V62H-23Z', 'url(#snow)') +
        many(9, (i) => oval(27 + i * 47, 24 + 7 * Math.sin(i * 2), 29, 11, '#e4f6ff')) +
        useArt('holly', 28, 14, 0.85) +
        useArt('holly', 356, 7, 1),
    ) +
    many(74, (i) => oval((i * 67 + 12) % 391, (i * 97 + 29) % h, (i % 3) + 1, (i % 3) + 1, '#ffffffaa')) +
    group(
      0,
      h,
      1,
      path('M0 -85Q160 -42 390 -93V0H0Z', '#fcfcff') +
        useArt('fir', -16, -27, 1.5) +
        useArt('fir', 399, -5, 1.64) +
        path('M-20 -54Q21 -53 66 -16Q129 -37 184 -12Q340 -64 419 -36V8H-20Z', 'url(#snow)') +
        useArt('holly', 24, -32, 1.2) +
        useArt('holly', 362, -38, 1.18),
    )
  );
}
export function snowTitle(y, scale = 1) {
  const letters = [...'猪猪滑滑贴']
    .map((ch, i) => {
      const t = i - 2;
      return group(
        t * 61,
        5 * t * t,
        1,
        [
          ['#a44134', 16, 6],
          ['#fff8dc', 14, 1],
          ['#b13d2e', 7, 1],
          ['url(#gold)', 0, 0],
        ]
          .map(
            ([fill, w, dy], j) =>
              `<text text-anchor="middle" font-size="60" font-weight="1000" y="${dy}" fill="${j === 3 && i >= 2 ? 'url(#milk)' : fill}" stroke="${w ? fill : 'none'}" stroke-width="${w}">${ch}</text>`,
          )
          .join(''),
        t * 5,
      );
    })
    .join('');
  return group(
    195,
    y,
    scale,
    letters +
      many(3, (i) =>
        group(
          [-116, -15, 111][i],
          [-42, -60, -45][i],
          1,
          path(
            'M-21 2Q-21 -7 -9 -6Q-2 -15 9 -8Q22 -8 21 1Q18 6 10 3Q6 9 -3 2Q-20 5 -21 2',
            'url(#snow)',
            iceEdge,
            1.2,
          ),
          i * 10 - 11,
        ),
      ) +
      group(-167, -29, 0.9, star(), -23) +
      group(162, -42, 1.1, heart(), 26) +
      group(158, -15, 0.7, sparkle),
  );
}
export function welcome(y, cover = false) {
  return group(
    0,
    y,
    1,
    oval(195, 19, 233, 130, 'url(#water)', edge('#ffffff', 8)) +
      many(11, (i) => oval((i * 93) % 400, i * 13 - 57, (i % 3) * 11 + 14, 2, '#fff9')) +
      path('M-8 37Q57 101 139 16M-8 46Q57 113 147 22M165 73Q262 103 402 -3', 'none', '#fff9', 3) +
      useArt('lamp', 22, -62, 1.18) +
      useArt('lamp', 359, -75, 1.04) +
      many(16, (i) => useArt('glint', (i * 79) % 388, ((i * 37) % 165) - 74, 0.27 + 0.12 * (i % 4))) +
      oval(121, 46, 64, 11, '#357ba64d') +
      oval(267, 47, 68, 12, '#357ba64d') +
      group(111, -9, 1.25, pet('hero', 'happy', [2, 0]), 10, 'class="greet"') +
      group(263, -9, 1.25, pet('bunny', cover ? 'happy' : '', [-1, 0]), -9, 'id="homeBunny"') +
      group(177, -76, 1.52, heart(), -12, 'class="love"') +
      group(193, -98, 0.77, heart('#ff816f'), 14) +
      many(3, (i) =>
        group(
          [48, 186, 335][i],
          [69, 81, 68][i],
          0.63,
          oval(0, 47, 51, 8, '#3e86ab44') + pet(['bee', 'berry', 'matcha'][i]),
          [10, -5, -9][i],
        ),
      ),
  );
}
export function coverArt() {
  return svg(
    '0 0 390 390',
    sceneDefs() +
      group(0, 0, 1, landscape(409, false, true)) +
      lights(-19) +
      snowTitle(95, 0.94) +
      welcome(268, true) +
      useArt('holly', 11, 360, 1.4) +
      useArt('holly', 375, 364, 1.6),
    'width="960" height="960" style="font-family:PingFang SC, sans-serif"',
  );
}
