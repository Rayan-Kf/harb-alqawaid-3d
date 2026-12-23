// شكل القاعدة: أرضية وسور ودهان وإضاءة ومعلم. كلها شكل بس، وما تغيّر أي قانون في اللعب.
// نفس الأرقام والأسعار في supabase/accounts.sql، والسيرفر هو اللي يبيع.
import * as THREE from 'three';
import { Builder, makeMissile } from './models.js';
import { makeHouse, ruinHouse } from './tents.js';
import { OLD_WALLS } from './walls.js';
import { setLook } from './clear.js';
import { materials, paint, dataTex, normalTex, tileNoise, clothMat } from './textures.js';

export const KINDS = [['floor', 'الأرضية'], ['wall', 'السور'], ['tent', 'المقر'], ['paint', 'دهان العتاد'], ['light', 'الإضاءة'], ['mark', 'المعالم']];
export const ITEMS = [
  { id: 'floor0', kind: 'floor', name: 'خرسانة', price: 0 },
  { id: 'floor1', kind: 'floor', name: 'ألواح فولاذ', price: 2500 },
  { id: 'floor2', kind: 'floor', name: 'رخام أبيض', price: 6000 },
  { id: 'floor3', kind: 'floor', name: 'أسود وذهب', price: 12000 },
  { id: 'wall0', kind: 'wall', name: 'أكياس رمل', price: 0 },
  { id: 'wall1', kind: 'wall', name: 'حواجز خرسانية', price: 2500 },
  { id: 'wall2', kind: 'wall', name: 'سور فولاذي', price: 6000 },
  { id: 'wall3', kind: 'wall', name: 'سور القلعة', price: 12000 },
  { id: 'wall4', kind: 'wall', name: 'السور الملكي', price: 20000 },
  { id: 'tent0', kind: 'tent', name: 'خيمة عسكرية', price: 0 },
  { id: 'tent1', kind: 'tent', name: 'السرادق الملكي', price: 3000 },
  { id: 'tent2', kind: 'tent', name: 'مقر مصفّح', price: 8000 },
  { id: 'tent3', kind: 'tent', name: 'قلعة القائد', price: 15000 },
  { id: 'tent4', kind: 'tent', name: 'القصر', price: 30000 },
  { id: 'paint0', kind: 'paint', name: 'الدهان الأساسي', price: 0 },
  { id: 'paint1', kind: 'paint', name: 'غابات', price: 2000 },
  { id: 'paint2', kind: 'paint', name: 'قطبي', price: 4000 },
  { id: 'paint3', kind: 'paint', name: 'أسود ليلي', price: 7000 },
  { id: 'paint4', kind: 'paint', name: 'ذهبي', price: 15000 },
  { id: 'light0', kind: 'light', name: 'عادية', price: 0 },
  { id: 'light1', kind: 'light', name: 'خطوط دافية', price: 2500 },
  { id: 'light2', kind: 'light', name: 'نيون بلون علمك', price: 6000 },
  { id: 'light3', kind: 'light', name: 'مشاعل نار', price: 9000 },
  { id: 'mark0', kind: 'mark', name: 'بدون', price: 0 },
  { id: 'mark1', kind: 'mark', name: 'نخيل', price: 2500 },
  { id: 'mark2', kind: 'mark', name: 'نافورة', price: 6000 },
  { id: 'mark3', kind: 'mark', name: 'الصاروخ الذهبي', price: 15000 },
];
const BY = new Map(ITEMS.map((i) => [i.id, i]));
export const itemOf = (id) => BY.get(id);
export const cleanLook = (l) => Object.fromEntries(KINDS.map(([k]) => [k, BY.get(l?.[k])?.kind === k ? l[k] : `${k}0`]));
// مفاتيح الأدمن: السيرفر يرسلها، وتنحفظ عشان ما يتغير الشكل أول ما تفتح اللعبة
let live = { walls: true, tents: true }; try { live = { ...live, ...JSON.parse(localStorage.getItem('7rb.switches') || '{}') }; } catch { /* بدون تخزين */ }
// الأدمن يشوف المقفول وهو يجرّب ضد البوت، والباقين ما يتغير عندهم شي
let open = () => false; export const unlock = (f) => { open = f; };
export const isLive = (k) => open() || live[k] !== false;
export function setLive(s) { if (!s || typeof s !== 'object') return; live = Object.fromEntries(Object.entries(s).map(([k, v]) => [k, v !== false])); try { localStorage.setItem('7rb.switches', JSON.stringify(live)); } catch { /* بدون تخزين */ } }
// القطعة معروضة في المتجر؟
export const onSale = (i) => (i.kind !== 'tent' || isLive('tents')) && (i.id !== 'wall4' || isLive('walls'));
// اللي ينشاف في الساحة: المقفول يرجع لشكله الأول، والملكي يصير سور القلعة
export const seen = (l) => { l = cleanLook(l); if (!isLive('tents')) l.tent = 'tent0'; if (!isLive('walls') && l.wall === 'wall4') l.wall = 'wall3'; return l; };
// روبوتات العشوائي لها قواعد مرتبة بعد، وكل واحد له شكل ثابت
export const robotLook = (name) => { let h = 7; for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0; return cleanLook(Object.fromEntries(KINDS.map(([k], n) => [k, `${k}${(h >>> (n * 4)) % 3}`]))); };

