// رادارات وحاملات باليستية على أشكالها المعروفة: رادار باتريوت وثاد وإس-400 ونيبو، وسكود وهيمارس وإسكندر ودي إف-21.
// شكل بس، ونفس القوانين. up: زاوية رفع الذراع، وrate: سرعة لف الرادار.
import * as THREE from 'three';
import { piece, wheel, lamp } from './models.js';
import { materials } from './textures.js';
import { slab, outrigger, hemtt } from './sams.js';

const once = {}, get = (k, f) => (once[k] ||= f()), std = (o) => new THREE.MeshStandardMaterial(o);
const clamp = (v) => Math.max(0, Math.min(1, v));
const olive = () => get('olive', () => std({ color: 0x4d5738, roughness: 0.62, metalness: 0.15 })), grey = () => get('grey', () => std({ color: 0x5b6258, roughness: 0.55, metalness: 0.2 })), ivory = () => get('ivory', () => std({ color: 0xd9d6ca, roughness: 0.5, metalness: 0.1 }));

// كفرات ورفارف على كل محور
function axles(b, M, P, zs, { x = 1.55, r = 0.9, w = 0.72, top = 1.95 } = {}) {
  for (const z of zs) for (const s of [-1, 1]) { wheel(b, M, s * x, z, r, w); b.box(w + 0.18, 0.08, r * 1.7, P, s * (x + 0.03), top, z, { r: 0 }); for (const e of [-1, 1]) b.box(w + 0.18, 0.08, r * 0.62, P, s * (x + 0.03), top - 0.16, z + e * r * 1.08, { rx: e * 0.75, r: 0 }); }
}
// كابينة عريضة لشاحنة 8 في 8: زجاج مايل، وشبك، ومصابيح، ومرايا
function cab(b, M, P, f, { w = 3, h = 3.15, d = 2.6, rake = 0.75, split = 0 } = {}) {
  const prof = [[f + 0.12, 1.1], [f - 0.06, 1.55], [f + 0.06, 2.08], [f + rake, h - 0.1], [f + rake + 0.22, h], [f + d - 0.12, h], [f + d, h - 0.15], [f + d, 1.1]], a = Math.atan2(rake - 0.06, h - 2.18), gy = (2.08 + h - 0.1) / 2, gz = f + (0.06 + rake) / 2, gh = (h - 2.18) / Math.cos(a) - 0.14;
  const sides = split ? [-1, 1].map((s) => [s * (w / 2 - split / 2), split]) : [[0, w]];
  for (const [x, ww] of sides) {
    b.add(slab(prof, ww, x), P); const n = split ? 1 : 2; for (let i = 0; i < n; i++) { const gw = ww / n - 0.16; b.box(gw, gh, 0.06, M.glass, x + (i - (n - 1) / 2) * (ww / n), gy, gz - 0.05, { rx: a, r: 0.03 }); b.box(0.04, gh * 0.8, 0.04, M.dark, x + (i - (n - 1) / 2) * (ww / n) + gw * 0.12, gy, gz - 0.1, { rx: a, rz: 0.5, r: 0 }); }
    b.box(ww * 0.86, 0.07, 0.4, P, x, h + 0.02, f + rake + 0.08, { rx: -0.12, r: 0 });
  }
  for (const s of [-1, 1]) {
    for (const [z, l] of [[f + rake + 0.42, 0.72], [f + d - 0.55, 0.6]]) b.box(0.05, 0.62, l, M.glass, s * (w / 2 + 0.05), h - 0.6, z, { r: 0.02 });
    b.box(0.04, 1.7, 0.03, M.dark, s * (w / 2 + 0.06), 2.1, f + rake + 0.86, { r: 0 }); b.box(0.05, 0.05, 0.22, M.steel, s * (w / 2 + 0.09), 1.95, f + rake + 0.68, { r: 0 }); b.box(0.12, 0.66, 0.3, M.dark, s * (w / 2 + 0.38), h - 0.55, f + 0.35); b.box(0.42, 0.04, 0.04, M.steel, s * (w / 2 + 0.2), h - 0.2, f + 0.45, { r: 0 });
    b.cyl(0.17, 0.17, 0.1, M.lens, s * (w / 2 - 0.36), 1.36, f - 0.1, { axis: 'z' }); b.cyl(0.22, 0.22, 0.08, M.dark, s * (w / 2 - 0.36), 1.36, f - 0.07, { axis: 'z' }); b.box(0.24, 0.12, 0.05, get('amber', () => std({ color: 0xc9781f, roughness: 0.4 })), s * (w / 2 - 0.1), 1.62, f - 0.06, { r: 0 });
    b.box(0.5, 0.06, 0.4, M.steel, s * (w / 2 - 0.08), 0.8, f + rake + 0.7); b.box(0.5, 0.06, 0.4, M.steel, s * (w / 2 - 0.08), 1.15, f + rake + 0.7); b.cyl(0.018, 0.03, 2.4, M.dark, s * (w / 2 - 0.25), h + 1.2, f + d - 0.3, { seg: 5 }); b.box(0.16, 0.26, 0.22, M.red, s * 0.7, 0.86, f - 0.36);
  }
  b.box(w + 0.1, 0.44, 0.3, M.paintDark, 0, 0.98, f - 0.12); if (!split) { b.box(w * 0.5, 0.5, 0.06, M.dark, 0, 1.66, f - 0.03, { r: 0 }); for (let i = 0; i < 6; i++) b.box(w * 0.5, 0.03, 0.05, P, 0, 1.46 + i * 0.08, f - 0.07, { r: 0 }); } b.cyl(0.34, 0.34, 0.08, P, w / 4, h + 0.05, f + d - 0.7, { seg: 18 }); for (let i = -2; i <= 2; i++) if (!split || i) b.box(0.18, 0.09, 0.1, M.lens, i * w * 0.2, h + 0.1, f + rake + 0.2, { r: 0 });
}
// صندوق عدة: باب ومقبض ومفصلات
function locker(b, M, P, x, y, z, [w, h, l]) { b.box(w, h, l, P, x, y, z, { r: 0.04 }); const s = Math.sign(x) || 1, X = x + s * (w / 2 + 0.01), n = Math.max(1, Math.round(l / 1.1)); for (let i = 0; i < n; i++) { const Z = z + (i - (n - 1) / 2) * (l / n); b.box(0.03, h - 0.14, l / n - 0.1, P, X, y, Z, { r: 0.01 }); b.box(0.05, 0.05, 0.2, M.steel, X + s * 0.02, y - h * 0.12, Z, { r: 0 }); for (const e of [-1, 1]) b.box(0.05, 0.08, 0.05, M.dark, X + s * 0.01, y + h * 0.32, Z + e * (l / n / 2 - 0.16), { r: 0 }); } }
const rings = (b, m, r, x, y, zs, w = 0.1, seg = 28) => { for (const z of zs) b.cyl(r, r, w, m, x, y, z, { axis: 'z', seg }); };
function tail(b, mat, n, { r, z, span, c0, c1, sweep = 0, t = 0.05 }, x = 0, y = 0, off = Math.PI / 4) { for (let i = 0; i < n; i++) { const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(span, sweep); s.lineTo(span, sweep + c1); s.lineTo(0, c0); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false }).translate(r, 0, -t / 2).rotateX(Math.PI / 2); g.rotateZ(i / n * Math.PI * 2 + off); b.add(g, mat, { x, y, z }); } }

