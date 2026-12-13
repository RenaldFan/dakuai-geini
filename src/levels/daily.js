/**
 * 「每日甜点」确定性日期挑战生成器 + 「慢慢消」无尽放松模式配置。
 */
import { BOARD_TEMPLATES } from './templates.js';
import { SeededRng, hashStringToSeed } from '../engine/rng.js';

export function getTodayKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createDailyLevel(dateKey = getTodayKey()) {
  const seed = hashStringToSeed(`dakuai-daily-${dateKey}`);
  const rng = new SeededRng(seed);

  const templateKeys = ['B_7x7', 'C_ROUND', 'D_BOWTIE', 'E_CAT'];
  const tKey = rng.pick(templateKeys);
  const template = BOARD_TEMPLATES[tKey];

  const activeCells = [];
  for (let r = 0; r < template.length; r++) {
    for (let c = 0; c < template[0].length; c++) {
      if (template[r][c] !== '#') activeCells.push([r, c]);
    }
  }
  rng.shuffleInPlace(activeCells);

  const variant = rng.nextInt(3);
  const cream = [];
  const shells = [];
  const placemats = [];
  const goals = [];

  if (variant === 0) {
    // 奶油 + 糖壳 + 一对餐垫
    const creamCount = 14;
    const shellCount = 6;
    for (let i = 0; i < creamCount; i++) {
      cream.push({ r: activeCells[i][0], c: activeCells[i][1], layers: 1 });
    }
    for (let i = creamCount; i < creamCount + shellCount; i++) {
      shells.push({ r: activeCells[i][0], c: activeCells[i][1], layers: 1 });
    }
    placemats.push({ pairId: 1, a: activeCells[0], b: activeCells[creamCount] });
    goals.push({ type: 'cream', target: creamCount });
    goals.push({ type: 'shell', target: shellCount });
  } else if (variant === 1) {
    // 双色大丰收 + 奶油
    const c1 = rng.nextInt(5);
    const c2 = (c1 + 1 + rng.nextInt(4)) % 5;
    const creamCount = 12;
    for (let i = 0; i < creamCount; i++) {
      cream.push({ r: activeCells[i][0], c: activeCells[i][1], layers: 1 });
    }
    placemats.push({ pairId: 1, a: activeCells[0], b: activeCells[activeCells.length - 1] });
    goals.push({ type: 'cream', target: creamCount });
    goals.push({ type: 'color', color: c1, target: 18 });
    goals.push({ type: 'color', color: c2, target: 18 });
  } else {
    // 热牛奶 + 奶油（仅选 B_7x7 / C_ROUND 确保完整垂直通道）
    const safeTemplate = tKey === 'D_BOWTIE' ? BOARD_TEMPLATES.B_7x7 : template;
    const cols = [2, 4];
    const milk = cols.map((c) => [0, c]);
    const exits = cols.map((c) => [safeTemplate.length - 1, c]);
    const safeCream = [
      { r: 2, c: 2, layers: 1 }, { r: 2, c: 3, layers: 1 }, { r: 2, c: 4, layers: 1 },
      { r: 3, c: 1, layers: 1 }, { r: 3, c: 2, layers: 1 }, { r: 3, c: 4, layers: 1 }, { r: 3, c: 5, layers: 1 },
      { r: 4, c: 2, layers: 1 }, { r: 4, c: 3, layers: 1 }, { r: 4, c: 4, layers: 1 },
    ];
    return {
      id: `daily-${dateKey}`,
      mode: 'daily',
      dateKey,
      name: `每日甜点 · ${dateKey.slice(5)}`,
      template: safeTemplate,
      colors: [0, 1, 2, 3, 4],
      moves: 23,
      goals: [
        { type: 'milk', target: 2 },
        { type: 'cream', target: safeCream.length },
      ],
      milk,
      exits,
      cream: safeCream,
      placemats: [{ pairId: 1, a: [2, 1], b: [4, 5] }],
      tools: { spoon: 1, shuffle: 1, share: 1 },
      catIntro: `今天（${dateKey.slice(5)}）的限定特调出炉啦，来尝尝看～`,
      catWin: '今日份的甜蜜打卡完成！明天再来尝新的吧～',
      seed,
    };
  }

  return {
    id: `daily-${dateKey}`,
    mode: 'daily',
    dateKey,
    name: `每日甜点 · ${dateKey.slice(5)}`,
    template,
    colors: [0, 1, 2, 3, 4],
    moves: 24,
    goals,
    cream,
    shells,
    placemats,
    tools: { spoon: 1, shuffle: 1, share: 1 },
    catIntro: `今天（${dateKey.slice(5)}）的限定特调出炉啦，来尝尝看～`,
    catWin: '今日份的甜蜜打卡完成！明天再来尝新的吧～',
    seed,
  };
}

export function createZenLevel(themeChapter = 1, seed = Date.now() & 0xfffffff) {
  return {
    id: `zen-${themeChapter}`,
    mode: 'zen',
    chapter: themeChapter,
    name: '慢慢消 · 晚安放松',
    template: BOARD_TEMPLATES.B_7x7,
    colors: [0, 1, 2, 3], // 4 色更易连续爽消
    moves: 999,
    goals: [],
    placemats: [{ pairId: 1, a: [1, 1], b: [5, 5] }],
    tools: { spoon: 3, shuffle: 3, share: 3 },
    catIntro: '没有步数限制，想怎么消就怎么消，我陪你慢慢玩～',
    seed,
  };
}