const once = {};
export const get = (k, fn) => (once[k] ||= fn());
export const std = (o) => new THREE.MeshStandardMaterial(o);
export const gold = () => get('gold', () => std({ color: 0xd9a441, metalness: 1, roughness: 0.24, envMapIntensity: 1.5 }));
const glowTex = () => get('glow', () => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(0.3, 'rgba(255,255,255,.45)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); });

// ---------- الأرضيات: كل صورة تغطي 12 وحدة ----------
const FLOORS = {
  floor1() {
    const n = 512, f = tileNoise(n, 60, 401, 2), g = tileNoise(n, 4, 402, 5), h = new Float32Array(n * n);
    const map = dataTex(n, (i, p, x, y) => {
      const u = x % 128, v = y % 128, edge = Math.min(u, v, 128 - u, 128 - v), joint = edge < 1.6 ? 1 : 0, bolt = Math.hypot(Math.min(u, 128 - u) - 10, Math.min(v, 128 - v) - 10) < 3 ? 1 : 0;
      // نقش مانع للانزلاق
      const a = (x + y) % 32, b = (x - y + 1024) % 32, dia = (((x >> 4) + (y >> 4)) & 1 ? Math.abs(a - 16) : Math.abs(b - 16)) < 2.4 && edge > 9 ? 1 : 0;
      const tone = ((x >> 7) * 5 + (y >> 7) * 3) % 4, l = (0.82 + tone * 0.045 + (f[i] - 0.5) * 0.12 + (g[i] - 0.5) * 0.3) * (1 - joint * 0.6) + dia * 0.1 + bolt * 0.14;
      p[0] = Math.min(255, 104 * l); p[1] = Math.min(255, 110 * l); p[2] = Math.min(255, 118 * l); h[i] = dia * 0.5 + bolt - joint * 1.2 + f[i] * 0.05;
    }, true);
    return std({ map, normalMap: normalTex(n, h, 1.6), roughness: 0.5, metalness: 0.62, envMapIntensity: 1.1 });
  },
  floor2() {
    const n = 512, g = tileNoise(n, 3, 411, 6), v = tileNoise(n, 2, 412, 6, true), w = tileNoise(n, 4, 413, 5, true), h = new Float32Array(n * n);
    const map = dataTex(n, (i, p, x, y) => {
      const u = x % 256, t = y % 256, edge = Math.min(u, t, 256 - u, 256 - t), joint = edge < 1.5 ? 1 : 0, border = edge > 14 && edge < 20 ? 1 : 0, dark = ((x >> 8) + (y >> 8)) & 1;
      const vein = Math.max(0, (v[i] - 0.83) * 5) + Math.max(0, (w[i] - 0.88) * 4), l = (dark ? 0.80 : 0.94) + (g[i] - 0.5) * 0.14 - Math.min(0.42, vein * 0.42);
      const k = joint ? 0.42 : 1; p[0] = 242 * l * k; p[1] = 238 * l * k; p[2] = 230 * l * k; if (border) { p[0] = 176 * l; p[1] = 138 * l; p[2] = 78 * l; } h[i] = -joint;
    }, true);
    return std({ map, normalMap: normalTex(n, h, 0.8), roughness: 0.2, metalness: 0.02, envMapIntensity: 0.95, color: 0xd8d4cc });
  },
  floor3() {
    const n = 512, g = tileNoise(n, 3, 421, 6), v = tileNoise(n, 3, 422, 6, true), h = new Float32Array(n * n), gilt = new Uint8Array(n * n);
    const map = dataTex(n, (i, p, x, y) => {
      const u = x % 256, t = y % 256, edge = Math.min(u, t, 256 - u, 256 - t), d = Math.abs(u - 128) + Math.abs(t - 128), line = edge < 2.2 || Math.abs(d - 104) < 2.4 || (d < 26 && d > 21) ? 1 : 0;
      const vein = Math.max(0, (v[i] - 0.87) * 6) * (g[i] > 0.5 ? 1 : 0.3), l = 0.8 + (g[i] - 0.5) * 0.6; gilt[i] = line || vein > 0.45 ? 1 : 0;
      if (line) { p[0] = 232; p[1] = 176; p[2] = 78; } else { p[0] = 23 * l + vein * 120; p[1] = 23 * l + vein * 84; p[2] = 26 * l + vein * 36; } h[i] = line * 0.4;
    }, true);
    const rm = dataTex(n, (i, p) => { p[0] = 0; p[1] = gilt[i] ? 64 : 40; p[2] = gilt[i] ? 245 : 20; });
    return std({ map, normalMap: normalTex(n, h, 1), roughnessMap: rm, metalnessMap: rm, roughness: 1, metalness: 1, envMapIntensity: 1.25 });
  },
};

// ---------- الدهان ----------
const PAINTS = {
  paint1: () => [paint([0x55683a, 0x33452a, 0x5d4a30], 501, { dirt: 0.22 }), paint([0x55683a, 0x3a4a2e], 502, { dirt: 0.1, rough: 0.55, metal: 0.3 }), clothMat(0x4d5e36, 503)],
  paint2: () => [paint([0xe9edf0, 0xb4bec7, 0x8593a0], 511, { dirt: 0.08, rough: 0.6 }), paint([0xe6ebef, 0xa8b4c0], 512, { dirt: 0.05, rough: 0.5, metal: 0.3 }), clothMat(0xdfe4e8, 513)],
  paint3: () => [paint([0x24262a, 0x17181b, 0x33363c], 521, { dirt: 0.05, rough: 0.42, metal: 0.5 }), paint([0x1f2125, 0x2b2e33], 522, { dirt: 0.03, rough: 0.35, metal: 0.55 }), clothMat(0x26282c, 523)],
  paint4: () => [paint([0xe0ac45, 0xc98f2f], 531, { dirt: 0.02, rough: 0.3, metal: 0.95 }), paint([0xe6b450, 0xcf9835], 532, { dirt: 0, rough: 0.24, metal: 0.95 }), clothMat(0x7a1f26, 533)],
};
const MAPS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap'], KEEP = {};
function dye(side, id) {
  const M = materials(), into = [M.paint[side], M.jet[side], M.canvas[side]];
  KEEP[side] ||= into.map((m) => Object.fromEntries(MAPS.map((k) => [k, m[k]])));
  const from = id === 'paint0' ? KEEP[side] : get(id, PAINTS[id]);
  into.forEach((m, i) => { for (const k of MAPS) if (from[i][k]) m[k] = from[i][k]; });
}

// ---------- السور: نفس خط أكياس الرمل. كل سور له بوابة لحالها عشان تختفي في مشهد الفوز ----------
const SIDES = [[-51, -35, -9, -35], [9, -35, 51, -35], [-51, 35, 51, 35], [-51, -35, -51, 35], [51, -35, 51, 35]];
// كل قطعة لها محاورها: x على طول السور، وz لبرا القاعدة
function along(b, step, fn) {
  for (const [x1, z1, x2, z2] of SIDES) {
    const L = Math.hypot(x2 - x1, z2 - z1), n = Math.round(L / step), a = Math.atan2(z2 - z1, x2 - x1), ry0 = -a, out = Math.sign((x1 + x2) * Math.sin(ry0) + (z1 + z2) * Math.cos(ry0)) || 1, ry = out > 0 ? ry0 : ry0 + Math.PI, c = Math.cos(ry), s = Math.sin(ry);
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, X = x1 + (x2 - x1) * t, Z = z1 + (z2 - z1) * t, at = (x, z) => ({ x: X + x * c + z * s, z: Z - x * s + z * c, ry }); fn({ w: L / n, i, n, box: (w, h, d, m, x, y, z, o) => { const p = at(x, z); b.box(w, h, d, m, p.x, y, p.z, { r: 0, uv: 0.2, ...o, ry: ry + (o?.ry || 0) }); }, add: (g, m, x, y, z, o) => { const p = at(x, z); b.add(g.clone(), m, { uv: 0.2, ...o, x: p.x, y, z: p.z, ry: ry + (o?.ry || 0) }); } }); }
  }
}
const CORNERS = [[-51, -35], [51, -35], [-51, 35], [51, 35]];
export const lathe = (pts, seg = 28) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
// قوس مدبب: عرضه وارتفاعه
export function arch(p, w, h, y0 = 0) { const r = w / 2, k = h - r * 1.25; p.moveTo(-r, y0); p.lineTo(-r, y0 + k); p.bezierCurveTo(-r, y0 + k + r * 0.75, -r * 0.45, y0 + h - r * 0.22, 0, y0 + h); p.bezierCurveTo(r * 0.45, y0 + h - r * 0.22, r, y0 + k + r * 0.75, r, y0 + k); p.lineTo(r, y0); p.closePath(); return p; }
export const plate = (shape, depth, seg = 8) => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: seg }).translate(0, 0, -depth / 2);
export const rect = (w, h, y0 = 0) => { const s = new THREE.Shape(); s.moveTo(-w / 2, y0); s.lineTo(w / 2, y0); s.lineTo(w / 2, y0 + h); s.lineTo(-w / 2, y0 + h); s.closePath(); return s; };
export const frame = (w, h, t) => { const s = arch(new THREE.Shape(), w + t * 2, h + t * 1.3); s.holes.push(arch(new THREE.Path(), w, h)); return s; };
// راية طويلة بطرف مدبب وحواف ذهبية
export function banner(add, L, x, y, z, w, h, o) { const f = (k, d) => { const s = new THREE.Shape(); s.moveTo(-w / 2 - k, k); s.lineTo(w / 2 + k, k); s.lineTo(w / 2 + k, -h); s.lineTo(0, -h - w * 0.55 - k * 1.6); s.lineTo(-w / 2 - k, -h); s.closePath(); return plate(s, d); }; add(f(0.09, 0.05), gold(), x, y, z, o); add(f(0, 0.09), L.cloth, x, y, z, o); }
export const stone = () => get('stone', () => { const n = 512, g = tileNoise(n, 5, 551, 5), f = tileNoise(n, 50, 552, 3), h = new Float32Array(n * n); const map = dataTex(n, (i, p, x, y) => { const row = y >> 6, u = (x + (row & 1) * 64) % 128, v = y % 64, e = Math.min(u, v, 128 - u, 64 - v), j = e < 3 ? 1 : 0, id = Math.sin((((x + (row & 1) * 64) % 512) >> 7) * 12.9 + row * 78.2) * 43758.5, t = id - Math.floor(id), l = (0.74 + t * 0.22 + (g[i] - 0.5) * 0.4 + (f[i] - 0.5) * 0.2) * (1 - j * 0.5); p[0] = Math.min(255, 232 * l); p[1] = Math.min(255, 208 * l); p[2] = Math.min(255, 170 * l); h[i] = Math.min(1, e / 7) + f[i] * 0.3 + g[i] * 0.3; }, true); return std({ map, normalMap: normalTex(n, h, 3.4), roughness: 0.9 }); });
export const trim = () => get('trim', () => { const n = 256, g = tileNoise(n, 4, 571, 5), f = tileNoise(n, 40, 572, 3), h = new Float32Array(n * n); const map = dataTex(n, (i, p) => { const l = 0.86 + (g[i] - 0.5) * 0.3 + (f[i] - 0.5) * 0.1; p[0] = Math.min(255, 222 * l); p[1] = Math.min(255, 206 * l); p[2] = Math.min(255, 178 * l); h[i] = f[i] * 0.4; }, true); return std({ map, normalMap: normalTex(n, h, 1), roughness: 0.7 }); });
export const white = () => get('white', () => { const n = 512, g = tileNoise(n, 3, 581, 6), v = tileNoise(n, 2, 582, 6, true); return std({ map: dataTex(n, (i, p) => { const l = 0.95 + (g[i] - 0.5) * 0.12 - Math.max(0, (v[i] - 0.86) * 2.4); p[0] = 246 * l; p[1] = 241 * l; p[2] = 232 * l; }, true), roughness: 0.32, envMapIntensity: 0.9, color: 0xe9e4da }); });
export const night = () => get('wdark', () => paint([0x23262b, 0x1b1d21], 542, { rough: 0.34, metal: 0.7, dirt: 0.03 }));
export const onyx = () => get('floor3', FLOORS.floor3);
export const steel = () => get('wsteel', () => paint([0x50565e, 0x444a52], 541, { rough: 0.38, metal: 0.8, dirt: 0.06 }));

