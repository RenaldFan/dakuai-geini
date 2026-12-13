const gradients = {
  peach: ['#fff1dd', '#ffc2b0', '#f78480'],
  milk: ['#fff', '#fff9e8', '#ffdfb8'],
  ear: ['#ffb198', '#ff6780'],
  scarf: ['#ff9772', '#f64335', '#c3212c'],
  mint: ['#cff781', '#74cd76', '#32a37a'],
  straw: ['#ffef99', '#ffc956', '#da7735'],
  sky: ['#60cfef', '#a9e9f5', '#fff7cd'],
  meadow: ['#f2f991', '#bcdf59', '#77c34c'],
  distant: ['#c7e98b', '#74cb82', '#6bb49c'],
  hedge: ['#b8e449', '#76c645', '#37945c'],
  bush: ['#87d237', '#42a649', '#16734d'],
  cherry: ['#fff3cf', '#ffa9a1', '#fc7882'],
  twilight: ['#172456', '#474b99', '#efac96'],
  board: ['#ffdc81', '#efa240', '#c8692b'],
  glaze: ['#fffef6', '#ffedd1', '#ffc681'],
  tea: ['#e1ffc9', '#a9df82', '#67ba84'],
  petal: ['#fff5db', '#ffeaca', '#f4b861'],
  brass: ['#fff9bd', '#ffd454', '#ff9630'],
};
export function palette() {
  return (
    '<defs>' +
    Object.entries(gradients)
      .map(
        ([id, list]) =>
          `<linearGradient id="${id}" x2="0" y2="1">${list.map((v, i) => `<stop offset="${i / (list.length - 1)}" stop-color="${v}"/>`).join('')}</linearGradient>`
      )
      .join('') +
    '<radialGradient id="blush"><stop stop-color="#ff5d6e"/><stop offset="1" stop-color="#ff8093" stop-opacity=".16"/></radialGradient></defs>'
  );
}
export function svg(view, body, attr = '') {
  return `<svg xmlns="http://www.w3.org/2000/svg" ${attr} viewBox="${view}" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
}
export function group(x, y, s, content, r = 0, attr = '') {
  return `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})" ${attr}>${content}</g>`;
}
export function oval(x, y, w, h, col, attr = '') {
  return `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${h}" fill="${col}" ${attr}/>`;
}
export function path(d, col, stroke = 'none', width = 2) {
  return `<path d="${d}" fill="${col}" stroke="${stroke}" stroke-width="${width}"/>`;
}
export function many(n, fn) {
  return Array.from({ length: n }, (_, i) => fn(i)).join('');
}
export const heart = (fill = '#ff6b72') => path('M0 9C-23 -5 -5 -16 0 -6C6 -16 22 -5 0 9Z', fill);
export const sparkle = path('M0 -12Q1 -1 8 0Q1 1 0 12Q-1 1 -8 0Q-1 -1 0 -12', '#fff6ab', '#fff', 1);
export function flower(col = '#fffdf4', n = 5) {
  return (
    many(n, (i) => group(0, 0, 1, oval(0, -5, 3.6, 5.5, col), (i * 360) / n)) +
    oval(0, 0, 3.5, 3.5, '#ffb92e')
  );
}
export function clover() {
  return (
    path('M0 0Q-4 14 -11 16', 'none', '#439455', 2.5) +
    many(3, (i) => group(0, 0, 1, group(0, -7, 0.8, heart('url(#hedge)')), 120 * i))
  );
}
const cocoa = '#693425',
  eye = '#492521';
