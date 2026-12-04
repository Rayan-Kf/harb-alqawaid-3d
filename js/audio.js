// أصوات مولّدة بالكود (مؤقتة لين نضيف ملفات الصوت في المرحلة الثانية).
export class TacticalAudio {
  constructor() {
    this.ctx = null;
    this.vol = { master: 0.8, sfx: 0.9, music: 0.35 };
    this.lastSiren = -99; this.lastPing = -99;
  }

  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    const c = this.ctx;
    this.master = c.createGain(); this.master.gain.value = this.vol.master;
    this.comp = c.createDynamicsCompressor();
    this.comp.threshold.value = -14; this.comp.ratio.value = 4;
    this.master.connect(this.comp); this.comp.connect(c.destination);
    this.sfx = c.createGain(); this.sfx.gain.value = this.vol.sfx; this.sfx.connect(this.master);
    this.musicBus = c.createGain(); this.musicBus.gain.value = this.vol.music; this.musicBus.connect(this.master);
    // نبضة صوت صامتة تفتح الصوت في سفاري
    const b = c.createBuffer(1, 1, 22050); const s = c.createBufferSource(); s.buffer = b; s.connect(c.destination); s.start(0);
    this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }

  setVolume(ch, v) {
    this.vol[ch] = v;
    if (!this.ctx) return;
    const node = ch === 'master' ? this.master : ch === 'sfx' ? this.sfx : this.musicBus;
    node.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05);
  }

  now() { return this.ctx ? this.ctx.currentTime : 0; }

  noiseBurst({ dur = 1, freq = 800, freqEnd = 200, q = 0.7, gain = 0.6, type = 'lowpass', attack = 0.005, out } = {}) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime;
    const src = c.createBufferSource(); src.buffer = this.noise; src.loop = true;
    const f = c.createBiquadFilter(); f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(out || this.sfx);
    src.start(t, Math.random()); src.stop(t + dur + 0.05);
  }

  tone({ freq = 440, freqEnd, dur = 0.2, type = 'sine', gain = 0.3, attack = 0.005, delay = 0, out } = {}) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime + delay;
    const o = c.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (freqEnd) o.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(out || this.sfx);
    o.start(t); o.stop(t + dur + 0.05);
  }

  // dist: 0 قريب جداً، 1 بعيد
  explosion(dist = 0.3, big = 1) {
    const v = Math.max(0.12, 1 - dist) * big;
    this.noiseBurst({ dur: 1.6 * big, freq: 1400, freqEnd: 60, gain: 0.9 * v, attack: 0.004 });
    this.tone({ freq: 90, freqEnd: 28, dur: 1.1 * big, type: 'sine', gain: 0.9 * v });
    this.noiseBurst({ dur: 0.25, freq: 5000, freqEnd: 900, type: 'bandpass', q: 0.6, gain: 0.35 * v });
  }
  airBurst(dist = 0.5) {
    const v = Math.max(0.15, 1 - dist);
    this.noiseBurst({ dur: 0.7, freq: 2400, freqEnd: 120, gain: 0.5 * v });
    this.tone({ freq: 140, freqEnd: 50, dur: 0.5, gain: 0.4 * v });
  }
  launchMissile(dist = 0.2) {
    const v = Math.max(0.2, 1 - dist);
    this.noiseBurst({ dur: 2.6, freq: 300, freqEnd: 2500, type: 'bandpass', q: 0.5, gain: 0.55 * v, attack: 0.08 });
    this.tone({ freq: 60, freqEnd: 40, dur: 1.8, type: 'sawtooth', gain: 0.18 * v, attack: 0.05 });
  }
  launchDrone(dist = 0.2) {
    const v = Math.max(0.2, 1 - dist);
    this.noiseBurst({ dur: 0.8, freq: 900, freqEnd: 400, type: 'bandpass', q: 1.2, gain: 0.35 * v });
    this.tone({ freq: 180, freqEnd: 240, dur: 1.4, type: 'sawtooth', gain: 0.1 * v, attack: 0.1 });
  }
  launchInterceptor(dist = 0.3) {
    const v = Math.max(0.2, 1 - dist);
    this.noiseBurst({ dur: 1.0, freq: 600, freqEnd: 4000, type: 'bandpass', q: 0.8, gain: 0.45 * v, attack: 0.01 });
  }
  siren() {
    if (!this.ctx || this.now() - this.lastSiren < 6) return;
    this.lastSiren = this.now();
    for (let i = 0; i < 3; i++) {
      this.tone({ freq: 620, freqEnd: 930, dur: 0.55, type: 'square', gain: 0.09, delay: i * 0.6, attack: 0.02 });
    }
  }
  radarPing() {
    if (!this.ctx || this.now() - this.lastPing < 0.4) return;
    this.lastPing = this.now();
    this.tone({ freq: 1500, freqEnd: 1300, dur: 0.18, gain: 0.12 });
  }
  click() { this.tone({ freq: 900, dur: 0.05, type: 'square', gain: 0.05 }); }
  lock() { this.tone({ freq: 1200, dur: 0.07, type: 'square', gain: 0.07 }); this.tone({ freq: 1800, dur: 0.09, type: 'square', gain: 0.07, delay: 0.09 }); }
  deny() { this.tone({ freq: 220, freqEnd: 160, dur: 0.18, type: 'square', gain: 0.07 }); }
  buildDone() { [660, 880, 1100].forEach((f, i) => this.tone({ freq: f, dur: 0.18, type: 'triangle', gain: 0.12, delay: i * 0.09 })); }
  cash() { this.tone({ freq: 1320, dur: 0.08, type: 'triangle', gain: 0.08 }); this.tone({ freq: 1760, dur: 0.12, type: 'triangle', gain: 0.08, delay: 0.07 }); }
  horn() { this.tone({ freq: 220, dur: 1.1, type: 'sawtooth', gain: 0.12, attack: 0.08 }); this.tone({ freq: 277, dur: 1.1, type: 'sawtooth', gain: 0.1, attack: 0.08 }); }
  testChime() { [523, 659, 784, 1046].forEach((f, i) => this.tone({ freq: f, dur: 0.3, type: 'triangle', gain: 0.2, delay: i * 0.12 })); }
  victory() { [523, 659, 784, 1046, 784, 1046].forEach((f, i) => this.tone({ freq: f, dur: 0.35, type: 'triangle', gain: 0.18, delay: i * 0.16 })); }
  defeat() { [392, 349, 311, 262].forEach((f, i) => this.tone({ freq: f, dur: 0.5, type: 'sawtooth', gain: 0.1, delay: i * 0.3 })); }

  // موسيقى خلفية بسيطة فيها توتر (مؤقتة)
  startMusic() {
    if (!this.ctx || this.music) return;
    const c = this.ctx;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 380; f.Q.value = 3;
    const g = c.createGain(); g.gain.value = 0.0001; g.gain.setTargetAtTime(0.22, c.currentTime, 2);
    f.connect(g); g.connect(this.musicBus);
    const oscs = [55, 55.4, 82.4, 110.2].map((fr, i) => { const o = c.createOscillator(); o.type = i < 2 ? 'sawtooth' : 'triangle'; o.frequency.value = fr; o.connect(f); o.start(); return o; });
    const lfo = c.createOscillator(); lfo.frequency.value = 0.07; const lg = c.createGain(); lg.gain.value = 160; lfo.connect(lg); lg.connect(f.frequency); lfo.start();
    const pulse = c.createGain(); pulse.gain.value = 0; pulse.connect(this.musicBus);
    this.music = { f, g, oscs, lfo, pulse, intense: false, nextBeat: 0 };
  }
  intensifyMusic() {
    if (!this.music || this.music.intense) return;
    this.music.intense = true;
    this.music.f.frequency.setTargetAtTime(900, this.ctx.currentTime, 3);
    this.music.g.gain.setTargetAtTime(0.3, this.ctx.currentTime, 3);
  }
  tickMusic() {
    const m = this.music;
    if (!m || !m.intense) return;
    const t = this.now();
    if (t >= m.nextBeat) {
      m.nextBeat = t + 0.5;
      this.tone({ freq: 55, freqEnd: 40, dur: 0.25, type: 'sine', gain: 0.35, out: this.musicBus });
    }
  }
  stopMusic() {
    if (!this.music) return;
    const m = this.music; const t = this.ctx.currentTime;
    m.g.gain.setTargetAtTime(0.0001, t, 0.6);
    setTimeout(() => { m.oscs.forEach((o) => o.stop()); m.lfo.stop(); }, 3000);
    this.music = null;
  }
}
