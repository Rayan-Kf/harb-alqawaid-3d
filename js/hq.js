// غرفة العمليات داخل المقر: شكل كل نوع من الداخل، وشاشات المراقبة، وأجهزة التحكم، والضباط على خريطة الخطة.
// شاشة القمر الصناعي وكاميرات المطار والساحة صور حقيقية من قاعدة اللاعب في نفس اللحظة.
import { tr } from './i18n.js';
import * as THREE from 'three';
import { materials } from './textures.js';
import { GEN, makeJet } from './models.js';
import { FABRIC } from './camp.js';
import { Officer, POSES, CREW, mixPose } from './crew.js';

const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const ridge = (half, eave, top) => { const s = Math.hypot(half, top - eave), all = s + eave; return { bend: s / all, len: all, at: (u) => { const d = u * all, k = Math.min(1, d / s); return d <= s ? [half * k, top - (top - eave) * k] : [half, eave - (d - s)]; } }; };
// صيوان: قمم مشدودة على أعمدة، والقماش بينها ينزل شوي
const peaked = (half, eave, top, poles, r) => { const s = Math.hypot(half, top - eave), all = s + eave; return { bend: s / all, len: all, at: (u, z) => { const d = u * all, k = Math.min(1, d / s); if (d > s) return [half, eave - (d - s)]; let h = 0; for (const p of poles) h = Math.max(h, Math.max(0, 1 - Math.hypot(k * half, z - p) / r) ** 1.5); const e = (top - eave) * (0.3 * (1 - k) + 0.7 * h); return [half * k, eave + e]; } }; };
const arch = (r, h) => ({ rigid: true, bend: 0.62, len: r * 1.62, at: (u) => { const a = u * Math.PI / 2; return [Math.sin(a) ** 0.92 * r, Math.max(0, Math.cos(a)) ** 0.8 * h]; } });
const dome = (r, base, mid) => ({ rigid: true, bend: 0.8, len: r * 1.5 + base, at: (u, z) => { const q = r * Math.sqrt(1 - ((z - mid) / 7) ** 2), k = Math.min(1, u / 0.8), a = k * Math.PI / 2; return u <= 0.8 ? [Math.sin(a) * q, base + Math.cos(a) * q * 0.82] : [q, base * (1 - (u - 0.8) / 0.2)]; } });
const low = (half, eave, top) => { const s = Math.hypot(half, top - eave), all = s + eave; return { bend: s / all, len: all, at: (u, z) => { const d = u * all, k = Math.min(1, d / s); return d <= s ? [half * k, eave + (top - eave) * (1 - k ** 1.5) - 0.12 * Math.abs(Math.sin(z * 0.95)) * (1 - k)] : [half, eave - (d - s)]; } }; };

// half نص العرض، top السقف، rug لون السجاد، post أعمدة، seats كم ضابط على الأجهزة
let gray; const hullGray = () => (gray ||= new THREE.MeshStandardMaterial({ color: 0x8d979e, roughness: 0.6, metalness: 0.3, normalMap: materials().concrete.normalMap, normalScale: new THREE.Vector2(0.2, 0.2) }));
const F = FABRIC, olive = () => F.olive(), sand = () => F.sand();
export const STYLES = {
  tent0: { half: 3.4, eave: 2.05, top: 3.9, shape: ridge(3.4, 2.05, 3.9), men: 4 },
  sea0: { half: 3.4, eave: 2.6, top: 2.95, shape: { ...ridge(3.4, 2.6, 2.95), rigid: true }, roof: hullGray, wall: hullGray, steel: true, men: 4 }, // غرفة القيادة البحرية
  tent1: { half: 3.7, eave: 2.15, top: 3.7, shape: ridge(3.7, 2.15, 3.7), roof: olive, wall: olive, net: true, sacks: true, men: 4 },
  tent4: { half: 3.5, eave: 2.4, top: 4.1, shape: peaked(3.5, 2.4, 4.1, [-1.3, 2.4], 4), roof: sand, wall: sand, trim: true, rug: 1, wood: true, posts: [[-1.3, 0], [2.4, 0]], men: 4 },
  tent5: { half: 4.4, eave: 2.7, top: 5.2, shape: peaked(4.4, 2.7, 5.2, [-2, 2.8], 5), roof: olive, wall: sand, trim: true, rug: 1, wood: true, sofa: true, men: 5 },
  tent6: { half: 5.2, eave: 3.0, top: 6.6, shape: peaked(5.2, 3.0, 6.6, [-1.6, 3.4], 6), roof: F.stripe, wall: sand, trim: true, rug: 2, wood: true, sofa: true, lamps: true, men: 6 },
  tent7: { half: 4.8, eave: 1.95, top: 3.35, shape: low(4.8, 1.95, 3.35), roof: F.weave, wall: F.weave, rug: 2, wood: true, majlis: true, wide: true, men: 5 },
  tent8: { half: 4.1, eave: 2.4, top: 3.9, shape: arch(4.1, 3.9), roof: olive, wall: olive, ribs: true, tiles: true, men: 5 },
  tent9: { half: 4.9, eave: 2.4, top: 5.2, shape: dome(4.9, 1.2, 0.5), roof: sand, wall: sand, lattice: true, tiles: true, men: 5 },
  tent2: { hall: true, half: 4.5, eave: 3, top: 4.7, men: 5 }, tent3: { hall: true, half: 4.5, eave: 3, top: 4.7, upper: true, men: 6 },
};

