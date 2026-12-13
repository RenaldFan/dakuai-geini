/**
 * Web Audio 程序化暖萌音效与轻柔八音盒旋律（零外部音频文件）。
 * 专为微信 / iOS WebView 优化：首次真实触控解锁，音频未就绪绝不阻断游戏，限制并发防爆音。
 */

const PENTATONIC = [
  523.25, // C5
  587.33, // D5
  659.25, // E5
  783.99, // G5
  880.0, // A5
  1046.5, // C6
  1174.66, // D6
  1318.51, // E6
  1567.98, // G6
];

// 轻柔晚安八音盒旋律（C大调五声，约8秒循环）
const BGM_NOTES = [
  [523.25, 0.0],
  [659.25, 0.55],
  [783.99, 1.1],
  [659.25, 1.65],
  [587.33, 2.2],
  [659.25, 2.75],
  [523.25, 3.3],
  [392.0, 3.9],
  [440.0, 4.5],
  [523.25, 5.05],
  [659.25, 5.6],
  [783.99, 6.15],
  [880.0, 6.7],
  [783.99, 7.25],
  [659.25, 7.8],
  [523.25, 8.4],
];

class CozyAudio {
  constructor() {
    this.ctx = null;
    this.sfxEnabled = true;
    this.bgmEnabled = false;
    this.activeVoices = 0;
    this.maxVoices = 12;
    this.bgmTimer = null;
    this.bgmStep = 0;
    this.noiseBuffer = null;
  }

  configure({ sfx = true, bgm = false } = {}) {
    this.sfxEnabled = Boolean(sfx);
    const prevBgm = this.bgmEnabled;
    this.bgmEnabled = Boolean(bgm);
    if (this.bgmEnabled && !prevBgm) {
      this.startBgm();
    } else if (!this.bgmEnabled && prevBgm) {
      this.stopBgm();
    }
  }