const WALLS = {
  // حواجز خرسانية بأسلاك شائكة وأبراج حراسة
  wall1(b, M, L) {
    const Y = M.scaffold, coil = new THREE.TorusGeometry(0.42, 0.022, 3, 9).rotateY(Math.PI / 2);
    along(b, 2.6, (s) => {
      s.box(s.w - 0.07, 3.0, 0.36, M.concrete, 0, 1.75, 0, { r: 0.05, uv: 0.1 }); s.box(s.w - 0.07, 0.6, 1.3, M.concrete, 0, 0.45, 0, { r: 0.1, uv: 0.1 }); s.box(s.w - 0.5, 0.34, 0.4, s.i % 2 ? M.dark : Y, 0, 2.72, 0); s.box(0.1, 2.0, 0.42, M.dark, 0, 1.7, 0);
      for (const x of [-0.9, 0.9]) s.box(0.05, 0.9, 0.05, M.steel, x * s.w / 2.6, 3.65, 0.12, { rx: 0.35 }); for (let k = 0; k < 4; k++) s.add(coil, M.steel, (k - 1.5) * s.w / 4, 3.72, 0.1);
    });
    for (const [x, z] of CORNERS) { b.box(4.6, 4.6, 4.6, M.concrete, x, 2.5, z, { r: 0.12, uv: 0.1 }); b.box(5.2, 0.35, 5.2, M.concrete, x, 4.9, z, { r: 0.05, uv: 0.1 }); b.box(3.9, 1.5, 3.9, M.glass, x, 5.8, z, { r: 0 }); for (const q of [-1, 1]) for (const w of [-1, 1]) b.box(0.32, 1.7, 0.32, M.dark, x + q * 1.95, 5.8, z + w * 1.95, { r: 0 }); b.box(5.4, 0.3, 5.4, L.team, x, 6.75, z, { r: 0 }); b.cyl(0.05, 0.05, 2.6, M.steel, x + 1.4, 8.1, z, { seg: 6 }); for (const q of [-1, 1]) { b.box(4.64, 0.35, 0.05, Y, x, 3.4, z + q * 2.31, { r: 0 }); b.box(0.05, 0.35, 4.64, Y, x + q * 2.31, 3.4, z, { r: 0 }); } }
  },
  // سور مصفّح بألواح مايلة وخط منوّر بلون علمك
  wall2(b, M, L) {
    const S = steel(), P = get('wdark', () => paint([0x23262b, 0x1b1d21], 542, { rough: 0.34, metal: 0.7, dirt: 0.03 }));
    along(b, 4.25, (s) => {
      const w = s.w; s.box(w, 0.7, 1.7, M.concrete, 0, 0.55, 0, { uv: 0.1 }); s.box(w, 3.1, 0.5, P, 0, 2.3, 0);
      s.box(w - 0.5, 1.5, 0.18, S, 0, 1.7, 0.5, { rx: -0.24, uv: 0.16 }); s.box(w - 0.5, 1.15, 0.16, S, 0, 3.0, 0.42, { rx: 0.2, uv: 0.16 }); s.box(w - 0.5, 1.9, 0.14, S, 0, 2.2, -0.36, { uv: 0.16 });
      s.box(w, 0.13, 0.1, L.neon, 0, 2.42, 0.6); s.box(w, 0.1, 0.08, L.neon, 0, 3.42, -0.32); s.box(w, 0.26, 1.0, P, 0, 3.95, 0); s.box(w, 0.08, 1.06, gold(), 0, 4.12, 0);
      for (const x of [-1.2, 1.2]) s.box(0.16, 1.7, 0.1, P, x, 1.75, 0.64, { rx: -0.24, rz: x > 0 ? 0.5 : -0.5 });
      s.box(0.62, 4.3, 1.25, P, -w / 2, 2.3, 0); s.box(0.7, 0.14, 1.34, gold(), -w / 2, 4.5, 0); s.box(0.16, 2.6, 0.06, L.neon, -w / 2, 2.4, 0.65);
      if (s.i % 2) { s.box(0.24, 1.0, 0.24, P, -w / 2, 5.0, 0); s.box(0.5, 0.2, 0.9, L.lamp, -w / 2, 5.5, 0.2); s.box(0.6, 0.1, 1.0, P, -w / 2, 5.66, 0.2); }
    });
    for (const [x, z] of CORNERS) { const oct = (r1, r2, h, m, y) => b.cyl(r1, r2, h, m, x, y, z, { seg: 8, ry: Math.PI / 8, uv: 0.16 }); oct(2.7, 3.5, 3.4, S, 2.1); oct(3.0, 2.7, 0.5, P, 4.05); oct(2.25, 2.6, 3.2, P, 5.9); oct(2.32, 2.32, 0.16, L.neon, 5.2); oct(2.3, 2.3, 0.16, L.neon, 6.4); oct(3.1, 2.5, 0.8, S, 7.8); oct(3.14, 3.14, 0.12, gold(), 8.22); oct(1.3, 2.5, 0.9, P, 8.7); b.cyl(0.08, 0.14, 3.6, M.steel, x, 10.9, z, { seg: 8 }); b.add(new THREE.SphereGeometry(0.24, 10, 8), L.neon, { x, y: 12.8, z }); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; b.box(0.3, 3.6, 0.5, P, x + Math.cos(a) * 3.1, 2.1, z + Math.sin(a) * 3.1, { r: 0, ry: -a, rz: 0 }); } }
  },
  // قلعة حجر: ممشى، ومزاغل، ورايات، وأبراج بقمم
  wall3(b, M, L) {
    const K = stone(), T = trim(), G = gold(), slit = (() => { const s = rect(3.6, 3.1); s.holes.push(arch(new THREE.Path(), 0.34, 1.5, 0.9)); return plate(s, 0.3, 4); })();
    along(b, 3.62, (s) => {
      const w = s.w; s.box(w + 0.02, 0.9, 2.5, K, 0, 0.6, 0); s.box(w + 0.02, 3.4, 1.5, K, 0, 2.2, 0); s.add(slit, K, 0, 1.0, 0.86, {}); s.box(0.34, 1.5, 0.06, M.dark, 0, 2.7, 0.8);
      s.box(w + 0.02, 0.24, 2.1, T, 0, 4.02, 0); s.box(w + 0.02, 0.1, 2.16, G, 0, 3.86, 0); for (const x of [-1.2, 0, 1.2]) s.box(0.36, 0.42, 0.5, T, x, 3.66, 0.95);
      s.box(w + 0.02, 0.55, 0.42, K, 0, 4.4, 0.82); for (const x of [-w / 4, w / 4]) { s.box(w * 0.3, 0.95, 0.46, K, x, 5.1, 0.82); s.box(w * 0.34, 0.14, 0.58, T, x, 5.62, 0.82); }
      if (s.i % 3 === 1) banner((g, m, x, y, z, o) => s.add(g, m, x, y, z, o), L, w / 2, 3.5, 1.15, 1.15, 1.7); if (s.i % 3 === 2) { s.box(0.12, 0.12, 0.5, M.dark, w / 2, 3.0, 1.0); s.add(new THREE.ConeGeometry(0.2, 0.5, 8).rotateX(Math.PI), G, w / 2, 3.1, 1.25); s.add(new THREE.SphereGeometry(0.2, 8, 6), L.lamp, w / 2, 3.44, 1.25); }
    });
    for (const [x, z] of CORNERS) tower(b, L, x, z, 3.0, 8.6, 1);
  },
  // سور ملكي: رخام أبيض وأقواس مذهّبة وقباب
  wall4(b, M, L) {
    const W = white(), G = gold(), D = get('floor3', FLOORS.floor3), w0 = 5.4, niche = (() => { const s = rect(w0 - 0.9, 4.1); s.holes.push(arch(new THREE.Path(), 2.9, 3.3, 0.35)); return plate(s, 0.36, 8); })(), rim = plate(frame(2.9, 3.3, 0.14), 0.2, 8), back = plate(arch(new THREE.Shape(), 2.95, 3.35), 0.08, 8);
    const merlon = (() => { const s = new THREE.Shape(); [[-0.55, 0], [0.55, 0], [0.55, 0.36], [0.36, 0.36], [0.36, 0.72], [0.18, 0.72], [0.18, 1.02], [0, 1.24], [-0.18, 1.02], [-0.18, 0.72], [-0.36, 0.72], [-0.36, 0.36], [-0.55, 0.36]].forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); return plate(s, 0.34); })();
    const col = lathe([[0.46, 0], [0.46, 0.3], [0.3, 0.5], [0.27, 3.5], [0.34, 3.62], [0.5, 4.15]], 10), ring = lathe([[0.3, -0.07], [0.37, 0], [0.3, 0.07]], 10), lantern = lathe([[0.01, 0], [0.24, 0.05], [0.3, 0.4], [0.22, 0.72], [0.01, 0.78]], 8);
    along(b, w0, (s) => {
      const w = s.w; s.box(w + 0.02, 0.55, 2.0, D, 0, 0.55, 0, { uv: 0.09 }); s.box(w + 0.02, 0.08, 2.06, G, 0, 0.86, 0); s.box(w + 0.02, 4.3, 0.9, W, 0, 3.0, 0, { uv: 0.09 });
      for (const o of [1, -1]) { const f = { ry: o < 0 ? Math.PI : 0 }; s.add(niche, W, 0, 0.9, o * 0.56, { ...f, uv: 0.09 }); s.add(back, D, 0, 1.25, o * 0.47, { ...f, uv: 0.09 }); s.add(rim, G, 0, 1.25, o * 0.7, f); }
      s.add(col, W, -w / 2, 0.9, 0.62, { uv: 0.09 }); s.add(col, W, -w / 2, 0.9, -0.62, { uv: 0.09 }); for (const y of [1.45, 4.4]) for (const o of [0.62, -0.62]) s.add(ring, G, -w / 2, y, o);
      s.box(w + 0.02, 0.4, 2.1, W, 0, 5.3, 0, { uv: 0.09 }); s.box(w + 0.02, 0.12, 2.2, G, 0, 5.08, 0); s.box(w + 0.02, 0.1, 2.16, G, 0, 5.54, 0); for (let k = 0; k < 4; k++) s.add(merlon, W, (k - 1.5) * w / 4, 5.56, 0.72, { uv: 0.09 });
      s.add(new THREE.SphereGeometry(0.34, 10, 8), G, -w / 2, 5.95, 0); s.box(0.06, 0.5, 0.06, G, 0, 4.1, 0.86); s.add(lantern, L.lamp, 0, 3.15, 0.86);
      if (s.i % 4 === 2) banner((g, m, x, y, z, o) => s.add(g, m, x, y, z, o), L, -w / 2, 4.7, 1.2, 1.0, 2.1);
    });
    for (const [x, z] of CORNERS) dome(b, L, x, z, 3.1, 8.4);
  },
};
// برج قلعة
function tower(b, L, x, z, r, h, flag) {
  const K = stone(), T = trim(), G = gold(), M = materials(); b.cyl(r * 1.06, r * 1.3, 1.4, K, x, 0.9, z, { seg: 28, uv: 0.2 }); b.cyl(r, r * 1.05, h, K, x, h / 2 + 0.3, z, { seg: 28, uv: 0.2 }); b.add(lathe([[r, 0], [r * 1.05, 0], [r * 1.28, 0.9], [r * 1.28, 1.9], [r * 1.12, 1.9], [r * 1.12, 1.0], [0.01, 1.0]]), K, { x, y: h - 0.4, z, uv: 0.2 });
  for (const y of [h * 0.42, h - 0.55]) b.add(lathe([[r * 1.0, -0.14], [r * 1.09, 0], [r * 1.0, 0.14]]), G, { x, y, z }); const n = Math.round(r * 4); for (let i = 0; i < n; i++) { const a = (i / n) * 6.283; b.box(0.9, 0.85, 0.5, K, x + Math.cos(a) * r * 1.2, h + 1.9, z + Math.sin(a) * r * 1.2, { r: 0, ry: -a + Math.PI / 2, uv: 0.2 }); }
  b.cyl(r * 0.8, r * 0.84, 1.7, T, x, h + 1.4, z, { seg: 24, uv: 0.2 }); b.add(lathe([[r * 1.08, 0], [r * 0.72, 1.1], [r * 0.36, 2.9], [0.05, 4.7]], 32), L.roof, { x, y: h + 2.2, z }); b.add(lathe([[r * 1.0, -0.12], [r * 1.13, 0], [r * 1.0, 0.14]], 32), G, { x, y: h + 2.2, z }); b.add(lathe([[0.01, 0], [0.12, 0.05], [0.3, 0.42], [0.12, 0.8], [0.05, 1.5], [0.01, 1.7]], 14), G, { x, y: h + 6.8, z });
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + 0.3; b.box(0.36, 1.3, 0.1, M.dark, x + Math.cos(a) * r * 1.02, h * 0.68, z + Math.sin(a) * r * 1.02, { r: 0, ry: -a + Math.PI / 2 }); } if (flag) for (const a of [-Math.PI / 2, Math.PI / 2, 0, Math.PI]) banner((g, m, px, py, pz, o) => b.add(g, m, { x: x + Math.cos(a) * (r * 1.12), y: py, z: z + Math.sin(a) * (r * 1.12), ry: -a + Math.PI / 2 }), L, 0, h * 0.95, 0, 1.3, 2.7);
}
// برج رخام بقبة ذهبية
function dome(b, L, x, z, r, h) {
  const W = white(), G = gold(), D = get('floor3', FLOORS.floor3), A = (p, m, y, seg = 36) => b.add(lathe(p, seg), m, { x, y, z, uv: 0.09 });
  A([[r * 1.25, 0.2], [r * 1.25, 0.9], [r * 1.1, 1.1]], D, 0); A([[r * 1.12, 0], [r * 1.18, 0.1], [r * 1.08, 0.2]], G, 1.0); A([[r, 0], [r, h]], W, 0.6); for (const y of [h * 0.5, h + 0.2]) A([[r, -0.16], [r * 1.09, 0], [r, 0.16]], G, y); A([[r, 0], [r * 1.24, 0.5], [r * 1.24, 0.9], [0.01, 0.9]], W, h + 0.4); A([[r * 1.24, 0], [r * 1.3, 0.09], [r * 1.24, 0.18]], G, h + 1.15);
  const n = 10; for (let i = 0; i < n; i++) { const a = (i / n) * 6.283; b.cyl(0.15, 0.17, 2.1, W, x + Math.cos(a) * r * 0.98, h + 2.35, z + Math.sin(a) * r * 0.98, { seg: 10 }); } b.cyl(r * 0.6, r * 0.6, 2.1, L.lamp, x, h + 2.35, z, { seg: 20 });
  A([[r * 1.16, 0], [r * 1.16, 0.4], [r * 0.95, 0.5]], W, h + 3.4); A([[r * 1.16, 0], [r * 1.22, 0.08], [r * 1.16, 0.16]], G, h + 3.55); A([[r * 0.92, 0], [r * 1.06, 0.7], [r * 1.05, 1.4], [r * 0.86, 2.3], [r * 0.5, 3.1], [r * 0.18, 3.7], [0.05, 4.3]], G, h + 3.85, 44); A([[0.01, 0], [0.1, 0.05], [0.28, 0.4], [0.1, 0.75], [0.2, 1.0], [0.05, 1.25], [0.03, 2.1], [0.01, 2.15]], G, h + 7.95, 14);
  for (const a of [-Math.PI / 2, Math.PI / 2, 0, Math.PI]) { const o = { x: x + Math.cos(a) * r, z: z + Math.sin(a) * r, ry: -a + Math.PI / 2 }; b.add(plate(frame(1.5, 3.1, 0.13), 0.24), G, { ...o, y: 5.0 }); b.add(plate(arch(new THREE.Shape(), 1.5, 3.1), 0.16), D, { ...o, y: 5.0, uv: 0.09 }); }
}

