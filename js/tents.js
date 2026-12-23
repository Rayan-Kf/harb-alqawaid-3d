// مقر القائد: الخيام الثلاث تتطور مع بعض من خيمة عسكرية إلى قصر. شكل بس، والثلاث متطابقة عشان ما ينكشف وين القائد.
// الباب على -z باتجاه العدو، والمساحة ما تطلع عن 14 في 14.
import * as THREE from 'three';
import { Builder } from './models.js';
import { materials, clothMat } from './textures.js';
import { gold, white, stone, trim, steel, night, onyx, std, get, lathe, plate, arch, rect, frame, banner } from './base.js';

const HALF = Math.PI / 2;
// على وجه المبنى: a زاوية الوجه (0 قدّام)، وx على طوله، وd بعده عن الوسط
const face = (b, a, d, g, m, x, y, o = {}) => b.add(g.clone(), m, { x: -x * Math.cos(a) - Math.sin(a) * d, y, z: x * Math.sin(a) - Math.cos(a) * d, ry: Math.PI + a, uv: 0.12, ...o });
const windows = (b, L, a, d, xs, y, w, h, back) => { for (const x of xs) { face(b, a, d, plate(arch(new THREE.Shape(), w, h), 0.1), back, x, y); face(b, a, d + 0.04, plate(frame(w, h, 0.09), 0.16), gold(), x, y); } };

