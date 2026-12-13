import { hashStringToSeed } from '../engine/rng.js';
import { FOUR, FIVE, colorGoal, goal, garnish } from './templates.js';

export function getTodayKey(d = new Date()) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('-');
}
export function createDailyLevel(dateKey = getTodayKey()) {
  const seed = hashStringToSeed('piggy-tea-' + dateKey);
  const [y, m, d] = dateKey.split('-').map(Number);
  const n = (Date.UTC(y, m - 1, d) / 86400000) % 2 ? 10 : 8;
  const leaves = garnish([0, 3, 5, n, n + 1, n + 5, 2 * n + 2, 2 * n + 6], seed % 3 === 0 ? 2 : 1);
  const variant = seed % 3;
  return {
    id: 'daily-' + dateKey,
    mode: 'daily',
    name: '今日限定 · ' + dateKey.slice(5),
    dateKey,
    seed,
    sectors: n,
    colors: FIVE,
    moves: 14,
    leaves,
    dishes: [
      [3, n],
      [n + 1, 2 * n + 6],
    ],
    locks: variant === 1 ? [n, n + 5] : [],
    carrots: variant === 2 ? [2 * n, 2 * n + 4] : [],
    sugars:
      variant === 0
        ? [
            [2, 2],
            [n + 3, 2],
          ]
        : [],
    goals: [
      goal('leaf', 8),
      variant === 1 ? goal('lock', 2) : variant === 2 ? goal('carrot', 2) : goal('sugar', 2),
      colorGoal(seed % 5, 9),
    ],
  };
}
export function createZenLevel(seed = Date.now() >>> 0) {
  return {
    id: 'zen',
    mode: 'zen',
    name: '慢慢转',
    moves: 0,
    colors: FOUR,
    seed,
    sectors: 8,
    dishes: [
      [0, 12],
      [3, 17],
    ],
    goals: [],
  };
}
