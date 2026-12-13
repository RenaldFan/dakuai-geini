// Shared vector vocabulary. All coordinates are in local storybook units.
export function svg(view, body, attr = '') {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${view}" stroke-linecap="round" stroke-linejoin="round" ${attr}>${body}</svg>`;
}
export const many = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('');
// Place art in world space first. A CSS animation's transform origin must
// apply only to its inner group, never to the world-to-local scale.
export function group(x, y, s, body, r = 0, attr = '') {
  if (attr.includes('class=')) {
    body = `<g ${attr}>${body}</g>`;
    attr = '';
  }
  return `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})" ${attr}>${body}</g>`;
}
export const oval = (x, y, w, h, col, attr = '') =>
  `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${h}" fill="${col}" ${attr}/>`;
export const path = (d, col, stroke = 'none', width = 2, attr = '') =>
  `<path d="${d}" fill="${col}" stroke="${stroke}" stroke-width="${width}" ${attr}/>`;
export const useArt = (id, x = 0, y = 0, s = 1, r = 0, attr = '') =>
  group(x, y, s, `<use href="#${id}"/>`, r, attr);
export const heart = (fill = 'url(#rose)') => path('M0 9 C-25 -6 -6 -17 0 -6 C7 -17 23 -6 0 9Z', fill);
export const sparkle = path('M0 -12Q1 -1 9 0Q1 1 0 12Q-1 1 -9 0Q-1 -1 0 -12', '#fffce2');
export const star = (col = 'url(#gold)', stroke = '#dd7a24') =>
  path(
    'M-3 -8Q0 -16 3 -8L5 -5L10 -4Q15 -3 11 1L8 4L8 10Q8 14 3 11L0 9L-5 11Q-10 13 -8 7L-8 4L-12 0Q-15 -5 -8 -5L-5 -5Z',
    col,
    stroke,
    1.5,
  );
export const edge = (color, width = 2.5) => `stroke="${color}" stroke-width="${width}"`;
const inks = {
  frost: ['#ffffff', '#f0fbff', '#b4d9f3'],
  milk: ['#fff', '#fff9e9', '#ffd3b6'],
  pork: ['#fff2da', '#ffc3af', '#ff867f'],
  snout: ['#ffbcab', '#ff8b89', '#ee5a66'],
  rose: ['#ff9382', '#ff4155', '#ce2047'],
  gold: ['#fffba4', '#ffcf40', '#ff9226'],
  butter: ['#fff7b3', '#ffda53', '#eb9123'],
  orange: ['#ffdf6e', '#ff9336', '#f65c24'],
  leaf: ['#e0f993', '#85cd54', '#409745'],
  blue: ['#c6e4ff', '#729aff', '#5844bc'],
  lilac: ['#ecbafa', '#ae6ce6', '#653ba5'],
  nut: ['#ffcc85', '#c5743c', '#843d32'],
  blush: ['#ff98a1', '#ff566c00'],
  ice: ['#85d1e0', '#bdf6ef', '#86d8ea'],
  peach: ['#fff4af', '#ff9db3', '#ee6695'],
  pine: ['#6ccdc1', '#218b8b', '#155a71'],
  night: ['#353575', '#6c80c5', '#ffae98'],
  day: ['#6bc5eb', '#b8e9fa', '#ffe5bc'],
  snow: ['#fffdfa', '#eef9ff', '#a8d5ed'],
  wood: ['#ffdb8e', '#dc8547', '#a95335'],
  glow: ['#fffbd8', '#ffe36588', '#ffa04400'],
  water: ['#68bbd6', '#b6f1f1', '#d3fbf8'],
  horizon: ['#fff4cc', '#ffbd9500'],
  skyline: ['#8aaada', '#c7dfed'],
  berry: ['#ff93a2', '#ff4153', '#c82033'],
};
export function palette() {
  return (
    '<defs>' +
    Object.entries(inks)
      .map(([id, list]) => {
        const radial = ['blush', 'glow', 'horizon'].includes(id);
        const tag = radial ? 'radialGradient' : 'linearGradient';
        return (
          `<${tag} id="${id}" ${radial ? '' : 'x2="0.1" y2="1"'}>` +
          list
            .map(
              (v, i) =>
                `<stop offset="${i / (list.length - 1)}" stop-color="${v.slice(0, 7)}" stop-opacity="${v.length === 9 ? parseInt(v.slice(7), 16) / 255 : 1}"/>`,
            )
            .join('') +
          `</${tag}>`
        );
      })
      .join('') +
    '</defs>'
  );
}