function bow() {
  return (
    path('M0 0Q-28 -24 -22 7Q-25 18 1 6Q26 22 23 3Q28 -25 0 0Z', 'url(#scarf)', cocoa, 2.2) +
    path('M-13 1L-6 3M7 3L13 0', 'none', '#ac2535', 2) +
    oval(0, 3, 6, 7, '#ff765b', 'stroke="#91332d" stroke-width="2"') +
    oval(-15, -5, 4, 2, '#ffd990')
  );
}
function strawHat() {
  return (
    oval(0, 0, 59, 14, 'url(#straw)', 'stroke="#90422a" stroke-width="3"') +
    path('M-40 0Q-35 -35 -14 -34H12Q35 -36 40 0Q13 12 -40 0', 'url(#straw)', '#90422a', 2.7) +
    path('M-37 -13Q0 -5 36 -13L39 -3Q4 8 -40 -3Z', '#65a84c', '#82502f', 1.8) +
    many(8, (i) => path('M' + (-25 + i * 7) + ' -24l3 4', 'none', '#df9042', 1.6)) +
    group(34, -11, 1.2, flower()) +
    path('M-54 1Q-8 19 55 1', 'none', '#ffeda2', 3)
  );
}
// Origin at the center of the cheeks, body below. Expressions also animate in the HUD.
export function pet(rabbit = false, mood = 'joy', hat = false) {
  const fur = rabbit ? 'url(#milk)' : 'url(#peach)',
    outline = 'stroke="' + cocoa + '" stroke-width="3.2"';
  const smile = mood === 'love' || mood === 'cheer';
  const ears = rabbit
    ? many(2, (i) =>
        group(
          i ? 25 : -25,
          -38,
          1,
          oval(0, -26, 13, 38, fur, outline) + oval(0, -27, 7, 28, 'url(#ear)'),
          i ? 13 : -13
        )
      )
    : path('M-48 -14Q-72 -66 -21 -38M48 -14Q72 -66 21 -38', 'url(#ear)', cocoa, 3);
  const face = many(2, (i) => {
    const x = i ? 23 : -23;
    return (
      oval(x * 1.49, 9, 13, 9, 'url(#blush)') +
      path(`M${x * 1.49 - 4} 11l2 -4m3 4l2 -4`, 'none', '#ffdac4', 1.6) +
      group(
        x,
        -3,
        1,
        smile
          ? path('M-6 2Q0 -8 6 2', 'none', eye, 4)
          : `<g class="blink">${oval(0, 0, 5.3, 7.4, eye) + oval(-1.5, -3, 2.2, 2.6, 'white') + oval(2, 3, 0.9, 1.1, '#ffc88e')}</g>`
      ) +
      (mood === 'worry' ? group(x, -17, 1, path('M-5 0Q0 0 5 -4', 'none', cocoa, 2.7), i ? 32 : 0) : '')
    );
  });
  return (
    oval(0, 47, 39, 32, fur, outline) +
    oval(0, 53, 24, 20, '#fff5d4') +
    path('M-36 25L-30 43L5 50L35 35L37 22Z', rabbit ? 'url(#scarf)' : 'url(#mint)', cocoa, 3) +
    group(29, 40, 0.65, rabbit ? bow() : clover(), -19) +
    `<g class="ears">${ears}</g>` +
    path('M-54 0C-54 -62 54 -62 54 0C60 52 -60 52 -54 0Z', fur, cocoa, 3.4) +
    path('M-42 -19Q-32 -34 -14 -35', 'none', '#fff9dc', 4) +
    face +
    (rabbit
      ? path('M-10 11Q-4 18 0 10Q4 18 10 11', 'none', cocoa, 2.8) +
        oval(0, 7, 4.8, 3.4, '#b95343') +
        group(30, -41, 0.93, bow(), 23)
      : oval(0, 8, 17, 12, 'url(#ear)', 'stroke="#a8423c" stroke-width="2.4"') +
        oval(-6, 8, 2.7, 4.6, '#893033') +
        oval(6, 8, 2.7, 4.6, '#893033') +
        oval(-5, 1, 4, 1.6, '#ffe9cc') +
        path('M-6 24Q0 29 6 24', 'none', cocoa, 2.4)) +
    (hat ? group(-9, -38, 0.9, strawHat(), -11) : '') +
    many(2, (i) => group(i ? 29 : -29, 49, 0.98, oval(0, 0, 13, 11, fur, outline), i ? -34 : 34)) +
    many(2, (i) =>
      group(
        i ? 29 : -29,
        68,
        0.95,
        oval(0, 0, 15, 12, fur, outline) + oval(0, 1, 7, 5, '#ffa494'),
        i ? -16 : 16
      )
    ) +
    (mood === 'worry' && !rabbit
      ? path('M43 -34Q24 -10 44 -10Q62 -10 43 -34Z', '#82e7fa', cocoa, 2) + oval(40, -18, 2, 3, 'white')
      : '') +
    (mood === 'cheer' ? group(56, -29, 1, sparkle) + group(-59, -14, 0.85, sparkle) : '')
  );
}
export function teaCup() {
  return (
    path('M-20 0Q-20 20 0 20Q21 20 20 0Z', 'url(#tea)', cocoa, 2.5) +
    oval(0, 0, 20, 6, '#f7ffdc', 'stroke="#683c25" stroke-width="2"') +
    oval(0, 1, 16, 3.8, '#879313') +
    group(0, 11, 0.46, heart('#fefbcd')) +
    path('M-5 -10C-14 -20 2 -17 -4 -27M6 -9Q1 -13 8 -20', 'none', '#fffff4', 2.8)
  );
}
export function logo() {
  const text = (col, stroke, w, y) =>
    `<text x="0" y="${y}" fill="${col}" stroke="${stroke}" stroke-width="${w}" paint-order="stroke" font-size="72" font-weight="1000" text-anchor="middle" font-family="PingFang SC,sans-serif">`;
  return group(
    195,
    0,
    1,
    many(4, (i) => {
      const ch = '猪了个猪'[i],
        glyph = (...a) => text(...a) + ch + '</text>';
      return group(
        (i - 1.5) * 74,
        i === 0 || i === 3 ? 7 : 0,
        i === 0 || i === 3 ? 1.08 : 0.96,
        glyph('#93461f', '#924523', 17, 8) +
          glyph('#f8aa57', '#74361b', 16, 3) +
          glyph('#fff9da', '#fffee8', 11, 2) +
          glyph(i === 1 || i === 2 ? '#ffb52c' : '#ff7979', '#773117', 5, 0) +
          glyph(
            i === 1 || i === 2 ? '#ffb52c' : '#ff7979',
            i === 1 || i === 2 ? '#ffb52c' : '#ff7979',
            1.6,
            0
          ),
        [-10, -4, 3, 10][i]
      );
    }) +
      group(-130, -65, 1.55, clover(), -16) +
      group(119, -63, 1.08, flower()) +
      group(140, -52, 0.6, flower('#ffb580')) +
      group(
        0,
        46,
        1,
        path(
          'M-125 -10L-148 -9L-140 2L-148 17L-92 13L-92 -6M125 -10L148 -9L140 2L148 17L92 13L92 -6',
          '#ed7430',
          '#91421e',
          2.5
        ) +
          path('M-118 -18Q0 -26 118 -18L116 13Q0 6 -116 13Z', 'url(#straw)', '#88401d', 2.6) +
          '<text y="1.5" text-anchor="middle" font-size="18" font-weight="900" letter-spacing="3" fill="#78311b">猪猪叠叠大茶园</text>' +
          group(-95, -4, 0.6, flower()) +
          group(95, -4, 0.6, flower())
      )
  );
}