  /**
   * 仅在用户真实手势（pointerdown / touchstart / click）里调用，满足 iOS / 微信自动播放策略。
   */
  unlock() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      if (!this.ctx) {
        this.ctx = new AC();
        this.noiseBuffer = this._createNoiseBuffer(this.ctx);
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      if (this.bgmEnabled && !this.bgmTimer) {
        this.startBgm();
      }
      return true;
    } catch {
      return false;
    }
  }

  onVisibilityChange(hidden) {
    if (!this.ctx) return;
    try {
      if (hidden) {
        this.stopBgm();
        if (this.ctx.state === 'running') this.ctx.suspend().catch(() => {});
      } else {
        if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
        if (this.bgmEnabled) this.startBgm();
      }
    } catch {
      // 忽略静音或受限环境异常
    }
  }

  _createNoiseBuffer(ctx) {
    const len = Math.floor(ctx.sampleRate * 0.25);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.4));
    }
    return buf;
  }

  _ready() {
    return Boolean(
      this.sfxEnabled && this.ctx && this.ctx.state === 'running' && this.activeVoices < this.maxVoices
    );
  }

  _tone({ freq, endFreq = null, type = 'triangle', duration = 0.14, gain = 0.12, delay = 0, attack = 0.008 }) {
    if (!this.ctx || this.ctx.state !== 'running' || this.activeVoices >= this.maxVoices) return;
    try {
      const now = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
      }
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(gain, now + attack);
      env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(env);
      env.connect(this.ctx.destination);
      this.activeVoices++;
      osc.onended = () => {
        this.activeVoices = Math.max(0, this.activeVoices - 1);
      };
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch {
      // 静默兜底
    }
  }

  _noise({ duration = 0.1, gain = 0.08, filterFreq = 1600, q = 1.2, delay = 0 }) {
    if (!this.ctx || !this.noiseBuffer || this.ctx.state !== 'running' || this.activeVoices >= this.maxVoices)
      return;
    try {
      const now = this.ctx.currentTime + delay;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(filterFreq, now);
      filter.Q.setValueAtTime(q, now);
      const env = this.ctx.createGain();
      env.gain.setValueAtTime(gain, now);
      env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      src.connect(filter);
      filter.connect(env);
      env.connect(this.ctx.destination);
      this.activeVoices++;
      src.onended = () => {
        this.activeVoices = Math.max(0, this.activeVoices - 1);
      };
      src.start(now);
      src.stop(now + duration + 0.02);
    } catch {
      // 静默兜底
    }
  }

  playTick() {
    if (!this._ready()) return;
    this._noise({ duration: 0.034, gain: 0.065, filterFreq: 1900, q: 2 });
    this._tone({ freq: 880, endFreq: 490, duration: 0.044, gain: 0.055, attack: 0.002 });
  }

  playUnlock() {
    if (!this._ready()) return;
    this._noise({ duration: 0.08, gain: 0.135, filterFreq: 2800 });
    this._tone({ freq: 710, endFreq: 240, duration: 0.07, gain: 0.12, delay: 0.045 });
  }

  playSteam() {
    if (this._ready()) this._noise({ duration: 0.24, gain: 0.06, filterFreq: 4400, q: 0.45 });
  }

  playLid() {
    if (!this._ready()) return;
    this.playSteam();
    this._tone({ freq: 160, endFreq: 475, duration: 0.27, gain: 0.095 });
    this._noise({ duration: 0.24, gain: 0.08, filterFreq: 2900, delay: 0.16 });
  }

  playSelect() {
    if (!this._ready()) return;
    this._tone({ freq: 620, endFreq: 720, type: 'sine', duration: 0.065, gain: 0.07 });
  }

  playSwap() {
    if (!this._ready()) return;
    this._tone({ freq: 420, endFreq: 540, type: 'sine', duration: 0.08, gain: 0.07 });
    this._tone({ freq: 520, endFreq: 660, type: 'sine', duration: 0.07, gain: 0.05, delay: 0.03 });
  }

  playInvalid() {
    if (!this._ready()) return;
    this._tone({ freq: 185, endFreq: 380, type: 'sine', duration: 0.12, gain: 0.09 });
    this._noise({ duration: 0.13, gain: 0.065, filterFreq: 650, q: 3 });
    this._tone({ freq: 270, endFreq: 210, type: 'triangle', duration: 0.09, gain: 0.08 });
    this._tone({ freq: 230, endFreq: 185, type: 'triangle', duration: 0.1, gain: 0.07, delay: 0.08 });
  }

  playMatch(comboStep = 1) {
    if (!this._ready()) return;
    const idx = Math.min(PENTATONIC.length - 1, Math.max(0, comboStep - 1));
    const base = PENTATONIC[idx];
    // 温暖卡林巴/木琴主体 + 清脆泛音
    this._tone({ freq: base, type: 'triangle', duration: 0.16, gain: 0.14 });
    this._tone({ freq: base * 2, type: 'sine', duration: 0.1, gain: 0.045, delay: 0.01 });
    if (comboStep >= 3) {
      const harmony = PENTATONIC[Math.min(PENTATONIC.length - 1, idx + 2)];
      this._tone({ freq: harmony, type: 'sine', duration: 0.18, gain: 0.07, delay: 0.04 });
    }
    if (comboStep >= 5) {
      this._tone({ freq: base * 1.5, type: 'triangle', duration: 0.24, gain: 0.08, delay: 0.07 });
    }
  }

  playSpecialCreate() {
    if (!this._ready()) return;
    this._tone({ freq: 659.25, type: 'triangle', duration: 0.11, gain: 0.1, delay: 0 });
    this._tone({ freq: 880.0, type: 'triangle', duration: 0.12, gain: 0.11, delay: 0.055 });
    this._tone({ freq: 1046.5, type: 'sine', duration: 0.18, gain: 0.1, delay: 0.11 });
  }

  playLineBlast() {
    if (!this._ready()) return;
    this._tone({ freq: 480, endFreq: 1280, type: 'triangle', duration: 0.18, gain: 0.11 });
    this._noise({ duration: 0.14, gain: 0.07, filterFreq: 2200, q: 1.5 });
  }

  playBombBlast() {
    if (!this._ready()) return;
    this._tone({ freq: 240, endFreq: 68, type: 'triangle', duration: 0.22, gain: 0.17 });
    this._noise({ duration: 0.16, gain: 0.09, filterFreq: 950, q: 0.9 });
  }

  playPlaneFlight() {
    if (!this._ready()) return;
    this._tone({ freq: 587.33, type: 'sine', duration: 0.09, gain: 0.08, delay: 0 });
    this._tone({ freq: 783.99, type: 'sine', duration: 0.1, gain: 0.09, delay: 0.06 });
    this._tone({ freq: 1046.5, type: 'triangle', duration: 0.14, gain: 0.09, delay: 0.12 });
  }

  playRainbow() {
    if (!this._ready()) return;
    [0, 1, 2, 3, 4, 5].forEach((n, i) => {
      this._tone({
        freq: PENTATONIC[n],
        type: 'sine',
        duration: 0.22,
        gain: 0.085,
        delay: i * 0.045,
      });
    });
  }

  playPlacematRelay() {
    if (!this._ready()) return;
    this._tone({ freq: 987.77, type: 'sine', duration: 0.12, gain: 0.085, delay: 0 });
    this._tone({ freq: 1318.51, type: 'sine', duration: 0.16, gain: 0.09, delay: 0.07 });
  }

  playShellCrack(broken = false) {
    if (!this._ready()) return;
    this._noise({ duration: broken ? 0.1 : 0.06, gain: 0.09, filterFreq: broken ? 2800 : 2100, q: 2.0 });
    this._tone({ freq: broken ? 860 : 620, endFreq: 420, type: 'triangle', duration: 0.07, gain: 0.06 });
  }

  playMilkDelivered() {
    if (!this._ready()) return;
    this._tone({ freq: 523.25, endFreq: 783.99, type: 'sine', duration: 0.11, gain: 0.11, delay: 0 });
    this._tone({ freq: 783.99, endFreq: 1046.5, type: 'triangle', duration: 0.18, gain: 0.12, delay: 0.09 });
  }

  playShareHalf() {
    if (!this._ready()) return;
    this._tone({ freq: 659.25, type: 'sine', duration: 0.13, gain: 0.1, delay: 0 });
    this._tone({ freq: 783.99, type: 'sine', duration: 0.14, gain: 0.1, delay: 0.08 });
    this._tone({ freq: 1046.5, type: 'triangle', duration: 0.2, gain: 0.11, delay: 0.16 });
  }

  playShuffle() {
    if (!this._ready()) return;
    [0, 1, 2, 3].forEach((i) => {
      this._tone({ freq: 440 + i * 95, type: 'triangle', duration: 0.07, gain: 0.06, delay: i * 0.05 });
    });
  }

  playWin() {
    if (!this._ready()) return;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    notes.forEach((f, i) => {
      this._tone({
        freq: f,
        type: i === notes.length - 1 ? 'sine' : 'triangle',
        duration: i === notes.length - 1 ? 0.55 : 0.22,
        gain: 0.11,
        delay: i * 0.09,
      });
    });
  }

  playCookieSnap() {
    if (!this._ready()) return;
    this._noise({ duration: 0.14, gain: 0.15, filterFreq: 1800, q: 1.4 });
    this._tone({ freq: 340, endFreq: 120, type: 'triangle', duration: 0.11, gain: 0.13 });
    this._tone({ freq: 783.99, type: 'sine', duration: 0.35, gain: 0.09, delay: 0.16 });
    this._tone({ freq: 1046.5, type: 'sine', duration: 0.45, gain: 0.09, delay: 0.28 });
  }

  startBgm() {
    if (this.bgmTimer || !this.bgmEnabled) return;
    const playStep = () => {
      if (!this.bgmEnabled || !this.ctx || this.ctx.state !== 'running') return;
      const [freq] = BGM_NOTES[this.bgmStep % BGM_NOTES.length];
      this.bgmStep = (this.bgmStep + 1) % BGM_NOTES.length;
      this._tone({ freq, type: 'sine', duration: 0.42, gain: 0.028, attack: 0.025 });
    };
    this.bgmTimer = window.setInterval(playStep, 560);
  }

  stopBgm() {
    if (this.bgmTimer) {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }
}

export const audio = new CozyAudio();
