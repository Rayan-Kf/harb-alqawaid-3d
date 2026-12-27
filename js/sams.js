// الدفاعات العالمية: سام-6 وباتريوت وإس-400 وثاد، على أشكالها المعروفة. شكل بس، ونفس قوانين الدفاع الجوي.
// الأجزاء المتحركة نفسها: turret يلف، elev يرتفع، tubes تختفي كل ما انطلق صاروخ.
import * as THREE from 'three';
import { Builder, piece, wheel, moving, lamp } from './models.js';
import { materials } from './textures.js';

const none = () => new THREE.Object3D(), std = (o) => new THREE.MeshStandardMaterial(o), once = {}, get = (k, f) => (once[k] ||= f());
const caps = () => get('caps', () => ({ on: std({ color: 0xa59a80, roughness: 0.75 }), off: std({ color: 0x050505, roughness: 1 }) }));
// صاروخ مكشوف: يختفي كله لما ينطلق
function round(g, x, y, z) { const { on, off } = caps(); g.position.set(x, y, z); g.userData = { on, off }; let m = on; Object.defineProperty(g, 'material', { get: () => m, set(v) { m = v; g.visible = v === on; } }); return g; }
// ثمان خانات عداد، وكل صاروخ ياخذ كم خانة
const slots = (list) => { const { on, off } = caps(), step = 8 / list.length, out = Array.from({ length: 8 }, () => { const o = none(); o.material = on; o.userData = { on, off }; return o; }); list.forEach((o, i) => { out[Math.floor(i * step)] = o; }); return out; };
export const slab = (pts, w, dx = 0) => { const s = new THREE.Shape(); pts.forEach(([z, y], i) => (i ? s.lineTo(z, y) : s.moveTo(z, y))); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.05, bevelSegments: 1 }).translate(0, 0, -w / 2).rotateY(-Math.PI / 2).translate(dx, 0, 0); };
const fin = (b, m, r, z, a, [c0, c1, span, sweep], x = 0, y = 0) => { const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(span, sweep); s.lineTo(span, sweep + c1); s.lineTo(0, c0); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: 0.035, bevelEnabled: false }).translate(r, 0, -0.018).rotateX(Math.PI / 2); g.rotateZ(a); b.add(g, m, { x, y, z }); };
export function outrigger(b, M, zs, w = 1.6) { for (const z of zs) for (const s of [-1, 1]) { b.box(0.95, 0.2, 0.26, M.paintDark, s * w, 1.12, z); moving(b, 'leg', {}, () => { b.cyl(0.1, 0.1, 1.05, M.steel, s * (w + 0.42), 0.62, z, { seg: 10 }); b.cyl(0.34, 0.42, 0.1, M.steel, s * (w + 0.42), 0.06, z); }); } }

