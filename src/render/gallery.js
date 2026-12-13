import { svg, path, oval, group, many, heart, sparkle, star, pet, useArt } from './mascot.js';
import { prop } from './sprites.js';
import { embrace } from './finale.js';
import { icon } from './icons.js';
import { CARDS, ENDINGS } from '../levels/campaign.js';

const captions = [
  '把初雪装进口袋，等你伸手来牵。',
  '数到三，最先找到的一定是你。',
  '泡一壶月光，听你慢慢讲今天。',
  '滑了好远好远，终于抱到你。',
  '今天也有一件好事，和你一起。',
];
function vignette(i) {
  switch (i) {
    case 0:
      return (
        useArt('lodge', 240, 103, 0.87) +
        path('M23 156Q130 208 255 139M41 166Q124 183 262 141', 'none', '#fff', 4) +
        group(95, 123, 0.88, pet(), 14) +
        group(188, 118, 0.9, pet('bunny', 'happy'), -9) +
        group(139, 69, 1, heart(), 12)
      );
    case 1:
      return (
        many(8, (j) => useArt('fir', j * 45, 126, 1 + (j % 2) * 0.4)) +
        group(210, 102, 1, pet('bunny'), 17) +
        group(86, 137, 0.72, pet('hero', 'happy'), -19) +
        many(4, (k) =>
          group(
            [33, 141, 250, 285][k],
            [157, 145, 159, 153][k],
            k % 2 ? 1.56 : 2.62,
            prop('/'),
            k * 9 - 10,
          ),
        )
      );
    case 2:
      return (
        useArt('lodge', 77, 91, 0.77) +
        oval(158, 147, 153, 53, 'url(#wood)') +
        oval(158, 141, 147, 41, '#53a4af') +
        group(119, 121, 0.9, pet('hero', 'happy'), 8) +
        group(203, 119, 0.95, pet('bunny', 'happy'), -9) +
        path('M16 147Q105 136 156 144T301 147Q189 221 16 147Z', 'url(#ice)') +
        many(9, (k) => oval(k * 41, 145 + (k % 3) * 8, 27, 11, '#fff9')) +
        many(4, (k) => path(`M${k * 70 + 33} 135c-18 -27 19 -24 3 -50`, 'none', '#fff8', 5))
      );
    case 3:
      return (
        many(
          4,
          (k) =>
            path(`M${50 + k * 72} 23l-41 20`, 'none', '#fff8', 2) + group(50 + k * 72, 23, 1, star(), 24),
        ) +
        oval(155, 154, 181, 42, 'url(#ice)') +
        group(156, 128, 1.07, embrace()) +
        useArt('lamp', 29, 138, 1.3) +
        useArt('lamp', 290, 141, 1.5)
      );
    default:
      return (
        useArt('lodge', 142, 104, 1) +
        group(108, 121, 0.85, pet(), -12) +
        group(206, 125, 0.86, pet('bunny'), 7) +
        group(156, 136, 1.4, prop('basket')) +
        many(5, (k) =>
          group(
            41 + k * 59,
            165 + (k % 2) * 8,
            0.45,
            pet(['berry', 'blue', 'bee', 'matcha', 'cherry'][k]),
            k * 4 - 9,
          ),
        )
      );
  }
}
export function postcard(i) {
  return svg(
    '0 0 312 194',
    path('M0 0H312V194H0Z', i === 2 || i === 3 ? 'url(#night)' : 'url(#day)') +
      oval(248, 44, 71, 66, 'url(#glow)') +
      oval(248, 44, 23, 23, '#fff5be') +
      many(31, (j) => group((j * 67) % 313, (j * 39) % 160, (j % 4) * 0.13 + 0.15, sparkle)) +
      path('M0 86Q87 50 156 88T312 72V194H0Z', 'url(#snow)') +
      useArt('fir', 18, 111, 1.33) +
      useArt('fir', 280, 106, 0.94) +
      useArt('fir', 302, 118, 1.3) +
      vignette(i) +
      many(23, (j) => oval((j * 43 + 16) % 311, (j * 79 + 6) % 190, 2, 2, '#fffb')) +
      useArt('holly', 18, 180, 1.14) +
      useArt('holly', 294, 181, 1.12),
  );
}
export function album(cards) {
  return (
    '<div class="album">' +
    CARDS.map((name, i) => {
      const open = cards.includes(i);
      return `<button class="print ${open ? '' : 'sealed'}" data-card="${i}" ${open ? '' : 'disabled'}><div>${open ? postcard(i) : icon('locked', 35)}</div><b>${name}</b>${open ? '' : '<small>' + (i === 4 ? '完成每日奇遇' : '第 ' + ENDINGS[i] + ' 关') + '解锁</small>'}</button>`;
    }).join('') +
    '</div>'
  );
}
export function cardView(i) {
  return '<div class="letter">' + postcard(i) + '<p>' + captions[i] + '</p></div>';
}