const cocoa = '#753834',
  dark = '#48242b',
  cream = '#fff9dd';
const mirror = (body) => body + `<g transform="scale(-1 1)">${body}</g>`;
export function sprig() {
  return (
    path('M0 0Q1 -20 19 -14Q16 1 0 0Z', 'url(#leaf)', '#317552', 1.8) +
    path('M2 -2L12 -10', 'none', '#4a9448', 1.5)
  );
}
function cap(kind) {
  const shine = oval(-8, -10, 5, 2.6, '#ffffffaa');
  const capEdge = edge(cocoa, 2.3);
  switch (kind) {
    case 'berry':
      return (
        path(
          'M-21 -9C-19 -25 17 -27 21 -11Q24 3 5 13Q0 16 -6 13Q-24 3 -21 -9Z',
          'url(#berry)',
          cocoa,
          2.5,
        ) +
        many(8, (i) =>
          oval([-14, -5, 5, 14, -9, 0, 9, 1][i], [-9, -8, -8, -9, 0, 1, 0, 7][i], 1.6, 2.3, '#ffeaa0'),
        ) +
        group(0, -18, 0.85, mirror(sprig()) + path('M-9 0Q0 15 9 0', 'url(#leaf)', '#387141', 2)) +
        shine
      );
    case 'bee':
      return (
        mirror(oval(14, -15, 10, 11, 'url(#frost)', capEdge)) +
        oval(0, -3, 24, 17, 'url(#gold)', capEdge) +
        mirror(path('M8 -18Q16 -4 9 12', 'none', '#633238', 6)) +
        mirror(oval(5, -5, 1.8, 2.6, dark)) +
        shine
      );
    case 'orange':
      return (
        oval(0, -3, 23, 19, 'url(#orange)', capEdge) +
        group(0, -20, 1, sprig(), 12) +
        path('M-5 -17Q0 -15 4 -19M0 -18L-4 -26', 'none', '#875127', 3) +
        shine +
        many(3, (i) => oval(9 + i * 3, 5 - i * 2, 1.2, 1.5, '#de6432'))
      );
    case 'matcha':
      return (
        path(
          'M-24 4Q-27 -6 -15 -8Q-20 -18 -5 -19L-2 -28Q17 -26 16 -10Q28 -7 24 4Q15 15 -17 10Z',
          'url(#leaf)',
          '#476834',
          2.7,
        ) +
        path('M-17 -6Q-7 -3 5 -10M-21 3Q-4 8 13 -2', 'none', '#419c50', 3) +
        group(3, -22, 0.7, sprig(), -5)
      );
    case 'blue':
      return (
        group(-4, -14, 1, sprig()) +
        mirror(
          oval(10, -3, 15, 16, 'url(#blue)', edge('#3f3f85')) +
            group(12, -11, 0.41, star('#434a99', '#454691')) +
            oval(5, -6, 3, 2, '#fff9'),
        ) +
        oval(0, 4, 11, 10, 'url(#blue)', edge('#4b3ea0', 2))
      );
    case 'peach':
      return (
        mirror(group(0, 7, 1.4, sprig(), 25)) +
        path(
          'M0 12C-25 15 -33 -13 -7 -17L-1 -24Q4 -20 12 -17C33 -9 22 16 0 12Z',
          'url(#peach)',
          cocoa,
          2.2,
        ) +
        path('M-3 -11Q4 -8 2 2', 'none', '#ed7c8d', 2.5) +
        shine
      );
    case 'chestnut':
      return (
        path('M-21 5Q-24 -10 -6 -20L0 -25Q25 -14 21 3Q18 14 0 13Q-18 14 -21 5Z', 'url(#nut)', cocoa, 2.6) +
        oval(0, 6, 17, 6, '#ffd779') +
        shine
      );
    case 'nova':
      return (
        path('M-30 7Q-23 3 -19 -8L1 -32L15 -9Q17 2 28 6Q6 16 -30 7Z', 'url(#lilac)', cocoa, 2.5) +
        group(5, -26, 0.87, star()) +
        path('M-23 1Q-1 8 22 0', 'none', '#ffbd39', 5)
      );
    case 'milk':
      return (
        mirror(path('M9 -8L28 -16L25 1L29 10L12 6Z', '#73d2cc', cocoa, 2.3)) +
        oval(0, -3, 16, 15, 'url(#milk)', capEdge) +
        path('M-6 -15L-1 10M3 -14L8 8', 'none', '#ff9c5a', 5)
      );
    case 'cherry':
      return (
        path('M-11 1Q-6 -11 0 -23Q9 -12 12 0', 'none', '#4f7039', 3) +
        group(0, -22, 0.8, sprig(), 50) +
        mirror(oval(12, 1, 12, 13, 'url(#rose)', capEdge) + oval(8, -4, 4, 3, '#fff9'))
      );
    default:
      return '';
  }
}
export function scarf() {
  return (
    path('M21 30Q47 26 60 42L54 43L58 50L49 49L46 55Q33 38 13 42Z', 'url(#rose)', '#a52735', 2.7) +
    path('M-41 20Q-4 40 40 20Q49 38 28 41Q-1 50 -34 39Q-45 34 -41 20Z', 'url(#rose)', '#a52735', 3) +
    path('M-35 28Q-20 36 10 34', 'none', '#ffab87', 3) +
    group(24, 35, 0.9, heart(cream), -12)
  );
}
// Pig and rabbit share the same baseline so the art works from 36px to print size.
export function pet(kind = 'hero', mood = '', look = [0, 0]) {
  const bun = kind === 'bunny',
    hero = kind === 'hero',
    col = bun ? 'url(#milk)' : 'url(#pork)';
  const border = edge(cocoa, 3);
  const ear = bun
    ? group(
        17,
        -35,
        1,
        oval(0, -19, 12, 30, col, border) + oval(0, -19, 6, 22, '#ffabac'),
        14,
        'class="ear"',
      )
    : group(
        32,
        -27,
        1,
        path('M-14 -3Q-6 -21 10 -16Q20 -11 16 10Q5 9 -14 -3', 'url(#pork)', cocoa, 3) +
          path('M-3 -5Q9 -15 10 2Z', '#fb8882'),
        10,
        'class="ear"',
      );
  const color = {
    berry: 'berry',
    orange: 'orange',
    matcha: 'leaf',
    bee: 'butter',
    peach: 'peach',
    blue: 'blue',
    nova: 'lilac',
    milk: 'frost',
    chestnut: 'nut',
    cherry: 'rose',
  }[kind];
  const eye =
    mood === 'happy'
      ? path('M14 1Q20 -11 26 1', 'none', dark, 4.3)
      : oval(19, 0, 4.5, 6, dark) + oval(18, -2, 1.6, 1.8, 'white');
  return (
    mirror(oval(20, 40, 12, 7, col, border)) +
    mirror(ear) +
    path('M-48 4C-49 -24 -30 -39 0 -39C29 -39 47 -24 48 4Q52 42 0 43Q-51 42 -48 4Z', col, cocoa, 3.2) +
    (color
      ? path(
          'M-46 -3Q-40 -37 0 -38Q39 -36 46 -3Q26 -17 0 -19Q-32 -17 -46 -3Z',
          `url(#${color})`,
          cocoa,
          2,
        ) + path('M-35 -19Q-29 -26 -21 -27', 'none', '#fff9', 4)
      : oval(-13, -27, 10, 4, '#fff7')) +
    mirror(oval(31, 11, 14, 10, 'url(#blush)') + oval(29, 8, 2.6, 1.3, '#fff9')) +
    (hero || mood === 'gift' ? scarf() : '') +
    (mood === 'open'
      ? mirror(group(47, 16, 1, oval(0, 0, 17, 9, col, border), -29, 'class="paw"'))
      : mirror(group(35, 28, 1, oval(0, 0, 9, 7, col, border), -28, bun ? 'class="paw"' : ''))) +
    group(...look, 1, mirror(eye), 0, 'class="eyes"') +
    (bun
      ? path('M0 9Q-2 17 -9 11M0 9Q2 17 9 11', 'none', dark, 2.7) +
        oval(0, 6, 4.3, 3, '#b45548') +
        group(
          29,
          -36,
          0.83,
          mirror(path('M0 0Q19 -20 19 6Q18 18 0 6Z', 'url(#rose)', cocoa, 2.8)) +
            oval(0, 2, 6, 6, '#ffbf4a', border),
          20,
        )
      : oval(0, 11, 16, 10.6, 'url(#snout)', edge('#b44f48', 2.5)) +
        mirror(oval(6, 12, 2.8, 4, '#893e39')) +
        oval(-4, 5, 6, 1.6, '#fff8') +
        group(1, -35, 1, cap(kind), -7)) +
    (mood === 'happy' && !bun ? path('M-6 23Q0 30 6 23', 'none', dark, 2.7) : '')
  );
}