// ---------- سام-6: مجنزرة واطية وعليها ثلاث صواريخ جنب بعض ----------
function sam6(k) {
  const M = materials(), P = M.paint[k], white = get('white', () => std({ color: 0xd8d6cc, roughness: 0.5, metalness: 0.1 }));
  const g = piece('sam6-' + k, (b) => {
    const f = -4.6, r = 3.9; b.add(slab([[f + 0.1, 1.0], [f + 0.75, 0.5], [r - 0.4, 0.5], [r, 0.85], [r, 1.62], [f + 2.0, 1.72], [f + 0.95, 1.5]], 2.5), P); b.box(3.5, 0.1, r - f - 0.5, P, 0, 1.5, 0); b.box(2.6, 0.24, 3.4, P, 0, 1.72, 1.7);
    for (const s of [-1, 1]) {
      // جنزير: ست عجلات، والمسنّن قدام والشدّاد ورا
      const t = new THREE.Shape(); t.moveTo(f + 0.75, 0.02); t.lineTo(r - 0.85, 0.02); t.quadraticCurveTo(r + 0.05, 0.3, r + 0.02, 0.85); t.quadraticCurveTo(r - 0.05, 1.18, r - 0.4, 1.2); t.lineTo(f + 0.4, 1.22); t.quadraticCurveTo(f - 0.05, 1.2, f - 0.05, 0.85); t.quadraticCurveTo(f, 0.35, f + 0.75, 0.02); const h = new THREE.Path(); h.moveTo(f + 0.8, 0.13); h.lineTo(r - 0.88, 0.13); h.quadraticCurveTo(r - 0.08, 0.36, r - 0.1, 0.84); h.quadraticCurveTo(r - 0.14, 1.07, r - 0.42, 1.09); h.lineTo(f + 0.42, 1.11); h.quadraticCurveTo(f + 0.08, 1.09, f + 0.07, 0.84); h.quadraticCurveTo(f + 0.1, 0.42, f + 0.8, 0.13); t.holes.push(h);
      b.add(new THREE.ExtrudeGeometry(t, { depth: 0.52, bevelEnabled: false }).translate(0, 0, -0.26).rotateY(-Math.PI / 2), M.tire, { x: s * 1.52, uv: 0.9 }); moving(b, 'track', { x: s * 1.52, w: 0.56, f: f - 0.05, r: r + 0.03, top: 1.22 }, () => { for (let i = 0; i < 26; i++) for (const y of [0.0, 1.23]) b.box(0.56, 0.05, 0.13, M.dark, s * 1.52, y + 0.01, f + 0.75 + i * ((r - f - 1.5) / 25), { r: 0 }); });
      for (let i = 0; i < 6; i++) { const z = f + 1.35 + i * 1.12; moving(b, 'wheel', { x: s * 1.52, y: 0.55, z, r: 0.5 }, () => { b.cyl(0.42, 0.42, 0.34, M.tire, s * 1.52, 0.55, z, { axis: 'x', seg: 24 }); b.cyl(0.3, 0.3, 0.38, P, s * 1.52, 0.55, z, { axis: 'x', seg: 20 }); b.cyl(0.09, 0.11, 0.46, M.steel, s * 1.53, 0.55, z, { axis: 'x', seg: 8 }); for (let k = 0; k < 5; k++) b.cyl(0.04, 0.04, 0.41, M.dark, s * 1.52, 0.55 + Math.cos(k * 1.257) * 0.2, z + Math.sin(k * 1.257) * 0.2, { axis: 'x', seg: 6 }); }); }
      for (const [z, y, q] of [[f + 0.42, 0.74, 0.34], [r - 0.42, 0.74, 0.3]]) { b.cyl(q, q, 0.36, M.paintDark, s * 1.52, y, z, { axis: 'x', seg: 14 }); b.cyl(0.1, 0.1, 0.44, M.steel, s * 1.53, y, z, { axis: 'x', seg: 8 }); }
      b.box(0.62, 0.05, r - f, P, s * 1.53, 1.4, -0.35); b.box(0.5, 0.26, 1.1, M.paintDark, s * 1.52, 1.6, 2.4); b.cyl(0.13, 0.13, 0.1, M.lens, s * 1.1, 1.42, f + 0.55, { axis: 'z' }); b.box(0.34, 0.05, 0.05, M.dark, s * 1.1, 1.6, f + 0.6, { r: 0 }); b.box(0.42, 0.2, 0.06, M.glass, s * 0.55, 1.78, f + 1.55, { rx: 0.35 }); b.cyl(0.32, 0.34, 0.1, M.paintDark, s * 0.62, 1.8, f + 2.3, { seg: 20 }); b.cyl(0.02, 0.03, 2.4, M.dark, s * 1.35, 2.7, 3.2, { seg: 5 });
    }
    for (let i = 0; i < 6; i++) b.box(1.9, 0.04, 0.09, M.dark, 0, 1.86, 2.5 + i * 0.16, { r: 0 }); b.cyl(1.22, 1.3, 0.18, M.paintDark, 0, 1.88, 0.35, { seg: 32 }); b.box(1.6, 0.22, 0.12, M.steel, 0, 1.0, f + 0.02, { rx: -0.6 });
  });
  const turret = new THREE.Group(), elev = new THREE.Group(); turret.position.set(0, 1.95, 0.35);
  turret.add(piece('sam6-tur-' + k, (b) => { b.cyl(1.05, 1.18, 0.34, P, 0, 0.17, 0, { seg: 28 }); for (const s of [-1, 1]) { b.add(slab([[-0.55, 0.3], [0.95, 0.3], [0.75, 1.15], [0.2, 1.15]], 0.2, s * 0.82), P); b.cyl(0.17, 0.17, 0.3, M.steel, s * 0.86, 0.98, 0.45, { axis: 'x', seg: 14 }); b.cyl(0.07, 0.07, 1.1, M.steel, s * 0.4, 0.62, -0.35, { rx: 0.9, seg: 8 }); } b.box(1.2, 0.5, 0.7, M.paintDark, 0, 0.55, 0.55); }));
  elev.position.set(0, 1.0, 0.45);
  elev.add(piece('sam6-rail-' + k, (b) => { b.box(2.7, 0.18, 0.3, P, 0, 0.0, 0.1); b.box(2.7, 0.14, 0.24, P, 0, 0.0, -1.7); for (const x of [-1.05, 0, 1.05]) { b.box(0.16, 0.2, 4.0, M.paintDark, x, 0.12, -1.0); b.box(0.3, 0.08, 0.4, M.steel, x, 0.24, 0.7); } }));
  const rounds = [-1.05, 1.05, 0].map((x) => { const m = piece('sam6-msl-' + k, (b) => {
    b.lathe([[0.001, 5.05], [0.06, 4.85], [0.13, 4.5], [0.185, 4.1], [0.21, 3.7], [0.21, -1.3], [0.19, -1.55], [0.14, -1.55], [0.001, -1.45]], white, 0, 0, 0, 22); b.lathe([[0.001, 5.07], [0.062, 4.86], [0.134, 4.5], [0.165, 4.27]], M.dark, 0, 0, 0, 18); b.lathe([[0.215, 3.55], [0.215, 3.38]], M.team[k], 0, 0, 0, 22); b.lathe([[0.214, -0.2], [0.214, -0.32]], M.dark, 0, 0, 0, 22);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4, X = Math.cos(a) * 0.245, Y = Math.sin(a) * 0.245; b.lathe([[0.03, 1.35], [0.075, 1.0], [0.08, 0.6], [0.08, -1.25], [0.05, -1.4]], white, X, Y, 0, 12); b.lathe([[0.001, 1.75], [0.035, 1.42], [0.055, 1.2]], M.dark, X, Y, 0, 10); fin(b, white, 0.2, -0.55, i * Math.PI / 2, [0.95, 0.4, 0.42, 0.45]); fin(b, white, 0.19, 0.98, i * Math.PI / 2, [0.52, 0.3, 0.32, 0.2]); }
  }); round(m, x, 0.52, -0.3); elev.add(m); return m; });
  elev.rotation.x = 0.55; turret.add(elev); g.add(turret); const l = lamp(0x40ff70, 0.9, 1.95, -3.3); g.add(l); return { group: g, parts: { turret, elev, tubes: slots(rounds), lamp: l }, kind: 'AIR_DEFENSE' };
}

