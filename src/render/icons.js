import { svg, path, oval, group, star, heart, edge } from './mascot.js';
const cocoaLine = '#854131';
const stroke = (d) => path(d, 'none', cocoaLine, 2.8);
const book =
  path('M-12 -11H8Q13 -11 13 -7V10H-10Q-13 10 -13 6Z', 'url(#rose)', cocoaLine, 2) +
  path('M-8 -10V10M-12 6H11', 'none', '#ffdeac', 2) +
  group(2, -2, 0.61, heart('#fffbd3'));
const icons = {
  back: stroke('M8 -10L-5 0L8 10M-3 0H12'),
  home:
    path('M-11 0V12H11V0M-14 1L0 -12L14 1', 'url(#wood)', cocoaLine, 2.6) +
    path('M-3 12V4H3V12', '#fff9cf'),
  sound:
    path('M-13 -5H-7L1 -12V12L-7 5H-13Z', 'url(#orange)', cocoaLine, 2) +
    stroke('M6 -5Q11 0 6 5M10 -10Q19 0 10 10'),
  mute: path('M-13 -5H-7L1 -12V12L-7 5H-13Z', '#dfae82', cocoaLine, 2) + stroke('M6 -4L14 4M6 4L14 -4'),
  help:
    oval(0, 0, 12, 12, 'url(#gold)', edge(cocoaLine, 2)) +
    stroke('M-4 -4Q-4 -9 1 -8C8 -7 4 -1 1 0L0 2M0 7v.1'),
  gallery: book,
  daily:
    path('M-13 -9H13V12H-13Z', 'url(#milk)', cocoaLine, 2) +
    path('M-12 -8H12V-3H-12Z', '#ff625c') +
    stroke('M-7 -12V-7M7 -12V-7') +
    group(0, 4, 0.56, star()),
  undo: stroke('M-11 -5H2C17 -5 16 11 3 11H-4M-5 -12L-12 -5L-5 2'),
  reset: stroke('M9 -5A11 11 0 1 0 10 4M10 -12V-4H2'),
  hint:
    path('M-5 7C-5 0 -11 1 -11 -4A11 10 0 1 1 11 -4C11 2 5 2 5 7Z', 'url(#gold)', cocoaLine, 2) +
    stroke('M-4 11H4M-2 14H2') +
    group(0, -3, 0.55, heart()),
  levels: group(
    0,
    0,
    1,
    [-7, 7].flatMap((x) => [-7, 7].map((y) => oval(x, y, 5, 5, 'url(#gold)', edge(cocoaLine, 2)))).join(''),
  ),
  play: path('M-8 -10Q-8 -14 -3 -12L12 -2Q15 0 12 3L-3 12Q-8 14 -8 9Z', '#fff9d8', '#ca5425', 1.4),
  close: stroke('M-8 -8L8 8M-8 8L8 -8'),
  star: star(),
  love: heart(),
  locked:
    stroke('M-7 -1V-6A7 7 0 1 1 7 -6V0') +
    path('M-10 -2H10V12H-10Z', 'url(#wood)', cocoaLine, 2) +
    oval(0, 5, 2, 3, 'white'),
  crown:
    path('M-12 9L-15 -8L-6 -2L0 -13L6 -2L15 -8L12 9Z', 'url(#gold)', cocoaLine, 2) +
    group(0, 3, 0.5, heart()),
};
export const icon = (key, n = 25) =>
  svg('-18 -18 36 36', icons[key] || '', `width="${n}" height="${n}" aria-hidden="true"`);
