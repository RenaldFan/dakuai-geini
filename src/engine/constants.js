// 槽号从最内圈的正上方开始，顺时针递增。同一瓣的三个槽相差 sectors。
export const SPECIAL = Object.freeze({ NONE: null, WIND: 'wind', BOMB: 'bomb', FLY: 'fly', KING: 'king' });
export const FLAVORS = ['草莓', '奶黄', '抹茶', '蓝莓', '香芋'];
export const SPECIAL_NAMES = { wind: '旋风猪', bomb: '流沙猪', fly: '飞天猪', king: '金猪王' };
export const RING_NAMES = ['内圈', '中圈', '外圈'];
export const GOAL_NAMES = {
  leaf: '荷叶',
  lock: '竹扣',
  carrot: '兔耳包',
  sugar: '脆盖',
  diameter: '双向穿心',
  double: '双径向',
  combo: '合击',
  serve: '猪包',
};
export const mod = (v, n) => ((v % n) + n) % n;
export const ringOf = (b, i) => Math.floor(i / b.sectors);
export const at = (b, r, s) => r * b.sectors + mod(s, b.sectors);
export function slot(b, p) {
  if (Number.isInteger(p) && p >= 0 && p < b.cells.length) return p;
  const r = p?.r ?? p?.ring,
    s = p?.s ?? p?.sector ?? p?.c;
  return Number.isInteger(r) && r >= 0 && r < 3 && Number.isInteger(s) && s >= 0 && s < b.sectors
    ? r * b.sectors + s
    : -1;
}
export function neighbors(b, i) {
  const r = ringOf(b, i),
    n = b.sectors;
  const out = [at(b, r, i - 1), at(b, r, i + 1)];
  if (r > 0) out.push(i - n);
  if (r < 2) out.push(i + n);
  return out;
}
export function goalName(g) {
  return g.type === 'color'
    ? FLAVORS[g.color]
    : g.type === 'create'
      ? SPECIAL_NAMES[g.special]
      : GOAL_NAMES[g.type];
}
export function actionLabel(b, a) {
  if (!a) return '';
  const pos = (i) => RING_NAMES[ringOf(b, i)] + ((i % b.sectors) + 1) + '号';
  if (a.type === 'rotate') {
    const d = mod(a.delta, b.sectors);
    return (
      RING_NAMES[a.ring] + (d > b.sectors / 2 ? '逆' : '顺') + '时针转 ' + Math.min(d, b.sectors - d) + ' 格'
    );
  }
  if (a.type === 'activate') return '轻点两次' + pos(a.from);
  if (a.type === 'combo') return '依次点' + pos(a.from) + '和' + pos(a.to) + '合击';
  if (a.type === 'share') return '把' + pos(a.from) + '的本领分给' + pos(a.to);
  return '把' + pos(a.from) + '推向' + RING_NAMES[ringOf(b, a.to)];
}