function tel(k, name, body, hinge, arm, shell, up) {
  const g = piece(`${name}-${k}`, body), pivot = new THREE.Group(); pivot.position.set(0, ...hinge); pivot.add(piece(`${name}-arm-${k}`, arm));
  const missile = piece(`${name}-msl-${k}`, shell); pivot.add(missile); pivot.rotation.x = up; g.add(pivot);
  const l = lamp(0x40ff70, 1.15, 3.4, -5.4); g.add(l); return { group: g, parts: { pivot, missile, lamp: l, up }, kind: 'MISSILE_LAUNCHER' };
}
// ---------- سكود-بي على ماز-543: كابينتين منفصلتين وراس الصاروخ بينهم ----------
function scud(k) {
  const M = materials(), P = M.paint[k], O = olive(), f = -7.1;
  return tel(k, 'scud', (b) => {
    cab(b, M, P, f, { w: 3.1, h: 3.0, d: 2.5, rake: 0.62, split: 1.02 }); b.box(1.2, 0.5, 12.0, M.dark, 0, 1.12, -0.7); b.box(1.05, 0.75, 1.9, P, 0, 1.5, f + 1.1); for (let i = 0; i < 6; i++) b.box(0.9, 0.04, 0.05, M.dark, 0, 1.3 + i * 0.09, f + 0.12, { r: 0 });
    axles(b, M, P, [-5.75, -3.55, 1.0, 3.2]); for (const s of [-1, 1]) {
      locker(b, M, P, s * 1.38, 2.3, -2.6, [0.62, 1.15, 3.6]); locker(b, M, P, s * 1.38, 2.2, 1.6, [0.62, 0.75, 4.4]); locker(b, M, P, s * 1.5, 1.2, -1.25, [0.62, 0.95, 2.3]); b.cyl(0.3, 0.3, 1.5, M.paintDark, s * 1.5, 1.25, 4.9, { axis: 'z', seg: 20 }); b.box(0.12, 0.12, 6.6, M.steel, s * 1.38, 2.98, -0.4, { r: 0 }); for (let i = 0; i < 6; i++) b.cyl(0.03, 0.03, 0.34, M.steel, s * 1.38, 2.8, -3.4 + i * 1.2, { seg: 6 });
      b.cyl(0.2, 0.2, 1.6, M.paintDark, s * 0.72, 2.0, 3.1, { rx: 1.15, seg: 14 }); b.cyl(0.13, 0.13, 1.7, M.steel, s * 0.72, 2.35, 2.2, { rx: 1.15, seg: 12 }); b.box(0.28, 1.3, 0.9, P, s * 0.78, 2.0, 5.0, { r: 0.04 }); b.box(0.34, 0.14, 0.05, M.red, s * 1.3, 1.3, 5.75, { r: 0 });
    }
    b.box(1.9, 0.24, 1.0, M.paintDark, 0, 1.1, 5.5); b.cyl(0.62, 0.7, 0.24, M.steel, 0, 1.0, 6.0, { seg: 24 }); outrigger(b, M, [-0.2, 5.3], 1.55);
  }, [2.3, 5.2], (b) => { // سرير الصاروخ والأذرع
    for (const s of [-1, 1]) { b.box(0.2, 0.34, 9.2, P, s * 0.42, 0.02, -4.2); b.box(0.1, 0.1, 8.6, M.steel, s * 0.66, 0.36, -4.2, { r: 0 }); } for (let i = 0; i < 9; i++) b.box(0.9, 0.12, 0.16, M.paintDark, 0, 0.02, -0.3 - i * 1.02, { r: 0 }); for (const z of [-1.7, -4.4, -7.4]) { b.box(1.2, 0.22, 0.3, P, 0, 0.3, z); for (const s of [-1, 1]) b.box(0.13, 0.85, 0.28, P, s * 0.56, 0.7, z, { rz: s * -0.12 }); b.cyl(0.5, 0.5, 0.14, M.dark, 0, 0.92, z, { axis: 'z', seg: 26 }); } b.box(1.4, 1.3, 0.24, P, 0, 0.55, 0.95);
  }, (b) => {
    const r = 0.44, og = []; for (let i = 0; i <= 10; i++) { const t = i / 10; og.push([r * t ** 0.72 + 0.001, 9.95 - t * 2.7]); } b.lathe(og, O, 0, 0.92, 0, 28); b.lathe([[r, 7.25], [r, -0.35], [r * 0.94, -0.5], [0.001, -0.5]], O, 0, 0.92, 0, 28); rings(b, M.dark, r + 0.008, 0, 0.92, [-7.2, -5.1, -2.9, -0.6], 0.035); rings(b, M.team[k], r + 0.012, 0, 0.92, [-6.6], 0.22); b.lathe([[0.2, -0.4], [0.33, -0.8], [0.3, -0.8], [0.16, -0.4]], M.dark, 0, 0.92, 0, 20); b.box(0.1, 0.07, 5.6, O, 0, 0.92 + r + 0.02, -3.6, { r: 0 }); tail(b, O, 4, { r: r * 0.94, z: -1.05, span: 0.46, c0: 1.45, c1: 0.62, sweep: 0.75 }, 0, 0.92);
  }, 1.5);
}
// ---------- هيمارس: شاحنة 6 في 6 بكابينة مصفّحة، وصندوق صواريخ يلف ----------
function himars(k) {
  const M = materials(), P = M.paint[k], f = -5.7;
  const t = tel(k, 'himars', (b) => {
    b.add(slab([[f + 0.1, 1.15], [f - 0.05, 1.5], [f, 1.95], [f + 0.72, 3.0], [f + 0.9, 3.08], [f + 2.1, 3.08], [f + 2.2, 2.95], [f + 2.2, 1.15]], 2.55), P); const a = Math.atan2(0.72, 1.05);
    for (const s of [-1, 1]) { b.box(1.05, 0.98, 0.07, M.glass, s * 0.6, 2.46, f + 0.28, { rx: a, r: 0.03 }); b.box(1.17, 0.07, 0.1, P, s * 0.6, 2.93, f + 0.62, { rx: a, r: 0 }); b.box(0.06, 0.55, 0.62, M.glass, s * 1.33, 2.5, f + 1.3, { r: 0.02 }); b.box(0.05, 1.7, 1.05, P, s * 1.32, 2.05, f + 1.35, { r: 0.02 }); b.box(0.07, 0.05, 0.22, M.steel, s * 1.38, 2.0, f + 1.7, { r: 0 }); b.box(0.12, 0.6, 0.3, M.dark, s * 1.68, 2.6, f + 0.4); b.box(0.4, 0.04, 0.04, M.steel, s * 1.5, 2.9, f + 0.5, { r: 0 }); b.box(0.42, 0.24, 0.08, M.dark, s * 0.95, 1.4, f - 0.12); b.cyl(0.1, 0.1, 0.06, M.lens, s * 1.03, 1.4, f - 0.18, { axis: 'z' }); b.cyl(0.07, 0.07, 0.06, M.lens, s * 0.84, 1.4, f - 0.18, { axis: 'z' }); b.box(0.45, 0.06, 0.4, M.steel, s * 1.25, 0.85, f + 1.4); b.box(0.16, 0.26, 0.2, M.red, s * 0.6, 0.85, f - 0.38); b.cyl(0.018, 0.03, 2.6, M.dark, s * 1.1, 4.3, f + 2.1, { seg: 5 }); }
    b.box(0.09, 1.05, 0.1, P, 0, 2.46, f + 0.25, { rx: a, r: 0 }); b.box(2.65, 0.4, 0.3, M.paintDark, 0, 0.98, f - 0.16); for (let i = 0; i < 8; i++) b.box(0.05, 0.36, 0.05, M.dark, -0.5 + i * 0.14, 1.72, f - 0.04, { r: 0 }); b.cyl(0.42, 0.42, 0.1, P, 0.55, 3.14, f + 1.5, { seg: 20 });
    b.box(0.95, 0.42, 10.0, M.dark, 0, 1.05, -0.6); b.box(2.45, 0.16, 7.0, P, 0, 1.42, 0.9); axles(b, M, P, [-4.55, 1.55, 3.15], { x: 1.2, r: 0.68, w: 0.5, top: 1.5 });
    b.box(2.4, 1.5, 1.0, P, 0, 2.2, -2.75, { r: 0.05 }); for (const s of [-1, 1]) { b.box(0.7, 1.1, 0.05, M.paintDark, s * 0.6, 2.2, -2.23, { r: 0.02 }); locker(b, M, P, s * 1.0, 1.95, -1.3, [0.45, 0.85, 1.7]); b.cyl(0.24, 0.24, 1.2, M.paintDark, s * 1.15, 1.0, -1.6, { axis: 'z', seg: 18 }); } b.cyl(0.36, 0.36, 0.18, M.tire, 0, 2.4, -2.0, { axis: 'z', seg: 20 }); b.cyl(1.15, 1.2, 0.3, M.paintDark, 0, 1.64, 2.6, { seg: 32 }); b.box(1.9, 0.5, 2.6, P, 0, 1.98, 2.9, { r: 0.05 }); outrigger(b, M, [4.2], 1.0);
  }, [2.35, 4.15], (b) => { // القفص: جوانب مصفّحة، والصندوق داخله بست فتحات
    for (const s of [-1, 1]) { b.box(0.16, 1.2, 4.9, P, s * 0.98, 0.62, -2.2, { r: 0.03 }); for (const z of [-0.3, -1.7, -3.1, -4.3]) b.box(0.08, 1.2, 0.12, M.paintDark, s * 1.08, 0.62, z, { r: 0 }); b.box(0.12, 0.3, 5.0, P, s * 0.92, 1.24, -2.2, { r: 0.02 }); b.cyl(0.11, 0.11, 1.8, M.steel, s * 0.6, -0.16, -1.0, { axis: 'z', seg: 12 }); b.box(0.05, 0.4, 0.9, M.team[k], s * 1.09, 0.72, -2.4, { r: 0 }); }
    b.box(1.9, 0.14, 4.6, M.paintDark, 0, -0.02, -2.1); b.box(1.9, 0.16, 0.5, P, 0, 1.38, -0.2); b.box(1.9, 0.12, 0.3, P, 0, 1.38, -3.6); b.box(1.68, 1.08, 4.3, O2(), 0, 0.62, -2.35, { r: 0.02 }); for (const z of [-0.6, -2.3, -4.1]) b.box(1.74, 1.14, 0.12, O2(), 0, 0.62, z, { r: 0 });
    for (let r = 0; r < 2; r++) for (let c = -1; c <= 1; c++) { b.cyl(0.24, 0.24, 0.06, M.paintDark, c * 0.53, 0.36 + r * 0.52, -4.52, { axis: 'z', seg: 22 }); b.cyl(0.19, 0.19, 0.07, M.dark, c * 0.53, 0.36 + r * 0.52, -4.535, { axis: 'z', seg: 20 }); }
  }, (b) => {
    const r = 0.29, og = []; for (let i = 0; i <= 8; i++) { const t = i / 8; og.push([r * t ** 0.65 + 0.001, 4.4 - t * 1.0]); } b.lathe(og, grey(), 0, 0.62, 0, 22); b.lathe([[r, 3.4], [r, 0.55], [0.001, 0.55]], grey(), 0, 0.62, 0, 22); rings(b, M.team[k], r + 0.006, 0, 0.62, [-3.1], 0.1); tail(b, M.dark, 4, { r: r * 0.9, z: -1.05, span: 0.26, c0: 0.5, c1: 0.24, sweep: 0.2, t: 0.03 }, 0, 0.62, 0);
  }, 0.95);
  const yaw = new THREE.Group(); yaw.position.z = 2.6; t.group.add(yaw); t.parts.pivot.position.z -= 2.6; yaw.add(t.parts.pivot); t.parts.yaw = yaw; return t; // الصندوق يلف على قاعدته
}
const O2 = () => get('pod', () => std({ color: 0x4a4f36, roughness: 0.75, metalness: 0.1 }));
// ---------- إسكندر-إم: جسم طويل مقفول، والسقف ينفتح عن صاروخين ----------
function iskander(k) {
  const M = materials(), P = M.paint[k], f = -7.3, G = grey(), nose = get('nose', () => std({ color: 0x3a3d38, roughness: 0.5, metalness: 0.2 }));
  const body = (b, x, y, z = 0) => { b.lathe([[0.001, 7.25], [0.05, 7.1], [0.11, 6.7], [0.2, 6.0]], nose, x, y, z, 26); b.lathe([[0.2, 6.0], [0.29, 5.0], [0.37, 3.95], [0.43, 2.9], [0.46, 2.0], [0.46, 0.05], [0.42, -0.1], [0.001, -0.1]], G, x, y, z, 26); rings(b, M.dark, 0.463, x, y, [z - 0.6, z - 1.9], 0.03); rings(b, M.dark, 0.385, x, y, [z - 3.8], 0.03); rings(b, M.team[k], 0.44, x, y, [z - 2.75], 0.14); tail(b, G, 4, { r: 0.42, z: z - 0.62, span: 0.34, c0: 0.62, c1: 0.3, sweep: 0.3, t: 0.04 }, x, y); b.lathe([[0.2, 0], [0.32, -0.28], [0.29, -0.28], [0.17, 0]], M.dark, x, y, z, 18); };
  const t = tel(k, 'iskander', (b) => {
    cab(b, M, P, f, { w: 3.1, h: 3.2, d: 2.5, rake: 0.72 }); b.box(1.2, 0.5, 12.6, M.dark, 0, 1.12, -0.6); axles(b, M, P, [-5.95, -3.85, 1.5, 3.6]); b.box(3.1, 1.75, 1.5, P, 0, 2.3, -3.95, { r: 0.07 }); for (const s of [-1, 1]) { b.box(0.05, 0.9, 0.9, M.paintDark, s * 1.56, 2.45, -3.95, { r: 0.02 }); for (let i = 0; i < 5; i++) b.box(0.07, 0.05, 0.8, M.dark, s * 1.58, 2.15 + i * 0.15, -3.95, { r: 0 }); }
    // حوض الصواريخ: جوانب عالية وأرضية، وبابين مفتوحين على الجنب
    b.box(3.0, 0.18, 9.0, P, 0, 1.75, 1.3); for (const s of [-1, 1]) {
      b.add(slab([[-3.2, 1.7], [-3.2, 3.12], [4.7, 3.12], [5.7, 2.5], [5.7, 1.7]], 0.14, s * 1.48), P); for (let i = 0; i < 7; i++) b.box(0.05, 1.25, 0.1, M.paintDark, s * 1.58, 2.4, -2.8 + i * 1.2, { r: 0 }); b.box(0.05, 0.06, 7.8, M.paintDark, s * 1.58, 1.95, 0.7, { r: 0 });
for (const z of [-2.6, 0.7, 4.1]) b.cyl(0.09, 0.09, 0.4, M.steel, s * 1.48, 3.14, z, { axis: 'z', seg: 10 });
      locker(b, M, P, s * 1.5, 1.2, -1.2, [0.55, 0.9, 2.6]); b.box(0.34, 0.14, 0.05, M.red, s * 1.2, 1.45, 5.76, { r: 0 }); b.cyl(0.16, 0.16, 2.0, M.paintDark, 0.55 + s * 0.42, 2.15, 2.4, { axis: 'z', seg: 14 });
    }
    body(b, -0.62, 2.45, 4.9); outrigger(b, M, [-2.2, 5.0], 1.5); b.box(2.6, 0.3, 0.3, M.paintDark, 0, 1.15, 5.85);
  }, [2.06, 5.1], (b) => {
    b.box(0.5, 0.26, 6.3, P, 0.62, -0.12, -2.9); for (const s of [-1, 1]) b.box(0.1, 0.4, 6.0, P, 0.62 + s * 0.27, 0.02, -2.9, { r: 0 }); for (const z of [-0.9, -2.9, -4.9]) { const r = z < -4 ? 0.36 : 0.48; b.box(1.05, 0.14, 0.2, M.paintDark, 0.62, 0.1, z); for (const s of [-1, 1]) b.box(0.1, 0.62, 0.2, M.paintDark, 0.62 + s * (r + 0.05), 0.42, z, { rz: s * -0.1 }); } b.box(1.3, 0.5, 0.35, P, 0.62, 0.1, 0.4); b.cyl(0.55, 0.6, 0.12, M.steel, 0.62, 0.52, 0.42, { axis: 'z', seg: 24 });
  }, (b) => body(b, 0.62, 0.52), 1.5);
  // السقف بابين: مقفول وقت المشي، وينفتح قبل ما يرتفع الصاروخ
  const doors = [-1, 1].map((e) => { const d = piece(`iskander-door${e}-${k}`, (b) => { b.box(1.46, 0.08, 7.8, P, -e * 0.73, 0, 0.75, { r: 0.02 }); for (let i = 0; i < 6; i++) b.box(1.36, 0.05, 0.09, M.paintDark, -e * 0.72, 0.05, -2.75 + i * 1.4, { r: 0 }); b.box(0.09, 0.07, 7.6, M.paintDark, -e * 1.38, 0.05, 0.75, { r: 0 }); }); d.position.set(e * 1.48, 3.18, 0); t.group.add(d); return [d, e]; });
  t.parts.doors = (v) => { const q = clamp(v); for (const [d, e] of doors) d.rotation.z = -e * 1.8 * q; }; t.parts.doors(1); return t;
}
// ---------- دي إف-21: حاوية ضخمة على خمس محاور، تنقذف منها الصاروخ على البارد ----------
function df21(k) {
  const M = materials(), P = M.paint[k], f = -7.6, R = 0.76, Y = 0.95;
  const t = tel(k, 'df21', (b) => {
    cab(b, M, P, f, { w: 3.2, h: 2.95, d: 2.35, rake: 0.85 }); b.box(1.3, 0.55, 13.4, M.dark, 0, 1.1, -0.7); b.box(3.0, 0.2, 10.4, P, 0, 1.66, 0.7); axles(b, M, P, [-6.3, -4.5, 0.4, 2.2, 4.0], { x: 1.6, r: 0.82, top: 1.78 });
    for (const s of [-1, 1]) { locker(b, M, P, s * 1.48, 2.05, -3.3, [0.42, 0.75, 2.6]); locker(b, M, P, s * 1.5, 1.18, -1.8, [0.6, 0.95, 3.2]); locker(b, M, P, s * 1.48, 2.0, 1.4, [0.42, 0.6, 4.6]); b.cyl(0.24, 0.24, 2.4, M.paintDark, s * 0.78, 2.0, 2.6, { rx: 1.2, seg: 16 }); b.cyl(0.16, 0.16, 2.2, M.steel, s * 0.78, 2.45, 1.0, { rx: 1.25, seg: 14 }); b.add(slab([[4.6, 1.7], [6.3, 1.7], [6.2, 2.7], [5.5, 2.95], [5.1, 2.6]], 0.26, s * 1.12), P); b.box(0.34, 0.14, 0.05, M.red, s * 1.25, 1.35, 6.05, { r: 0 }); }
    for (const z of [-4.2, -1.2]) { b.box(1.9, 0.5, 0.35, P, 0, 2.0, z); for (const s of [-1, 1]) b.box(0.25, 0.6, 0.35, P, s * 0.75, 2.4, z, { rz: s * -0.5 }); } outrigger(b, M, [-2.9, 5.1], 1.55); b.cyl(0.95, 1.05, 0.22, M.steel, 0, 0.75, 6.5, { seg: 28 });
  }, [2.35, 5.75], (b) => { // الحاوية
    b.cyl(R, R, 10.8, P, 0, Y, -4.7, { axis: 'z', seg: 36, open: true }); rings(b, P, R + 0.07, 0, Y, [0.6, -0.6, -1.8, -3.0, -4.2, -5.4, -6.6, -7.8, -9.0], 0.16, 36); rings(b, M.paintDark, R + 0.09, 0, Y, [0.6, -9.95], 0.24, 36); rings(b, M.team[k], R + 0.012, 0, Y, [-8.4], 0.36, 36); b.cyl(R * 0.97, R * 0.97, 0.05, M.dark, 0, Y, -9.75, { axis: 'z', seg: 32 }); b.lathe([[R, -0.7], [R * 0.9, -0.95], [0.001, -0.98]], M.paintDark, 0, Y, 0, 28);
    for (const s of [-1, 1]) { b.box(0.16, 0.2, 9.6, M.paintDark, s * 0.42, Y - R - 0.02, -4.4); b.box(0.12, 0.16, 9.4, M.paintDark, s * (R + 0.02), Y, -4.6, { r: 0 }); for (let i = 0; i < 5; i++) b.box(0.09, 0.2, 0.34, M.steel, s * (R + 0.1), Y, -1.2 - i * 1.9, { r: 0 }); } b.box(0.3, 0.12, 8.8, P, 0, Y + R + 0.03, -4.7, { r: 0 }); for (let i = 0; i < 4; i++) b.box(0.5, 0.16, 0.4, M.paintDark, 0, Y + R + 0.06, -1.6 - i * 2.2);
  }, (b) => {
    const r = 0.6; b.lathe([[0.001, 9.6], [0.08, 9.45], [0.2, 8.8], [0.32, 8.0], [0.36, 7.4], [r, 6.7]], M.dark, 0, Y, 0, 28); b.lathe([[r, 6.7], [r, 0.1], [r * 0.9, 0], [0.001, 0]], ivory(), 0, Y, 0, 30); rings(b, M.dark, r + 0.008, 0, Y, [-0.5, -3.3, -3.5, -6.5], 0.09); rings(b, M.team[k], r + 0.012, 0, Y, [-5.4], 0.3); b.lathe([[0.26, 0], [0.42, -0.4], [0.38, -0.4], [0.22, 0]], M.dark, 0, Y, 0, 20);
  }, 1.5);
  const lid = piece('df21-lid-' + k, (b) => { b.lathe([[R, -0.42], [R * 0.93, -0.15], [R * 0.6, 0.03], [0.001, 0.09]], P, 0, 0, 0, 32); b.cyl(R + 0.04, R + 0.04, 0.12, M.paintDark, 0, 0, 0.42, { axis: 'z', seg: 32 }); b.cyl(0.12, 0.12, 0.12, M.dark, 0, 0, -0.1, { axis: 'z', seg: 12 }); }); lid.position.set(0, Y, -10.45); t.parts.pivot.add(lid); t.parts.lid = lid; return t; // الغطا ينقذف قبل الصاروخ
}

