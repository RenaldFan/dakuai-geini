import { svg, group, oval, path, pet, heart, sparkle, many } from './mascot.js';
import { garden, petals } from './cottage.js';

export function dedication(search) {
  const q = new URLSearchParams(search);
  const val = (k, n, d) => [...(q.get(k)?.trim() || d)].slice(0, n).join('');
  const from = val('from', 8, '猪猪'),
    to = val('to', 8, '兔兔');
  return [
    '听说能把这 225 块牌全消完的，',
    '都是万里挑一的聪明' + to + '。',
    '藏在最下面的一句悄悄话：',
    '不管世界叠了多少层难题，',
    from + '永远替' + to + '留着空位，',
    '把最好吃的都先挑给你。',
    val('note', 54, ''),
  ].filter(Boolean);
}
export function ending(open) {
  const gem = 'M0 68C-160 -43 -42 -104 0 -50C42 -104 160 -43 0 68Z';
  const heartCard =
    group(0, 9, 1, path(gem, '#d57d34', '#7c422e', 5)) +
    path(gem, 'url(#brass)', '#fffbcb', 5) +
    group(0, -9, 0.61, pet()) +
    group(47, -40, 1.6, sparkle);
  const couple =
    oval(0, 76, 143, 20, '#3d366466') +
    group(-51, -5, 1.16, pet(false, 'love'), 9) +
    group(52, -6, 1.1, pet(true, 'love'), -9) +
    group(-3, -105, 1.4, heart('#ff8296')) +
    many(13, (i) => group(((i * 47) % 288) - 144, 98 - ((i * 29) % 70), 0.1 + (i % 3) * 0.22, sparkle));
  return (
    svg('0 0 390 844', garden(true), 'class="scene" preserveAspectRatio="none"') +
    '<div class="fireworks">' +
    many(3, (i) =>
      svg(
        '-80 -80 160 160',
        many(16, (j) =>
          group(0, 0, 1, path('M0 33V61', 'none', i === 1 ? '#ffaaa1' : '#fff393', 3), j * 22.5)
        )
      )
    ) +
    '</div>' +
    (open
      ? '<div class="embrace">' +
        svg('-170 -144 340 253', couple) +
        '</div><div class="letter"></div><button class="smallBtn endBack" data-act="gallery">回到明信片</button>'
      : '<button class="gem" data-act="flip">' +
        svg('-120 -95 240 195', heartCard) +
        '轻点或划开心形牌</button>') +
    petals()
  );
}