// كابينة شاحنة أمريكية: وجه مسطّح وزجاجتين، والمحرك وراها
export function hemtt(b, M, P, f, w = 2.9) {
  b.add(slab([[f + 0.12, 1.2], [f, 1.75], [f + 0.02, 2.35], [f + 0.26, 3.32], [f + 0.4, 3.42], [f + 1.95, 3.42], [f + 2.0, 3.3], [f + 2.0, 1.2]], w), P); b.box(w - 0.1, 0.1, 1.7, P, 0, 3.47, f + 1.15);
  for (const s of [-1, 1]) { b.box(w * 0.43, 0.8, 0.07, M.glass, s * w * 0.232, 2.86, f + 0.08, { rx: 0.245, r: 0.03 }); b.box(0.07, 0.72, 1.0, M.glass, s * (w / 2 + 0.05), 2.82, f + 1.15, { r: 0.02 }); b.box(0.05, 1.95, 0.04, M.dark, s * (w / 2 + 0.06), 2.25, f + 0.5, { r: 0 }); b.box(0.05, 1.95, 0.04, M.dark, s * (w / 2 + 0.06), 2.25, f + 1.8, { r: 0 }); b.box(0.05, 0.06, 0.24, M.steel, s * (w / 2 + 0.1), 2.15, f + 1.6); b.box(0.13, 0.7, 0.32, M.dark, s * (w / 2 + 0.38), 2.85, f + 0.18); b.box(0.36, 0.05, 0.05, M.steel, s * (w / 2 + 0.2), 3.2, f + 0.2); b.cyl(0.15, 0.15, 0.08, M.lens, s * (w / 2 - 0.42), 1.42, f - 0.17, { axis: 'z' }); b.box(0.5, 0.4, 0.06, M.dark, s * (w / 2 - 0.42), 1.42, f - 0.12, { r: 0.03 }); b.box(0.5, 0.1, 0.5, M.steel, s * (w / 2 - 0.1), 0.95, f + 1.2); b.box(0.18, 0.28, 0.24, M.red, s * 0.6, 0.95, f - 0.42); b.cyl(0.02, 0.03, 2.2, M.dark, s * (w / 2 - 0.2), 4.5, f + 1.7, { seg: 5 }); }
  b.box(w + 0.2, 0.42, 0.34, M.paintDark, 0, 1.02, f - 0.2); for (let i = 0; i < 9; i++) b.box(0.05, 0.42, 0.05, M.dark, -0.72 + i * 0.18, 1.9, f - 0.03, { r: 0 }); b.box(1.6, 0.05, 0.05, M.dark, 0, 2.12, f - 0.03, { r: 0 }); for (let i = -2; i <= 2; i++) b.box(0.16, 0.08, 0.1, M.lens, i * 0.4, 3.5, f + 0.32, { r: 0 }); b.cyl(0.42, 0.42, 0.1, P, 0.6, 3.52, f + 1.25);
  // المحرك والعادم وخزان الهوا
  b.box(w - 0.3, 1.35, 1.15, P, 0, 2.05, f + 2.75); for (const s of [-1, 1]) for (let i = 0; i < 6; i++) b.box(0.05, 0.07, 0.9, M.dark, s * (w / 2 - 0.13), 1.65 + i * 0.16, f + 2.75, { r: 0 }); b.cyl(0.3, 0.3, 1.1, M.paintDark, w / 2 - 0.35, 2.75, f + 2.75, { axis: 'z', seg: 20 }); b.cyl(0.1, 0.1, 2.0, M.steel, -(w / 2 - 0.25), 3.0, f + 2.4, { seg: 12 }); b.cyl(0.17, 0.17, 1.0, M.paintDark, -(w / 2 - 0.25), 2.8, f + 2.4, { seg: 14 });
}
// ---------- باتريوت: رأس شاحنة ومقطورة وعليها أربع حاويات مربعة مايلة ----------
function patriot(k) {
  const M = materials(), P = M.paint[k], g = piece('pat-' + k, (b) => {
    const f = -7.3; hemtt(b, M, P, f, 2.8); b.box(0.95, 0.4, 5.6, M.dark, 0, 1.02, f + 2.9); for (const z of [f + 1.25, f + 2.65, f + 4.25, f + 5.55]) for (const s of [-1, 1]) { wheel(b, M, s * 1.35, z, 0.68, 0.52); b.box(0.66, 0.06, 1.3, P, s * 1.35, 1.46, z); } b.cyl(0.6, 0.6, 0.14, M.steel, 0, 1.42, f + 4.9, { seg: 20 });
    // المقطورة: رقبة ثم سطح، ومولّد الكهرب قدام، والسارية جنبه
    b.add(slab([[f + 4.0, 1.55], [f + 4.0, 1.95], [f + 6.3, 1.95], [f + 6.7, 1.62], [6.4, 1.62], [6.4, 1.2], [f + 6.4, 1.2], [f + 6.0, 1.55]], 2.5), P); b.box(2.3, 1.3, 1.5, P, 0, 2.62, f + 4.85); for (const s of [-1, 1]) { for (let i = 0; i < 5; i++) b.box(0.04, 0.08, 1.1, M.dark, s * 1.17, 2.3 + i * 0.17, f + 4.85, { r: 0 }); b.box(0.5, 0.55, 1.9, M.paintDark, s * 1.25, 1.55, 0.6); b.box(0.16, 0.1, 6.0, M.paintDark, s * 1.28, 1.68, 3.0); b.box(0.34, 0.14, 0.05, M.red, s * 1.0, 1.4, 6.46, { r: 0 }); }
    b.cyl(0.055, 0.075, 3.6, M.steel, -0.95, 4.9, f + 5.4, { seg: 8 }); b.cyl(0.035, 0.05, 2.6, M.steel, -0.95, 7.6, f + 5.4, { seg: 6 }); b.box(0.32, 0.5, 0.2, M.paintDark, -0.95, 8.7, f + 5.4); for (const z of [4.3, 5.6]) for (const s of [-1, 1]) wheel(b, M, s * 1.3, z, 0.6, 0.55); outrigger(b, M, [-0.4, 3.4], 1.55); b.cyl(1.25, 1.32, 0.24, M.paintDark, 0, 1.74, 1.7, { seg: 32 });
  });
  const turret = new THREE.Group(), elev = new THREE.Group(); turret.position.set(0, 1.85, 1.7);
  turret.add(piece('pat-tur-' + k, (b) => { b.cyl(1.15, 1.22, 0.24, P, 0, 0.12, 0, { seg: 28 }); b.box(2.3, 0.26, 3.0, P, 0, 0.32, 0.5); for (const s of [-1, 1]) { b.add(slab([[1.0, 0.4], [2.1, 0.4], [1.85, 1.05], [1.5, 1.05]], 0.22, s * 0.95), P); b.cyl(0.15, 0.15, 0.4, M.steel, s * 0.95, 0.9, 1.68, { axis: 'x', seg: 14 }); b.cyl(0.13, 0.13, 1.3, M.paintDark, s * 0.62, 0.72, 0.1, { rx: 0.95, seg: 12 }); b.cyl(0.075, 0.075, 1.3, M.steel, s * 0.62, 1.25, -0.6, { rx: 0.95, seg: 10 }); } b.box(1.1, 0.7, 0.8, M.paintDark, 0, 0.75, 1.1); }));
  elev.position.set(0, 0.9, 1.68); const S = 1.1;
  elev.add(piece('pat-box-' + k, (b) => {
    b.box(2.2, 0.24, 6.0, M.paintDark, 0, -0.02, -2.5); for (const c of [-1, 1]) for (const r of [0, 1]) { const X = c * (S / 2 + 0.025), Y = 0.68 + r * (S + 0.05); b.box(S - 0.08, S - 0.08, 6.1, P, X, Y, -2.55, { r: 0.05 }); // أضلاع الحاوية
      for (let i = 0; i < 9; i++) b.box(S, S, 0.075, P, X, Y, 0.35 - i * 0.72, { r: 0 }); b.box(S + 0.02, S + 0.02, 0.2, P, X, Y, -5.55, { r: 0.02 }); b.box(S + 0.02, S + 0.02, 0.16, P, X, Y, 0.48, { r: 0.02 }); b.box(S * 0.7, S * 0.7, 0.08, M.paintDark, X, Y, 0.6, { r: 0.02 }); for (const z of [-0.9, -4.0]) b.box(0.05, 0.22, 0.4, M.dark, X + c * (S / 2 + 0.01), Y, z, { r: 0 }); b.box(0.02, 0.24, 1.0, M.team[k], X + c * (S / 2 - 0.028), Y + 0.12, -2.45, { r: 0 }); }
    for (const z of [0.1, -4.6]) for (const s of [-1, 1]) b.box(0.08, 2.3, 0.16, M.paintDark, s * (S + 0.08), 1.15, z, { r: 0 });
  }));
  const { on, off } = caps(), geo = get('patCap', () => new THREE.BoxGeometry(0.94, 0.94, 0.07)), lids = [[-1, 1], [1, 1], [-1, 0], [1, 0]].map(([c, r]) => { const t = new THREE.Mesh(geo, on); t.position.set(c * (S / 2 + 0.025), 0.68 + r * (S + 0.05), -5.67); t.userData = { on, off }; elev.add(t); return t; });
  elev.rotation.x = 0.62; turret.add(elev); g.add(turret); const l = lamp(0x40ff70, 1.1, 3.65, -5.6); g.add(l); return { group: g, parts: { turret, elev, tubes: slots(lids), lamp: l }, kind: 'AIR_DEFENSE' };
}

