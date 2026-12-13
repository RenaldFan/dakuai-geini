import { svg, group, path, oval, heart, clover, flower, pet, teaCup, many } from './mascot.js';
export function icon(name) {
  const brown = '#743f25';
  const pen = (d, col = 'none', w = 3) => path(d, col, brown, w);
  const icons = {
    settings: () =>
      many(8, (i) => group(0, 0, 1, pen('M-4 -11L-3 -20H3L4 -11', '#f8bf68'), 45 * i)) +
      oval(0, 0, 15, 15, '#ffcf6d', 'stroke="#743f25" stroke-width="3"') +
      oval(0, 0, 6, 6, '#fffbe4', 'stroke="#743f25" stroke-width="3"'),
    help: () => pen('M-11 -8C-9 -23 18 -18 10 -5C8 0 0 -1 0 5', 'none', 6) + oval(0, 15, 3.5, 3.5, brown),
    home: () =>
      pen('M-15 -5V16H15V-5', 'url(#straw)') +
      pen('M-21 -3L0 -20L21 -3L17 2L0 -11L-17 2Z', 'url(#scarf)') +
      group(0, 6, 0.72, heart('#fffbe3')),
    back: () => pen('M9 -15L-9 0L9 15', 'none', 6),
    reset: () => pen('M-14 -8A16 16 0 1 1 -13 10M-15 -18V-6L-4 -8', 'none', 5),
    play: () => pen('M-11 -16Q-10 -20 -5 -17L17 -3Q21 0 17 4L-6 18Q-12 20 -12 14Z', '#fff9cb'),
    calendar: () =>
      pen('M-19 -14H19V18H-19Z', '#fffcdf') +
      pen('M-19 -15H19V-5H-19Z', '#ff8166') +
      pen('M-10 -20V-11M10 -20V-11', 'none', 4) +
      group(0, 6, 0.83, heart('#f85c59')),
    gallery: () =>
      group(
        0,
        0,
        1,
        pen('M-21 -16H21V16H-21Z', '#fff9da') +
          pen('M-21 -16L0 3L21 -16M-21 16L-7 -2M21 16L7 -2') +
          group(0, 3, 0.9, heart()),
        -10
      ),
    levels: () =>
      pen('M-20 -12L-7 -19L6 -12L20 -19V12L6 19L-7 12L-20 19Z', 'url(#straw)') +
      pen('M-7 -14V9M6 15V-8') +
      group(8, -7, 0.97, clover()),
    move: () =>
      pen('M-13 4C-12 -25 12 -25 13 4', 'none', 5) +
      pen('M-20 -3H20L15 17H-15Z', 'url(#straw)') +
      pen('M-21 -5H21V0H-21Z', '#ffb94e') +
      pen('M-10 4L-8 13M10 4L8 13') +
      group(0, 6, 0.65, heart('#ff7860')),
    undo: () => pen('M-22 -4L0 -20V-11Q24 -10 17 19Q13 4 0 4V12Z', 'url(#mint)'),
    shuffle: () =>
      group(
        0,
        0,
        1,
        pen('M0 4V22', 'none', 6) +
          pen('M0 10C-34 6 -19 -22 0 -21C20 -20 32 7 0 10Z', 'url(#tea)') +
          pen('M0 10L-12 -8M0 10V-16M0 10L12 -8', 'none', 2) +
          group(11, -10, 0.72, flower('#ff7979')),
        26
      ),
    gold: () =>
      pen('M-21 -11L-10 -3L0 -19L11 -3L22 -11L16 14H-16Z', 'url(#brass)') +
      group(0, 3, 0.63, heart('#fa704e')),
    silver: () =>
      pen('M-14 19L-8 -10H8L14 19L0 14Z', '#58aecb') +
      oval(0, -3, 16, 16, '#e3f6fa', 'stroke="#69412a" stroke-width="3"') +
      group(0, -4, 0.95, heart('#859eb5')),
    lock: () =>
      pen('M-11 2V-6A11 11 0 1 1 11 -6V2', 'none', 5) +
      pen('M-16 -3H16V17H-16Z', '#f5c780') +
      oval(0, 6, 3, 5, brown),
    pig: () => group(0, -3, 0.33, pet()),
    tea: () => group(0, 0, 0.93, teaCup()),
    close: () => pen('M-11 -11L11 11M-11 11L11 -11', 'none', 5),
  };
  return svg('-25 -25 50 50', icons[name](), 'aria-hidden="true"');
}