export const HOUSES = {
  // سرادق ملكي بحواف ذهبية
  tent1(b, M, L) {
    const G = gold(), C = get('cream', () => std({ color: 0xeee3cc, roughness: 0.9, side: THREE.DoubleSide })), T = L.drape, n = 16, R = 4.7, roof = [[R + 0.45, 2.65], [R * 0.72, 3.35], [R * 0.44, 4.3], [R * 0.2, 5.7], [0.1, 7.2]], P = (l) => l.map(([r, y]) => new THREE.Vector2(r, y));
    b.cyl(R + 1.0, R + 1.1, 0.3, M.crate, 0, 0.15, 0, { seg: 32 }); b.add(lathe([[R + 0.96, 0], [R + 1.05, 0.06], [R + 0.96, 0.12]], 32), G, { y: 0.24 });
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.2832 + Math.PI / n, s = 6.2832 / n, m = C; b.add(new THREE.LatheGeometry(P(roof), 3, a, s), C, { uv: 0.2 }); if (i % 2) for (let k = 0; k < 4; k++) { const [r1, y1] = roof[k], [r2, y2] = roof[k + 1], l = Math.hypot(r2 - r1, y2 - y1); b.add(new THREE.BoxGeometry(0.1, 0.07, l).rotateX(Math.atan2(y2 - y1, r1 - r2)).translate(0, (y1 + y2) / 2 + 0.03, (r1 + r2) / 2).rotateY(a), G); }
      b.add(new THREE.LatheGeometry(P([[R + 0.47, 2.05], [R + 0.47, 2.68]]), 3, a, s), T, { uv: 0.2 });
      const mid = a + s / 2, x = Math.sin(mid) * (R + 0.47), z = Math.cos(mid) * (R + 0.47); b.add(new THREE.CircleGeometry(0.9, 12, Math.PI, Math.PI).scale(1, 0.42, 1), T, { x, y: 2.06, z, ry: mid }); b.add(new THREE.SphereGeometry(0.09, 8, 6), G, { x, y: 1.64, z });
      if (Math.cos(mid) > -0.86) b.add(new THREE.LatheGeometry(P([[R, 0.3], [R, 2.75]]), 3, a, s), m, { uv: 0.2 });
      b.cyl(0.07, 0.07, 2.4, G, Math.sin(a) * (R + 0.12), 1.45, Math.cos(a) * (R + 0.12), { seg: 8 });
    }
    b.add(lathe([[R + 0.42, 2.58], [R + 0.56, 2.67], [R + 0.42, 2.76]], 32), G); b.add(lathe([[0.01, 7.0], [0.16, 7.05], [0.36, 7.5], [0.14, 7.95], [0.05, 8.7], [0.01, 8.9]], 14), G);
    b.box(2.0, 0.06, 4.6, L.drape, 0, 0.34, -4.6, { r: 0 }); for (const s of [-1, 1]) { b.box(0.1, 0.07, 4.6, G, s * 1.0, 0.345, -4.6, { r: 0 }); b.add(lathe([[0.42, 0], [0.12, 1.3], [0.3, 2.3]], 10), C, { x: s * 1.55, y: 0.32, z: -R + 0.1 }); b.cyl(0.09, 0.14, 3.2, G, s * 1.9, 1.75, -6.1, { seg: 10 }); b.add(new THREE.SphereGeometry(0.28, 12, 10), L.lamp, { x: s * 1.9, y: 3.5, z: -6.1 }); }
    b.box(3.0, 2.0, 0.1, L.lamp, 0, 1.4, -2.6, { r: 0 }); b.box(1.5, 0.9, 0.8, M.crate, 0, 0.8, -3.1); b.box(1.5, 0.08, 0.9, G, 0, 1.28, -3.1, { r: 0 });
  },
  // مقر قيادة مصفّح
  tent2(b, M, L) {
    const S = steel(), P = night(), G = gold(); b.box(11, 0.5, 9.4, M.concrete, 0, 0.25, 0.2, { uv: 0.1 }); b.box(9.4, 3.3, 7.6, P, 0, 2.1, 0.4); b.box(9.9, 0.3, 8.1, S, 0, 3.8, 0.4); b.box(9.96, 0.1, 8.16, L.neon, 0, 3.58, 0.4, { r: 0 }); b.box(10.0, 0.08, 8.2, G, 0, 3.99, 0.4, { r: 0 });
    for (const s of [-1, 1]) { b.box(0.5, 3.4, 7.0, S, s * 4.95, 1.9, 0.4, { rz: s * 0.2, uv: 0.16 }); for (const z of [-2.2, 0.4, 3.0]) b.box(0.16, 2.9, 0.16, L.neon, s * 5.2, 1.95, z, { r: 0, rz: s * 0.2 }); b.box(2.7, 2.6, 0.4, S, s * 3.1, 1.95, -3.6, { rx: 0.18, uv: 0.16 }); b.box(1.9, 0.42, 0.1, L.lamp, s * 3.1, 2.75, -3.72, { r: 0, rx: 0.18 }); b.box(0.5, 3.6, 1.7, P, s * 1.55, 2.2, -4.0); b.box(0.1, 3.0, 0.06, L.neon, s * 1.55, 2.1, -4.88, { r: 0 }); }
    b.box(3.9, 0.5, 2.0, P, 0, 4.1, -4.0); b.box(3.96, 0.08, 2.06, G, 0, 4.38, -4.0, { r: 0 }); b.box(2.5, 2.9, 0.14, S, 0, 1.95, -3.75, { r: 0 }); b.box(0.06, 2.9, 0.18, L.neon, 0, 1.95, -3.77, { r: 0 }); for (let i = 0; i < 3; i++) b.box(3.4, 0.17, 0.5, M.concrete, 0, 0.42 - i * 0.16, -5.0 - i * 0.45, { r: 0 });
    b.box(5.6, 1.9, 4.6, P, 0, 4.9, 0.9); for (const [w, z] of [[5.0, -1.43], [5.0, 3.23]]) b.box(w, 0.9, 0.06, M.glass, 0, 5.1, z, { r: 0 }); for (const s of [-1, 1]) b.box(0.06, 0.9, 4.0, M.glass, s * 2.83, 5.1, 0.9, { r: 0 }); b.box(6.1, 0.24, 5.1, S, 0, 5.95, 0.9); b.box(6.16, 0.09, 5.16, L.neon, 0, 5.78, 0.9, { r: 0 });
    b.cyl(0.6, 0.8, 0.5, P, 1.3, 6.3, 1.4, { seg: 16 }); b.add(new THREE.SphereGeometry(1.15, 22, 14), M.white, { x: 1.3, y: 7.1, z: 1.4 }); b.add(lathe([[1.14, -0.08], [1.22, 0], [1.14, 0.08]], 24), G, { x: 1.3, y: 7.0, z: 1.4 }); b.cyl(0.05, 0.1, 4.2, M.steel, -1.8, 8.1, 1.8, { seg: 8 }); for (const y of [7.6, 8.7]) b.box(1.1, 0.06, 0.06, M.steel, -1.8, y, 1.8, { r: 0 }); b.add(new THREE.SphereGeometry(0.16, 8, 6), L.neon, { x: -1.8, y: 10.2, z: 1.8 });
  },
  // قلعة القائد
  tent3(b, M, L) {
    const K = stone(), T = trim(), G = gold(), U = { uv: 0.2 }; b.box(11, 0.8, 9.6, K, 0, 0.4, 0.4, U); b.box(9, 5.2, 7.4, K, 0, 3.2, 0.6, { ...U, r: 0 }); b.box(9.5, 0.3, 7.9, T, 0, 5.85, 0.6, U); b.box(9.56, 0.12, 7.96, G, 0, 5.66, 0.6, { r: 0 });
    for (const [n, a, d] of [[6, 0, 3.55], [6, Math.PI, 4.75], [5, HALF, 4.55], [5, -HALF, 4.55]]) for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 1.45, z = Math.abs(a) === HALF ? 0.6 : 0; b.box(0.8, 0.8, 0.42, K, -x * Math.cos(a) - Math.sin(a) * d, 6.35, x * Math.sin(a) - Math.cos(a) * d + z, { r: 0, ry: a, ...U }); }
    for (const [x, z] of [[-4.6, -3.0], [4.6, -3.0], [-4.6, 4.2], [4.6, 4.2]]) turret(b, L, x, z, 1.35, 7.0, K, T);
    b.box(4.4, 3.2, 3.8, K, 0, 7.4, 1.0, { ...U, r: 0 }); b.box(4.8, 0.24, 4.2, T, 0, 9.0, 1.0, U); b.add(new THREE.ConeGeometry(3.3, 3.2, 4).rotateY(Math.PI / 4), L.roof, { y: 10.7, z: 1.0 }); b.add(finial(), G, { y: 12.2, z: 1.0 });
    windows(b, L, 0, 0.95, [-1.1, 1.1], 6.6, 0.9, 1.6, L.lamp); windows(b, L, 0, 3.2, [-2.6, 2.6], 2.5, 0.95, 1.9, L.lamp); for (const a of [HALF, -HALF]) for (const z of [-0.9, 2.1]) { const s = a > 0 ? -1 : 1; b.add(plate(arch(new THREE.Shape(), 0.95, 1.9), 0.1), L.lamp, { x: s * 4.52, y: 2.5, z, ry: HALF }); b.add(plate(frame(0.95, 1.9, 0.09), 0.16), G, { x: s * 4.55, y: 2.5, z, ry: HALF }); }
    face(b, 0, 3.3, plate(arch(new THREE.Shape(), 2.2, 3.4), 0.2), M.dark, 0, 0.8); face(b, 0, 3.4, plate(frame(2.2, 3.4, 0.26), 0.4), G, 0, 0.8); for (const x of [-0.7, -0.25, 0.25, 0.7]) b.box(0.08, 2.6, 0.08, G, x, 2.0, -3.42, { r: 0 });
    for (let i = 0; i < 4; i++) b.box(3.4 + i * 0.3, 0.2, 0.55, T, 0, 0.7 - i * 0.19, -4.6 - i * 0.5, { r: 0, ...U }); for (const s of [-1, 1]) banner((g, m, x, y, z, o) => b.add(g, m, { x, y, z, ...o }), L, s * 1.65, 5.3, -3.25, 0.7, 1.7);
  },
  // القصر
  tent4(b, M, L) {
    const W = white(), G = gold(), D = onyx(), U = { uv: 0.09 }; b.box(13.2, 0.5, 11.4, D, 0, 0.25, 0.5, U); b.box(12.6, 0.4, 10.8, W, 0, 0.68, 0.5, U); b.box(12.7, 0.09, 10.9, G, 0, 0.9, 0.5, { r: 0 });
    b.box(9.6, 4.4, 7.4, W, 0, 3.1, 1.3, { ...U, r: 0 }); b.box(10.2, 0.36, 8.0, W, 0, 5.45, 1.3, U); for (const y of [5.22, 5.68]) b.box(10.28, 0.1, 8.08, G, 0, y, 1.3, { r: 0 });
    // الرواق: أعمدة وأقواس
    const col = lathe([[0.01, 0], [0.4, 0], [0.4, 0.22], [0.25, 0.4], [0.21, 2.7], [0.27, 2.8], [0.42, 3.1], [0.42, 3.25], [0.01, 3.25]], 18); for (const x of [-4.4, -2.65, -0.98, 0.98, 2.65, 4.4]) { b.add(col.clone(), W, { x, y: 0.9, z: -4.2, ...U }); for (const y of [1.3, 3.72]) b.add(lathe([[0.22, -0.06], [0.33, 0], [0.22, 0.06]], 16), G, { x, y, z: -4.2 }); }
    b.box(9.8, 1.0, 0.7, W, 0, 4.6, -4.2, { ...U, r: 0 }); b.box(10.0, 0.3, 2.6, W, 0, 5.2, -3.4, U); b.box(10.1, 0.1, 2.7, G, 0, 5.02, -3.4, { r: 0 }); for (const [x, w] of [[-3.52, 1.3], [-1.82, 1.2], [0, 1.5], [1.82, 1.2], [3.52, 1.3]]) face(b, 0, 4.5, plate(frame(w, 1.6, 0.1), 0.16), G, x, 2.75);
    windows(b, L, 0, 2.45, [-3.52, -1.82, 1.82, 3.52], 1.3, 0.9, 2.6, L.lamp); face(b, 0, 2.45, plate(arch(new THREE.Shape(), 1.5, 3.3), 0.14), D, 0, 0.9); face(b, 0, 2.5, plate(frame(1.5, 3.3, 0.14), 0.24), G, 0, 0.9); b.box(0.05, 2.9, 0.08, G, 0, 2.3, -2.56, { r: 0 });
    for (const s of [-1, 1]) for (const z of [-0.8, 1.3, 3.4]) { b.add(plate(arch(new THREE.Shape(), 1.1, 2.7), 0.1), L.lamp, { x: s * 4.82, y: 1.7, z, ry: HALF }); b.add(plate(frame(1.1, 2.7, 0.12), 0.18), G, { x: s * 4.85, y: 1.7, z, ry: HALF }); }
    for (const [x, z] of [[-3, 5.02], [0, 5.02], [3, 5.02]]) { b.add(plate(arch(new THREE.Shape(), 1.1, 2.7), 0.1), L.lamp, { x, y: 1.7, z }); b.add(plate(frame(1.1, 2.7, 0.12), 0.18), G, { x, y: 1.7, z: z + 0.03 }); }
    for (let i = 0; i < 4; i++) b.box(4.2 + i * 0.5, 0.2, 0.55, W, 0, 0.78 - i * 0.2, -5.4 - i * 0.48, { r: 0, ...U }); b.box(1.5, 0.05, 1.6, L.drape, 0, 0.94, -4.6, { r: 0 });
    // القبة الكبيرة على رقبة منوّرة
    const A = (p, m, y, x = 0, z = 1.3, seg = 40) => b.add(lathe(p, seg), m, { x, y, z, ...U }); A([[3.0, 0], [3.0, 0.5], [2.5, 0.6]], W, 5.7); A([[3.0, 0], [3.1, 0.07], [3.0, 0.14]], G, 6.1); b.cyl(2.05, 2.05, 1.5, L.lamp, 0, 7.0, 1.3, { seg: 28 }); for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.2832; b.cyl(0.17, 0.19, 1.5, W, Math.cos(a) * 2.35, 7.0, 1.3 + Math.sin(a) * 2.35, { seg: 10 }); }
    A([[2.7, 0], [2.7, 0.35], [2.3, 0.45]], W, 7.7); A([[2.7, 0], [2.8, 0.08], [2.7, 0.16]], G, 7.82); A([[2.2, 0], [2.52, 0.65], [2.5, 1.35], [2.05, 2.25], [1.2, 3.05], [0.42, 3.7], [0.08, 4.3]], G, 8.1, 0, 1.3, 48); b.add(finial(1.25), G, { y: 12.2, z: 1.3 });
    for (const [x, z] of [[-5.2, -3.6], [5.2, -3.6], [-5.2, 5.0], [5.2, 5.0]]) { const r = 0.85, h = 7.2; A([[r * 1.3, 0], [r * 1.3, 0.5], [r, 0.7]], D, 0.8, x, z, 24); A([[r, 0], [r * 0.9, h]], W, 1.0, x, z, 24); for (const y of [3.4, 5.9]) A([[r * 0.9, -0.09], [r * 1.12, 0], [r * 0.9, 0.09]], G, y, x, z, 24); A([[r * 0.9, 0], [r * 1.45, 0.4], [r * 1.45, 0.65], [0.01, 0.65]], W, h + 0.7, x, z, 24); A([[r * 1.45, 0], [r * 1.54, 0.06], [r * 1.45, 0.12]], G, h + 1.2, x, z, 24); b.cyl(r * 0.62, r * 0.62, 1.2, L.lamp, x, h + 1.95, z, { seg: 16 }); for (let i = 0; i < 6; i++) { const a = i * 1.0472; b.cyl(0.08, 0.09, 1.2, W, x + Math.cos(a) * r * 0.95, h + 1.95, z + Math.sin(a) * r * 0.95, { seg: 8 }); } A([[r * 1.25, 0], [r * 1.25, 0.18], [r * 0.95, 0.26]], W, h + 2.5, x, z, 24); A([[r * 0.95, 0], [r * 1.12, 0.35], [r * 0.95, 0.85], [r * 0.5, 1.35], [0.04, 1.95]], G, h + 2.72, x, z, 28); b.add(finial(0.7), G, { x, y: h + 4.5, z }); }
    for (const x of [-3.05, 3.05]) banner((g, m, X, y, z, o) => b.add(g, m, { x: X, y, z, ...o }), L, x > 0 ? 2.65 : -2.65, 4.95, -4.62, 0.5, 0.9); for (const s of [-1, 1]) { b.cyl(0.42, 0.3, 0.6, G, s * 3.0, 1.2, -5.0, { seg: 14 }); b.add(new THREE.IcosahedronGeometry(0.62, 1), get('bush', () => std({ color: 0x3f6b2c, roughness: 0.9 })), { x: s * 3.0, y: 1.9, z: -5.0 }); }
  },
};
const finial = (s = 1) => lathe([[0.01, 0], [0.1, 0.05], [0.26, 0.4], [0.1, 0.74], [0.17, 0.95], [0.04, 1.2], [0.01, 1.9]].map(([r, y]) => [r * s, y * s]), 12);
function turret(b, L, x, z, r, h, K, T) {
  const G = gold(), A = (p, m, y, seg = 22) => b.add(lathe(p, seg), m, { x, y, z, uv: 0.2 }); A([[r * 1.2, 0], [r, 0.9], [r, h], [r * 1.25, h + 0.6], [r * 1.25, h + 1.2], [0.01, h + 1.2]], K, 0.2); for (const y of [h * 0.5, h]) A([[r, -0.08], [r * 1.1, 0], [r, 0.08]], G, y);
  A([[r * 1.35, 0], [r * 0.85, 0.8], [r * 0.4, 2.0], [0.04, 3.3]], L.roof, h + 1.4); A([[r * 1.28, -0.08], [r * 1.42, 0], [r * 1.28, 0.08]], G, h + 1.4); b.add(finial(0.8), G, { x, y: h + 4.5, z });
  for (let i = 0; i < 4; i++) { const a = i * HALF + Math.PI / 4; b.box(0.24, 0.9, 0.1, L.lamp, x + Math.cos(a) * r * 1.0, h * 0.75, z + Math.sin(a) * r * 1.0, { r: 0, ry: -a + HALF }); }
}
const TOP = { tent0: 7.2, tent1: 10.2, tent2: 11.4, tent3: 15.4, tent4: 15.8 };
export const starHeight = (id) => TOP[id] || 7.2;
export function makeHouse(id, L) { if (!HOUSES[id]) return null; const b = new Builder(); HOUSES[id](b, materials(), L); return b.build(); }
// نفس المبنى بعد ما ينضرب: طايح نصه ومحترق
export function ruinHouse(house) { const g = house.clone(), M = materials(); g.scale.set(1, 0.34, 0.97); g.rotation.z = 0.06; g.traverse((m) => { if (m.isMesh) m.material = M.charred; }); return g; }
