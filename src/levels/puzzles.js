import {
  FOUR,
  FIVE,
  goal,
  rotate,
  linkPig,
  pairLayout,
  diameterLayout,
  shareLayout,
  garnish,
} from './templates.js';

const riddles = [
  [
    '双扣藏粉霞',
    [goal('lock', 2), goal('create', 1, 'wind')],
    {
      layout: pairLayout,
      locks: [8, 15],
      dishes: [[16, 4]],
      tip: '同时开双扣，再借同心碟做出旋风猪。',
      guide: rotate(2, 1),
    },
  ],
  [
    '隔碟穿心',
    [goal('diameter')],
    {
      layout: diameterLayout,
      tip: '让两条径向三连正好相隔半圈。',
      guide: rotate(0, -3),
    },
  ],
  [
    '空投流沙',
    [goal('lock', 3), goal('combo', 1, 'bomb+fly')],
    {
      layout: diameterLayout,
      specials: [
        [9, 'fly', 3],
        [17, 'bomb', 0],
      ],
      locks: [7, 0, 1],
      dishes: [[12, 4]],
      tip: '让飞猪带着爆浆出发，一次解开三枚竹扣。',
      guide: linkPig(9, 17),
    },
  ],
  [
    '两圈都是你的',
    [goal('leaf', 16), goal('combo', 1, 'wind+wind')],
    {
      layout: shareLayout,
      leaves: garnish(Array.from({ length: 16 }, (_, i) => 8 + i)),
      specials: [[8, 'wind', 0]],
      tools: { chopsticks: 0, share: 1, fan: 0 },
      guide: { type: 'share', from: 8, to: 16 },
      tip: '先免费分一半，再让两圈旋风同时起飞。',
    },
  ],
  [
    '十瓣开花',
    [goal('double'), goal('lock', 2)],
    {
      sectors: 10,
      layout: ['2302022130', '3220113132', '1030101300'],
      locks: [17, 18],
      guide: rotate(2, 1),
      tip: '十瓣大笼，找出能一转同时穿过两枚卡扣的方向。',
    },
  ],
  [
    '双份送到碗里',
    [goal('carrot', 2)],
    {
      moves: 2,
      sectors: 10,
      carrots: [20, 25],
      locks: [10, 15],
      dishes: [
        [2, 10],
        [7, 15],
      ],
      specials: [
        [0, 'bomb', 1],
        [5, 'bomb', 2],
      ],
      colors: FIVE,
      tip: '两只兔耳包隔笼相望，给它们各清出一条路。',
    },
  ],
];
export const PUZZLE_LEVELS = riddles.map(([name, goals, opts], k) => ({
  id: 'p' + (k + 1),
  name,
  goals,
  mode: 'puzzle',
  moves: 1,
  sectors: 8,
  colors: FOUR,
  seed: 310 + k,
  tools: { share: 0, fan: 0, chopsticks: 0 },
  ...opts,
}));
