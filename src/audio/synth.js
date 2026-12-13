// Sounds only exist inside the local audio graph.
export class Synth {
  unlock() {
    try {
      this.ctx ||= new (window.AudioContext || window.webkitAudioContext)();
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    } catch {}
  }
  note(hz, sec = 0.16, delay = 0, gain = 0.07, end = hz, wave = 'sine') {
    const ctx = this.ctx;
    if (this.muted || !ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime + delay,
      vol = ctx.createGain();
    let voice;
    if (wave === 'noise') {
      const n = Math.ceil(sec * ctx.sampleRate),
        clip = ctx.createBuffer(1, n, ctx.sampleRate);
      const samples = clip.getChannelData(0);
      for (let i = 0; i < n; i++) samples[i] = Math.random() * 2 - 1;
      voice = ctx.createBufferSource();
      voice.buffer = clip;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = hz;
      voice.connect(filter);
      filter.connect(vol);
    } else {
      voice = ctx.createOscillator();
      voice.type = wave;
      voice.frequency.setValueAtTime(hz, t);
      voice.frequency.exponentialRampToValueAtTime(end, t + sec * 0.82);
      voice.connect(vol);
    }
    vol.gain.setValueAtTime(0.0001, t);
    vol.gain.exponentialRampToValueAtTime(gain, t + 0.009);
    vol.gain.exponentialRampToValueAtTime(0.0001, t + sec);
    vol.connect(ctx.destination);
    voice.start(t);
    voice.stop(t + sec + 0.02);
  }
  play(type, chain = 1) {
    const tone = (...args) => this.note(...args);
    switch (type) {
      case 'slide':
        tone(2000, 0.32, 0, 0.04, 0, 'noise');
        break;
      case 'blockedBurrow':
      case 'stopBonk':
        tone(240, 0.17, 0, 0.1, 90);
        tone(350, 0.08, 0.04, 0.03, 145);
        break;
      case 'boing':
        tone(185, 0.15, 0, 0.07, 730, 'triangle');
        tone(720, 0.17, 0.11, 0.04, 330);
        break;
      case 'burrow':
        tone(530, 0.12, 0, 0.05, 110);
        tone(245, 0.15, 0.12, 0.08, 780);
        break;
      case 'haystackNudge':
        tone(900, 0.18, 0, 0.13, 0, 'noise');
        tone(1450, 0.18, 0.08, 0.09, 0, 'noise');
        break;
      case 'boost':
        tone(990);
        tone(1480, 0.22, 0.05);
        break;
      case 'relayClack':
        tone(1800, 0.06, 0, 0.07, 1100, 'triangle');
        tone(820, 0.12, 0.025);
        break;
      case 'victoryHug':
      case 'pairBoop':
      case 'nestUnlocked': {
        const notes = [392, 440, 523, 587, 659, 784, 880, 1046, 1175, 1319, 1568, 1760];
        const hug = type === 'victoryHug';
        const start = hug ? 0 : Math.min(chain, 6);
        for (let j = 0; j < (hug ? 11 : 3); j++) {
          const hz = notes[start + j];
          tone(hz, hug ? 0.95 : 0.42, j * 0.071, 0.08);
          tone(hz * 2, 0.13, j * 0.071, 0.023, hz * 2, 'triangle');
        }
        break;
      }
      case 'honey':
        tone(500, 0.17, 0, 0.08, 175);
        break;
      case 'bloom':
        tone(1200, 0.24);
        break;
      default:
        tone(710, 0.1, 0, 0.035, 920);
    }
  }
}
