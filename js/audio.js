// أصوات مولّدة بالكود: صدى وادي، وتأخير حسب المسافة، واتجاه يمين ويسار.
export class TacticalAudio {
  constructor() {
    this.ctx = null;
    this.vol = { master: 0.8, sfx: 0.9, music: 0.35 };
    this.muted = false;
    this.lastSiren = -99; this.lastPing = -99; this.pan = 0;
  }

  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    const c = this.ctx;
    this.master = c.createGain(); this.master.gain.value = this.muted ? 0 : this.vol.master;
    this.comp = c.createDynamicsCompressor();
    this.comp.threshold.value = -14; this.comp.ratio.value = 4;
    this.master.connect(this.comp); this.comp.connect(c.destination);
    this.sfx = c.createGain(); this.sfx.gain.value = this.vol.sfx; this.sfx.connect(this.master);
    this.musicBus = c.createGain(); this.musicBus.gain.value = this.vol.music; this.musicBus.connect(this.master);
    // صدى الجبال
    const len = Math.floor(c.sampleRate * 3.2), ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let lp = 0; for (let i = 0; i < len; i++) { const t = i / len; lp += ((Math.random() * 2 - 1) - lp) * (0.35 - t * 0.28); d[i] = lp * Math.pow(1 - t, 2.6) * (1 + (i > len * 0.13 && i < len * 0.17 ? 1.3 : 0)); } }
    this.rev = c.createConvolver(); this.rev.buffer = ir;
    const rg = c.createGain(); rg.gain.value = 0.5; this.rev.connect(rg); rg.connect(this.sfx);
    // نبضة صوت صامتة تفتح الصوت في سفاري
    const b = c.createBuffer(1, 1, 22050); const s = c.createBufferSource(); s.buffer = b; s.connect(c.destination); s.start(0);
    this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }

  setVolume(ch, v) {
    this.vol[ch] = v;
    if (!this.ctx || (ch === 'master' && this.muted)) return;
    const node = ch === 'master' ? this.master : ch === 'sfx' ? this.sfx : this.musicBus;
    node.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05);
  }

  setMuted(on) {
    this.muted = on;
    if (this.ctx) this.master.gain.setTargetAtTime(on ? 0 : this.vol.master, this.ctx.currentTime, 0.02);
  }

  setPaused(on) { if (this.ctx) { if (on) this.ctx.suspend(); else this.ctx.resume(); } }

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

  // مخرج لصوت في مكان بعيد: يوصل متأخر، ومكتوم أكثر، وصداه أعلى
  place(dist, wet = 0.4) {
    if (!this.ctx) return null;
    const c = this.ctx, d = Math.min(1, dist);
    const inp = c.createDelay(2); inp.delayTime.value = d * 0.9;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 15000 * Math.pow(1 - d * 0.93, 2) + 260;
    const g = c.createGain(); g.gain.value = Math.pow(1 - d * 0.8, 1.5);
    const w = c.createGain(); w.gain.value = wet * (0.4 + d);
    inp.connect(f); f.connect(g);
    let last = g; if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = this.pan || 0; g.connect(p); last = p; }
    last.connect(this.sfx); last.connect(w); w.connect(this.rev);
    setTimeout(() => { last.disconnect(); w.disconnect(); }, 9000);
    return inp;
  }
  explosion(dist = 0.3, big = 1) {
    const out = this.place(dist, 0.75); if (!out) return;
    this.noiseBurst({ dur: 0.09, freq: 9000, freqEnd: 2500, type: 'highpass', gain: 0.8 * big, attack: 0.001, out });
    this.noiseBurst({ dur: 0.55 * big, freq: 2600, freqEnd: 120, gain: 1.1 * big, attack: 0.002, out });
    this.tone({ freq: 105, freqEnd: 24, dur: 1.3 * big, gain: 1.2 * big, attack: 0.003, out });
    this.tone({ freq: 52, freqEnd: 18, dur: 2.2 * big, gain: 0.7 * big, attack: 0.03, out });
    this.noiseBurst({ dur: 3.2 * big, freq: 420, freqEnd: 45, gain: 0.55 * big, attack: 0.06, out });
    // حصى وشظايا تطيح
    for (let i = 0; i < 9 * big; i++) setTimeout(() => this.noiseBurst({ dur: 0.04 + Math.random() * 0.05, freq: 1400 + Math.random() * 3500, freqEnd: 700, type: 'bandpass', q: 3, gain: 0.1, out }), 450 + Math.random() * 1500);
  }
  airBurst(dist = 0.5) {
    const out = this.place(dist, 0.9); if (!out) return;
    this.noiseBurst({ dur: 0.05, freq: 7000, freqEnd: 3000, type: 'highpass', gain: 0.6, attack: 0.001, out });
    this.noiseBurst({ dur: 0.45, freq: 1900, freqEnd: 110, gain: 0.8, attack: 0.002, out });
    this.tone({ freq: 130, freqEnd: 38, dur: 0.7, gain: 0.7, out });
  }
  // هدير محرك صاروخي مع فرقعة
  roar(out, dur, gain, freq) {
    const c = this.ctx, t = c.currentTime;
    this.noiseBurst({ dur, freq, freqEnd: freq * 0.35, gain, attack: 0.05, out });
    this.noiseBurst({ dur: dur * 0.8, freq: freq * 3.5, freqEnd: freq, type: 'bandpass', q: 0.5, gain: gain * 0.5, attack: 0.02, out });
    const src = c.createBufferSource(); src.buffer = this.noise; src.loop = true; src.playbackRate.value = 0.12;
    const sh = c.createWaveShaper(), cv = new Float32Array(257); for (let i = 0; i < 257; i++) { const x = (i - 128) / 128; cv[i] = Math.abs(x) > 0.72 ? x : x * 0.05; } sh.curve = cv;
    const g = c.createGain(); g.gain.setValueAtTime(gain * 0.55, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur * 0.9);
    src.connect(sh); sh.connect(g); g.connect(out); src.start(t, Math.random()); src.stop(t + dur);
  }
  launchMissile(dist = 0.2) {
    const out = this.place(dist, 0.7); if (!out) return;
    this.noiseBurst({ dur: 0.35, freq: 3000, freqEnd: 200, gain: 0.9, attack: 0.002, out });
    this.tone({ freq: 70, freqEnd: 30, dur: 2.8, gain: 0.8, attack: 0.03, out });
    this.roar(out, 4.6, 0.95, 950);
  }
  // إقلاع الطيارة: محرك نفاث يعلى ثم يبعد
  launchJet(dist = 0.2) {
    const out = this.place(dist, 0.6); if (!out) return;
    this.tone({ freq: 380, freqEnd: 1500, dur: 2.4, type: 'sawtooth', gain: 0.045, attack: 0.8, out });
    this.noiseBurst({ dur: 4.6, freq: 700, freqEnd: 2400, type: 'bandpass', q: 0.6, gain: 0.6, attack: 1.4, out });
    this.tone({ freq: 48, freqEnd: 82, dur: 4.2, gain: 0.6, attack: 1.2, out });
  }
  // مرور منخفض فوق الهدف
  jetPass(dist = 0.3) {
    const out = this.place(dist, 0.8); if (!out) return;
    this.noiseBurst({ dur: 2.2, freq: 3600, freqEnd: 320, type: 'bandpass', q: 0.5, gain: 1, attack: 0.35, out });
    this.tone({ freq: 1250, freqEnd: 420, dur: 1.7, type: 'sawtooth', gain: 0.05, attack: 0.3, out });
    this.tone({ freq: 95, freqEnd: 40, dur: 2.4, gain: 0.7, attack: 0.3, out });
  }
  launchDrone(dist = 0.2) {
    const out = this.place(dist, 0.35); if (!out) return;
    this.roar(out, 0.9, 0.5, 1500);
    this.tone({ freq: 62, freqEnd: 118, dur: 1.8, type: 'sawtooth', gain: 0.16, attack: 0.15, out });
  }
  launchInterceptor(dist = 0.3) {
    const out = this.place(dist, 0.8); if (!out) return;
    this.noiseBurst({ dur: 0.14, freq: 6000, freqEnd: 500, gain: 1, attack: 0.001, out });
    this.tone({ freq: 120, freqEnd: 40, dur: 0.5, gain: 0.6, out });
    this.roar(out, 1.9, 0.75, 2600);
  }
  // طنين محرك المسيّرة وهي تطير، يعلى كل ما قربت من الكاميرا
  setDrones(level) {
    if (!this.ctx) return;
    const c = this.ctx;
    if (!this.dr) {
      if (level <= 0.02) return;
      const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900; f.Q.value = 1.2;
      const g = c.createGain(); g.gain.value = 0;
      for (const [fr, v] of [[92, 0.5], [93.4, 0.4], [184.6, 0.25], [46, 0.35]]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = fr; const a = c.createGain(); a.gain.value = v; o.connect(a); a.connect(f); o.start(); }
      const chop = c.createGain(); chop.gain.value = 0.7; const l = c.createOscillator(); l.type = 'square'; l.frequency.value = 23; const lg = c.createGain(); lg.gain.value = 0.3; l.connect(lg); lg.connect(chop.gain); l.start();
      f.connect(chop); chop.connect(g); g.connect(this.sfx); this.dr = { g, f };
    }
    this.dr.g.gain.setTargetAtTime(Math.max(0, level) ** 2 * 0.2, c.currentTime, 0.2);
    this.dr.f.frequency.setTargetAtTime(350 + Math.max(0, level) * 1500, c.currentTime, 0.2);
  }
  // هواء الصحراء
  startWind() {
    if (!this.ctx || this.wind) return;
    const c = this.ctx, s = c.createBufferSource(); s.buffer = this.noise; s.loop = true;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 340; f.Q.value = 0.8;
    const g = c.createGain(); g.gain.value = 0.05;
    const l = c.createOscillator(); l.frequency.value = 0.09; const lg = c.createGain(); lg.gain.value = 0.028; l.connect(lg); lg.connect(g.gain); l.start();
    const l2 = c.createOscillator(); l2.frequency.value = 0.13; const l2g = c.createGain(); l2g.gain.value = 150; l2.connect(l2g); l2g.connect(f.frequency); l2.start();
    s.connect(f); f.connect(g); g.connect(this.sfx); s.start(); this.wind = true;
  }
  siren() {
    if (!this.ctx || this.now() - this.lastSiren < 6) return;
    this.lastSiren = this.now();
    // صفارة غارات تلف ببطء
    const c = this.ctx, t = c.currentTime, g = c.createGain(), f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1500;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.075, t + 1); g.gain.setValueAtTime(0.075, t + 3.6); g.gain.linearRampToValueAtTime(0.0001, t + 5.4);
    for (const m of [1, 1.335]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(180 * m, t); o.frequency.exponentialRampToValueAtTime(450 * m, t + 1.7); o.frequency.setValueAtTime(450 * m, t + 3.2); o.frequency.exponentialRampToValueAtTime(190 * m, t + 5.4); o.connect(f); o.start(t); o.stop(t + 5.5); }
    f.connect(g); g.connect(this.sfx); g.connect(this.rev);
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
    this.startWind();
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