// ---------- الرادارات ----------
// fold: [ارتفاع المفصلة، بعدها، زاوية الطي، قطعها]. deploy(0) مطوي وقت المشي، و deploy(1) مرفوع
function mast(k, name, body, at, head, rate, l, fold, extra) { const g = piece(`${name}-${k}`, body), h = new THREE.Group(); h.position.set(0, ...at); h.add(piece(`${name}-head-${k}`, head)); g.add(h); const p = lamp(0xff3030, ...l), parts = { head: h, lamp: p, rate }; let f = null;
  if (fold) { const [y, z, , make] = fold, m = piece(`${name}-fold-${k}`, make); f = new THREE.Group(); f.position.set(0, y, z); m.position.set(0, -y, -z); f.add(m); h.add(f); p.position.y -= y; p.position.z -= z; f.add(p); } else h.add(p);
  const more = extra?.(h, k); parts.deploy = (v) => { if (f) f.rotation.x = fold[2] * (1 - v); more?.(v); }; parts.deploy(1); return { group: g, parts, kind: 'RADAR' }; }
// رأس شاحنة ومقطورة طويلة
function semi(b, M, P, rear) { const f = -7.4; hemtt(b, M, P, f, 2.8); b.box(0.95, 0.4, 5.6, M.dark, 0, 1.02, f + 2.9); for (const z of [f + 1.25, f + 2.65, f + 4.25, f + 5.55]) for (const s of [-1, 1]) { wheel(b, M, s * 1.35, z, 0.68, 0.52); b.box(0.66, 0.06, 1.3, P, s * 1.35, 1.46, z, { r: 0 }); } b.add(slab([[f + 4, 1.55], [f + 4, 1.95], [f + 6.3, 1.95], [f + 6.7, 1.62], [rear, 1.62], [rear, 1.2], [f + 6.4, 1.2], [f + 6, 1.55]], 2.6), P); for (const z of [rear - 2.1, rear - 0.8]) for (const s of [-1, 1]) wheel(b, M, s * 1.3, z, 0.6, 0.55); outrigger(b, M, [-0.3, rear - 3.1], 1.55); for (const s of [-1, 1]) b.box(0.34, 0.14, 0.05, M.red, s * 1.05, 1.4, rear + 0.04, { r: 0 }); }
// وجه الهوائي: مربعات صغيرة جنب بعض
function tiles(b, M, w, h, [nx, ny], { x = 0, y = 0, z = 0, rx = 0 }) { const c = Math.cos(rx), s = Math.sin(rx), put = (u, v, d, ww, hh, t, m) => b.box(ww, hh, t, m, x + u, y + v * c - d * -s, z + v * s - d * c, { rx, r: 0 }); put(0, 0, 0, w, h, 0.05, M.array); for (let i = 1; i < nx; i++) put(-w / 2 + i * w / nx, 0, 0.03, 0.035, h, 0.03, M.paintDark); for (let i = 1; i < ny; i++) put(0, -h / 2 + i * h / ny, 0.03, w, 0.035, 0.03, M.paintDark); }
function patriotRadar(k) { // وجه مايل فيه دائرة كبيرة وتحتها خمس صغار
  const M = materials(), P = M.paint[k], T = 0.36, C = Math.cos(T), Q = Math.sin(T), on = (b, u, v, d, fn) => fn(u, 2.05 + v * C + d * Q, -0.75 + v * Q - d * C);
  return mast(k, 'mpq', (b) => { semi(b, M, P, 6.2); b.box(2.4, 1.35, 1.7, P, 0, 2.65, -2.4, { r: 0.05 }); for (const s of [-1, 1]) for (let i = 0; i < 5; i++) b.box(0.04, 0.08, 1.3, M.dark, s * 1.22, 2.3 + i * 0.17, -2.4, { r: 0 }); b.cyl(1.2, 1.3, 0.3, M.paintDark, 0, 1.76, 2.7, { seg: 32 }); }, [1.95, 2.7], (b) => {
    b.box(2.6, 2.5, 2.3, P, 0, 1.4, 0.8, { r: 0.06 }); for (const s of [-1, 1]) { b.box(0.04, 1.6, 0.9, M.paintDark, s * 1.31, 1.4, 1.1, { r: 0.02 }); for (let i = 0; i < 4; i++) b.box(0.06, 0.06, 0.8, M.dark, s * 1.33, 0.9 + i * 0.2, 1.1, { r: 0 }); } b.box(1.3, 0.5, 0.9, P, 0, 2.85, 1.2, { r: 0.05 });
  }, 0.45, [0, 4.25, 0.3], [2.8, -0.35, 1.18, (b) => {
    for (const s of [-1, 1]) b.add(slab([[-0.95, 0.15], [-0.6, 0.15], [0.1, 2.6], [0.75, 3.95], [0.2, 3.95]], 0.12, s * 1.36), P);
    on(b, 0, 0, 0, (x, y, z) => b.box(2.78, 4.05, 0.26, P, x, y, z, { rx: T, r: 0.05 })); on(b, 0, 0.72, 0.14, (x, y, z) => { const g = new THREE.CylinderGeometry(1.2, 1.2, 0.1, 48).rotateX(Math.PI / 2 + T); b.add(g, M.paintDark, { x, y, z }); }); on(b, 0, 0.72, 0.19, (x, y, z) => b.add(new THREE.CylinderGeometry(1.12, 1.12, 0.06, 48).rotateX(Math.PI / 2 + T), M.array, { x, y, z }));
    for (const [u, v] of [[-0.95, -0.95], [0, -0.92], [0.95, -0.95], [-0.5, -1.55], [0.5, -1.55]]) { on(b, u, v, 0.14, (x, y, z) => b.add(new THREE.CylinderGeometry(0.29, 0.29, 0.08, 24).rotateX(Math.PI / 2 + T), M.paintDark, { x, y, z })); on(b, u, v, 0.18, (x, y, z) => b.add(new THREE.CylinderGeometry(0.25, 0.25, 0.05, 24).rotateX(Math.PI / 2 + T), M.array, { x, y, z })); }
    on(b, 0, -0.62, 0.15, (x, y, z) => b.box(1.5, 0.16, 0.06, M.dark, x, y, z, { rx: T, r: 0 })); for (const s of [-1, 1]) for (const v of [1.85, -1.85]) on(b, s * 1.2, v, 0.16, (x, y, z) => b.box(0.16, 0.16, 0.06, M.steel, x, y, z, { rx: T, r: 0 }));
  }]);
}
function thaadRadar(k) { // لوح طويل يرتفع من المقطورة
  const M = materials(), P = M.paint[k], T = 0.62, C = Math.cos(T), S = Math.sin(T);
  return mast(k, 'tpy', (b) => { semi(b, M, P, 6.4); b.box(2.5, 2.2, 3.6, P, 0, 2.75, -1.3, { r: 0.06 }); for (const s of [-1, 1]) { for (let i = 0; i < 3; i++) { b.box(0.04, 1.7, 0.95, M.paintDark, s * 1.27, 2.75, -2.45 + i * 1.12, { r: 0.02 }); b.cyl(0.3, 0.3, 0.06, M.dark, s * 1.3, 3.1, -2.45 + i * 1.12, { axis: 'x', seg: 20 }); } } for (let i = 0; i < 2; i++) b.cyl(0.55, 0.55, 0.16, M.dark, 0, 3.9, -2.2 + i * 1.6, { seg: 24 }); b.cyl(1.15, 1.25, 0.3, M.paintDark, 0, 1.76, 3.0, { seg: 32 }); }, [1.95, 3.0], (b) => {
b.box(2.5, 0.4, 2.7, P, 0, 0.2, 0.2); for (const s of [-1, 1]) b.box(0.3, 0.7, 0.6, P, s * 1.35, 0.5, -0.9);
  }, 0.4, [0, 5.0, 2.2], [0.55, -1.0, 0.92, (b) => {
    const L = 5.1, cy = 0.55 + C * L / 2, cz = -1.0 + S * L / 2; b.box(2.55, L, 0.5, P, 0, cy - S * 0.3, cz + C * 0.3, { rx: T, r: 0.05 }); tiles(b, M, 2.3, L - 0.35, [6, 12], { y: cy, z: cz, rx: T }); for (const s of [-1, 1]) { b.box(0.12, L, 0.16, M.paintDark, s * 1.22, cy, cz, { rx: T, r: 0 }); } for (let i = 0; i < 6; i++) { const v = -L / 2 + 0.6 + i * 0.78; b.box(2.3, 0.12, 0.2, M.paintDark, 0, cy + v * C - S * 0.62, cz + v * S + C * 0.62, { rx: T, r: 0 }); }
  }], (h) => { const j = piece('tpy-jack-' + k, (b) => { for (const s of [-1, 1]) { b.cyl(0.13, 0.13, 2.6, M.steel, s * 0.85, 1.25, 0, { seg: 14 }); b.cyl(0.19, 0.19, 1.5, M.paintDark, s * 0.85, 0.65, 0, { seg: 14 }); } }); j.position.set(0, 0.3, 2.05); h.add(j); return (v) => { j.rotation.x = -0.45 - 1.05 * (1 - v); j.scale.y = 0.75 + 0.25 * v; }; });
}
function bigBird(k) { // لوح كبير على وجهين، وقدامه ذراع التغذية
  const M = materials(), P = M.paint[k], W = 4.3, H = 4.9, T = 0.2;
  return mast(k, 'n6', (b) => { cab(b, M, P, -7.4, { w: 3.0, h: 3.1, d: 2.5, rake: 0.7 }); b.box(1.2, 0.5, 13, M.dark, 0, 1.12, -0.7); axles(b, M, P, [-6.0, -4.0, 2.6, 4.2, 5.6], { r: 0.8, top: 1.72 }); b.box(3.0, 0.26, 10.6, P, 0, 1.62, 1.1); b.box(2.9, 2.0, 2.6, P, 0, 2.75, -3.2, { r: 0.06 }); for (const s of [-1, 1]) { b.box(0.05, 1.5, 0.9, M.paintDark, s * 1.47, 2.7, -3.6, { r: 0.02 }); for (let i = 0; i < 6; i++) b.box(0.06, 0.06, 0.8, M.dark, s * 1.48, 2.3 + i * 0.15, -2.5, { r: 0 }); locker(b, M, P, s * 1.35, 2.05, 4.9, [0.5, 0.65, 2.2]); } b.cyl(1.35, 1.5, 0.55, M.paintDark, 0, 2.0, 2.0, { seg: 36 }); b.cyl(0.9, 1.1, 0.9, P, 0, 2.6, 2.0, { seg: 28 }); outrigger(b, M, [-1.4, 3.4, 6.3], 1.6); }, [3.0, 2.0], (b) => {
b.box(2.2, 0.5, 1.7, P, 0, 0.2, 0); for (const s of [-1, 1]) { b.box(0.16, 0.16, 3.9, P, s * 0.75, 0.75, -2.2, { rx: 0.2, ry: s * 0.12 }); b.cyl(0.05, 0.05, 3.0, M.steel, s * 0.85, 1.6, -2.2, { rx: 1.05, seg: 8 }); } b.box(1.5, 0.7, 0.55, P, 0, 1.35, -4.0, { r: 0.06 }); b.box(1.15, 0.42, 0.3, M.dark, 0, 1.45, -3.68, { rx: 0.35, r: 0.03 }); 
  }, 1.1, [0, 5.9, 1.2], [0.55, 0.1, 1.36, (b) => {
    const sh = new THREE.Shape(), w = W / 2, h = H / 2; [[-w + 0.7, -h], [w - 0.7, -h], [w, -h + 0.7], [w, h - 0.7], [w - 0.7, h], [-w + 0.7, h], [-w, h - 0.7], [-w, -h + 0.7]].forEach(([x, y], i) => (i ? sh.lineTo(x, y) : sh.moveTo(x, y))); sh.closePath(); const cy = 0.55 + h, plate = (grow, d, z) => new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false }).scale(grow, grow, 1).translate(0, 0, z).rotateX(T).translate(0, cy, 0.25);
    b.add(plate(1, 0.5, -0.25), P); b.add(plate(0.93, 0.06, -0.31), M.array); b.add(plate(0.93, 0.06, 0.25), M.array); for (let i = -3; i <= 3; i++) for (const e of [-1, 1]) { const g = new THREE.BoxGeometry(0.05, H * 0.86, 0.05).translate(i * W / 8, 0, e * 0.33).rotateX(T).translate(0, cy, 0.25); b.add(g, M.paintDark); } for (let i = -3; i <= 3; i++) for (const e of [-1, 1]) b.add(new THREE.BoxGeometry(W * 0.86, 0.05, 0.05).translate(0, i * H / 8, e * 0.33).rotateX(T).translate(0, cy, 0.25), M.paintDark);
    b.add(new THREE.BoxGeometry(3.3, 0.3, 0.34).rotateX(T).translate(0, cy + h * Math.cos(T) + 0.16, 0.25 + h * Math.sin(T)), M.array); b.box(1.9, 1.3, 0.9, P, 0, 1.2, 1.15, { r: 0.05 }); for (const s of [-1, 1]) b.cyl(0.1, 0.1, 2.6, M.steel, s * 1.2, 1.6, 1.0, { rx: -0.5, seg: 12 });
  }]);
}
function nebo(k) { // شبك عريض من الهوائيات فوق صارية
  const M = materials(), P = M.paint[k], CW = 9.2 / 14, H = 4.0, y0 = 0.5;
  const grid = (b, cx, n) => { const W = n * CW, bays = n / 2; for (const z of [0, 0.62]) for (const y of [0, H / 2, H]) b.cyl(0.055, 0.055, W, M.steel, cx, y0 + y, z, { axis: 'x', seg: 8 });
    for (let i = 0; i <= bays; i++) { const x = cx - W / 2 + i * CW * 2; for (const z of [0, 0.62]) b.cyl(0.045, 0.045, H, M.steel, x, y0 + H / 2, z, { seg: 6 }); for (const y of [0, H / 2, H]) b.box(0.05, 0.05, 0.62, M.steel, x, y0 + y, 0.31, { r: 0 }); if (i < bays) for (const s of [0, 1]) b.box(0.04, Math.hypot(CW * 2, H / 2), 0.04, M.steel, x + CW, y0 + H / 4 + s * H / 2, 0.62, { rz: ((i + s) % 2 ? 1 : -1) * Math.atan2(CW * 2, H / 2), r: 0 }); }
    for (let i = 0; i < n; i++) for (let j = 0; j < 6; j++) { const x = cx - W / 2 + (i + 0.5) * CW, y = y0 + (j + 0.5) * H / 6; b.box(0.035, 0.035, 0.62, M.paintDark, x, y, -0.3, { r: 0 }); b.box(0.52, 0.045, 0.045, M.white, x, y, -0.6, { r: 0 }); b.box(0.44, 0.03, 0.03, M.white, x, y, -0.32, { r: 0 }); } for (let i = 0; i < bays; i++) b.box(0.34, 0.5, 0.18, P, cx - W / 2 + (i * 2 + 1) * CW, y0 + H / 2, 0.1, { r: 0.02 }); };
  return mast(k, 'nebo', (b) => { cab(b, M, P, -7.2, { w: 3.1, h: 2.85, d: 2.3, rake: 0.6 }); b.box(1.2, 0.5, 12.6, M.dark, 0, 1.12, -0.7); axles(b, M, P, [-5.9, -3.9, 1.4, 3.5]); b.box(3.0, 0.24, 9.4, P, 0, 1.62, 1.1); b.box(3.0, 2.15, 3.1, P, 0, 2.8, -3.1, { r: 0.07 }); for (const s of [-1, 1]) { b.box(0.05, 1.7, 0.85, M.paintDark, s * 1.52, 2.7, -3.9, { r: 0.02 }); for (let i = 0; i < 7; i++) b.box(0.06, 0.05, 1.1, M.dark, s * 1.53, 2.2 + i * 0.16, -2.5, { r: 0 }); locker(b, M, P, s * 1.3, 2.1, 3.8, [0.55, 0.75, 2.8]); b.cyl(0.1, 0.1, 3.6, M.steel, s * 0.75, 3.2, 2.5, { rx: -0.42, seg: 12 }); } outrigger(b, M, [-1.7, 5.1], 1.6); b.cyl(0.75, 0.9, 1.0, M.paintDark, 0, 2.2, 1.6, { seg: 28 }); b.cyl(0.46, 0.5, 2.4, P, 0, 3.7, 1.6, { seg: 24 }); }, [6.5, 1.6], (b) => {
    b.box(1.1, 0.6, 1.0, P, 0, 0.25, 0.1); b.cyl(0.36, 0.36, 2.6, M.steel, 0, -1.4, 0, { seg: 24 }); b.cyl(0.55, 0.55, 0.3, M.paintDark, 0, -0.1, 0, { seg: 24 }); grid(b, 0, 6); for (const s of [-1, 1]) { b.box(0.14, 0.14, 1.9, M.steel, s * 0.95, 0.75, 0.35, { ry: s * 1.35 }); b.cyl(0.07, 0.07, 2.2, M.steel, s * 0.9, 1.4, 0.75, { rz: s * -0.75, seg: 8 }); }
  }, 0.8, [0, 4.8, 0.3], null, (h) => { // الجناحين ينطوون لورا، والصارية تنزل
    const wings = [-1, 1].map((e) => { const w = piece(`nebo-wing${e}-${k}`, (b) => grid(b, e * 2 * CW, 4)); w.position.set(e * 3 * CW, 0, 0.62); w.children.forEach((c) => c.position.set(0, 0, -0.62)); h.add(w); return [w, e]; });
    return (v) => { h.position.y = 3.9 + 2.6 * v; for (const [w, e] of wings) w.rotation.y = -e * 1.5 * (1 - v); };
  });
}
export const TELS = { 4: scud, 5: himars, 6: iskander, 7: df21 };
export const RADARS = { 4: patriotRadar, 5: thaadRadar, 6: bigBird, 7: nebo };