// ---------- البوابات: وعلمك فوقها ----------
const GATES = {
  wall1(b, M, L) { for (const s of [-1, 1]) { b.box(2.6, 4.2, 2.6, M.concrete, s * 9.6, 2.3, -35, { r: 0.1, uv: 0.1 }); b.box(3.0, 0.3, 3.0, L.team, s * 9.6, 4.5, -35, { r: 0 }); b.box(0.5, 1.3, 0.5, M.dark, s * 7.7, 1.1, -35.4, { r: 0 }); for (let k = 0; k < 6; k++) b.box(1.0, 0.2, 0.14, k % 2 ? M.red : M.white, s * (7.3 - k * 0.62), 2.0 + k * 0.78, -35.4, { r: 0, rz: -s * 0.9 }); } },
  wall2(b, M, L) { const S = steel(), P = get('wdark', () => paint([0x23262b, 0x1b1d21], 542, { rough: 0.34, metal: 0.7, dirt: 0.03 })); for (const s of [-1, 1]) { b.box(2.8, 9.4, 3.0, P, s * 9.3, 5.1, -35, { r: 0.08 }); b.box(2.0, 8.6, 3.3, S, s * 9.3, 5.0, -35, { r: 0.05, uv: 0.16 }); for (const z of [-36.72, -33.28]) for (const x of [-0.7, 0.7]) b.box(0.14, 8.2, 0.06, L.neon, s * 9.3 + x, 5.0, z, { r: 0 }); b.box(3.1, 0.3, 3.4, gold(), s * 9.3, 9.9, -35, { r: 0 }); } b.box(16.4, 2.9, 1.9, P, 0, 9.6, -35, { r: 0.08 }); b.box(16.4, 0.14, 2.0, L.neon, 0, 8.26, -35, { r: 0 }); b.box(16.4, 0.16, 2.06, gold(), 0, 11.1, -35, { r: 0 }); sign(b, L, 9.68, 2.3, 1.0); },
  wall3(b, M, L) { const K = stone(), T = trim(), G = gold(); for (const s of [-1, 1]) tower(b, L, s * 9.4, -35, 2.5, 10.2, 0); const f = rect(15, 11.2); f.holes.push(arch(new THREE.Path(), 11, 8.6)); b.add(plate(f, 2.4, 14), K, { y: 0.3, z: -35, uv: 0.2 }); for (const z of [-36.24, -33.76]) b.add(plate(frame(11, 8.6, 0.42), 0.26, 14), G, { y: 0.3, z }); b.box(15, 0.4, 3.0, T, 0, 11.6, -35, { r: 0, uv: 0.2 }); for (let i = 0; i < 7; i++) b.box(1.2, 1.1, 0.6, K, (i - 3) * 2.05, 12.3, -36.1, { r: 0, uv: 0.2 }); for (let i = -4; i <= 4; i++) b.box(0.16, 2.6, 0.16, M.dark, i * 1.1, 7.8 - Math.abs(i) * 0.3, -35, { r: 0 }); for (const s of [-1, 1]) banner((g, m, x, y, z, o) => b.add(g, m, { x, y, z }), L, s * 6.35, 8.2, -36.42, 1.25, 4.2); sign(b, L, 10.15, 1.9, 1.32); },
  wall4(b, M, L) { const W = white(), G = gold(), D = get('floor3', FLOORS.floor3); for (const s of [-1, 1]) dome(b, L, s * 9.8, -35, 2.4, 9.6); const f = rect(15.6, 12.4); f.holes.push(arch(new THREE.Path(), 10.6, 9.2)); b.add(plate(f, 2.2, 18), W, { y: 0.3, z: -35, uv: 0.09 }); for (const z of [-36.16, -33.84]) { b.add(plate(frame(10.6, 9.2, 0.5), 0.24, 18), G, { y: 0.3, z }); b.add(plate(frame(12.2, 10.25, 0.14), 0.16, 18), G, { y: 0.3, z }); } b.box(15.8, 0.5, 3.0, W, 0, 12.9, -35, { r: 0, uv: 0.09 }); for (const y of [12.62, 13.2]) b.box(15.9, 0.14, 3.1, G, 0, y, -35, { r: 0 }); b.add(lathe([[2.9, 0], [3.1, 0.6], [2.95, 1.5], [2.1, 2.7], [0.9, 3.7], [0.1, 4.9]], 40), G, { y: 13.6, z: -35 }); b.add(lathe([[3.3, 0], [3.3, 0.5], [2.9, 0.6]], 40), D, { y: 13.2, z: -35, uv: 0.09 }); b.add(lathe([[0.01, 0], [0.12, 0.05], [0.34, 0.5], [0.12, 0.95], [0.04, 2.0], [0.01, 2.1]], 14), G, { y: 18.4, z: -35 }); for (const s of [-1, 1]) banner((g, m, x, y, z, o) => b.add(g, m, { x, y, z }), L, s * 6.5, 9.4, -36.4, 1.1, 4.6); sign(b, L, 11.35, 1.9, 1.22); },
};
// علمك في لوحة مذهّبة فوق البوابة، من الجهتين
function sign(b, L, y, h, off) { const w = h * 1.69; for (const s of [-1, 1]) { b.box(w + 0.5, h + 0.5, 0.2, gold(), 0, y, -35 + s * off, { r: 0 }); b.add(new THREE.PlaneGeometry(w, h), L.ground.flagMat, { y, z: -35 + s * (off + 0.12), ry: s < 0 ? Math.PI : 0, keepUV: true }); } }

