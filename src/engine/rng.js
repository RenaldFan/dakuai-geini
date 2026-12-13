/**
 * 确定性伪随机数生成器（Mulberry32），支持状态序列化与复现。
 * 游戏规则与掉落只使用此 RNG，视觉粒子/眨眼使用独立 Math.random。
 */
export class SeededRng {
  constructor(seed = 1) {
    this.state = (Number(seed) >>> 0) || 1;
  }

  clone() {
    const copy = new SeededRng(1);
    copy.state = this.state;
    return copy;
  }

  getState() {
    return this.state >>> 0;
  }

  setState(state) {
    this.state = (Number(state) >>> 0) || 1;
  }

  next() {
    let t = (this.state = (this.state + 0x6d2b79f5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  nextInt(max) {
    if (max <= 0) return 0;
    return Math.floor(this.next() * max);
  }

  pick(list) {
    if (!list || list.length === 0) return undefined;
    return list[this.nextInt(list.length)];
  }

  shuffleInPlace(list) {
    for (let i = list.length - 1; i > 0; i--) {
      const j = this.nextInt(i + 1);
      const tmp = list[i];
      list[i] = list[j];
      list[j] = tmp;
    }
    return list;
  }
}

export function hashStringToSeed(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) || 1;
}
