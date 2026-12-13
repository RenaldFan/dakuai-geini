export const FOUR = [0, 1, 2, 3],
  FIVE = [...FOUR, 4];
export const colorGoal = (color, target) => ({ type: 'color', color, target });
export const goal = (type, target = 1, special) => ({ type, target, ...(special ? { special } : {}) });
export const rotate = (ring, delta) => ({ type: 'rotate', ring, delta });
export const pushPig = (from, to) => ({ type: 'swap', from, to });
export const linkPig = (from, to) => ({ type: 'combo', from, to });
export const pairLayout = ['12002013', '12030103', '01332231'];
export const diameterLayout = ['20233123', '13110100', '10131001'];
export const shareLayout = ['20233123', '01311010', '01013101'];
export const garnish = (indices, layers = 1) => indices.map((i) => [i, layers]);