// ---------- الإضاءة ----------
const strip = (b, mat, w = 0.2) => { for (const [x1, z1, x2, z2] of [[-48, -32, 48, -32], [-48, 32, 48, 32], [-48, -32, -48, 32], [48, -32, 48, 32]]) b.box(Math.abs(x2 - x1) + w, 0.1, Math.abs(z2 - z1) + w, mat, (x1 + x2) / 2, 0.5, (z1 + z2) / 2, { r: 0 }); };
const PADS = [[-30, -8], [-10, -8], [10, -8], [30, -8], [-20, 5], [0, 5], [20, 5]];
const LIGHTS = {
  light1(b, M, L) { strip(b, L.lamp); for (const x of [-9.5, 9.5]) b.box(0.18, 0.1, 21, L.lamp, x, 0.5, -21.4, { r: 0 }); for (let i = -4; i <= 4; i++) if (i) for (const z of [-32, 32]) { b.cyl(0.09, 0.12, 1.5, M.dark, i * 10.4, 1.2, z, { seg: 8 }); b.cyl(0.2, 0.2, 0.32, L.lamp, i * 10.4, 2.05, z, { seg: 10 }); } },
  light2(b, M, L) { strip(b, L.neon, 0.34); for (const [x, z] of PADS) for (const s of [-1, 1]) { b.box(13.4, 0.12, 0.22, L.neon, x, 0.68, z + s * 6.7, { r: 0 }); b.box(0.22, 0.12, 13.4, L.neon, x + s * 6.7, 0.68, z, { r: 0 }); } for (const [x, z] of [[-48, -32], [48, -32], [-48, 32], [48, 32]]) { b.box(0.7, 5.5, 0.7, M.dark, x, 3.1, z, { r: 0 }); for (const s of [-0.37, 0.37]) { b.box(0.12, 5.1, 0.06, L.neon, x, 3.1, z + s, { r: 0 }); b.box(0.06, 5.1, 0.12, L.neon, x + s, 3.1, z, { r: 0 }); } } },
  light3(b, M) { for (const [x, z] of FIRES) { b.cyl(0.5, 0.85, 0.5, M.concrete, x, 0.65, z, { seg: 12 }); b.cyl(0.13, 0.17, 2.1, M.dark, x, 1.7, z, { seg: 8 }); b.cyl(0.85, 0.35, 0.65, gold(), x, 2.95, z, { seg: 16 }); b.cyl(0.72, 0.72, 0.1, M.charred, x, 3.26, z, { seg: 14 }); } },
};
const FIRES = [[-48, -32], [48, -32], [-48, 32], [48, 32], [-9.6, -30], [9.6, -30], [-16, 32], [16, 32]];

