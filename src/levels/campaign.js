import {
  FOUR,
  FIVE,
  colorGoal,
  goal,
  rotate,
  pushPig,
  linkPig,
  pairLayout,
  diameterLayout,
  shareLayout,
  garnish,
} from './templates.js';

export const CHAPTERS = ['早茶开笼', '给兔兔加餐', '同心早茶', '大块留给你'];
export const TABLE_ITEMS = [
  '青瓷茶壶',
  '猪鼻茶盏',
  '兔耳茶盏',
  '桂花蜜罐',
  '竹编小笼',
  '樱桃碟',
  '白玉筷架',
  '一双竹筷',
  '抹茶糕',
  '胡萝卜酥',
  '兰草花瓶',
  '桂花枝',
  '小红灯笼',
  '兔兔围巾',
  '猪猪围裙',
  '暖茶炉',
  '两只团子',
  '流沙大包',
  '团圆桌布',
  '双人茶楼匾',
];
const leaves = (...indices) => garnish(indices);
const chapters = [
  [
    '头笼趁热',
    10,
    [colorGoal(1, 6), colorGoal(0, 5)],
    {
      layout: diameterLayout,
      guide: rotate(2, 1),
      tip: '顺时针拨外圈一格，奶黄排成一线。',
    },
  ],
  [
    '藏在弧里的风',
    10,
    [goal('create', 1, 'wind'), colorGoal(2, 8)],
    {
      layout: ['23020221', '30322011', '31331030'],
      guide: pushPig(4, 12),
      tip: '把正下方的内圈粉猪向外推，连起四只抹茶。',
    },
  ],
  [
    '荷香小垫',
    10,
    [goal('leaf', 5)],
    {
      leaves: leaves(4, 6, 9, 12, 19),
      tip: '消掉荷叶上的猪包，就能揭开一层叶子。',
    },
  ],
  [
    '飞来一笼香',
    10,
    [goal('leaf', 6), goal('create', 1, 'fly'), colorGoal(0, 8)],
    {
      layout: ['13120110', '01311003', '13033133'],
      leaves: leaves(3, 4, 6, 10, 14, 22),
      guide: rotate(0, -2),
      tip: '内圈逆转两格，拼出两圈两瓣的奶黄飞猪。',
    },
  ],
  [
    '隔笼相望',
    10,
    [goal('diameter'), colorGoal(1, 9)],
    {
      layout: diameterLayout,
      guide: rotate(0, -3),
      tip: '内圈逆转三格，两条正对的三连能做流沙猪。',
    },
  ],
  [
    '脆糖咔嚓',
    11,
    [goal('sugar', 4), colorGoal(3, 9)],
    {
      sugars: leaves(3, 8, 13, 19),
      tip: '脆盖跟着转。消邻居或用竹筷，把糖敲开。',
    },
  ],
  [
    '分兔兔一半',
    10,
    [goal('combo'), goal('leaf', 7)],
    {
      layout: shareLayout,
      specials: [[8, 'wind', 0]],
      leaves: leaves(0, 3, 8, 11, 16, 17, 21),
      guide: { type: 'share', from: 8, to: 16 },
      tip: '用分一半，把正上方中圈的旋风分给外圈，再合击。',
    },
  ],
  [
    '琥珀脆糖',
    12,
    [goal('leaf', 8), goal('sugar', 3)],
    {
      leaves: leaves(0, 2, 7, 8, 11, 14, 19, 20),
      sugars: [
        [6, 2],
        [12, 2],
        [17, 1],
      ],
      specials: [[3, 'bomb', 1]],
      tip: '轻点特种猪看范围，再点一次，热浪就出笼了。',
    },
  ],
  [
    '一圈金黄',
    11,
    [goal('create', 1, 'king'), colorGoal(2, 11)],
    {
      layout: ['10230022', '22031223', '23301311'],
      guide: pushPig(7, 15),
      tip: '把左上方内圈抹茶推向中圈，跨过顶端凑五连。',
    },
  ],
  [
    '两双小翅膀',
    11,
    [goal('leaf', 9), goal('sugar', 5)],
    {
      leaves: leaves(0, 1, 3, 5, 9, 10, 12, 18, 22),
      sugars: leaves(6, 11, 15, 20, 23),
      specials: [
        [8, 'fly', 3],
        [16, 'bomb', 1],
      ],
      guide: linkPig(8, 16),
      tip: '依次点击上方飞猪和流沙猪，送一团热浪过去。',
    },
  ],
  [
    '同心一盏',
    12,
    [goal('leaf', 8), colorGoal(4, 10)],
    {
      dishes: [
        [0, 14],
        [4, 20],
      ],
      leaves: leaves(0, 4, 6, 10, 14, 17, 20, 22),
      tip: '同纹小碟隔空相连，碰一端，另一端也会响。',
    },
  ],
  [
    '竹扣初开',
    12,
    [goal('lock', 2), goal('leaf', 7)],
    {
      layout: ['12002013', '12030103', '01332431'],
      locks: [8, 15],
      dishes: [[16, 4]],
      leaves: leaves(0, 4, 5, 8, 13, 15, 22),
      guide: rotate(2, 1),
      tip: '中圈被扣住了。外圈顺转一格，同时打开两扣。',
    },
  ],
  [
    '桂花糖雨',
    9,
    [goal('sugar', 6), goal('leaf', 9)],
    {
      leaves: leaves(1, 2, 4, 6, 8, 12, 17, 19, 21),
      sugars: garnish([0, 5, 9, 14, 16, 22], 2),
      dishes: [
        [4, 9],
        [6, 16],
      ],
    },
  ],
  [
    '两层荷香',
    10,
    [goal('leaf', 10), goal('lock', 2)],
    {
      leaves: garnish([0, 2, 3, 5, 8, 11, 13, 16, 19, 22], 2),
      locks: [18, 23],
      dishes: [
        [8, 18],
        [3, 23],
      ],
    },
  ],
  [
    '给你留一口',
    12,
    [colorGoal(4, 14), goal('lock', 3), goal('sugar', 5)],
    {
      locks: [8, 10, 13],
      dishes: [
        [2, 8],
        [5, 13],
        [17, 10],
      ],
      sugars: garnish([1, 6, 11, 19, 22], 2),
      specials: [[12, 'fly', 4]],
    },
  ],
  [
    '兔耳包到啦',
    8,
    [goal('carrot'), goal('leaf', 8)],
    {
      carrots: [16],
      leaves: leaves(0, 2, 4, 6, 8, 10, 13, 20),
      specials: [[6, 'fly', 3]],
      tip: '兔耳包跟圈走。清空它靠圆心的两格，就能送到碟里。',
    },
  ],
  [
    '竹影成双',
    9,
    [goal('carrot', 2), goal('sugar', 5), goal('lock', 2)],
    {
      carrots: [16, 20],
      locks: [8, 12],
      sugars: garnish([0, 4, 10, 13, 22], 2),
      dishes: [
        [3, 8],
        [6, 12],
      ],
    },
  ],
  [
    '双碟接力',
    10,
    [goal('carrot', 2), goal('leaf', 11), goal('lock', 3)],
    {
      carrots: [18, 23],
      locks: [0, 3, 6],
      leaves: garnish([0, 2, 4, 6, 7, 9, 10, 14, 15, 17, 21], 2),
      dishes: [
        [8, 0],
        [11, 3],
        [13, 6],
      ],
    },
  ],
  [
    '最后一把竹钥匙',
    11,
    [goal('carrot', 2), goal('leaf', 12), goal('sugar', 6)],
    {
      carrots: [17, 22],
      locks: [9, 11, 14],
      sugars: garnish([1, 4, 6, 10, 16, 20], 2),
      leaves: garnish([0, 1, 3, 5, 6, 8, 9, 11, 13, 15, 19, 23], 2),
      dishes: [
        [0, 9],
        [2, 14],
        [18, 11],
      ],
      tip: '先看兔耳包的去路。用同心碟替中圈松扣，给双份早茶让路。',
    },
  ],
  [
    '大块留给你',
    10,
    [goal('carrot', 2), goal('leaf', 12), goal('lock', 3)],
    {
      carrots: [16, 20],
      locks: [9, 12, 15],
      leaves: garnish([0, 2, 3, 5, 6, 8, 10, 12, 13, 16, 18, 23], 2),
      dishes: [
        [4, 9],
        [6, 12],
        [19, 15],
      ],
      specials: [
        [2, 'wind', 4],
        [3, 'bomb', 0],
        [14, 'fly', 2],
        [21, 'king'],
      ],
      guide: linkPig(2, 3),
      tip: '把右侧相邻的旋风和流沙碰在一起，开最后一笼。',
    },
  ],
];
export const CAMPAIGN_LEVELS = chapters.map(([name, moves, goals, settings], k) => ({
  id: k + 1,
  chapter: Math.floor(k / 5) + 1,
  name,
  moves,
  goals,
  mode: 'campaign',
  colors: k < 10 ? FOUR : FIVE,
  sectors: 8,
  seed: k === 18 ? 1926 : 101 * (k + 1),
  rewardItem: { id: k + 1, name: TABLE_ITEMS[k] },
  ...settings,
}));
