// غرفة العمليات داخل المقر: شكل كل نوع من الداخل، وشاشات المراقبة، وأجهزة التحكم، والضباط على خريطة الخطة.
// شاشة القمر الصناعي وكاميرات المطار والساحة صور حقيقية من قاعدة اللاعب في نفس اللحظة.
import * as THREE from 'three';
import { materials } from './textures.js';
import { makeJet } from './models.js';
import { FABRIC } from './camp.js';
import { Officer, POSES, mixPose } from './crew.js';

const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const ridge = (half, eave, top) => { const s = Math.hypot(half, top - eave), all = s + eave; return { bend: s / all, len: all, at: (u) => { const d = u * all, k = Math.min(1, d / s); return d <= s ? [half * k, top - (top - eave) * k] : [half, eave - (d - s)]; } }; };
// صيوان: قمم مشدودة على أعمدة، والقماش بينها ينزل شوي
const peaked = (half, eave, top, poles, r) => { const s = Math.hypot(half, top - eave), all = s + eave; return { bend: s / all, len: all, at: (u, z) => { const d = u * all, k = Math.min(1, d / s); if (d > s) return [half, eave - (d - s)]; let h = 0; for (const p of poles) h = Math.max(h, Math.max(0, 1 - Math.hypot(k * half, z - p) / r) ** 1.5); const e = (top - eave) * (0.3 * (1 - k) + 0.7 * h); return [half * k, eave + e]; } }; };
const arch = (r, h) => ({ rigid: true, bend: 0.62, len: r * 1.62, at: (u) => { const a = u * Math.PI / 2; return [Math.sin(a) ** 0.92 * r, Math.max(0, Math.cos(a)) ** 0.8 * h]; } });
const dome = (r, base, mid) => ({ rigid: true, bend: 0.8, len: r * 1.5 + base, at: (u, z) => { const q = r * Math.sqrt(1 - ((z - mid) / 7) ** 2), k = Math.min(1, u / 0.8), a = k * Math.PI / 2; return u <= 0.8 ? [Math.sin(a) * q, base + Math.cos(a) * q * 0.82] : [q, base * (1 - (u - 0.8) / 0.2)]; } });
const low = (half, eave, top) => { const s = Math.hypot(half, top - eave), all = s + eave; return { bend: s / all, len: all, at: (u, z) => { const d = u * all, k = Math.min(1, d / s); return d <= s ? [half * k, eave + (top - eave) * (1 - k ** 1.5) - 0.12 * Math.abs(Math.sin(z * 0.95)) * (1 - k)] : [half, eave - (d - s)]; } }; };