// ---------- الشاشات ----------
const W = 512, H = 288;
function frame(g, name, tag, hot) {
  g.fillStyle = hot ? 'rgba(150,20,12,.92)' : 'rgba(3,12,8,.78)'; g.fillRect(0, 0, W, 30); g.fillStyle = '#d9ffe4'; g.font = '600 18px Changa, sans-serif'; g.textAlign = 'right'; g.direction = 'rtl'; g.fillText(tr(hot || name), W - 12, 22); g.direction = 'ltr'; g.textAlign = 'left'; g.font = '14px monospace'; g.fillStyle = hot ? '#fff' : '#6fe39a'; g.fillText(tag, 12, 20);
}
const lines = (g) => { g.fillStyle = 'rgba(0,0,0,.16)'; for (let y = 0; y < H; y += 3) g.fillRect(0, y, W, 1); };
// وش اللي ضربك: الكلام والعلامة على الشاشات تتغير معه
export const STRIKE = {
  MISSILE: { name: 'صواريخ', radar: 'إنذار: صاروخ قادم', sat: 'تم استهداف المقر بصاروخ' },
  DRONE: { name: 'مسيّرات', radar: 'إنذار: مسيّرة تقترب', sat: 'تم استهداف المقر بمسيّرة' },
  MORALE: { name: '', radar: 'انتهى الوقت', sat: 'المعنويات انهارت' },
  RUINS: { name: '', radar: 'كل المنصات ركام', sat: 'القاعدة تدمّرت بالكامل' },
  BOMB: { name: 'طائرات', radar: 'إنذار: طائرة معادية', sat: 'تم استهداف المقر بقنبلة' },
};
// نهاية بدون ضربة على المقر
export const quiet = (kind) => kind === 'MORALE' || kind === 'RUINS';
function mark(g, kind, x, y, a, s = 1) {
  g.save(); g.translate(x, y); g.rotate(a); g.scale(s, s); g.beginPath();
  if (kind === 'MISSILE') { g.moveTo(14, 0); g.lineTo(5, -4); g.lineTo(-9, -4); g.lineTo(-14, -9); g.lineTo(-11, 0); g.lineTo(-14, 9); g.lineTo(-9, 4); g.lineTo(5, 4); }
  else if (kind === 'DRONE') { g.moveTo(9, 0); g.lineTo(-5, -14); g.lineTo(-9, -14); g.lineTo(-6, -3); g.lineTo(-11, 0); g.lineTo(-6, 3); g.lineTo(-9, 14); g.lineTo(-5, 14); }
  else { g.moveTo(17, 0); g.lineTo(6, -3); g.lineTo(-5, -14); g.lineTo(-9, -14); g.lineTo(-5, -3); g.lineTo(-12, -3); g.lineTo(-15, -8); g.lineTo(-17, -8); g.lineTo(-15, 0); g.lineTo(-17, 8); g.lineTo(-15, 8); g.lineTo(-12, 3); g.lineTo(-5, 3); g.lineTo(-9, 14); g.lineTo(-5, 14); g.lineTo(6, 3); }
  g.closePath(); g.fill(); g.restore();
}
class Screen {
  constructor(draw) { this.c = document.createElement('canvas'); this.c.width = W; this.c.height = H; this.draw = draw; this.tex = new THREE.CanvasTexture(this.c); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 4; this.mat = new THREE.MeshStandardMaterial({ color: 0, roughness: 0.3, emissive: 0xffffff, emissiveMap: this.tex, emissiveIntensity: 0.95 }); this.update(0, 0); }
  update(t, hot) { const g = this.c.getContext('2d'); g.save(); this.draw(g, t, hot); g.restore(); this.tex.needsUpdate = true; }
  dispose() { this.tex.dispose(); this.mat.dispose(); }
}
const photo = (img, green) => (g) => { g.drawImage(img, 0, 0, W, H); if (green) { g.globalCompositeOperation = 'saturation'; g.fillStyle = '#777'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'multiply'; g.fillStyle = '#9dffb8'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over'; } };
function makeScreens(feeds) {
  const kind = STRIKE[feeds.kind] ? feeds.kind : 'MISSILE', K = STRIKE[kind], calm = quiet(kind), sat = photo(feeds.sat), field = photo(feeds.air), yard = photo(feeds.yard, true), air = photo(feeds.jet);
  return {
    // القمر الصناعي: قاعدتك من فوق، والصاروخ يقرب على مقرك
    sat: new Screen((g, t, hot) => {
      sat(g); g.strokeStyle = 'rgba(190,255,214,.2)'; for (let x = 32; x < W; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); } for (let y = 30; y < H; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
      const [x, y] = feeds.spot, p = 1 + Math.sin(t * 9) * 0.12; g.strokeStyle = hot ? '#ff4a35' : '#8fffb4'; g.lineWidth = 3; g.strokeRect(x - 20 * p, y - 20 * p, 40 * p, 40 * p); g.beginPath(); g.moveTo(x - 34, y); g.lineTo(x - 12, y); g.moveTo(x + 12, y); g.lineTo(x + 34, y); g.stroke();
      if (hot && !calm) {
        // الصاروخ يجي بخط مستقيم، والمسيّرة تتلوّى، والطائرة تعدي من فوق وترمي
        const k = Math.min(1, hot / 1.85), far = kind === 'BOMB' ? 1.15 : 1, at = (u) => [x + 210 * (far - u * (far + (kind === 'BOMB' ? 0.12 : 0))) + (kind === 'DRONE' ? Math.sin(u * 11) * 16 * (1 - u) : 0), y - 205 * (far - u * (far + (kind === 'BOMB' ? 0.12 : 0)))], [a, b] = at(k), [c, d] = at(k + 0.02);
        g.setLineDash([9, 6]); g.beginPath(); for (let u = 0; u <= k; u += 0.03) g.lineTo(...at(u)); g.lineTo(a, b); g.stroke(); g.setLineDash([]); g.fillStyle = '#ff4a35'; mark(g, kind, a, b, Math.atan2(d - b, c - a), 1.25);
      }
      frame(g, 'القمر الصناعي', `SAT-2  ${(t * 7 % 60).toFixed(1).padStart(4, '0')}`, hot && K.sat); lines(g);
    }),
    radar: new Screen((g, t, hot) => {
      g.fillStyle = '#03120a'; g.fillRect(0, 0, W, H); const x = 176, y = 160, r = 116, a = t * 2.4; g.strokeStyle = 'rgba(90,226,140,.55)'; g.lineWidth = 1.5; for (const k of [0.25, 0.5, 0.75, 1]) { g.beginPath(); g.arc(x, y, r * k, 0, 7); g.stroke(); } g.beginPath(); g.moveTo(x - r, y); g.lineTo(x + r, y); g.moveTo(x, y - r); g.lineTo(x, y + r); g.stroke();
      for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(90,255,150,${0.24 * (1 - i / 26)})`; g.beginPath(); g.moveTo(x, y); g.arc(x, y, r, a - (i + 1) * 0.045, a - i * 0.045); g.fill(); }
      for (const [d, q] of [[0.72, 0.6], [0.5, 2.5], [0.84, 4.1]]) { const f = 1 - ((a - q) % 6.283 + 6.283) % 6.283 / 6.283; g.fillStyle = `rgba(150,255,190,${0.25 + 0.75 * f * f})`; g.beginPath(); g.arc(x + Math.cos(q) * r * d, y + Math.sin(q) * r * d, 5, 0, 7); g.fill(); }
      if (hot && !calm) { const k = 1 - Math.min(1, hot / 1.85), q = -1.1 + (kind === 'DRONE' ? Math.sin(hot * 5) * 0.14 * k : 0); g.fillStyle = g.strokeStyle = '#ff4a35'; mark(g, kind, x + Math.cos(q) * r * k, y + Math.sin(q) * r * k, q + Math.PI, 1.05); g.lineWidth = 2.5; g.beginPath(); g.arc(x + Math.cos(q) * r * k, y + Math.sin(q) * r * k, 12 + (t * 40) % 14, 0, 7); g.stroke(); }
      g.textAlign = 'right'; g.direction = 'rtl'; g.font = '600 18px Changa, sans-serif'; [...Object.values(STRIKE).filter((v) => v.name).map((v) => [v.name, hot && v === K ? '1' : '0']), ['المدى', '٪100']].forEach(([n, v], i) => { g.fillStyle = hot && n === K.name ? '#ff6a50' : '#8dffb4'; g.fillText(tr(n), W - 16, 76 + i * 44); g.fillText(v, W - 104, 76 + i * 44); g.fillStyle = 'rgba(141,255,180,.22)'; g.fillRect(W - 170, 86 + i * 44, 154, 4); }); g.direction = 'ltr';
      frame(g, 'رادار الإنذار', 'RDR-1', hot && K.radar); lines(g);
    }),
    // كاميرا تتبع الطائرة، وعليها مربع تصويب
    jet: new Screen((g, t) => { const s = 1.08 + Math.sin(t * 0.7) * 0.03; g.translate(W / 2, H / 2); g.scale(s, s); g.rotate(Math.sin(t * 0.9) * 0.02); g.translate(-W / 2, -H / 2); air(g); g.setTransform(1, 0, 0, 1, 0, 0); g.strokeStyle = '#9dffc0'; g.lineWidth = 2.5; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const x = W / 2 + a * 120, y = H / 2 + 10 + b * 68; g.beginPath(); g.moveTo(x, y - b * 24); g.lineTo(x, y); g.lineTo(x - a * 24, y); g.stroke(); } g.font = '15px monospace'; g.fillStyle = '#9dffc0'; g.fillText(`ALT ${(8420 + Math.sin(t) * 60) | 0}`, 18, H - 18); g.fillText(`SPD ${(910 + Math.sin(t * 2) * 8) | 0}`, W - 120, H - 18); frame(g, 'تتبع الطيران', 'CAM-1'); lines(g); }),
    air: new Screen((g, t) => { field(g); frame(g, feeds.field ? 'كاميرا المطار' : 'كاميرا البوابة', `CAM-2 ${t % 1 < 0.5 ? '●' : ' '}`); lines(g); }),
    yard: new Screen((g, t) => { yard(g); g.strokeStyle = 'rgba(190,255,214,.6)'; g.lineWidth = 2; const x = W / 2 + Math.sin(t * 0.6) * 60, y = H / 2 + 14; g.beginPath(); g.moveTo(x - 26, y); g.lineTo(x + 26, y); g.moveTo(x, y - 26); g.lineTo(x, y + 26); g.stroke(); frame(g, 'كاميرا الساحة', `NV-3 ${t % 1 < 0.5 ? '●' : ' '}`); lines(g); }),
    data: new Screen((g, t, hot) => { g.fillStyle = '#071018'; g.fillRect(0, 0, W, H); g.direction = 'rtl'; g.textAlign = 'right'; g.font = '600 19px Changa, sans-serif'; ['الدفاع الجوي', 'الصواريخ', 'المسيّرات', 'الرادار', 'المطار'].forEach((n, i) => { const v = (0.55 + 0.4 * Math.sin(i * 2.1 + t * 0.6)) * (calm ? Math.max(0.03, 1 - hot * (0.5 + i * 0.12)) : 1); g.fillStyle = '#cfe6ff'; g.fillText(tr(n), W - 16, 72 + i * 44); g.fillStyle = 'rgba(120,180,255,.2)'; g.fillRect(24, 58 + i * 44, 320, 16); g.fillStyle = hot ? '#ff6a50' : i % 2 ? '#f2c14e' : '#6fe39a'; g.fillRect(24, 58 + i * 44, 320 * v, 16); }); g.direction = 'ltr'; frame(g, 'حالة القاعدة', 'SYS'); lines(g); }),
  };
}
// خريطة الخطة على الطاولة: قاعدتك وقاعدته وأسهم الهجوم
function planTex() {
  const c = document.createElement('canvas'); c.width = 768; c.height = 460; const g = c.getContext('2d'); g.fillStyle = '#ddcda2'; g.fillRect(0, 0, 768, 460); g.strokeStyle = 'rgba(120,88,48,.42)'; g.lineWidth = 1.6;
  for (const [x, y, n] of [[190, 200, 9], [600, 260, 8], [400, 90, 5]]) for (let k = 1; k < n; k++) { g.beginPath(); for (let a = 0; a < 6.4; a += 0.15) { const r = k * 15 + Math.sin(a * 3 + k) * 9; g.lineTo(x + Math.cos(a) * r * 1.5, y + Math.sin(a) * r); } g.stroke(); }
  g.strokeStyle = 'rgba(40,40,40,.2)'; for (let x = 0; x < 768; x += 48) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 460); g.stroke(); } for (let y = 0; y < 460; y += 48) { g.beginPath(); g.moveTo(0, y); g.lineTo(768, y); g.stroke(); }
  const base = (y, col) => { g.strokeStyle = col; g.lineWidth = 5; g.strokeRect(264, y, 240, 78); g.fillStyle = col; for (let i = 0; i < 4; i++) g.fillRect(284 + i * 56, y + 14, 24, 18); for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(300 + i * 72, y + 66); g.lineTo(314 + i * 72, y + 44); g.lineTo(328 + i * 72, y + 66); g.fill(); } }; base(352, '#1f4c8a'); base(28, '#9c2417');
  const arrow = (p, col) => { g.strokeStyle = g.fillStyle = col; g.lineWidth = 7; g.beginPath(); g.moveTo(p[0], p[1]); g.quadraticCurveTo(p[2], p[3], p[4], p[5]); g.stroke(); const a = Math.atan2(p[5] - p[3], p[4] - p[2]); g.beginPath(); g.moveTo(p[4] + Math.cos(a) * 22, p[5] + Math.sin(a) * 22); g.lineTo(p[4] + Math.cos(a + 2.4) * 18, p[5] + Math.sin(a + 2.4) * 18); g.lineTo(p[4] + Math.cos(a - 2.4) * 18, p[5] + Math.sin(a - 2.4) * 18); g.fill(); };
  arrow([300, 344, 150, 230, 288, 128], '#a42a1d'); arrow([470, 344, 640, 220, 484, 128], '#a42a1d'); g.setLineDash([16, 10]); arrow([384, 344, 420, 230, 384, 130], '#1f4c8a'); g.setLineDash([]);
  g.strokeStyle = '#a42a1d'; g.lineWidth = 5; g.beginPath(); g.arc(384, 66, 62, 0, 7); g.stroke(); g.fillStyle = '#2a2417'; g.font = '700 30px Changa, sans-serif'; g.textAlign = 'center'; g.fillText(tr('خطة الهجوم'), 150, 48); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

// سجاد بنقشة، ولونه من لون علمك بس غامق
function rugTex(color, kind) {
  const c = document.createElement('canvas'); c.width = 768; c.height = 960; const g = c.getContext('2d'), o = {}; color.getHSL(o); const tone = (l, s = 0.55) => `hsl(${o.h * 360},${Math.min(o.s, s) * 100}%,${l}%)`, base = tone(17), dark = tone(9), cream = '#a8946a', red = kind > 1 ? '#6b1f18' : tone(26);
  g.fillStyle = dark; g.fillRect(0, 0, 768, 960); g.fillStyle = cream; g.fillRect(18, 18, 732, 924); g.fillStyle = red; g.fillRect(26, 26, 716, 908); g.fillStyle = cream; g.fillRect(88, 88, 592, 784); g.fillStyle = base; g.fillRect(95, 95, 578, 770);
  const dia = (x, y, w, h, f) => { g.fillStyle = f; g.beginPath(); g.moveTo(x, y - h); g.lineTo(x + w, y); g.lineTo(x, y + h); g.lineTo(x - w, y); g.fill(); };
  for (let x = 57; x < 740; x += 40.8) for (const y of [57, 903]) { dia(x, y, 16, 22, cream); dia(x, y, 9, 13, dark); } for (let y = 98; y < 880; y += 42.4) for (const x of [57, 711]) { dia(x, y, 22, 16, cream); dia(x, y, 13, 9, dark); }
  for (let j = 0; j < 5; j++) for (let i = 0; i < 4; i++) { const x = 170 + i * 143, y = 180 + j * 150; dia(x, y, 60, 66, dark); dia(x, y, 50, 55, cream); dia(x, y, 44, 48, red); dia(x, y, 24, 27, cream); dia(x, y, 14, 16, base); }
  g.globalAlpha = 0.1; for (let y = 0; y < 960; y += 3) { g.fillStyle = y % 2 ? '#000' : '#fff'; g.fillRect(0, y, 768, 1); } g.globalAlpha = 1; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

// ---------- الغرفة ----------
// room: { built, body, plane, std, own, at, root } من tent.js. وترجع update(t, q) تنادى كل لقطة
export function furnish(id, dress, feeds, { built, body, plane, std, own, root }) {
  const S = STYLES[id] || STYLES.tent0, M = materials(), X = S.half, screens = makeScreens(feeds), all = Object.values(screens), wood = S.wood ? std({ color: 0x5b3d24, roughness: 0.7 }) : M.crate, gold = std({ color: 0xd2a448, metalness: 0.8, roughness: 0.35 }), led = [0x58ff90, 0xffb63a, 0xff4632].map((c) => std({ color: 0x111111, emissive: c, emissiveIntensity: 2 }));
  for (const s of all) own(s);
  const put = (g, x, y, z, ry = 0, rx = 0) => { g.position.set(x, y, z); g.rotation.set(rx, ry, 0, 'YXZ'); return g; };
  const panel = (scr, w, x, y, z, ry, { rx = 0, stand = 0, wait = 0, push = 0.7 } = {}) => {
    const h = w * 0.5625, g = built((b) => { b.box(w + 0.09, h + 0.09, 0.07, M.dark, 0, 0, -0.04, { r: 0.015 }); b.box(w * 0.5, h * 0.5, 0.08, M.paintDark, 0, 0, -0.1, { r: 0 }); if (stand) { for (const s of [-1, 1]) { b.cyl(0.028, 0.028, stand, M.dark, s * w * 0.36, -stand / 2 + 0.05, -0.12, { seg: 8 }); b.box(0.07, 0.05, 0.75, M.dark, s * w * 0.36, -stand + 0.07, -0.08, { r: 0 }); } } });
    const f = plane(w, h, scr.mat); g.add(f); f.position.set(0, 0, -0.003); f.receiveShadow = false; put(g, x, y, z, ry, rx); return body(g, 0.12, push, wait);
  };
  // طاولة أجهزة: لوحة أزرار مايلة ومفاتيح ولمبات وشاشتين، وكرسي
  const desk = (x, z, ry, a, b2, wait) => {
    const g = built((b) => { b.box(1.75, 0.06, 0.72, wood, 0, 0, 0); for (const s of [-1, 1]) b.box(0.06, 0.74, 0.62, M.paintDark, s * 0.8, -0.39, 0, { r: 0 }); b.box(1.6, 0.5, 0.04, M.paintDark, 0, -0.27, -0.28, { r: 0 });
      b.box(1.5, 0.1, 0.3, M.paintDark, 0, 0.07, 0.02, { rx: 0.22 }); for (let i = 0; i < 22; i++) for (let j = 0; j < 3; j++) b.box(0.042, 0.02, 0.042, (i * 7 + j * 5) % 11 === 0 ? led[(i + j) % 3] : (i + j) % 6 ? M.dark : M.white, -0.68 + i * 0.065, 0.145 - j * 0.017, -0.05 + j * 0.075, { r: 0, rx: 0.22 });
      b.box(0.5, 0.02, 0.17, M.dark, 0, 0.05, 0.27); for (let i = 0; i < 11; i++) for (let j = 0; j < 3; j++) b.box(0.035, 0.012, 0.035, M.paintDark, -0.2 + i * 0.04, 0.064, 0.225 + j * 0.044, { r: 0 }); b.cyl(0.012, 0.016, 0.13, M.dark, 0.55, 0.12, 0.24, { seg: 8 }); b.cyl(0.024, 0.024, 0.03, led[2], 0.55, 0.195, 0.24, { seg: 10 }); b.cyl(0.04, 0.035, 0.09, M.white, -0.6, 0.075, 0.25, { seg: 12 }); b.box(0.2, 0.1, 0.24, M.dark, 0.72, 0.08, -0.12); });
    put(g, x, 0.78, z, ry); body(g, 0.4, 0.45, wait); const c = Math.cos(ry), s = Math.sin(ry), at = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
    [[a, -0.42, 0.14], [b2, 0.42, -0.14]].forEach(([scr, lx, turn]) => { const [px, pz] = at(lx, -0.2); panel(scr, 0.74, px, 1.21, pz, ry + turn, { rx: -0.06, push: 1.1, wait }); });
    const [cx, cz] = at(0, 0.88); const chair = built((b) => { b.box(0.46, 0.07, 0.44, M.dark, 0, 0, 0); b.box(0.44, 0.5, 0.06, M.dark, 0, 0.36, 0.23, { rx: 0.12 }); b.cyl(0.03, 0.03, 0.4, M.steel, 0, -0.22, 0, { seg: 8 }); for (let i = 0; i < 5; i++) { const q = i * 1.257; b.box(0.26, 0.03, 0.05, M.steel, Math.cos(q) * 0.13, -0.42, Math.sin(q) * 0.13, { ry: -q, r: 0 }); } }); put(chair, cx, 0.46, cz, ry); body(chair, 0.25, 1, wait); return [cx, cz, ry + Math.PI];
  };
  // خزانة سيرفرات واتصالات
  const rack = (x, z, ry, wait) => { const g = built((b) => { b.box(0.62, 1.75, 0.55, M.dark, 0, 0, 0, { r: 0.02 }); for (let i = 0; i < 9; i++) { b.box(0.54, 0.15, 0.02, i % 3 ? M.paintDark : M.steel, 0, -0.74 + i * 0.185, 0.28, { r: 0 }); for (let j = 0; j < 7; j++) b.box(0.018, 0.018, 0.012, led[(i * 3 + j * 2) % 5 ? 0 : 1 + (j % 2)], -0.2 + j * 0.045, -0.74 + i * 0.185, 0.295, { r: 0 }); } }); put(g, x, 0.9, z, ry); body(g, 0.3, 0.35, wait); };

  // سجاد وأرضيات
  if (S.rug) { const m = plane(X * 1.6, 7.4, std({ map: own(rugTex(dress.drape.color, S.rug)), roughness: 1 })); m.rotation.x = -Math.PI / 2; m.position.set(0, 0.066, 0.2); }
  if (S.tiles) built((b) => { for (let i = -3; i < 4; i++) for (let j = -4; j < 5; j++) b.box(1.16, 0.03, 1.16, (i + j) % 2 ? M.paintDark : M.steel, i * 1.19, 0.045, 0.4 + j * 1.19, { r: 0 }); });
  // الشاشات الكبيرة قدامك يمين ويسار الباب، وتحتها الأجهزة
  const bx = Math.min(X - 1.0, 3.35), big = Math.min(2.05, (bx - 1.05) * 1.02), by = Math.min(2.18, S.eave - big * 0.29 + (S.hall ? 0.3 : 0.14));
  panel(screens.sat, big, -bx + 0.05, by, -3.55, 0.3, { stand: by - 0.05, wait: 0.12 }); panel(screens.radar, big, bx - 0.05, by, -3.55, -0.3, { stand: by - 0.05 });
  const s1 = desk(-bx + 0.12, -2.72, 0.42, screens.jet, screens.air, 0.1), s2 = desk(bx - 0.12, -2.72, -0.42, screens.yard, screens.data, 0);
  if (S.upper) built((b) => { b.box(1.35, 0.16, 9.6, M.concrete, -4.0, 3.02, 0.5, { uv: 0.1 }); for (let z = -4; z <= 5; z += 1.5) b.cyl(0.025, 0.025, 1.0, M.steel, -3.36, 3.6, z, { seg: 6 }); for (const y of [3.55, 4.08]) b.cyl(0.028, 0.028, 9.4, M.steel, -3.36, y, 0.5, { axis: 'z', seg: 6 }); for (const z of [-3.9, 1, 5]) b.box(0.2, 3, 0.2, M.paintDark, -3.42, 1.5, z, { r: 0 }); });
  if (S.hall) rack(X - 0.45, -0.9, -Math.PI / 2, 0.02); else { rack(-X + 0.45, -1.0, Math.PI / 2, 0.35); rack(X - 0.45, -0.9, -Math.PI / 2, 0.02); if (X > 4) rack(-X + 0.45, -0.3, Math.PI / 2, 0.45); }
  const map = plane(1.75, 1.04, std({ map: own(planTex()), roughness: 0.92, side: THREE.DoubleSide })); map.rotation.set(-Math.PI / 2, 0, 0.05); map.position.set(-0.32, 0.916, -0.66); 
  const pins = built((b) => { for (const [x, z, m] of [[-0.95, -0.36, dress.drape], [-0.2, -0.3, dress.drape], [0.18, -0.42, dress.drape], [-0.5, -1.02, M.red], [0.0, -1.0, M.red], [0.3, -0.85, M.red]]) { b.cyl(0.004, 0.004, 0.08, M.steel, x, 0.95, z, { seg: 5 }); b.box(0.055, 0.034, 0.005, m, x + 0.03, 0.975, z, { r: 0 }); } });
  body(pins, 0.05, 1.6);

  // لمسات كل نوع
  if (S.sofa || S.majlis) for (const s of [-1, 1]) { const g = built((b) => { b.box(0.8, S.majlis ? 0.24 : 0.4, 2.7, S.majlis ? FABRIC.weave() : FABRIC.sand(), 0, 0, 0); b.box(0.24, 0.6, 2.7, dress.drape, s * 0.42, 0.24, 0); for (let i = -1; i <= 1; i++) b.box(0.2, 0.36, 0.46, i ? dress.drape : gold, s * 0.22, 0.34, i * 0.95, { rz: -s * 0.24 }); }); put(g, s * (X - 0.62), S.majlis ? 0.16 : 0.27, 1.45); body(g, 0.24, 0.35, s > 0 ? 0 : 0.6); }
  if (S.majlis) { const g = built((b) => { b.lathe([[0.001, -0.17], [0.085, -0.17], [0.1, -0.09], [0.05, 0.03], [0.045, 0.08], [0.062, 0.13], [0.02, 0.17], [0.001, 0.21]], gold, 0, 0, 0, 16, { rx: Math.PI / 2 }); b.cyl(0.012, 0.022, 0.17, gold, 0.1, 0.07, 0, { rz: -0.9, seg: 8 }); b.add(new THREE.TorusGeometry(0.07, 0.01, 6, 14), gold, { x: -0.085, y: 0 }); }); put(g, 0.88, 1.09, -0.3, 0.6); body(g, 0.1, 1.5); const cups = built((b) => { for (const x of [-0.07, 0.03, 0.12]) b.cyl(0.03, 0.02, 0.045, M.white, x, 0, x * 0.6, { seg: 12 }); }); put(cups, 0.7, 0.94, -0.2); body(cups, 0.03, 1.9); }
  if (S.sacks) built((b) => { for (const s of [-1, 1]) for (let r = 0; r < 4; r++) for (let i = 0; i < 11; i++) b.box(0.4, 0.2, 0.62, M.bag, s * (X - 0.24), 0.13 + r * 0.185, -3.9 + i * 0.66 + (r % 2) * 0.3); });
  if (S.lamps) for (const [x, z] of [[-2.7, 1], [2.7, 1], [-2.7, -1.9], [2.7, -1.9]]) { const g = built((b) => { b.cyl(0.006, 0.006, 1.2, M.dark, 0, 0.75, 0, { seg: 4 }); b.cyl(0.11, 0.11, 0.24, dress.lamp, 0, 0, 0, { seg: 12 }); b.cyl(0.05, 0.15, 0.12, gold, 0, 0.17, 0, { seg: 12 }); b.cyl(0.13, 0.1, 0.05, gold, 0, -0.14, 0, { seg: 12 }); }, false); put(g, x, 2.75, z); body(g, 0.12, 0.8, 0.15); }

  // ---------- الضباط ----------
  const crew = [], add = (look, x, z, ry, base, jobs) => { const o = new Officer({ ...look, seed: crew.length }); root.add(o.root); own(o); crew.push({ o, x, z, ry, base: { ...POSES[base], x, z, ry }, seed: crew.length * 1.7, delay: 0, ...jobs }); };
  add({ ...CREW[0], pen: !quiet(feeds.kind) }, -0.6, -1.62, 0.12, 'plan', { chief: true, delay: 0.32, to: [-0.95, -2.2], fly: 'fly', fall: 'supine', land: [-1.5, -3.1, 0.5] });
  add(CREW[1], 0.64, -1.66, -0.2, 'lean', { second: true, delay: 0.42, fly: 'fly', fall: 'side', land: [1.7, -2.9, -0.7] });
  add(CREW[2], -1.66, -0.45, Math.PI / 2 - 0.25, 'arms', { hero: true, delay: 0.36, to: [-1.15, 0.45], fly: 'flyFwd', fall: 'prone', land: [-1.12, 0.78, 0.1] });
  add(CREW[3], s1[0], s1[1], s1[2], 'sit', { seat: true, spotter: true, delay: 0.02, fly: 'fly', fall: 'prone2', land: [-bx + 0.5, -1.35, 0.7] });
  if (S.men > 4) add({ face: 1, headset: true, hat: 'red', skin: 0, beard: true }, s2[0], s2[1], s2[2], 'sit', { seat: true, delay: 0.2, fly: 'fly', fall: 'side', land: [bx - 0.2, -1.2, -0.9] });
  if (S.men > 5) add({ face: 0, hat: 'green', skin: 1, mustache: true, hair: 2 }, 1.74, -0.5, -Math.PI / 2 + 0.3, 'belt', { watch: true, delay: 0.48, fly: 'fly', fall: 'supine', land: [2.7, 0.3, -1.2] });

  let drawn = -1, last = 0; const calm = quiet(feeds.kind), ALARM = calm ? 0.7 : 1.55, order = [screens.yard, screens.jet, screens.data, screens.air, screens.radar, screens.sat], OFF = (i) => 2.1 + i * 0.42;
  return {
    S, map, screens, ALARM, eye: [-bx + 0.5, by - 0.1, -3.5],
    update(t, q, boom) {
      const hot = Math.max(0, t - ALARM);
      if (t - drawn > (q < 0 ? 0.066 : 0.25) && (calm || q < 1.5)) { drawn = t; for (const s of all) s.update(t, hot); }
      if (q >= 0 && !calm) for (const s of all) s.mat.emissiveIntensity = q > 2.4 ? 0.12 : Math.random() < 0.35 ? 0 : 0.8;
      const dt = Math.min(0.05, Math.max(0, t - last)); last = t;
      // انتهى الوقت: الشاشات تطفي وحدة وحدة، والقائد يحط قبعته على الطاولة، والباقين روسهم نازلة
      if (calm) {
        order.forEach((s, i) => { const k = t - OFF(i); if (k > 0) s.mat.emissiveIntensity = k < 0.12 ? 2 : k < 0.2 ? 0.3 : 0.015; });
        for (const c of crew) {
          const w = t + c.seed, breath = Math.sin(w * 1.5) * 0.012; let p = { ...c.base }, slow = 0.5;
          if (c.chief) {
            p = { ...POSES[t < 1.5 ? 'rest' : t < 2.5 ? 'capUp' : t < 4 ? 'capDown' : 'rest'], x: c.x, z: c.z, ry: c.ry }; if (t < 1.5) { p.hp = 0.1; p.hy = -0.7; p.lid = 0; } slow = t < 1.5 ? 0.8 : 0.55;
            const cap = c.o.cap, hand = c.o.arms[1].h; if (t > 2.35 && cap.parent === c.o.head) { c.o.root.updateMatrixWorld(true); hand.attach(cap); } if (t > 3.65 && cap.parent === hand) { c.o.root.updateMatrixWorld(true); root.attach(cap); c.drop = { p: cap.position.clone(), q: cap.quaternion.clone(), t }; }
            if (c.drop) { const k = smooth(0, 0.22, t - c.drop.t); cap.position.lerpVectors(c.drop.p, new THREE.Vector3(c.drop.p.x, 0.735, Math.max(-1.12, c.drop.p.z)), k); cap.quaternion.slerpQuaternions(c.drop.q, new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.35, 0)), k); }
          } else if (c.seat) { if (t > 1.6 + c.delay * 3) p = { ...POSES.slump, x: c.x, z: c.z, ry: c.ry }; else { p.hp = -0.1; p.lid = 0; } }
          else if (t > 1.9 + c.delay * 2) { p = { ...POSES[c.second ? 'rest' : 'bow'], x: c.x, z: c.z, ry: c.ry }; if (c.hero) p.hy = Math.sin(t * 2.2) * 0.12 * (t < 4 ? 1 : 0.2); } else { p.hy = c.second ? 0.5 : 0.75; p.hp = -0.05; }
          p.sp += breath; if (p.lid < 0.5) p.lid = Math.max(p.lid, c.o.blink(t)); c.o.drive(p, dt, slow);
        }
        return;
      }
      for (const c of crew) {
        const w = t + c.seed, n = (f, o = 0) => Math.sin(w * f + o) * 0.6 + Math.sin(w * f * 1.73 + o * 2 + 1) * 0.4; let p = { ...c.base }, stiff = 1;
        // نَفَس، ونقل الوزن من رجل لرجل، وعيون تتحرك قبل الراس
        const breath = Math.sin(w * 1.9), still = q >= 0 ? 0 : 1; p.sp += breath * 0.012; p.dx = n(0.7) * 0.028; p.sr = -n(0.7) * 0.03; p.hr = n(0.5, 2) * 0.05; p.gx = n(1.3, c.seed) * 0.25; p.gy = 0.12; p.lid = c.o.blink(t);
        if (c.chief) {
          // يأشر على الخطة نقطة نقطة، ويرفع راسه للي قدامه وهو يتكلم
          const spots = [[-0.02, 0.985, 0.5], [0.26, 0.985, 0.68], [0.4, 0.985, 0.52], [0.18, 1.12, 0.46]], i = Math.floor(t / 0.62) % 4, up = i === 3; p.rh = [...spots[i]]; p.rh[1] += Math.sin(t * 9) * 0.006; p.talk = Math.max(0, Math.sin(t * 15) * 0.5 + Math.sin(t * 6.3) * 0.5) * 0.7; p.hy = up ? 0.5 : (p.rh[0] - 0.15) * 0.6; p.hp = up ? -0.28 : 0.16; p.gy = up ? 0 : 0.3; p.point = up ? 0 : 1; p.rc = up ? 0.2 : 0.55; p.sy += up ? 0.18 : 0;
        } else if (c.second) { const nod = Math.max(0, Math.sin(t * 5.2 + 1)) * (t % 1.5 > 0.8 ? 0.1 : 0); p.hp += 0.1 + nod; p.hy = -0.28 + n(0.6) * 0.12; p.gy = 0.3; if (t > 0.75) { p.rh = [-0.02, 1.0, 0.5]; p.point = 1; p.rc = 0.7; p.rt = -0.7; p.sy = 0.14; } }
        else if (c.seat) { const k = (f, o) => Math.max(0, Math.sin(w * f + o)); p.lh = [-0.16 + n(3.1) * 0.035, 0.868 + k(13, 0) * 0.012, 0.37]; p.rh = [0.17 + n(2.6, 1) * 0.045, 0.868 + k(15, 1) * 0.012, 0.37]; p.lc = 0.25 + k(13, 2) * 0.25; p.rc = 0.25 + k(15, 2) * 0.25; p.hy = Math.sin(w * 0.8) > 0.1 ? 0.2 : -0.22; p.hp = -0.06; p.gy = 0; if (!c.spotter) { p.lh = [-0.115, 1.27, 0.03]; p.lc = 0.7; p.el = [1, -0.1, 0.2]; } }
        else { p.hy = (c.watch ? 0.12 : 0.18) + n(0.6) * 0.14; p.hp = 0.16; p.gy = 0.2; }
        const late = ALARM + c.delay, a = t > late, run = smooth(late + 0.28, boom - 0.12, t), duck = t > boom - 0.42 + c.seed * 0.02;
        if (a && q < 0) {
          const [tx, tz] = c.to || [c.x, c.z], place = { x: c.x + (tx - c.x) * run, z: c.z + (tz - c.z) * run }; stiff = 1.55;
          if (c.spotter && !duck) { p = { ...POSES.warn, ...place, ry: c.ry }; p.talk = 0.5 + 0.5 * Math.sin(t * 19); if (t > late + 0.75) { p.hy = -0.1; p.sy = 0.25; } }
          else if (c.chief && !duck) { p = { ...POSES[t < late + 0.38 ? 'stand' : 'shout'], ...place, ry: c.ry }; if (t < late + 0.38) { p.hy = -0.95; p.sy = -0.35; p.hp = -0.12; p.gx = -0.3; } else p.talk = 0.6 + 0.4 * Math.sin(t * 16); p.dx = Math.sin(t * 6) * 0.02; }
          else if (c.hero && run > 0.02) { const st = run * 5.2, s = Math.sin(st * Math.PI), lift = (v) => Math.max(0, v); p = { ...POSES.dash, ...place, ry: 0.5 }; const f = 1 - smooth(0.86, 1, run); p.lf = [-0.13, 0.09 + lift(Math.cos(st * Math.PI)) * 0.13 * f, s * 0.3 * f + 0.1 * (1 - f)]; p.rf = [0.13, 0.09 + lift(-Math.cos(st * Math.PI)) * 0.13 * f, -s * 0.3 * f - 0.14 * (1 - f)]; p.y = 0.86 + Math.abs(s) * 0.03; p.sr = s * 0.05; p.sy = -s * 0.12; }
          else if (duck || c.second || c.watch) { p = { ...POSES.brace, ...place, ry: c.ry }; if (c.seat) { p.y = 0.5; p.dz = -0.12; p.lf = [-0.18, 0.09, 0.3]; p.rf = [0.2, 0.09, 0.12]; } p.dx = Math.sin(t * 27 + c.seed) * 0.006; }
          else { p.hy = 0.55; p.hp = -0.14; p.lid = 0; p.gx = 0.3; }
          if (c.o.now && p.lid < 0.5) p.lid = -0.12; // عيون مفتوحة على وسعها
        }
        // الضربة: ينقذف وأطرافه مفتوحة، يصقع في الأرض، وبعدها ما يتحرك
        if (q >= 0) {
          const [lx, lz, lr] = c.land, T = 0.62 + (c.seed % 1) * 0.12, k = Math.min(1, q / T); c.from ||= { ...c.o.now, lh: [...c.o.now.lh], rh: [...c.o.now.rh], lf: [...c.o.now.lf], rf: [...c.o.now.rf], el: [...c.o.now.el] };
          const air = POSES[c.fly], down = POSES[c.fall], mid = k < 0.35 ? mixPose(c.from, air, smooth(0, 0.35, k)) : mixPose(air, down, smooth(0.35, 1, k)); p = { ...mid, x: c.from.x + (lx - c.from.x) * (1 - (1 - k) ** 1.7), z: c.from.z + (lz - c.from.z) * (1 - (1 - k) ** 1.7), ry: c.from.ry + (lr - c.from.ry) * smooth(0, 0.8, k) };
          p.y = c.from.y * (1 - k) + down.y * k + Math.sin(k * Math.PI) * (c.hero ? 0.16 : 0.42) * (1 - k * 0.25); const b = q - T; if (b > 0 && b < 0.3) { const j = Math.sin(b / 0.3 * Math.PI) * (1 - b / 0.3); p.y += j * 0.09; p.sp += j * 0.14; for (const h of ['lh', 'rh']) p[h] = [p[h][0], p[h][1] + j * 0.16, p[h][2]]; }
          if (still || b < 1.1) { c.o.now = null; c.o.drive(p, 0); } continue;
        }
        c.o.drive(p, dt, stiff);
      }
    },
  };
}

// شاشات غرفة العمليات: صور حقيقية من قاعدتك الحين
export function hqFeeds(game, tp, kind) {
  const r = game.renderer, w = 512, h = 288, c = new THREE.PerspectiveCamera(40, w / h, 0.5, 3000), size = r.getSize(new THREE.Vector2()), jet = makeJet(0x3d8bff), dpr = r.getPixelRatio(), vw = Math.floor(Math.min(size.x, w / dpr)), vh = Math.floor(vw * h / w);
  const snap = (from, at, fov, up = [0, 1, 0]) => { c.fov = fov; c.up.set(...up); c.position.set(...from); c.lookAt(...at); c.updateProjectionMatrix(); c.updateMatrixWorld(); r.setRenderTarget(null); r.setScissorTest(true); r.setScissor(0, 0, vw, vh); r.setViewport(0, 0, vw, vh); r.render(game.scene, c); r.setScissorTest(false); r.setViewport(0, 0, size.x, size.y); const o = document.createElement('canvas'); o.width = w; o.height = h; o.getContext('2d').drawImage(r.domElement, 0, r.domElement.height - vh * dpr, vw * dpr, vh * dpr, 0, 0, w, h); return o; };
  const sat = snap([0, 150, 131], [0, 0, 130.9], 29, [0, 0, -1]), p = new THREE.Vector3(tp.x, 2, tp.z).project(c), field = game.state.sides.player.air.status === 'active', air = field ? snap([-30, 13, 158], [6, 1, 186], 48) : snap([-16, 15, 118], [4, 0, 40], 46), yard = snap([44, 9, 88], [-4, 1, 128], 50);
  jet.position.set(0, 90, 60); jet.rotation.set(0.05, 0.7, 0.25, 'YXZ'); if (jet.userData.gear) jet.userData.gear.visible = false; if (jet.userData.bomb) jet.userData.bomb.visible = false; if (GEN.player.JET === 5) jet.scale.setScalar(0.8); game.scene.add(jet); const fly = snap([-13, 94, 72], [0, 90, 60], 38); game.scene.remove(jet);
  return { kind, sat, air, field, yard, jet: fly, spot: [(p.x + 1) / 2 * w, (1 - p.y) / 2 * h] };
}
