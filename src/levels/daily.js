import { hashStringToSeed } from '../engine/rng.js';
import { CAMPAIGN } from './campaign.js';

export function localDate(d = new Date()) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('-');
}
export function daily(date = localDate()) {
  const seed = hashStringToSeed('tea:' + date);
  return {
    ...CAMPAIGN[8],
    title: '今日猪了个猪',
    id: date,
    seed,
    shape: [8, 9, 10, 11, 12][seed % 5],
    kinds: 14 + ((seed >>> 6) % 2),
  };
}