// ---------- المعالم ----------
function palm(b, x, z, h, turn) {
  const bark = get('bark', () => { const n = 128, f = tileNoise(n, 12, 561, 3); return std({ map: dataTex(n, (i, p, px, y) => { const r = (y % 16) / 16, l = 0.55 + r * 0.45 + (f[i] - 0.5) * 0.4; p[0] = 138 * l; p[1] = 104 * l; p[2] = 70 * l; }, true), roughness: 1 }); }), leaf = get('leaf', () => std({ color: 0x4f7a2e, roughness: 0.7, side: THREE.DoubleSide })), dates = get('dates', () => std({ color: 0x9a4f1c, roughness: 0.6 }));
  const lean = 0.05 + (h % 1) * 0.06; let px = x, pz = z;
  for (let i = 0; i < 8; i++) { const t = i / 8, r = 0.34 - t * 0.12; px = x + Math.cos(turn) * lean * (t * h) ** 1.4 * 0.35; pz = z + Math.sin(turn) * lean * (t * h) ** 1.4 * 0.35; b.cyl(r * 0.92, r * 1.12, h / 8 + 0.06, bark, px, 0.45 + (i + 0.5) * h / 8, pz, { seg: 10, uv: 0.5 }); }
  const top = 0.5 + h;
  for (let k = 0; k < 17; k++) {
    const a = turn + k * 2.4, up = 0.75 - (k / 17) * 1.15, L = 3.6 + (k % 3) * 0.35, P = [], N = 7; let y = 0, d = 0, e = up; const pts = [];
    for (let i = 0; i <= N; i++) { pts.push([d, y, Math.sin((i / N) ** 0.6 * Math.PI) * 0.62 + 0.04]); d += Math.cos(e) * L / N; y += Math.sin(e) * L / N; e -= 0.24; }
    const c = Math.cos(a), s = Math.sin(a), at = (q, w, dip) => [q[0] * c - w * s, q[1] - dip, q[0] * s + w * c];
    for (let i = 0; i < N; i++) for (const o of [-1, 1]) { const A = at(pts[i], 0, 0), B = at(pts[i + 1], 0, 0), C = at(pts[i + 1], o * pts[i + 1][2], pts[i + 1][2] * 0.45), D = at(pts[i], o * pts[i][2], pts[i][2] * 0.45); P.push(...A, ...C, ...B, ...A, ...D, ...C); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.computeVertexNormals(); b.add(g, leaf, { x: px, y: top, z: pz });
  }
  for (let k = 0; k < 4; k++) b.add(new THREE.SphereGeometry(0.28, 8, 6).scale(1, 1.5, 1), dates, { x: px + Math.cos(turn + k * 1.6) * 0.42, y: top - 0.45, z: pz + Math.sin(turn + k * 1.6) * 0.42 });
}
const marble = () => get('mstone', () => std({ map: get('floor2', FLOORS.floor2).map, roughness: 0.35, color: 0xe6e0d4 }));
const MARKS = {
  mark1(b, M) { for (const [x, z, h, a] of [[-17, -29, 7.3, 1], [17, -29, 7.6, 4], [-26, -28.5, 6.2, 2.4], [26, -28.5, 6.6, 0.6], [-35, -29, 7.8, 5], [35, -29, 7.1, 3], [-13, 30, 7.4, 1.8], [13, 30, 6.8, 5.4], [-39, 29.5, 7.7, 0.2], [39, 29.5, 7.2, 2.9]]) { b.cyl(1.25, 1.4, 0.42, M.concrete, x, 0.62, z, { seg: 18 }); b.cyl(1.05, 1.05, 0.06, M.crate, x, 0.84, z, { seg: 16 }); palm(b, x, z, h, a); } },
  mark2(b) {
    const S = marble(), G = gold(), W = get('water', () => std({ color: 0x1d5f78, roughness: 0.05, metalness: 0.2, envMapIntensity: 2, transparent: true, opacity: 0.9 })), L = (pts, mat, seg = 48) => b.add(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg), mat, { z: -24 });
    L([[5.6, 0.45], [5.6, 1.3], [5.35, 1.5], [4.95, 1.5], [4.85, 1.25], [4.85, 0.6]], S); L([[0.01, 1.22], [4.86, 1.22]], W); L([[1.2, 0.45], [0.75, 1.4], [0.5, 2.6], [0.62, 3.2]], S, 28); L([[0.5, 3.0], [2.1, 3.35], [2.5, 3.8], [2.35, 3.85], [2.0, 3.6], [0.4, 3.45]], S); L([[0.01, 3.74], [2.3, 3.74]], W); L([[0.4, 3.4], [0.24, 4.6], [0.3, 5.0]], S, 20); L([[0.24, 4.9], [0.9, 5.1], [1.05, 5.35], [0.95, 5.38], [0.2, 5.15]], S, 32); b.add(new THREE.SphereGeometry(0.34, 18, 12), G, { y: 5.55, z: -24 }); L([[5.68, 1.02], [5.72, 1.1], [5.68, 1.18]], G);
  },
  mark3(b) { const S = marble(), D = get('floor3', FLOORS.floor3), G = gold(); for (const [w, y, h] of [[7, 0.7, 0.5], [5.6, 1.15, 0.5]]) b.box(w, h, w, S, 0, y, -24, { r: 0, uv: 0.1 }); b.box(3.6, 2.2, 3.6, D, 0, 2.45, -24, { r: 0, uv: 0.08 }); for (const y of [1.45, 3.5]) b.box(3.8, 0.16, 3.8, G, 0, y, -24, { r: 0 }); for (const x of [-2.9, 2.9]) for (const z of [-26.9, -21.1]) { b.cyl(0.14, 0.18, 1.3, G, x, 1.6, z, { seg: 10 }); b.add(new THREE.SphereGeometry(0.24, 12, 9), G, { x, y: 2.35, z }); } },
};

