/**
 * 游戏核心枚举、配色与静态配置（零 DOM 依赖）。
 */

export const PIECE_TYPES = [
  {
    id: 0,
    key: 'strawberry',
    name: '草莓夹心饼',
    short: '草莓',
    color: '#F56676',
    dark: '#C94254',
    light: '#FFB2BC',
    cream: '#FFF1F3',
  },
  {
    id: 1,
    key: 'lemon',
    name: '柠檬星星酥',
    short: '柠檬',
    color: '#F4BC39',
    dark: '#C78E16',
    light: '#FFE79A',
    cream: '#FFF9DF',
  },
  {
    id: 2,
    key: 'matcha',
    name: '抹茶小叶饼',
    short: '抹茶',
    color: '#58B887',
    dark: '#33885E',
    light: '#A2E5C1',
    cream: '#ECFAF2',
  },
  {
    id: 3,
    key: 'blueberry',
    name: '蓝莓圆挞',
    short: '蓝莓',
    color: '#5E97E5',
    dark: '#376CB5',
    light: '#A8CBFA',
    cream: '#EDF5FF',
  },
  {
    id: 4,
    key: 'taro',
    name: '香芋千层派',
    short: '香芋',
    color: '#AA81DD',
    dark: '#7B52B0',
    light: '#D9C0F7',
    cream: '#F6EEFF',
  },
];

export const SPECIAL = {
  NONE: null,
  LINE_H: 'line_h',
  LINE_V: 'line_v',
  BOMB: 'bomb',
  PLANE: 'plane',
  RAINBOW: 'rainbow',
};

export const SPECIAL_NAMES = {
  line_h: '横擀面棒饼',
  line_v: '竖擀面棒饼',
  bomb: '爆浆泡芙',
  plane: '猫爪飞饼',
  rainbow: '彩虹糖罐',
};

export const PLACEMAT_STYLES = {
  1: { id: 1, key: 'heart', name: '爱心餐垫', color: '#F38B9E', border: '#D45770', fill: '#FFE7EC' },
  2: { id: 2, key: 'moon', name: '月亮餐垫', color: '#E9B954', border: '#B98520', fill: '#FFF5D6' },
  3: { id: 3, key: 'flower', name: '小花餐垫', color: '#83B8E8', border: '#4A82B8', fill: '#E8F3FF' },
};

export const TOOL_KEYS = {
  SPOON: 'spoon',
  SHUFFLE: 'shuffle',
  SHARE: 'share',
};

export const DIRS = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];

export function isLineSpecial(special) {
  return special === SPECIAL.LINE_H || special === SPECIAL.LINE_V;
}

export function isShareableSpecial(special) {
  return (
    special === SPECIAL.LINE_H ||
    special === SPECIAL.LINE_V ||
    special === SPECIAL.BOMB ||
    special === SPECIAL.PLANE
  );
}

export function cellKey(r, c) {
  return `${r},${c}`;
}

export function parseCellKey(key) {
  const [r, c] = key.split(',').map(Number);
  return { r, c };
}
