// حفلة الترقية: صندوق عسكري يطيح، يهتز يمين ويسار والنور يطلع من شقوقه، يسكت لحظة، ثم ينفتح وتطلع رتبتك الجديدة.
// وبعدها يدخلون ضابطين يركبونها على كتوفك وتدق التحية (cadre.js).
import { makeCadre, MARCH } from './cadre.js';
import { RANKS, epaulette } from './ranks.js';

const HITS = [[1.0, 1.42, 2.6, 6], [1.8, 2.3, 5, 10], [2.6, 3.35, 9, 17]]; // الهزات: من، إلى، ميلان بالدرجة، إزاحة بالبكسل
export const OPEN = 3.75, SHOW = OPEN + 1.75, WAIT = SHOW + MARCH.salute - 0.32, LEAVE = SHOW + MARCH.salute + 4; // ينفتح، يدخلون الضباط، ينتظرون تحيتك، وبعدها يروح المشهد لحاله
const W = 250, H = 136, D = 160, LID = 34;
const clamp = (v) => Math.max(0, Math.min(1, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const back = (t) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2; // يتعدى شوي ويرجع
const rnd = (n) => (Math.random() - 0.5) * 2 * n;
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };

// خشب زيتي بألواح ومسامير وحديد على الأطراف
function wood(w, h, kind) {
  const c = document.createElement('canvas'), S = 2, g = c.getContext('2d'); c.width = w * S; c.height = h * S; g.scale(S, S);
  g.fillStyle = '#4b5130'; g.fillRect(0, 0, w, h);
  const n = Math.max(1, Math.round(h / 34)), ph = h / n;
  for (let i = 0; i < n; i++) {
    g.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,240,190'},${Math.random() * 0.09})`; g.fillRect(0, i * ph, w, ph);
    for (let k = 0; k < 26; k++) { const y = (i + Math.random()) * ph; g.strokeStyle = `rgba(${Math.random() < 0.6 ? '18,20,8' : '180,180,120'},${Math.random() * 0.16})`; g.lineWidth = 0.4 + Math.random(); g.beginPath(); g.moveTo(Math.random() * w * 0.6, y); g.bezierCurveTo(w * 0.4, y + rnd(2), w * 0.6, y + rnd(2), w * (0.5 + Math.random() * 0.5), y + rnd(1.5)); g.stroke(); }
    if (i) { g.fillStyle = 'rgba(8,9,3,.75)'; g.fillRect(0, i * ph - 0.9, w, 1.8); g.fillStyle = 'rgba(220,220,160,.13)'; g.fillRect(0, i * ph + 0.9, w, 0.8); }
  }
  for (let k = 0; k < 30; k++) { g.fillStyle = `rgba(150,130,85,${Math.random() * 0.3})`; g.fillRect(Math.random() * w, Math.random() < 0.5 ? Math.random() * 5 : h - Math.random() * 5, 1 + Math.random() * 9, 1 + Math.random() * 2); }
  const steel = (x, y, a, b) => { const f = g.createLinearGradient(x, y, x + a, y + b); f.addColorStop(0, '#6b6f69'); f.addColorStop(0.5, '#3b3f3c'); f.addColorStop(1, '#25282a'); g.fillStyle = f; g.fillRect(x, y, a, b); g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 1; g.strokeRect(x + 0.5, y + 0.5, a - 1, b - 1); };
  const bolt = (x, y) => { g.fillStyle = '#14161a'; g.beginPath(); g.arc(x, y + 0.8, 2.7, 0, 7); g.fill(); g.fillStyle = '#9a9d94'; g.beginPath(); g.arc(x, y, 2.1, 0, 7); g.fill(); };
  steel(0, 0, 13, h); steel(w - 13, 0, 13, h); for (const x of [6.5, w - 6.5]) for (let y = 9; y < h; y += Math.max(18, (h - 18) / Math.max(1, Math.round((h - 18) / 34)))) bolt(x, y);
  if (kind === 'front') {
    g.save(); g.translate(w / 2, h / 2 + 4); g.scale(4.6, 4.6); g.fillStyle = 'rgba(233,194,96,.9)'; g.fill(new Path2D('M0-7 1.9-2.4 6.9-2.1 3.1 1.1 4.3 6 0 3.3-4.3 6-3.1 1.1-6.9-2.1-1.9-2.4Z')); g.restore();
    g.globalCompositeOperation = 'destination-over'; g.globalCompositeOperation = 'source-over'; for (let k = 0; k < 60; k++) { g.fillStyle = `rgba(75,81,48,${Math.random() * 0.8})`; g.fillRect(w / 2 + rnd(34), h / 2 + 4 + rnd(34), 1 + Math.random() * 4, 0.7 + Math.random()); }
  }
  if (kind === 'lid') for (const x of [w * 0.24, w * 0.76]) { steel(x - 9, h - 25, 18, 25); bolt(x, h - 17); }
  return `url(${c.toDataURL('image/webp', 0.85)})`;
}

function crate() {
  const box = el('div', 'px-crate'), lid = el('div', 'px-lid'), tex = {};
  const face = (parent, w, h, t, kind, dark) => { const f = el('i'); f.style.cssText = `width:${w}px;height:${h}px;margin:${-h / 2}px 0 0 ${-w / 2}px;transform:${t};background-image:${dark ? `linear-gradient(rgba(0,0,0,${dark}),rgba(0,0,0,${dark})),` : ''}${tex[kind + w + h] ??= wood(w, h, kind)}`; parent.append(f); return f; };
  face(box, W, H, `translateZ(${D / 2}px)`, 'front'); face(box, W, H, `translateZ(${-D / 2}px)`, 'side', 0.55);
  for (const s of [-1, 1]) face(box, D, H, `translateX(${(s * W) / 2}px) rotateY(${s * 90}deg)`, 'side', s < 0 ? 0.42 : 0.25);
  const glow = el('b'); glow.style.cssText = `width:${W - 10}px;height:${D - 10}px;margin:${-(D - 10) / 2}px 0 0 ${-(W - 10) / 2}px;transform:translateY(${-H / 2 + 4}px) rotateX(90deg)`; box.append(glow);
  // الغطا مفصله ورا، فمركزه حافة الصندوق الخلفية
  const L = `translateZ(${D / 2}px) translateY(${-LID / 2}px)`;
  face(lid, W + 8, LID, `${L} translateZ(${D / 2 + 4}px)`, 'lid'); face(lid, W + 8, LID, `${L} translateZ(${-D / 2 - 4}px)`, 'side', 0.5);
  for (const s of [-1, 1]) face(lid, D + 8, LID, `${L} translateX(${s * (W / 2 + 4)}px) rotateY(${s * 90}deg)`, 'side', s < 0 ? 0.4 : 0.22);
  face(lid, W + 8, D + 8, `${L} translateY(${-LID / 2}px) rotateX(90deg)`, 'side'); face(lid, W + 8, D + 8, `${L} translateY(${LID / 2}px) rotateX(90deg)`, 'side', 0.6);
  box.append(lid);
  return { box, lid, glow };
}

let live = null;
// from وto أرقام الرتب، وname اسم اللاعب
export function celebrate({ from, to, name, face, audio, done }) {
  live?.();
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const root = el('div'), rays = el('div', 'px-rays'), halo = el('div', 'px-halo'), stage = el('div', 'px-stage'), shade = el('div', 'px-shade'), badge = el('div', 'px-badge'), text = el('div', 'px-text'), cv = el('canvas'), flash = el('div', 'px-flash'), field = el('div', 'px-field'), cadre = makeCadre({ from, to, name, face }), { box, lid, glow } = crate();
  root.id = 'promo'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', `ترقيت إلى ${RANKS[to].name}`);
  badge.append(epaulette(to)); const ok = el('button', 'btn primary big', 'دق التحية');
  text.append(el('p', '', `مبروك ${name || ''}`.trim()), el('h2', '', RANKS[to].name), el('p', 'px-from', `ترقيت من ${RANKS[from].name}`), ok);
  stage.append(shade, box); root.append(field, rays, halo, stage, cadre.el, badge, cv, flash, text); document.body.append(root);
  const g = cv.getContext('2d'); let vw = 0, vh = 0, k = 1; const bits = [], once = new Set();
  const size = () => { vw = cv.width = innerWidth; vh = cv.height = innerHeight; k = Math.min(1, vw / 460, vh / 620); cadre.el.setAttribute('viewBox', vw < 700 ? '62 60 776 580' : '0 60 900 580'); }; size(); addEventListener('resize', size);
  let t0 = performance.now(), last = 0, raf = 0, over = false, saluted = 0;
  const at = (key, t, when, fn) => { if (t >= when && !once.has(key)) { once.add(key); if (t < when + 0.3) fn(); } };
  const cy = () => vh * 0.62;

  function burst() {
    audio?.explosion(0.55, 0.5); audio?.noiseBurst({ dur: 1.6, freq: 6000, freqEnd: 900, q: 0.4, gain: 0.16, type: 'highpass' }); setTimeout(() => { if (!over) audio?.buildDone(); }, 260);
    for (let i = 0; i < 150; i++) { const a = -Math.PI / 2 + rnd(1.05), v = (260 + Math.random() * 780) * k; bits.push({ x: vw / 2 + rnd(90) * k, y: cy() - 60 * k, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 1 + Math.random() * 2.4, life: 0.7 + Math.random() * 1.5, age: 0, g: 620, spark: true }); }
    confetti(cy() - 60 * k);
  }
  function confetti(y0) {
    for (let i = 0; i < 130; i++) { const a = -Math.PI / 2 + rnd(0.95), v = (420 + Math.random() * 760) * k; bits.push({ x: vw / 2 + rnd(70) * k, y: y0, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 3 + Math.random() * 4, life: 3 + Math.random() * 2.6, age: 0, g: 330, s: Math.random() * 9, c: ['#f0c453', '#fff1c9', '#2f7d3a', '#c9973a', '#e8e6df'][i % 5] }); }
  }
  function drawBits(dt) {
    g.clearRect(0, 0, vw, vh);
    for (const b of bits) {
      b.age += dt; if (b.age > b.life) continue;
      b.vy += b.g * dt; const drag = b.spark ? 1.4 : 1.9; b.vx *= 1 - dt * drag; b.vy *= 1 - dt * drag; b.x += b.vx * dt + (b.spark ? 0 : Math.sin(b.age * 4 + b.s) * 0.7); b.y += b.vy * dt;
      const a = Math.min(1, (b.life - b.age) * 2.2);
      if (b.spark) { g.globalCompositeOperation = 'lighter'; g.strokeStyle = `rgba(255,${190 + (30 * a) | 0},110,${a})`; g.lineWidth = b.r; g.lineCap = 'round'; g.beginPath(); g.moveTo(b.x, b.y); g.lineTo(b.x - b.vx * 0.022, b.y - b.vy * 0.022); g.stroke(); g.globalCompositeOperation = 'source-over'; }
      else { g.save(); g.globalAlpha = a; g.translate(b.x, b.y); g.rotate(b.age * 3 + b.s); g.scale(1, Math.cos(b.age * 7 + b.s)); g.fillStyle = b.c; g.fillRect(-b.r, -b.r * 0.6, b.r * 2, b.r * 1.2); g.restore(); }
    }
  }

  function ceremony(T, up, now) {
    const on = smooth(-0.35, 0.35, T); cadre.el.style.opacity = T > 0 ? 1 : 0; field.style.opacity = on * 0.5; if (T < -0.35) return;
    stage.style.opacity = 1 - on; stage.style.transform += ` translateY(${on * 260}px)`; halo.style.opacity = 1 - on * 0.55;
    // الكتّافة الكبيرة ترتفع فوق راسك، ثم تنقسم كتّافتين لأيدي الضباط
    const m = cadre.el.getScreenCTM(), split = MARCH.fetch - 0.45, y = m ? m.f + 90 * m.d : vh * 0.2, s = m ? (m.d * 74.8 * 2.1) / 260 : 0.5;
    badge.style.opacity = T < split ? 1 : 0; badge.style.transform = `translate(-50%,-50%) translateY(${(y - vh * 0.31) * on + Math.sin(T * 1.8) * 4 * (1 - smooth(split - 0.3, split, T))}px) scale(${k + (s - k) * on}) rotateY(${Math.sin(T * 1.1) * 14 * (1 - smooth(split - 0.6, split, T)) * up}deg)`;
    if (T < 0) return;
    cadre.draw(T, now);
    const thud = (g, f = 150) => { audio?.noiseBurst({ dur: 0.1, freq: 700, freqEnd: 120, gain: g }); audio?.tone({ freq: f, freqEnd: 55, dur: 0.1, gain: g * 0.8 }); };
    for (let n = 0; n < 5; n++) at(`step${n}`, T, 0.5 + n * 0.33, () => thud(0.2 + n * 0.03));
    at('rip', T, MARCH.off, () => audio?.noiseBurst({ dur: 0.22, freq: 5200, freqEnd: 1600, q: 0.8, gain: 0.3, type: 'bandpass' }));
    at('clip', T, MARCH.on, () => { audio?.lock(); thud(0.42, 190); spark(403, m); spark(497, m); });
    for (const n of [0, 1]) at(`pat${n}`, T, MARCH.on + 0.28 + n * 0.29, () => thud(0.18, 170));
    at('heel', T, MARCH.salute + 0.02, () => { thud(0.55, 210); audio?.noiseBurst({ dur: 0.12, freq: 3800, freqEnd: 900, gain: 0.25 }); });
    at('cheer', T, MARCH.salute + 0.3, () => { audio?.victory(); confetti(cy() - vh * 0.1); });
  }
  function spark(x, m) { if (!m) return; for (let i = 0; i < 26; i++) { const a = Math.random() * 6.28, v = (60 + Math.random() * 260) * k; bits.push({ x: m.e + x * m.a, y: m.f + 322 * m.d, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, r: 1 + Math.random() * 1.6, life: 0.35 + Math.random() * 0.4, age: 0, g: 500, spark: true }); } }

  // now الوقت الحقيقي، وt وقت المشهد: يوقف وينتظرك لين تدق التحية
  function draw(now) {
    const dt = Math.min(0.05, Math.max(0, now - last)); last = now;
    const t = saluted ? WAIT + now - saluted : Math.min(now, WAIT); if (t > LEAVE) { close(); return; }
    const fall = clamp(t / 0.5), land = t - 0.5, open = t - OPEN;
    let y = -(1 - fall * fall) * vh * 0.85, tilt = 0, x = 0, light = 0, sq = land > 0 ? Math.exp(-land * 9) * Math.cos(land * 26) * 0.07 : 0;
    if (land > 0 && land < 0.34) y -= Math.sin((land / 0.34) * Math.PI) * 26;
    at('land', t, 0.5, () => { audio?.noiseBurst({ dur: 0.35, freq: 420, freqEnd: 70, gain: 0.6 }); audio?.tone({ freq: 95, freqEnd: 42, dur: 0.3, gain: 0.4 }); for (let i = 0; i < 26; i++) { const s = Math.sign(rnd(1)); bits.push({ x: vw / 2 + s * W * 0.5 * k, y: cy() + H * 0.55 * k, vx: s * (60 + Math.random() * 260) * k, vy: -Math.random() * 130 * k, r: 1.5 + Math.random() * 2, life: 0.4 + Math.random() * 0.5, age: 0, g: 300, s: 0, c: '#8b7b57' }); } });
    HITS.forEach(([a, b, deg, px], n) => {
      if (t < a) return;
      const p = clamp((t - a) / (b - a)), env = Math.sin(p * Math.PI) ** 0.6 * (p < 1 ? 1 : 0), w = Math.sin((t - a) * (34 + n * 5));
      tilt += w * deg * env; x += w * px * env; y -= Math.abs(Math.sin((t - a) * (17 + n * 3))) * env * (4 + n * 9); light = Math.max(light, (n + 1) * 0.3 * (0.35 + 0.65 * (p < 1 ? env : 0)));
      for (let q = 0; q < 3 + n; q++) at(`h${n}${q}`, t, a + q * 0.12, () => { audio?.noiseBurst({ dur: 0.09, freq: 1500 + Math.random() * 900, freqEnd: 300, gain: 0.16 + n * 0.1 }); audio?.tone({ freq: 130 + Math.random() * 50, freqEnd: 70, dur: 0.09, type: 'triangle', gain: 0.16 + n * 0.07 }); });
    });
    at('hush', t, OPEN - 0.36, () => audio?.tone({ freq: 180, freqEnd: 1500, dur: 0.36, type: 'sine', gain: 0.1, attack: 0.2 }));
    if (t > OPEN - 0.38 && open < 0) { const c = smooth(OPEN - 0.38, OPEN, t); light = 0.45 + c * 0.55; sq = c * 0.09; }
    if (open >= 0) { light = 1; const p = Math.exp(-open * 7); sq = -p * Math.cos(open * 22) * 0.14; }
    at('open', t, OPEN, burst);
    const sink = open > 0 ? smooth(0.25, 1.1, open) : 0;
    stage.style.transform = `translate(-50%, 0) translateY(${sink * 40 * k}px) scale(${k * (1 - sink * 0.16)})`;
    box.style.transform = `translate(${x}px, ${y}px) rotateX(-20deg) rotateY(${-24 + tilt * 0.5}deg) rotateZ(${tilt}deg) scale(${1 + sq}, ${1 - sq})`;
    lid.style.transform = `translateY(${-H / 2}px) translateZ(${-D / 2}px) rotateX(${open > 0 ? 112 * back(clamp(open / 0.42)) : 2.4 * light * Math.abs(Math.sin(t * 31)) * (t > 1 ? 1 : 0)}deg)`;
    glow.style.opacity = light; shade.style.opacity = fall * 0.75;
    halo.style.opacity = light * (open < 0 ? 0.55 : 1); halo.style.transform = `translate(-50%,-50%) scale(${k * (open < 0 ? 0.5 + light * 0.45 : 0.9 + smooth(0, 0.5, open) * 0.65)})`;
    rays.style.opacity = open > 0 ? smooth(0, 0.35, open) * 0.75 : 0; rays.style.transform = `translate(-50%,-50%) rotate(${now * 9}deg) scale(${0.4 + smooth(0, 0.6, open) * 0.6})`;
    flash.style.opacity = open < 0 || open > 0.5 ? 0 : (1 - open / 0.5) ** 2 * 0.95;
    // الكتّافة تطلع من الصندوق وتلف ثم تثبت قدامك
    const r = clamp((open - 0.08) / 0.95), up = 1 - (1 - r) ** 3, spin = (1 - up) * 900;
    badge.style.opacity = open > 0.08 ? 1 : 0; badge.style.transform = `translate(-50%,-50%) translateY(${(1 - up) * 210 * k + Math.sin(t * 1.6) * 4 * up}px) scale(${k * (0.25 + 0.75 * back(up))}) rotateY(${spin + Math.sin(t * 1.1) * 14 * up}deg)`;
    ceremony(t - SHOW, up, now);
    text.classList.toggle('on', t >= WAIT); if (t >= WAIT && !once.has('focus')) { once.add('focus'); ok.focus({ preventScroll: true }); }
    drawBits(dt);
  }
  const time = () => (performance.now() - t0) / 1000, tick = () => { draw(time()); if (!over) raf = requestAnimationFrame(tick); };
  const salute = () => { if (saluted || time() < WAIT) return; saluted = time(); ok.disabled = true; text.classList.add('saluted'); };
  const close = () => { if (over) return; over = true; live = null; cancelAnimationFrame(raf); removeEventListener('resize', size); removeEventListener('keydown', key); root.classList.add('out'); setTimeout(() => root.remove(), calm ? 0 : 320); done?.(); };
  // ضغطة على الشاشة تنقلك للمرحلة الجاية: فتح الصندوق، ثم زر التحية
  const skip = () => { const t = (performance.now() - t0) / 1000; if (t < OPEN - 0.02) { t0 -= (OPEN - t) * 1000; for (const n of ['land', 'hush']) once.add(n); } else if (t > OPEN + 0.5 && t < WAIT) t0 -= (WAIT - t) * 1000; };
  const key = (e) => { if (e.key === 'Escape') { if ((performance.now() - t0) / 1000 < WAIT) skip(); else close(); } };
  root.onpointerdown = (e) => { if (e.target !== ok) skip(); }; ok.onclick = salute; addEventListener('keydown', key);
  if (calm) t0 -= (WAIT + 0.1) * 1000, once.add('open');
  live = close; live.draw = draw; live.stop = () => cancelAnimationFrame(raf);
  tick();
  return live;
}
