// أصوات مولّدة بالكود: صدى وادي، وتأخير حسب المسافة، واتجاه يمين ويسار. ما فيه صوت خلفية، عشان الأسلحة تبان.
import { warm, sound, gen, want, prepare } from './sounds.js';

// قوة كل نوع
const G_MISSILE = 1.5, G_JET = 1.5, G_DRONE = 0.9, G_AD = 1.4, G_HIT = 1.7, G_AIR = 0.9, G_PASS = 1.5;
const LAUNCH = { MISSILE: ['ml', 'MISSILE_LAUNCHER'], DRONE: ['dp', 'DRONE_PAD'], JET: ['jet', 'JET'] };
// نغمة كل طائرة وهي تقرب، وقوة صوتها: الشبحية أهدى وأغلظ
const JET_TONE = [1, 0.86, 0.74, 1.22, 0.94, 0.6], JET_LOUD = [1, 1.05, 1.1, 1, 1.15, 0.55];

export class TacticalAudio {
  constructor() {
    this.ctx = null;
    this.volume = 0.8;          // من 0 إلى 1، يتحكم فيه اللاعب
    this.voices = new Map();    // صوت مستمر لكل سلاح قريب
    this.muted = false;
    this.lastSiren = -99; this.lastPing = -99; this.pan = 0;
  }

  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    const c = this.ctx;
    this.master = c.createGain(); this.master.gain.value = this.level();
    this.comp = c.createDynamicsCompressor();
    this.comp.threshold.value = -14; this.comp.ratio.value = 4;
    this.master.connect(this.comp); this.comp.connect(c.destination);
    this.sfx = c.createGain(); this.sfx.gain.value = 0.9; this.sfx.connect(this.master);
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
    warm(c);
  }

  level() { return this.muted ? 0 : this.volume * 1.2; }
  setVolume(v) {
    this.volume = v;
    if (this.ctx) this.master.gain.setTargetAtTime(this.level(), this.ctx.currentTime, 0.03);
  }

  setMuted(on) {
    this.muted = on;
    if (this.ctx) this.master.gain.setTargetAtTime(this.level(), this.ctx.currentTime, 0.02);
  }

  setPaused(on) { if (this.ctx) { if (on) this.ctx.suspend(); else this.ctx.resume(); } }

  now() { return this.ctx ? this.ctx.currentTime : 0; }

  noiseBurst({ dur = 1, freq = 800, freqEnd = 200, q = 0.7, gain = 0.6, type = 'lowpass', attack = 0.005, hold = 0, out } = {}) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime;
    const src = c.createBufferSource(); src.buffer = this.noise; src.loop = true;
    const f = c.createBiquadFilter(); f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + attack); if (hold) g.gain.exponentialRampToValueAtTime(gain * 0.6, t + attack + hold); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(out || this.sfx);
    src.start(t, Math.random()); src.stop(t + dur + 0.05);
  }

  tone({ freq = 440, freqEnd, dur = 0.2, type = 'sine', gain = 0.3, attack = 0.005, hold = 0, delay = 0, out } = {}) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime + delay;
    const o = c.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (freqEnd) o.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + attack); if (hold) g.gain.exponentialRampToValueAtTime(gain * 0.6, t + attack + hold); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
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
  // صوت السلاح نفسه. يرجع false إذا ما جهز بعد
  sample(id, dist, gain) {
    const buf = this.ctx && sound(id); if (!buf) return false;
    const c = this.ctx, out = this.place(dist, 0.16), s = c.createBufferSource(), g = c.createGain();
    s.buffer = buf; s.playbackRate.value = 0.97 + Math.random() * 0.06; g.gain.value = gain;
    s.connect(g); g.connect(out); s.start(); return true;
  }
  // المتجر: صوت الشي اللي ضغطته. الجديد يوقف اللي قبله، وdelay بعد كم ثانية يبدأ
  async preview(id, { gain = 1.3, rate = 1, delay = 0, over = false } = {}) {
    this.unlock(); if (!this.ctx || !id) return; const turn = over ? this.turn : (this.hush(), this.turn), t0 = performance.now(), buf = await want(this.ctx, id), late = (performance.now() - t0) / 1000;
    if (turn !== this.turn || late > 6) return; const c = this.ctx, s = c.createBufferSource(), g = c.createGain(); s.buffer = buf; s.playbackRate.value = rate; g.gain.value = gain; s.connect(g); g.connect(this.sfx); const skip = over ? Math.max(0, late - delay) : 0;
    if (skip < buf.duration) s.start(c.currentTime + Math.max(0, delay - late), skip); (this.heard ||= []).push([s, g]); s.onended = () => { g.disconnect(); this.heard = this.heard.filter((x) => x[0] !== s); };
  }
  hush() { this.turn = (this.turn || 0) + 1; for (const [s, g] of this.heard || []) { g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.06); s.stop(this.ctx.currentTime + 0.4); } }
  ready(ids) { if (this.ctx) prepare(this.ctx, ids); }
  // إطلاق أي سلاح بصوته: النوع، والبعد، وصاحبه
  launch(kind, dist, side = 'player') {
    const [k, what] = LAUNCH[kind], n = gen(side, what);
    if (this.sample(k + n, dist, kind === 'DRONE' ? G_DRONE : kind === 'JET' ? (n === 5 ? G_JET * 0.6 : G_JET) : G_MISSILE)) return;
    if (kind === 'MISSILE') this.launchMissile(dist); else if (kind === 'JET') this.launchJet(dist); else this.launchDrone(dist);
  }
  explosion(dist = 0.3, big = 1) {
    if (this.sample(big >= 1.5 ? 'hit-bomb' : big >= 1 ? 'hit-ml' : 'hit-dp', dist, G_HIT * (big < 1 ? 0.35 + big * 0.4 : 1))) return;
    const out = this.place(dist, 0.75); if (!out) return;
    this.noiseBurst({ dur: 0.09, freq: 9000, freqEnd: 2500, type: 'highpass', gain: 0.8 * big, attack: 0.001, out });
    this.noiseBurst({ dur: 0.55 * big, freq: 2600, freqEnd: 120, gain: 1.1 * big, attack: 0.002, out });
    this.tone({ freq: 105, freqEnd: 24, dur: 1.3 * big, gain: 1.2 * big, attack: 0.003, out });
    this.tone({ freq: 52, freqEnd: 18, dur: 2.2 * big, gain: 0.7 * big, attack: 0.03, out });
    this.noiseBurst({ dur: 3.2 * big, freq: 420, freqEnd: 45, gain: 0.55 * big, attack: 0.06, out });
    // حصى وشظايا تطيح
    for (let i = 0; i < 9 * big; i++) setTimeout(() => this.noiseBurst({ dur: 0.04 + Math.random() * 0.05, freq: 1400 + Math.random() * 3500, freqEnd: 700, type: 'bandpass', q: 3, gain: 0.1, out }), 450 + Math.random() * 1500);
  }
  // من داخل الخيمة: صفير الصاروخ يقرب ويعلى، ثم الانفجار فوق راسك، وبعده طنين ونبض يبطى لين يوقف
  incoming(sec, kind) {
    if (!this.ctx) return;
    // مسيّرة: طنين مروحة يعلى. طائرة: هدير يمر من فوقك ثم صفير قنبلة
    if (kind === 'DRONE') { for (const [m, g] of [[1, 0.34], [1.02, 0.28], [2, 0.16], [0.5, 0.2]]) this.tone({ freq: 92 * m, freqEnd: 178 * m, dur: sec + 0.05, type: 'sawtooth', gain: g, attack: sec * 0.92 }); this.noiseBurst({ dur: sec + 0.05, freq: 900, freqEnd: 2400, type: 'bandpass', q: 1.2, gain: 0.25, attack: sec * 0.9, out: this.sfx }); return; }
    if (kind === 'BOMB') { this.jetPass(0.05, 'enemy'); setTimeout(() => this.ctx && this.tone({ freq: 1750, freqEnd: 620, dur: 0.8, type: 'sine', gain: 0.16, attack: 0.3 }), Math.max(0, sec - 0.75) * 1000); return; }
    this.tone({ freq: 1500, freqEnd: 420, dur: sec + 0.05, type: 'sawtooth', gain: 0.1, attack: sec * 0.9 });
    this.noiseBurst({ dur: sec + 0.1, freq: 500, freqEnd: 3800, type: 'bandpass', q: 0.8, gain: 0.7, attack: sec * 0.92, out: this.sfx });
  }
  // غرفة العمليات: لاسلكي وأزرار، ثم صفارة الإنذار
  hqRoom(alarm, boom) {
    if (!this.ctx) return;
    for (const at of [0.15, 0.55, 1.05]) setTimeout(() => this.noiseBurst({ dur: 0.22 + Math.random() * 0.2, freq: 1700, freqEnd: 1300, type: 'bandpass', q: 5, gain: 0.1 }), at * 1000);
    for (let t = alarm; t < boom - 0.1; t += 0.42) { this.tone({ freq: 940, dur: 0.17, type: 'square', gain: 0.055, delay: t }); this.tone({ freq: 700, dur: 0.17, type: 'square', gain: 0.055, delay: t + 0.2 }); }
  }
  // فوق السفينة: بوق السفينة إذا انتهت، أو صفارة «كل واحد لمكانه» قبل الضربة
  ship(at, alarm) {
    if (!this.ctx) return;
    if (alarm) { for (let i = 0; i < 5; i++) this.tone({ freq: 330, freqEnd: 860, dur: 0.34, type: 'sawtooth', gain: 0.07, attack: 0.04, hold: 0.2, delay: at + i * 0.42 }); return; }
    for (const d of [at, at + 2.4]) for (const [f, g] of [[87, 0.2], [110, 0.15], [131, 0.1], [174, 0.07]]) this.tone({ freq: f, dur: 1.9, type: 'sawtooth', gain: g, attack: 0.18, hold: 1.2, delay: d });
  }
  // انتهى الوقت: همهمة الأجهزة تنزل، وشاشة ورا شاشة تطفي
  standDown() {
    if (!this.ctx) return; this.tone({ freq: 118, freqEnd: 41, dur: 5.2, type: 'sawtooth', gain: 0.05, attack: 0.5, hold: 1.5 }); this.tone({ freq: 660, dur: 0.5, type: 'sine', gain: 0.12, delay: 0.7 }); this.tone({ freq: 440, dur: 0.9, type: 'sine', gain: 0.12, delay: 1.15 });
    for (let i = 0; i < 6; i++) this.tone({ freq: 1500, freqEnd: 90, dur: 0.16, type: 'square', gain: 0.05, delay: 2.1 + i * 0.42 }); [[196, 4.4], [174.6, 5.4], [146.8, 6.4]].forEach(([f, d]) => { this.tone({ freq: f, dur: 1.7, type: 'triangle', gain: 0.15, attack: 0.2, delay: d }); this.tone({ freq: f * 1.189, dur: 1.7, type: 'triangle', gain: 0.09, attack: 0.2, delay: d }); });
  }
  // تعادل: طبلة هادية ونغمة هدنة
  truce() {
    if (!this.ctx) return; for (const [i, d] of [0, 0.5, 1, 1.5, 2, 2.5, 3].entries()) this.tone({ freq: 92, freqEnd: 52, dur: 0.22, gain: 0.3 - i * 0.02, delay: d });
    [[261.6, 3.5, 1.1], [329.6, 3.5, 1.1], [392, 3.5, 1.1], [293.7, 4.6, 1.1], [349.2, 4.6, 1.1], [440, 4.6, 1.1], [261.6, 5.7, 2.4], [329.6, 5.7, 2.4], [523.3, 5.7, 2.4]].forEach(([f, d, s]) => this.tone({ freq: f, dur: s, type: 'triangle', gain: 0.13, attack: 0.12, delay: d }));
  }
  dying() {
    this.tone({ freq: 3900, dur: 4.6, gain: 0.11, attack: 0.05, hold: 1.5, delay: 0.25 });
    this.tone({ freq: 5850, dur: 3.2, gain: 0.03, attack: 0.05, delay: 0.25 });
    for (const [at, g] of [[1.5, 0.9], [2.25, 0.85], [3.15, 0.7], [4.3, 0.5]]) for (const [d, k] of [[0, 1], [0.2, 0.7]]) this.tone({ freq: 62, freqEnd: 34, dur: 0.24, gain: g * k, attack: 0.008, delay: at + d });
  }
  airBurst(dist = 0.5) {
    if (this.sample('air', dist, G_AIR)) return;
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
  // إطلاق الصاروخ: فرقعة اشتعال، ثم هدير ثقيل يطلع ويبعد
  launchMissile(dist = 0.2) {
    const out = this.place(dist, 0.8); if (!out) return;
    this.noiseBurst({ dur: 0.12, freq: 7000, freqEnd: 1200, type: 'highpass', gain: 1.1, attack: 0.001, out });
    this.noiseBurst({ dur: 0.5, freq: 2600, freqEnd: 140, gain: 1.5, attack: 0.002, out });
    this.tone({ freq: 88, freqEnd: 26, dur: 4.6, gain: 0.9, attack: 0.02, hold: 1.4, out });
    this.roar(out, 5.2, 1.1, 1000);
    this.noiseBurst({ dur: 5.6, freq: 1500, freqEnd: 420, type: 'bandpass', q: 0.8, gain: 1, attack: 0.3, hold: 1.8, out });
  }
  // إقلاع الطائرة: توربين يعلى، ثم الحارق الخلفي
  launchJet(dist = 0.2) {
    const out = this.place(dist, 0.7); if (!out) return;
    for (const m of [1, 1.5]) this.tone({ freq: 340 * m, freqEnd: 1650 * m, dur: 2.8, type: 'sawtooth', gain: 0.07, attack: 0.9, hold: 0.9, out });
    this.noiseBurst({ dur: 6, freq: 600, freqEnd: 2600, type: 'bandpass', q: 0.5, gain: 1.1, attack: 1, hold: 2, out });
    this.tone({ freq: 46, freqEnd: 92, dur: 5.5, gain: 0.8, attack: 1, hold: 2, out });
    setTimeout(() => { if (this.ctx) this.roar(out, 4.2, 1.3, 800); }, 1300);
  }
  // مرور منخفض فوق الهدف
  jetPass(dist = 0.3, side = 'player') {
    const n = gen(side, 'JET'); if (this.sample(`jet${n}-pass`, dist, n === 5 ? G_PASS * 0.6 : G_PASS)) return;
    const out = this.place(dist, 0.9); if (!out) return;
    this.noiseBurst({ dur: 2.6, freq: 4200, freqEnd: 260, type: 'bandpass', q: 0.45, gain: 1.7, attack: 0.3, hold: 0.7, out });
    this.tone({ freq: 1400, freqEnd: 380, dur: 1.9, type: 'sawtooth', gain: 0.09, attack: 0.3, out });
    this.tone({ freq: 110, freqEnd: 36, dur: 2.8, gain: 1.1, attack: 0.25, out });
  }
  // إطلاق المسيّرة: دفعة صغيرة، ثم محرك مروحة يشتغل ويرتفع
  launchDrone(dist = 0.2) {
    const out = this.place(dist, 0.4); if (!out) return;
    this.noiseBurst({ dur: 0.1, freq: 5000, freqEnd: 900, type: 'highpass', gain: 0.6, attack: 0.001, out });
    this.roar(out, 1.1, 1.2, 1700);
    for (const [m, g] of [[1, 0.3], [1.02, 0.24], [2, 0.14]]) this.tone({ freq: 58 * m, freqEnd: 142 * m, dur: 3.6, type: 'sawtooth', gain: g * 1.9, attack: 0.25, hold: 1.5, out });
  }
  // صاروخ الدفاع: صفعة حادة وصفير سريع، يختلف عن الصاروخ الثقيل
  launchInterceptor(dist = 0.3, side = 'player') {
    if (this.sample(`ad${gen(side, 'AIR_DEFENSE')}`, dist, G_AD)) return;
    const out = this.place(dist, 0.9); if (!out) return;
    this.noiseBurst({ dur: 0.1, freq: 9000, freqEnd: 2200, type: 'highpass', gain: 1.4, attack: 0.001, out });
    this.noiseBurst({ dur: 0.22, freq: 5200, freqEnd: 300, gain: 1.4, attack: 0.001, out });
    this.tone({ freq: 150, freqEnd: 42, dur: 0.55, gain: 1, out });
    this.roar(out, 1.8, 1.2, 2900);
    this.noiseBurst({ dur: 2, freq: 2200, freqEnd: 5200, type: 'bandpass', q: 4, gain: 1.6, attack: 0.05, hold: 0.7, out });
  }

  // ---------- صوت السلاح وهو يقرب ----------
  makeVoice(kind, side) {
    const c = this.ctx, v = { kind, src: [], pitch: [], tone: 1, loud: 1 }, n = kind === 'JET' ? gen(side, 'JET') : kind === 'DRONE' ? gen(side, 'DRONE_PAD') : 0;
    if (kind === 'JET') { v.tone = JET_TONE[n]; v.loud = JET_LOUD[n]; }
    v.filter = c.createBiquadFilter(); v.filter.type = 'lowpass'; v.filter.frequency.value = 300;
    v.gain = c.createGain(); v.gain.gain.value = 0;
    v.filter.connect(v.gain);
    let last = v.gain;
    if (c.createStereoPanner) { v.pan = c.createStereoPanner(); v.gain.connect(v.pan); last = v.pan; }
    last.connect(this.sfx);
    const send = c.createGain(); send.gain.value = 0.18; last.connect(send); send.connect(this.rev); v.out = [last, send];
    const osc = (type, freq, gain) => { const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = freq; g.gain.value = gain; o.connect(g); g.connect(v.filter); o.start(); v.src.push(o); v.pitch.push([o.frequency, freq]); };
    const hiss = (freq, q, gain, type = 'bandpass') => { const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; s.loop = true; f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.value = gain; s.connect(f); f.connect(g); g.connect(v.filter); s.start(c.currentTime, Math.random()); v.src.push(s); v.pitch.push([f.frequency, freq]); };
    const fly = kind === 'DRONE' && sound(`dp${n}-fly`);
    if (fly) { const s = c.createBufferSource(), g = c.createGain(); s.buffer = fly; s.loop = true; g.gain.value = 1.3; s.connect(g); g.connect(v.filter); s.start(c.currentTime, Math.random() * 2); v.src.push(s); v.pitch.push([s.playbackRate, 1]); }
    else if (kind === 'DRONE') { osc('sawtooth', 92, 0.42); osc('sawtooth', 93.6, 0.36); osc('sawtooth', 185, 0.2); osc('square', 46, 0.16); }
    else if (kind === 'MISSILE') { hiss(520, 0.7, 1.3); hiss(1700, 7, 1.5); osc('sine', 62, 0.55); osc('triangle', 940, 0.05); }
    else if (kind === 'JET') { hiss(900, 0.5, 1.5); hiss(2600, 3, 0.7); osc('sine', 74, 0.6); osc('sawtooth', 1180, 0.05); }
    else { osc('sine', 1500, 0.4); osc('triangle', 1508, 0.16); hiss(1500, 5, 0.6); } // صفير القنبلة
    return v;
  }

  dropVoice(id) {
    const v = this.voices.get(id), t = this.ctx.currentTime;
    this.voices.delete(id);
    v.gain.gain.cancelScheduledValues(t); v.gain.gain.setTargetAtTime(0, t, 0.05);
    v.src.forEach((s) => s.stop(t + 0.4));
    setTimeout(() => v.out.forEach((n) => n.disconnect()), 700);
  }

  // list: كل سلاح قريب { id, kind, near من 0 إلى 1, speed سرعة اقترابه, pan }
  approach(list) {
    if (!this.ctx) return;
    if (this.now() - (this.lastWarm ?? -9) > 1) { this.lastWarm = this.now(); warm(this.ctx); }
    const LOUD = { MISSILE: 0.75, DRONE: 0.42, JET: 0.8, BOMB: 0.5 }, t = this.ctx.currentTime;
    const top = list.filter((w) => w.near > 0.02).sort((a, b) => b.near - a.near).slice(0, 6);
    const keep = new Set(top.map((w) => w.id));
    for (const id of [...this.voices.keys()]) if (!keep.has(id)) this.dropVoice(id);
    for (const w of top) {
      let v = this.voices.get(w.id);
      if (!v) { v = this.makeVoice(w.kind, w.side); this.voices.set(w.id, v); }
      const k = w.near;
      v.gain.gain.setTargetAtTime(k ** 1.8 * LOUD[w.kind] * v.loud, t, 0.07);
      v.filter.frequency.setTargetAtTime(280 + k * k * 9000, t, 0.07);
      // كل ما أسرع باتجاهك ارتفعت النغمة، وإذا عدّاك تنزل
      const bend = Math.max(0.72, Math.min(1.35, 1 + w.speed / 220)) * (w.kind === 'BOMB' ? 1.15 - k * 0.45 : 0.92 + k * 0.16) * v.tone;
      for (const [param, base] of v.pitch) param.setTargetAtTime(base * bend, t, 0.08);
      if (v.pan) v.pan.pan.setTargetAtTime(w.pan, t, 0.08);
    }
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
}