// قاعدة وحدة: نغيّر شكلها بأي وقت، والقطع القديمة تنرمى
export class BaseLook {
  constructor(ground, side) { this.ground = ground; this.side = side; this.now = {}; this.parts = {}; this.flames = []; this.team = std({ color: 0x2f74d8, roughness: 0.5 }); this.cloth = std({ color: 0x2f74d8, roughness: 0.85 }); this.drape = std({ color: 0x2f74d8, roughness: 0.85, side: THREE.DoubleSide }); this.roof = std({ color: 0x2f74d8, roughness: 0.45, metalness: 0.15 }); this.lamp = std({ color: 0x3a2a14, emissive: 0xffc070, emissiveIntensity: 2.2 }); this.neon = std({ color: 0x101010, emissive: 0x2f74d8, emissiveIntensity: 1.35 }); }

  apply(look, hex) {
    look = seen(look); setLook(this.side, look); const fresh = isLive('walls'); if (this.fresh !== fresh) { this.fresh = fresh; delete this.now.wall; }
    const c = new THREE.Color(hex), peak = Math.max(c.r, c.g, c.b); this.team.color.copy(c); this.cloth.color.copy(c); this.drape.color.copy(c); this.roof.color.copy(c).lerp(new THREE.Color(0x10131c), 0.35); if (peak < 0.12) c.setRGB(0.75, 0.82, 1); else c.multiplyScalar(Math.min(4, 1 / peak)); this.neon.emissive.copy(c);
    for (const [kind] of KINDS) {
      const id = look[kind]; if (this.now[kind] === id) continue; this.now[kind] = id;
      if (kind === 'floor') { this.ground.floor.material = id === 'floor0' ? materials().concrete : get(id, FLOORS[id]); for (const p of this.ground.pads) p.color.setHex({ floor1: 0x9aa6b8, floor2: 0xf4f2ee, floor3: 0x6d6a72 }[id] || 0xffffff); continue; }
      if (kind === 'tent') { const old = this.house; this.house = makeHouse(id, this); this.dress(); old?.traverse((m) => m.geometry?.dispose()); continue; }
      if (kind === 'paint') { dye(this.side, id); continue; }
      if (kind === 'wall') { this.ground.bags.visible = id === 'wall0'; this.ground.towers.visible = id === 'wall0' || !fresh; this.ground.blocks.visible = id === 'wall0' || id === 'wall1' || !fresh; this.swap('gate', id, fresh && GATES[id]); }
      this.swap(kind, id, { wall: fresh ? WALLS : OLD_WALLS, light: LIGHTS, mark: MARKS }[kind][id]);
    }
    return this;
  }