// ---------- إس-400: شاحنة روسية بكابينتين منفصلتين، وأربع أنابيب واقفة ورا ----------
function s400(k) {
  const M = materials(), P = M.paint[k], g = piece('s400-' + k, (b) => {
    const f = -7.2, r = 4.5; b.box(1.3, 0.55, r - f - 0.4, M.dark, 0, 1.18, (f + r) / 2 + 0.2);
    // كابينة يمين وكابينة يسار والرديتر بينهم
    for (const s of [-1, 1]) { b.add(slab([[f + 0.15, 1.15], [f, 1.6], [f + 0.25, 2.1], [f + 0.85, 3.0], [f + 1.05, 3.08], [f + 2.7, 3.08], [f + 2.8, 2.95], [f + 2.8, 1.15]], 1.2, s * 1.28), P); for (const q of [-0.29, 0.29]) b.box(0.52, 0.86, 0.06, M.glass, s * 1.28 + q, 2.55, f + 0.5, { rx: 0.588, r: 0.03 }); b.box(0.06, 0.62, 0.74, M.glass, s * 1.93, 2.55, f + 1.35, { r: 0.02 }); b.box(0.06, 0.62, 0.6, M.glass, s * 1.93, 2.55, f + 2.2, { r: 0.02 }); b.box(0.04, 1.6, 0.04, M.dark, s * 1.94, 2.1, f + 1.8, { r: 0 }); b.cyl(0.17, 0.17, 0.1, M.lens, s * 1.35, 1.52, f - 0.04, { axis: 'z' }); b.cyl(0.21, 0.21, 0.08, M.dark, s * 1.35, 1.52, f - 0.01, { axis: 'z' }); b.box(0.12, 0.6, 0.3, M.dark, s * 2.18, 2.7, f + 0.5); b.box(0.4, 0.05, 0.05, M.steel, s * 2.02, 3.0, f + 0.55); b.cyl(0.3, 0.3, 0.08, P, s * 1.28, 3.16, f + 1.9); b.cyl(0.02, 0.035, 2.8, M.dark, s * 1.7, 4.5, f + 2.5, { seg: 5 }); }
    b.box(1.3, 1.15, 2.6, P, 0, 1.75, f + 1.45); for (let i = 0; i < 8; i++) b.box(1.05, 0.06, 0.06, M.dark, 0, 1.35 + i * 0.11, f + 0.12, { r: 0 }); b.box(1.1, 0.05, 1.7, M.dark, 0, 2.36, f + 1.6, { r: 0 }); b.box(3.7, 0.4, 0.3, M.paintDark, 0, 1.0, f - 0.05); for (const s of [-1, 1]) b.cyl(0.22, 0.22, 1.5, M.steel, s * 0.45, 2.55, f + 3.15, { axis: 'z', seg: 16 });
    for (const z of [-5.55, -3.35, 0.6, 2.8]) for (const s of [-1, 1]) { wheel(b, M, s * 1.62, z, 0.92, 0.72); b.box(0.92, 0.08, 1.8, P, s * 1.65, 1.98, z); for (const e of [-1, 1]) b.box(0.92, 0.08, 0.5, P, s * 1.65, 1.84, z + e * 1.08, { rx: e * 0.7 }); } for (const s of [-1, 1]) { b.cyl(0.42, 0.42, 1.5, P, s * 1.6, 1.25, -1.4, { axis: 'z', seg: 22 }); for (const z of [-1.9, -0.9]) b.cyl(0.45, 0.45, 0.08, M.dark, s * 1.6, 1.25, z, { axis: 'z', seg: 22 }); }
    // غرفة التحكم بالإطلاق ورا الكابينة
    b.box(3.2, 2.0, 2.6, P, 0, 3.02, -2.5, { r: 0.06 }); for (const s of [-1, 1]) { b.box(0.05, 1.5, 0.85, M.paintDark, s * 1.62, 3.0, -2.2, { r: 0 }); b.box(0.05, 0.4, 0.5, M.dark, s * 1.62, 3.4, -3.3, { r: 0 }); for (const z of [-3.6, -1.35]) b.box(0.06, 2.0, 0.08, M.paintDark, s * 1.61, 3.02, z, { r: 0 }); } b.box(1.1, 0.35, 0.9, M.paintDark, 0.7, 4.18, -2.8); b.cyl(0.06, 0.09, 4.6, M.steel, -1.2, 6.2, -1.6, { seg: 8 }); b.box(0.5, 0.7, 0.24, M.paintDark, -1.2, 8.7, -1.6);
    b.box(2.6, 0.24, 4.6, P, 0, 1.62, 1.6); for (const s of [-1, 1]) { b.box(0.2, 0.5, 4.2, P, s * 0.62, 1.95, 1.7); } outrigger(b, M, [-0.5, 4.3], 1.6);
  });
  // الأنابيب ترقد فوق الشاحنة وقت المشي، وتوقف على الأرض إذا وصلت
  const stand = new THREE.Group(), pack = piece('s400-tubes-' + k, (b) => {
    // الأنابيب الأربع واقفة على الأرض ورا
    const Z = 5.35, R = 0.53, D = 0.57; for (const a of [-1, 1]) for (const c of [-1, 1]) { const X = a * D, z = Z + c * D; b.cyl(R, R, 8.0, P, X, 4.35, z, { seg: 28 }); for (const y of [0.55, 1.1, 2.7, 4.3, 5.9, 7.5, 8.2]) b.cyl(R + 0.045, R + 0.045, 0.13, P, X, y, z, { seg: 28 }); b.cyl(R + 0.02, R + 0.02, 0.1, M.team[k], X, 6.7, z, { seg: 28 }); b.cyl(R * 0.7, R * 0.7, 0.25, M.dark, X, 0.28, z, { seg: 20 }); } b.box(2.5, 0.16, 2.5, M.paintDark, 0, 0.1, Z); for (const y of [2.1, 5.2]) { b.box(2.45, 0.26, 0.2, M.paintDark, 0, y, Z - 1.15); for (const s of [-1, 1]) b.box(0.16, 0.26, 2.3, M.paintDark, s * 1.16, y, Z); } b.box(0.3, 6.0, 0.22, M.paintDark, 0, 3.7, Z - 1.18);
  }), rods = piece('s400-rods-' + k, (b) => { for (const s of [-1, 1]) { b.cyl(0.16, 0.16, 2.5, M.paintDark, s * 0.62, 1.2, 0, { seg: 12 }); b.cyl(0.1, 0.1, 2.3, M.steel, s * 0.62, 3.2, 0, { seg: 10 }); } });
  stand.position.set(0, 2.6, 4.9); pack.position.set(0, -2.6, -4.9); stand.add(pack); rods.position.set(0, 1.9, 1.6); g.add(stand, rods);
  const deploy = (v) => { stand.rotation.x = -Math.PI / 2 * (1 - v); rods.rotation.x = 0.62 + 0.75 * (1 - v); rods.scale.y = 0.55 + 0.45 * v; }; deploy(1);
  const { on, off } = caps(), geo = get('s400Cap', () => new THREE.SphereGeometry(0.53, 26, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.42, 1)), lids = [[-1, -1], [1, 1], [1, -1], [-1, 1]].map(([a, c]) => { const t = new THREE.Mesh(geo, on); t.position.set(a * 0.57, 8.34 - 2.6, 5.35 + c * 0.57 - 4.9); t.userData = { on, off }; stand.add(t); return t; });
  const l = lamp(0x40ff70, 0.9, 3.4, -5.3); g.add(l); return { group: g, parts: { turret: none(), elev: none(), tubes: slots(lids), lamp: l, deploy }, kind: 'AIR_DEFENSE' };
}