// half نص العرض، top السقف، rug لون السجاد، post أعمدة، seats كم ضابط على الأجهزة
const F = FABRIC, olive = () => F.olive(), sand = () => F.sand();
export const STYLES = {
  tent0: { half: 3.4, eave: 2.05, top: 3.9, shape: ridge(3.4, 2.05, 3.9), men: 4 },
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
  g.fillStyle = hot ? 'rgba(150,20,12,.92)' : 'rgba(3,12,8,.78)'; g.fillRect(0, 0, W, 30); g.fillStyle = '#d9ffe4'; g.font = '600 18px Changa, sans-serif'; g.textAlign = 'right'; g.direction = 'rtl'; g.fillText(hot || name, W - 12, 22); g.direction = 'ltr'; g.textAlign = 'left'; g.font = '14px monospace'; g.fillStyle = hot ? '#fff' : '#6fe39a'; g.fillText(tag, 12, 20);
}
const lines = (g) => { g.fillStyle = 'rgba(0,0,0,.16)'; for (let y = 0; y < H; y += 3) g.fillRect(0, y, W, 1); };
class Screen {
  constructor(draw) { this.c = document.createElement('canvas'); this.c.width = W; this.c.height = H; this.draw = draw; this.tex = new THREE.CanvasTexture(this.c); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 4; this.mat = new THREE.MeshStandardMaterial({ color: 0, roughness: 0.3, emissive: 0xffffff, emissiveMap: this.tex, emissiveIntensity: 0.95 }); this.update(0, 0); }
  update(t, hot) { const g = this.c.getContext('2d'); g.save(); this.draw(g, t, hot); g.restore(); this.tex.needsUpdate = true; }
  dispose() { this.tex.dispose(); this.mat.dispose(); }
}
const photo = (img, green) => (g) => { g.drawImage(img, 0, 0, W, H); if (green) { g.globalCompositeOperation = 'saturation'; g.fillStyle = '#777'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'multiply'; g.fillStyle = '#9dffb8'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over'; } };
function makeScreens(feeds) {
  const sat = photo(feeds.sat), field = photo(feeds.air), yard = photo(feeds.yard, true), air = photo(feeds.jet);
  return {
    // القمر الصناعي: قاعدتك من فوق، والصاروخ يقرب على مقرك
    sat: new Screen((g, t, hot) => {
      sat(g); g.strokeStyle = 'rgba(190,255,214,.2)'; for (let x = 32; x < W; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); } for (let y = 30; y < H; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
      const [x, y] = feeds.spot, p = 1 + Math.sin(t * 9) * 0.12; g.strokeStyle = hot ? '#ff4a35' : '#8fffb4'; g.lineWidth = 3; g.strokeRect(x - 20 * p, y - 20 * p, 40 * p, 40 * p); g.beginPath(); g.moveTo(x - 34, y); g.lineTo(x - 12, y); g.moveTo(x + 12, y); g.lineTo(x + 34, y); g.stroke();
      if (hot) { const k = Math.min(1, hot / 1.8), a = x + 190 * (1 - k), b = y - 190 * (1 - k); g.setLineDash([9, 6]); g.beginPath(); g.moveTo(x + 250, y - 250); g.lineTo(a, b); g.stroke(); g.setLineDash([]); g.fillStyle = '#ff4a35'; g.beginPath(); g.arc(a, b, 7, 0, 7); g.fill(); }
      frame(g, 'القمر الصناعي', `SAT-2  ${(t * 7 % 60).toFixed(1).padStart(4, '0')}`, hot && 'صاروخ على المقر'); lines(g);
    }),
    radar: new Screen((g, t, hot) => {
      g.fillStyle = '#03120a'; g.fillRect(0, 0, W, H); const x = 176, y = 160, r = 116, a = t * 2.4; g.strokeStyle = 'rgba(90,226,140,.55)'; g.lineWidth = 1.5; for (const k of [0.25, 0.5, 0.75, 1]) { g.beginPath(); g.arc(x, y, r * k, 0, 7); g.stroke(); } g.beginPath(); g.moveTo(x - r, y); g.lineTo(x + r, y); g.moveTo(x, y - r); g.lineTo(x, y + r); g.stroke();
      for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(90,255,150,${0.24 * (1 - i / 26)})`; g.beginPath(); g.moveTo(x, y); g.arc(x, y, r, a - (i + 1) * 0.045, a - i * 0.045); g.fill(); }
      for (const [d, q] of [[0.72, 0.6], [0.5, 2.5], [0.84, 4.1]]) { const f = 1 - ((a - q) % 6.283 + 6.283) % 6.283 / 6.283; g.fillStyle = `rgba(150,255,190,${0.25 + 0.75 * f * f})`; g.beginPath(); g.arc(x + Math.cos(q) * r * d, y + Math.sin(q) * r * d, 5, 0, 7); g.fill(); }
      if (hot) { const k = 1 - Math.min(1, hot / 1.8), q = -1.1; g.fillStyle = g.strokeStyle = '#ff4a35'; g.beginPath(); g.arc(x + Math.cos(q) * r * k, y + Math.sin(q) * r * k, 7, 0, 7); g.fill(); g.lineWidth = 2.5; g.beginPath(); g.arc(x + Math.cos(q) * r * k, y + Math.sin(q) * r * k, 12 + (t * 40) % 14, 0, 7); g.stroke(); }
      g.textAlign = 'right'; g.direction = 'rtl'; g.font = '600 18px Changa, sans-serif'; [['صواريخ', hot ? '1' : '0'], ['مسيّرات', '2'], ['طيارات', '1'], ['المدى', '٪100']].forEach(([n, v], i) => { g.fillStyle = hot && !i ? '#ff6a50' : '#8dffb4'; g.fillText(n, W - 16, 76 + i * 44); g.fillText(v, W - 104, 76 + i * 44); g.fillStyle = 'rgba(141,255,180,.22)'; g.fillRect(W - 170, 86 + i * 44, 154, 4); }); g.direction = 'ltr';
      frame(g, 'رادار الإنذار', 'RDR-1', hot && 'إنذار: صاروخ قادم'); lines(g);
    }),
    // كاميرا تتبع الطيارة، وعليها مربع تصويب
    jet: new Screen((g, t) => { const s = 1.08 + Math.sin(t * 0.7) * 0.03; g.translate(W / 2, H / 2); g.scale(s, s); g.rotate(Math.sin(t * 0.9) * 0.02); g.translate(-W / 2, -H / 2); air(g); g.setTransform(1, 0, 0, 1, 0, 0); g.strokeStyle = '#9dffc0'; g.lineWidth = 2.5; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const x = W / 2 + a * 120, y = H / 2 + 10 + b * 68; g.beginPath(); g.moveTo(x, y - b * 24); g.lineTo(x, y); g.lineTo(x - a * 24, y); g.stroke(); } g.font = '15px monospace'; g.fillStyle = '#9dffc0'; g.fillText(`ALT ${(8420 + Math.sin(t) * 60) | 0}`, 18, H - 18); g.fillText(`SPD ${(910 + Math.sin(t * 2) * 8) | 0}`, W - 120, H - 18); frame(g, 'تتبع الطيران', 'CAM-1'); lines(g); }),
    air: new Screen((g, t) => { field(g); frame(g, feeds.field ? 'كاميرا المطار' : 'كاميرا البوابة', `CAM-2 ${t % 1 < 0.5 ? '●' : ' '}`); lines(g); }),
    yard: new Screen((g, t) => { yard(g); g.strokeStyle = 'rgba(190,255,214,.6)'; g.lineWidth = 2; const x = W / 2 + Math.sin(t * 0.6) * 60, y = H / 2 + 14; g.beginPath(); g.moveTo(x - 26, y); g.lineTo(x + 26, y); g.moveTo(x, y - 26); g.lineTo(x, y + 26); g.stroke(); frame(g, 'كاميرا الساحة', `NV-3 ${t % 1 < 0.5 ? '●' : ' '}`); lines(g); }),
    data: new Screen((g, t, hot) => { g.fillStyle = '#071018'; g.fillRect(0, 0, W, H); g.direction = 'rtl'; g.textAlign = 'right'; g.font = '600 19px Changa, sans-serif'; ['الدفاع الجوي', 'الصواريخ', 'المسيّرات', 'الرادار', 'المطار'].forEach((n, i) => { const v = 0.55 + 0.4 * Math.sin(i * 2.1 + t * 0.6); g.fillStyle = '#cfe6ff'; g.fillText(n, W - 16, 72 + i * 44); g.fillStyle = 'rgba(120,180,255,.2)'; g.fillRect(24, 58 + i * 44, 320, 16); g.fillStyle = hot ? '#ff6a50' : i % 2 ? '#f2c14e' : '#6fe39a'; g.fillRect(24, 58 + i * 44, 320 * v, 16); }); g.direction = 'ltr'; frame(g, 'حالة القاعدة', 'SYS'); lines(g); }),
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
  g.strokeStyle = '#a42a1d'; g.lineWidth = 5; g.beginPath(); g.arc(384, 66, 62, 0, 7); g.stroke(); g.fillStyle = '#2a2417'; g.font = '700 30px Changa, sans-serif'; g.textAlign = 'center'; g.fillText('خطة الهجوم', 150, 48); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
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
  const crew = [], add = (look, x, z, ry, base, jobs) => { const o = new Officer(look); root.add(o.root); own(o); crew.push({ o, x, z, ry, base: { ...POSES[base], x, z, ry }, seed: crew.length * 1.7, ...jobs }); };
  add({ hat: 'cap', mustache: true, hair: 1, stars: 3 }, -0.62, -1.62, 0.12, 'plan', { chief: true, alarm: 'shout', to: [-0.95, -2.5], fall: 'back', land: [-1.35, -3.0, 0.5] });
  add({ hat: 'green', beard: true, skin: 1, stars: 3 }, 0.62, -1.66, -0.2, 'lean', { alarm: 'brace', fall: 'side', land: [1.7, -2.9, -0.7], pull: 1.3 });
  add({ hat: 'red', skin: 2, mustache: true }, -1.62, -0.45, Math.PI / 2 - 0.25, 'hands', { alarm: 'dash', hero: true, to: [-1.15, 0.45], fall: 'reach', land: [-1.02, 0.72, 0.12] });
  add({ headset: true, hat: 'green', skin: 3 }, s1[0], s1[1], s1[2], 'sit', { seat: true, alarm: 'brace', fall: 'prone', land: [-bx + 0.5, -1.3, 0.7] });
  if (S.men > 4) add({ headset: true, hat: 'red', skin: 0, beard: true }, s2[0], s2[1], s2[2], 'sit', { seat: true, alarm: 'brace', fall: 'side', land: [bx - 0.2, -1.2, -0.9] });
  if (S.men > 5) add({ hat: 'green', skin: 1, mustache: true, hair: 2 }, 1.72, -0.5, -Math.PI / 2 + 0.3, 'hands', { alarm: 'brace', fall: 'back', land: [2.7, 0.3, -1.2] });

  let drawn = -1; const ALARM = 1.55;
  return {
    S, map, screens, ALARM, eye: [-bx + 0.5, by - 0.1, -3.5],
    update(t, q, boom) {
      const hot = Math.max(0, t - ALARM);
      if (t - drawn > (q < 0 ? 0.066 : 0.25) && q < 1.5) { drawn = t; for (const s of all) s.update(t, hot); }
      if (q >= 0) for (const s of all) s.mat.emissiveIntensity = q > 2.4 ? 0.12 : Math.random() < 0.35 ? 0 : 0.8;
      for (const c of crew) {
        const w = t + c.seed, sway = Math.sin(w * 1.3) * 0.015; let p = { ...c.base, sp: c.base.sp + sway, hy: c.base.hy + Math.sin(w * 0.55) * 0.18 };
        // قبل الإنذار: القائد يشرح ويمشي بيده على سهم الخطة، والثاني يهز راسه، والمشغّلين على أزرارهم
        if (c.chief) { const k = (Math.sin(t * 1.7) + 1) / 2; p.rh = [0.02 + 0.34 * k, 0.985, 0.5 + 0.2 * Math.sin(k * 3.1)]; p.talk = Math.max(0, Math.sin(t * 13) * Math.sin(t * 3.1)); p.hy = 0.25 * Math.sin(t * 0.9); p.hp = 0.12 - 0.16 * smooth(0.55, 0.9, Math.sin(t * 1.1)); }
        else if (c.seat) { p.lh = [p.lh[0] + Math.sin(w * 7) * 0.02, 0.85 + Math.abs(Math.sin(w * 11)) * 0.014, p.lh[2]]; p.rh = [p.rh[0] + Math.sin(w * 5) * 0.03, 0.85 + Math.abs(Math.sin(w * 9)) * 0.014, p.rh[2]]; }
        else if (c.base.hp > 0) p.hp = c.base.hp + Math.max(0, Math.sin(w * 2.2)) * 0.12;
        const late = ALARM + (c.seat ? 0 : 0.18 + c.seed * 0.03), a = smooth(late, late + 0.55, t), run = smooth(late + 0.25, boom - 0.05, t);
        if (a > 0) {
          const shake = Math.sin(t * 23 + c.seed) * 0.012, [tx, tz] = c.to || [c.x, c.z], al = { ...POSES[c.alarm], x: c.x + (tx - c.x) * run, z: c.z + (tz - c.z) * run, ry: c.hero ? c.ry + (0.55 - c.ry) * a : c.seat ? c.ry : c.ry * (1 - a * 0.6) };
          if (c.hero && run < 0.98) { const s = Math.sin(t * 13); al.lf = [-0.13, 0.09 + Math.max(0, s) * 0.14, s * 0.34]; al.rf = [0.13, 0.09 + Math.max(0, -s) * 0.14, -s * 0.34]; }
          if (c.seat) { al.y = 0.56 + 0.2 * a; al.lf = [-0.18, 0.09, 0.3]; al.rf = [0.2, 0.09, 0.05]; } al.sp += shake; al.talk = al.talk && (0.6 + 0.4 * Math.sin(t * 17)); p = mixPose(p, al, a);
        }
        // الضربة: ينقذف ويطيح، وواحد منهم يزحف لك ويمد يده
        if (q >= 0) {
          const k = Math.min(1, q / 0.85), e = 1 - (1 - k) ** 2, [lx, lz, lr] = c.land, f = { ...POSES[c.fall], x: lx, z: lz, ry: lr }; p = mixPose(p, f, e); p.y += Math.sin(k * Math.PI) * (c.hero ? 0.12 : 0.34) * (1 - k * 0.3);
          if (c.hero && q > 1) { const g = smooth(1.0, 1.9, q) * (1 - smooth(3.6, 4.4, q)), d = smooth(3.6, 4.4, q); p = { ...p, z: lz + 0.24 * smooth(1.2, 3, q), hp: -0.72 * g + 0.25 * d - 0.1, hy: -0.32 + 0.12 * Math.sin(q * 2), rh: [0.14 - 0.05 * g, 0.07 + 0.3 * g + Math.sin(q * 9) * 0.012 * g, 0.86 + 0.16 * g], talk: g * (0.4 + 0.4 * Math.sin(q * 7)) }; }
          else if (!c.hero && q > 0.9 && q < 3.4) p.sp += Math.sin(q * 2.4 + c.seed) * 0.03;
        }
        c.o.set(p);
      }
    },
  };
}

// شاشات غرفة العمليات: صور حقيقية من قاعدتك الحين
export function hqFeeds(game, tp) {
  const r = game.renderer, w = 512, h = 288, c = new THREE.PerspectiveCamera(40, w / h, 0.5, 3000), size = r.getSize(new THREE.Vector2()), jet = makeJet(0x3d8bff), dpr = r.getPixelRatio(), vw = Math.floor(Math.min(size.x, w / dpr)), vh = Math.floor(vw * h / w);
  const snap = (from, at, fov, up = [0, 1, 0]) => { c.fov = fov; c.up.set(...up); c.position.set(...from); c.lookAt(...at); c.updateProjectionMatrix(); c.updateMatrixWorld(); r.setRenderTarget(null); r.setScissorTest(true); r.setScissor(0, 0, vw, vh); r.setViewport(0, 0, vw, vh); r.render(game.scene, c); r.setScissorTest(false); r.setViewport(0, 0, size.x, size.y); const o = document.createElement('canvas'); o.width = w; o.height = h; o.getContext('2d').drawImage(r.domElement, 0, r.domElement.height - vh * dpr, vw * dpr, vh * dpr, 0, 0, w, h); return o; };
  const sat = snap([0, 150, 131], [0, 0, 130.9], 29, [0, 0, -1]), p = new THREE.Vector3(tp.x, 2, tp.z).project(c), field = game.state.sides.player.air.status === 'active', air = field ? snap([-30, 13, 158], [6, 1, 186], 48) : snap([-16, 15, 118], [4, 0, 40], 46), yard = snap([44, 9, 88], [-4, 1, 128], 50);
  jet.position.set(0, 90, 60); jet.rotation.set(0.05, 0.7, 0.25, 'YXZ'); if (jet.userData.gear) jet.userData.gear.visible = false; if (jet.userData.bomb) jet.userData.bomb.visible = false; game.scene.add(jet); const fly = snap([-13, 94, 72], [0, 90, 60], 38); game.scene.remove(jet);
  return { sat, air, field, yard, jet: fly, spot: [(p.x + 1) / 2 * w, (1 - p.y) / 2 * h] };
}
