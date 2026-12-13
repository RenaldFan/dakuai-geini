import { path, oval, group, edge, many, heart, star, sparkle } from './mascot.js';
const cocoaInk = '#874234';
export function prop(type, open = false) {
  const brown = edge(cocoaInk, 2);
  const shadow = oval(0, 12, 19, 5, '#3c819950');
  switch (type) {
    case '*':
      return (
        shadow +
        path('M-17 -8Q-15 -14 13 -13L18 10Q17 16 -15 14Z', 'url(#gold)', cocoaInk, 2) +
        many(6, (i) => path(`M${i * 5 - 13} -10l2 21`, 'none', '#dd882e', 1.4)) +
        path('M-17 0Q0 4 16 0M-17 5Q0 8 17 5', 'none', '#ae572a', 2.7) +
        path('M-9 -10L-14 -17M-4 -11L-5 -18M2 -12L8 -19', 'none', '#d17a22', 2.5)
      );
    case '/':
    case '\\':
      return (
        shadow +
        oval(0, 5, 10, 11, 'url(#milk)', brown) +
        path('M-18 -1C-16 -24 16 -24 18 -1Q18 6 0 5Q-18 6 -18 -1Z', 'url(#rose)', cocoaInk, 2) +
        oval(-8, -8, 4, 3, '#fffdd8') +
        oval(7, -7, 3.5, 4, '#fffdd8') +
        group(
          0,
          0,
          1,
          path('M-12 13L12 -13', 'none', '#723437', 6) + path('M-12 13L12 -13', 'none', '#fff7b1', 3),
          type === '/' ? 0 : 90,
        )
      );
    case '1':
    case '2':
      return (
        oval(0, 3, 18, 13, type === '1' ? 'url(#lilac)' : 'url(#blue)', brown) +
        oval(0, 2, 14, 9, '#40345b') +
        path('M-11 4Q0 -7 9 2Q10 6 2 6Q-4 6 -3 3', 'none', '#fbccff', 2) +
        group(0, -11, 0.5, star()) +
        group(-8, -10, 1, oval(0, -4, 3, 7, 'white', brown), -27) +
        group(8, -10, 1, oval(0, -4, 3, 7, 'white', brown), 27)
      );
    case 'B':
      return (
        oval(0, 1, 20, 19, 'url(#glow)') +
        group(0, 0, 1.35, star()) +
        path('M3 -9L-6 1H0L-3 9L6 -2H1Z', '#fffbde', '#cc6317', 1.3)
      );
    case 'H':
      return (
        path(
          'M-15 -7Q-11 -15 4 -11Q21 -9 16 1Q21 13 7 10Q-3 17 -13 9Q-22 5 -15 -7',
          'url(#gold)',
          '#ce7125',
          2,
        ) + path('M-10 -5Q0 -9 8 -5M-6 5Q2 9 11 3', 'none', '#fff7b7', 2.5)
      );
    case 'C':
    case 'c':
      return (
        oval(0, 0, 17, 17, 'url(#frost)', edge('#72b6d4', 1.6)) +
        many(6, (i) => group(0, 0, 1, path('M0 0V-13M-4 -9L0 -6L4 -9', 'none', '#61acce', 1.8), 60 * i)) +
        (type === 'c' ? path('M-11 -14L2 -3L-5 3L11 14', 'none', '#9262a9', 3) : '')
      );
    case 'L':
      return (
        shadow +
        oval(0, 4, 18, 12, 'url(#leaf)', edge('#497c42', 2)) +
        many(5, (i) =>
          group(0, 4, 1, path('M0 4Q-12 -4 0 -20Q12 -4 0 4Z', 'url(#peach)', '#ab4667', 1.4), i * 38 - 76),
        ) +
        oval(0, 5, 5, 4, 'url(#gold)')
      );
    case 'basket':
      return (
        path('M-15 -4Q-10 -31 0 -21Q12 -31 16 -4', 'none', '#904723', 4) +
        path('M-19 -3H19L14 13H-15Z', 'url(#wood)', cocoaInk, 2) +
        path('M-12 2L11 9M-9 9L12 2', 'none', '#ffc979', 2) +
        group(0, 3, 0.77, heart())
      );
    case 'R':
      return (
        (open
          ? oval(0, 0, 40, 40, 'url(#glow)') +
            many(8, (i) => group(0, 0, 1, group(0, 25, 0.42, sparkle), i * 45))
          : '') +
        oval(0, 5, 20, 15, 'url(#wood)', brown) +
        oval(0, 2, 18, 12, 'url(#milk)') +
        oval(0, 7, 12, 6, '#ffb9a1')
      );
    default:
      return '';
  }
}