// ---------- ثاد: شاحنة بخمس محاور وثمان أنابيب طويلة ----------
function thaad(k) {
  const M = materials(), P = M.paint[k], g = piece('thaad-' + k, (b) => {
    const f = -7.1; hemtt(b, M, P, f, 3.0); b.box(1.1, 0.48, 12.6, M.dark, 0, 1.1, -0.5); for (const z of [-5.75, -4.1, 0.9, 2.55, 4.2]) for (const s of [-1, 1]) { wheel(b, M, s * 1.48, z, 0.76, 0.6); b.box(0.74, 0.07, 1.45, P, s * 1.5, 1.64, z); } b.box(2.9, 0.2, 8.6, P, 0, 1.62, 1.6);
    for (const s of [-1, 1]) { b.box(0.62, 0.8, 1.9, P, s * 1.35, 1.15, -1.4, { r: 0.07 }); b.box(0.05, 0.55, 0.7, M.dark, s * 1.68, 1.15, -1.8, { r: 0 }); b.box(0.24, 0.34, 7.6, P, s * 1.15, 1.9, 2.0); b.cyl(0.18, 0.18, 2.3, M.paintDark, s * 0.75, 2.4, 1.4, { rx: 1.0, seg: 14 }); b.add(slab([[4.6, 1.7], [6.0, 1.7], [5.75, 2.75], [5.15, 2.75]], 0.24, s * 1.25), P); b.box(0.34, 0.14, 0.05, M.red, s * 1.1, 1.3, 5.95, { r: 0 }); } b.box(2.7, 1.5, 1.35, P, 0, 2.45, -2.45, { r: 0.05 }); b.box(0.9, 1.0, 0.05, M.paintDark, 0.6, 2.5, -1.76, { r: 0 }); for (let i = 0; i < 5; i++) b.box(0.9, 0.07, 0.05, M.dark, -0.6, 2.2 + i * 0.15, -1.76, { r: 0 }); outrigger(b, M, [-0.35, 5.6], 1.7); b.cyl(0.055, 0.08, 3.4, M.steel, 1.05, 4.8, -2.7, { seg: 8 }); b.box(0.36, 0.5, 0.2, M.paintDark, 1.05, 6.6, -2.7);
  });
  const elev = new THREE.Group(), tilt = new THREE.Group(), R = 0.345; elev.position.set(0, 2.5, 5.45); tilt.rotation.x = 0.42;
  const at = (i) => [(i % 4 - 1.5) * 0.78, 0.62 + (i / 4 | 0) * 0.8];
  tilt.add(piece('thaad-box-' + k, (b) => {
    b.box(3.2, 0.24, 7.6, P, 0, 0.02, -3.4); for (let i = 0; i < 8; i++) { const [x, y] = at(i); b.cyl(R, R, 7.9, P, x, y, -3.55, { axis: 'z', seg: 24 }); for (let q = 0; q < 6; q++) b.cyl(R + 0.025, R + 0.025, 0.07, M.paintDark, x, y, -0.2 - q * 1.35, { axis: 'z', seg: 24 }); b.cyl(R * 0.8, R * 0.8, 0.1, M.dark, x, y, 0.42, { axis: 'z', seg: 18 }); }
    for (const z of [0.3, -2.4, -4.9, -7.35]) { for (const y of [0.18, 1.88]) b.box(3.3, 0.12, 0.22, P, 0, y, z, { r: 0 }); b.box(3.3, 0.05, 0.16, M.paintDark, 0, 1.02, z, { r: 0 }); for (const s of [-1, 1]) b.box(0.12, 1.8, 0.22, P, s * 1.62, 1.03, z, { r: 0 }); } for (const s of [-1, 1]) { b.box(0.08, 0.14, 7.6, P, s * 1.63, 1.9, -3.5, { r: 0 }); b.box(0.04, 0.5, 1.5, M.team[k], s * 1.64, 1.02, -3.65, { r: 0 }); b.box(0.06, 0.5, 2.3, P, s * 1.62, 1.02, -3.65, { r: 0 }); }
  }));
  const { on, off } = caps(), geo = get('thaadCap', () => new THREE.CylinderGeometry(0.335, 0.335, 0.08, 24).rotateX(Math.PI / 2)), lids = Array.from({ length: 8 }, (_, i) => { const t = new THREE.Mesh(geo, on), [x, y] = at(7 - i); t.position.set(x, y, -7.52); t.userData = { on, off }; tilt.add(t); return t; });
  elev.add(tilt); elev.rotation.x = 0.55; g.add(elev); const l = lamp(0x40ff70, 1.0, 3.7, -5.4); g.add(l); return { group: g, parts: { turret: none(), elev, tubes: lids, lamp: l }, kind: 'AIR_DEFENSE' };
}
export const SAMS = { 2: s400, 4: sam6, 5: patriot, 6: thaad };
