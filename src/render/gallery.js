import { group, oval, path, svg, flower, clover, pet, teaCup, heart, sparkle, many } from './mascot.js';

const postcards = [
  ['初见春风', '茶园这么大，偏偏先看见你。', '#8adff4', '#b8df51'],
  ['桃花雨', '花瓣落在你鼻尖，我忘了许愿。', '#ffb6c5', '#ffe490'],
  ['竹林听风', '风穿过竹林，替我说了一声想你。', '#9de4b0', '#76c29a'],
  ['冰糖小铺', '这一炉最甜的两颗，都是你的。', '#ffbc7d', '#f19b64'],
  ['荷塘夏夜', '一片荷叶，刚好够两个人躲雨。', '#89dfe2', '#38bdb6'],
  ['丰收时分', '胡萝卜归你，洗胡萝卜的活归我。', '#ffdd74', '#9bc95f'],
  ['一起远足', '你想走的那条小路，我也好奇。', '#8ac9fa', '#9bb86d'],
  ['晴空来信', '你寄来的云朵，今天飘到我头顶。', '#76caf8', '#88d1ec'],
  ['月下热茶', '月亮升起来了，茶还替你温着。', '#555891', '#716a9e'],
  ['橘子晚霞', '晚霞分你一半，明天的也分你。', '#fe8889', '#9769a8'],
  ['银河秋千', '数到第一百颗星，还是你最亮。', '#2c3979', '#766bc4'],
  ['心的形状', '我最喜欢的风景，是靠在一起的我们。', '#263974', '#7860ae'],
];
function motif(i) {
  switch (i) {
    case 0:
      return group(28, 64, 1.4, clover()) + group(162, 36, 1, sparkle);
    case 1:
      return many(9, (j) => group(j * 26, 18 + Math.sin(j) * 9, 1.75, flower('#ff8796')));
    case 2:
      return many(6, (j) =>
        group(
          [6, 24, 41, 161, 178, 193][j],
          0,
          1,
          path('M0 0v120M0 44L-14 25M0 56L18 34', 'none', '#4d9757', 6),
          j - 3
        )
      );
    case 3:
      return many(7, (j) =>
        group(j * 32, 0, 1, path('M-16 0H16V23Q0 42 -16 23Z', j % 2 ? '#fff0b5' : '#ed6356'))
      );
    case 4:
      return (
        oval(100, 27, 71, 14, '#459d62') +
        path('M150 90Q142 34 99 25', 'none', '#24776a', 3) +
        group(29, 108, 1.5, flower('#ff9abf'))
      );
    case 5:
      return many(4, (j) =>
        group(16 + j * 53, 113, 0.8, path('M-12 0Q0 -10 12 0L0 27Z', '#ff8527', '#ac4c1c') + clover(), 18)
      );
    case 6:
      return (
        path('M-10 85L45 13L92 91L152 6L217 90', '#417faa') +
        path('M22 43L45 13L60 38L45 30Z M129 38L152 6L172 32L152 23Z', 'white')
      );
    case 7:
      return many(4, (j) =>
        path(
          `M${15 + j * 7} 95C10 ${-8 + j * 10} 185 ${-8 + j * 10} ${185 - j * 7} 95`,
          'none',
          ['#ff7674', '#ffda73', '#a1dc5b', '#5fbeed'][j],
          8
        )
      );
    case 8:
      return oval(45, 38, 27, 27, '#fff4bb');
    case 9:
      return (
        oval(98, 61, 45, 45, '#ffe479') +
        many(5, (j) => path(`M${j * 25} ${73 + j * 8}h77`, 'none', '#fff3a6', 3))
      );
    case 10:
      return path('M46 0V110H156V0', 'none', '#fac478', 4) + path('M30 111H170', 'none', '#a76349', 8);
    default:
      return (
        group(100, 35, 2.2, heart('#ff8d98')) +
        many(4, (j) => group(j % 2 ? 173 : 25, 19 + j * 28, 0.6, sparkle))
      );
  }
}
// The camera, poses and foreground props travel with the story.
function friends(i) {
  const pig = (x, y, s, angle, hat = false) => group(x, y, s, pet(false, i % 3 ? 'joy' : 'love', hat), angle);
  const bunny = (x, y, s, angle) => group(x, y, s, pet(true, i % 2 ? 'love' : 'joy'), angle);
  const bench =
    path('M0 101H200V134H0Z', '#d17846', '#7c4329', 3) +
    path('M0 112H200M18 124H69M118 121H183', 'none', '#ffbc65', 3);
  switch (i) {
    case 0:
      return pig(70, 77, 0.63, -8, true) + bunny(132, 78, 0.55, 9) + group(100, 46, 0.76, heart());
    case 1:
      return (
        bunny(63, 88, 0.75, -9) +
        pig(140, 86, 0.75, 11) +
        group(132, 91, 0.68, flower('#ff9eb3')) +
        many(12, (j) => group((j * 71) % 200, (j * 23) % 122, 0.75, oval(0, 0, 3, 7, '#fff2dbc9'), j * 71))
      );
    case 2:
      return pig(104, 60, 0.56, 14) + bunny(61, 78, 0.61, -13) + group(138, 90, 1.35, clover());
    case 3:
      return (
        pig(62, 72, 0.64, 6) +
        bunny(136, 74, 0.61, -7) +
        bench +
        many(5, (j) =>
          group(
            34 + j * 32,
            104,
            0.9,
            oval(0, 0, 17, 13, j % 2 ? '#fca0ae' : '#fff0bb', 'stroke="#9c572f" stroke-width="2"') +
              oval(-5, -7, 5, 2, 'white')
          )
        )
      );
    case 4:
      return (
        oval(94, 111, 76, 14, '#98e56c') +
        pig(67, 78, 0.48, -11) +
        bunny(116, 76, 0.48, 12) +
        oval(142, 117, 33, 6, '#7ccd5b')
      );
    case 5:
      return (
        pig(134, 79, 0.61, -9, true) +
        bunny(66, 68, 0.56, 14) +
        group(
          99,
          102,
          0.92,
          path('M-12 -8Q0 -21 12 -8L0 27Z', '#ff8527', '#ac4c1c') + group(0, -16, 1, clover()),
          51
        )
      );
    case 6:
      return pig(65, 93, 0.48, -14, true) + bunny(128, 66, 0.54, 11) + group(100, 39, 0.64, sparkle);
    case 7:
      return (
        pig(71, 71, 0.49, -13) +
        bunny(124, 76, 0.45, 13) +
        many(7, (j) => oval(j * 32, 123 - (j % 2) * 9, 26, 26, '#fffcf1')) +
        group(
          99,
          95,
          1,
          path('M-17 -11H17V11H-17ZM-17 -11L0 2L17 -11', '#fff7cd', '#af6039') + group(0, 1, 0.65, heart()),
          -9
        )
      );
    case 8:
      return (
        pig(84, 82, 0.57, 7) +
        bunny(143, 84, 0.59, -6) +
        bench +
        group(75, 103, 0.88, teaCup()) +
        group(143, 103, 0.88, teaCup())
      );
    case 9:
      return pig(122, 91, 0.47, 12) + bunny(78, 91, 0.42, -12) + group(100, 63, 0.62, heart('#fff1b4'));
    case 10:
      return pig(78, 69, 0.54, -8) + bunny(129, 71, 0.5, 9) + group(98, 37, 0.85, sparkle);
    default:
      return pig(57, 91, 0.88, 8) + bunny(145, 87, 0.77, -12) + group(91, 30, 1, heart());
  }
}
export function postcard(i) {
  const [name, note, sky, hill] = postcards[i],
    night = i >= 8;
  const art =
    path('M0 0H200V134H0Z', sky) +
    oval(132, 45, 104, 27, '#fff9ce22') +
    many(14, (j) =>
      group(
        (i * 27 + j * 41) % 200,
        (j * 37) % 86,
        0.15 + (j % 4) * 0.095,
        night ? sparkle : flower('#fffeeb')
      )
    ) +
    oval(155, 113, 135, 50, hill) +
    oval(37, 122, 126, 39, hill) +
    motif(i) +
    friends(i) +
    many(4, (j) =>
      group(
        j % 2 ? 177 : 24,
        89 + j * 11,
        0.56 + (j % 3) * 0.23,
        i === 2 ? clover() : flower(j % 2 ? '#ffb6a2' : '#fff6bf'),
        i * 19
      )
    );
  return { name, note, art: svg('0 0 200 134', art) };
}