  // الخيام في الساحة: كل وحدة مجموعة، وأول شي فيها الخيمة العادية
  hold(tents) { this.tents = tents; this.dress(); }
  ruin() { return this.house && ruinHouse(this.house); }
  dress() { for (const g of this.tents || []) { if (g.children[1]) g.remove(g.children[1]); g.children[0].visible = !this.house; if (this.house) g.add(this.house.clone()); } }

  swap(kind, id, build) {
    const old = this.parts[kind]; if (old) { this.ground.inner.remove(old); old.traverse((m) => { if (m.isMesh && !m.userData.shared) m.geometry.dispose(); }); delete this.parts[kind]; }
    if (kind === 'light') this.flames = []; if (kind === 'mark') this.water = null;
    if (!build) return;
    const b = new Builder(); build(b, materials(), this); const g = this.parts[kind] = b.build(); this.ground.inner.add(g);
    if (kind === 'light' && id !== 'light3') g.traverse((m) => { m.castShadow = false; });
    if (id === 'light3') for (const [x, z] of FIRES) for (const [s, y, col] of [[2.6, 4.1, 0xff7a22], [1.5, 3.9, 0xffd27a], [7, 3.9, 0x7a2c08]]) { const f = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: col, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); f.position.set(x, y, z); f.scale.set(s * 0.72, s, 1); f.userData = { s, y, p: x * 3.1 + z + s * 5 }; g.add(f); this.flames.push(f); }
    if (id === 'mark2') { const n = 260, geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); const w = new THREE.Points(geo, new THREE.PointsMaterial({ map: glowTex(), color: 0xd6ecff, size: 0.34, transparent: true, opacity: 0.75, depthWrite: false })); w.frustumCulled = false; w.position.set(0, 0, -24); g.add(w); this.water = w; this.update(0, 0); }
    if (id === 'mark3') { const m = makeMissile(this.side === 'enemy' ? 0xff4a3a : 0x3d8bff); m.userData.glow.visible = false; m.traverse((x) => { if (x.isMesh) { x.userData.shared = true; x.material = gold(); } }); m.rotation.x = -Math.PI / 2; m.scale.setScalar(1.25); m.position.set(0, 8.3, -24); g.add(m); }
  }

  update(dt, t) {
    for (const f of this.flames) { const { s, y, p } = f.userData, k = 1 + Math.sin(t * 11 + p) * 0.1 + Math.sin(t * 23 + p * 2) * 0.07; f.scale.set(s * 0.72 * (2 - k), s * k, 1); f.position.y = y + (k - 1) * 0.8; }
    if (this.water) { const a = this.water.geometry.attributes.position; for (let i = 0; i < a.count; i++) { const h = (i * 0.618) % 1, q = (t * 0.75 + h * 7.3) % 1, low = i % 3, an = i * 2.4, v = low ? 2.4 + h * 0.5 : 0.95 + h * 0.3, y0 = low ? 3.75 : 5.7, vy = low ? 1.2 : 3.4, T = q * (low ? 0.95 : 1.05); a.setXYZ(i, Math.cos(an) * v * T + (low ? Math.cos(an) * 2.2 : 0), Math.max(1.25, y0 + vy * T - 5 * T * T), Math.sin(an) * v * T + (low ? Math.sin(an) * 2.2 : 0)); } a.needsUpdate = true; }
  }

  // في مشهد الفوز ينرفع علم الفايز مكان معلم الخسران
  hideMark(on) { for (const k of ['mark', 'gate']) if (this.parts[k]) this.parts[k].visible = !on; }
}
