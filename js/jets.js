// أنواع الطيارات الحربية. المقدمة على -z، ونفس مكان العجلات والقنبلة عند الكل.
import * as THREE from 'three';
import { Builder, flame, makeBomb } from './models.js';
import { materials, paint } from './textures.js';
const once = {}, get = (k, f) => (once[k] ||= f());
// جسم مشدود على مقاطع: [z, y الوسط, نص العرض, نص الارتفاع, حدة الزوايا]
export function loft(secs, seg = 26) {
  const P = [], id = [], n = secs.length; for (const [z, y, w, h, e = 2] of secs) for (let i = 0; i < seg; i++) { const a = (i / seg) * 6.28318, c = Math.cos(a), s = Math.sin(a); P.push(Math.sign(c) * Math.abs(c) ** (2 / e) * w, y + Math.sign(s) * Math.abs(s) ** (2 / e) * h, z); }
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < seg; i++) { const a = j * seg + i, b = j * seg + (i + 1) % seg, c = a + seg, d = b + seg; id.push(a, b, c, b, d, c); }
  for (const j of [0, n - 1]) { const c = P.length / 3; P.push(0, secs[j][1], secs[j][0]); for (let i = 0; i < seg; i++) { const a = j * seg + i, b = j * seg + (i + 1) % seg; j ? id.push(a, b, c) : id.push(b, a, c); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(id); let v = 0; for (let i = 0; i < id.length; i += 3) { const [a, b, c] = [id[i] * 3, id[i + 1] * 3, id[i + 2] * 3]; v += P[a] * (P[b + 1] * P[c + 2] - P[b + 2] * P[c + 1]) - P[a + 1] * (P[b] * P[c + 2] - P[b + 2] * P[c]) + P[a + 2] * (P[b] * P[c + 1] - P[b + 1] * P[c]); } if (v < 0) { for (let i = 0; i < id.length; i += 3) [id[i], id[i + 1]] = [id[i + 1], id[i]]; g.setIndex(id); } g.computeVertexNormals(); return g;
}
// جناح: نقاط [x, z]، سماكته تقل عند الطرف
function wing(pts, t = 0.14, dy = 0, tipT = 0.35) { const X = Math.max(...pts.map(([x]) => Math.abs(x))), sg = Math.sign(pts.find(([x]) => x)[0]) || 1, s = new THREE.Shape(); pts.forEach(([x, z], i) => (i ? s.lineTo(x, -z) : s.moveTo(x, -z))); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: true, bevelSize: 0.09, bevelThickness: 0.035, bevelSegments: 2 }).rotateX(-Math.PI / 2).translate(0, -t / 2, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = Math.abs(p.getX(i)) / X; p.setY(i, p.getY(i) * (1 - (1 - tipT) * k) + dy * k); } g.computeVertexNormals(); return g; }
// ذيل عمودي: نقاط [z, y] على وجهه
function tail(pts, t = 0.1) { const s = new THREE.Shape(); pts.forEach(([z, y], i) => (i ? s.lineTo(z, y) : s.moveTo(z, y))); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.03, bevelSegments: 1 }).translate(0, 0, -t / 2).rotateY(-Math.PI / 2); }
const glass = () => get('gl', () => new THREE.MeshStandardMaterial({ color: 0x24404c, roughness: 0.05, metalness: 0.6, envMapIntensity: 2.3 })), gold = () => get('gg', () => new THREE.MeshStandardMaterial({ color: 0x7a5a24, roughness: 0.06, metalness: 0.75, envMapIntensity: 2.1 }));
const GREY = () => get('g15', () => paint([0x7d868d, 0x69727a], 801, { rough: 0.5, metal: 0.35, dirt: 0.16 })), STEALTH = () => get('g35', () => paint([0x5b6167, 0x535a60], 802, { rough: 0.58, metal: 0.3, dirt: 0.08 })), EURO = () => get('gt', () => paint([0x8d969c, 0x858e94], 803, { rough: 0.52, metal: 0.3, dirt: 0.12 })), BLACK = () => get('gb', () => paint([0x2c3034, 0x272b2f], 804, { rough: 0.6, metal: 0.3, dirt: 0.06 })), hot = () => get('hot', () => paint([0x4b4640, 0x3c3833], 805, { rough: 0.4, metal: 0.85, dirt: 0.2, panels: false }));
const canopy = (b, z, y, w, h, l, m = glass()) => b.add(loft([[z - l, y - h * 0.42, 0.02, 0.02], [z - l * 0.72, y - h * 0.16, w * 0.66, h * 0.5], [z - l * 0.25, y + h * 0.05, w, h * 0.86], [z + l * 0.25, y + h * 0.02, w * 0.95, h * 0.84], [z + l * 0.72, y - h * 0.16, w * 0.62, h * 0.5], [z + l, y - h * 0.4, 0.02, 0.02]], 22), m);
const nozzle = (b, x, y, z, r, l = 1.1) => { const M = materials(); b.lathe([[r * 0.98, 0], [r * 1.04, -l * 0.3], [r * 0.82, -l], [r * 0.7, -l], [r * 0.62, -0.1], [0.001, -0.1]], hot(), x, y, z, 20); for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; b.box(0.05, 0.03, l * 0.7, M.dark, x + Math.cos(a) * r * 0.95, y + Math.sin(a) * r * 0.95, z + l * 0.6, { rz: a, r: 0 }); } };
const aam = (b, x, y, z, s = 1) => { const M = materials(); b.cyl(0.1 * s, 0.1 * s, 2.7 * s, M.white, x, y, z, { axis: 'z', seg: 10 }); b.lathe([[0.001, 0.4 * s], [0.06 * s, 0.22 * s], [0.1 * s, 0]], M.paintDark, x, y, z - 1.35 * s, 10); for (const q of [-0.4, 1.05]) for (const r of [0.785, -0.785]) b.box(0.62 * s, 0.025, 0.28 * s, M.white, x, y, z + q * s, { rz: r, r: 0 }); };
export const JETS = {
  // مقاتلة ثقيلة بمحركين وذيلين واقفين
  jet1: { p: GREY, eng: [[-0.68, 0, 6.6], [0.68, 0, 6.6]], draw(b, P, T, M) {
    b.add(loft([[-8.6, -0.05, 0.04, 0.04], [-8.0, -0.03, 0.24, 0.24], [-6.9, 0.02, 0.47, 0.5], [-5.4, 0.12, 0.62, 0.72], [-4.0, 0.2, 0.68, 0.82], [-2.4, 0.15, 0.8, 0.78, 2.4], [0, 0.05, 1.1, 0.62, 3], [3.5, 0, 1.2, 0.55, 3], [6.2, 0, 0.7, 0.35, 2.5]]), P, { uv: 0.2 }); b.lathe([[0.001, 8.72], [0.13, 8.4], [0.24, 8.02]], M.dark, 0, -0.03, 0, 16); canopy(b, -4.4, 0.92, 0.48, 0.62, 2.1);
    for (const s of [-1, 1]) { b.add(loft([[-3.4, 0.0, 0.42, 0.62, 8], [-1.6, -0.02, 0.46, 0.66, 7], [1, -0.05, 0.56, 0.62, 4], [4, -0.02, 0.58, 0.58, 2.4], [6.5, 0, 0.55, 0.55]].map(([z, y, w, h, e]) => [z, y, w, h, e])).translate(s * (0.92 + 0), 0, 0), P, { uv: 0.2 }); b.box(0.7, 1.05, 0.06, M.dark, s * 0.92, 0, -3.43, { r: 0, rx: -0.22 }); b.box(0.86, 0.08, 1.1, P, s * 0.92, 0.66, -3.2, { rx: -0.1 });
      b.add(wing([[s * 1.0, -1.5], [s * 5.9, 2.5], [s * 5.9, 3.5], [s * 1.0, 4.0]], 0.2, -0.1), P, { y: 0.36, uv: 0.2 }); b.add(wing([[s * 1.2, 5.2], [s * 3.6, 7.0], [s * 3.6, 8.1], [s * 2.6, 7.9], [s * 1.2, 7.6]], 0.12, 0), P, { y: 0.05, uv: 0.2 }); b.box(0.45, 0.3, 3.4, P, s * 1.42, 0.1, 5.6);
      b.add(tail([[3.9, 0], [6.2, 3.1], [7.2, 3.1], [7.1, 0]], 0.12), P, { x: s * 1.55, y: 0.2, uv: 0.2 }); b.cyl(0.08, 0.08, 0.9, M.dark, s * 1.55, 3.4, 6.7, { axis: 'z', seg: 8 }); b.box(0.16, 0.5, 0.9, T, s * 1.56, 2.6, 6.4, { r: 0 });
      nozzle(b, s * 0.68, 0, 6.5, 0.54); for (const x of [2.7, 3.5]) aam(b, s * x, -0.35, 1.8); b.box(0.12, 0.42, 1.4, P, s * 3.1, 0.02, 1.8); aam(b, s * 1.5, -0.62, 1.6, 1.15); b.box(0.9, 0.04, 0.8, T, s * 4, 0.5, 2.4, { r: 0 }); }
    b.cyl(0.32, 0.32, 4.6, P, 0, -0.95, 0.6, { axis: 'z', seg: 16 }); b.lathe([[0.001, 1.2], [0.2, 0.7], [0.32, 0]], P, 0, -0.95, -1.7, 16); b.box(1.0, 0.1, 2.2, P, 0, 0.7, 0.4); } },
  // شبحية بمحرك واحد
  jet2: { p: STEALTH, eng: [[0, 0.05, 6.4]], draw(b, P, T, M) {
    b.add(loft([[-7.4, -0.05, 0.03, 0.03, 1.5], [-6.6, 0, 0.42, 0.3, 1.5], [-5.4, 0.08, 0.78, 0.56, 1.6], [-4.0, 0.12, 1.05, 0.78, 1.7], [-2.6, 0.08, 1.55, 0.86, 2], [-0.6, 0.05, 1.75, 0.84, 2.3], [2.4, 0.05, 1.6, 0.78, 2.3], [4.6, 0.05, 1.05, 0.66, 2.2], [6.2, 0.05, 0.62, 0.58, 2]]), P, { uv: 0.2 }); canopy(b, -4.3, 0.78, 0.5, 0.56, 1.75, gold());
    for (const s of [-1, 1]) { b.box(0.7, 0.72, 0.1, M.dark, s * 1.28, 0.05, -2.75, { ry: s * 0.45, rz: -s * 0.25, r: 0 }); b.add(loft([[-3.0, 0.1, 0.3, 0.4, 3], [-1.8, 0.06, 0.45, 0.56, 3], [0.4, 0, 0.4, 0.6, 2.4]]).translate(s * 1.36, 0, 0), P, { uv: 0.2 });
      b.add(wing([[s * 1.2, -1.2], [s * 5.1, 1.9], [s * 5.1, 2.7], [s * 1.2, 3.6]], 0.18), P, { y: 0.1, uv: 0.2 }); b.add(wing([[s * 0.8, 4.2], [s * 3.3, 6.1], [s * 3.3, 6.9], [s * 0.9, 7.0]], 0.12), P, { y: 0.02, uv: 0.2 }); b.box(0.5, 0.36, 2.9, P, s * 1.0, 0.1, 4.8);
      b.add(tail([[3.2, 0], [4.9, 2.25], [6.0, 2.25], [5.9, 0]], 0.1), P, { x: s * 1.05, y: 0.35, rz: -s * 0.42, uv: 0.2 }); b.box(0.13, 0.42, 0.8, T, s * 1.78, 2.05, 5.2, { rz: -s * 0.42, r: 0 }); b.box(0.8, 0.04, 0.7, T, s * 3.4, 0.24, 1.8, { r: 0 }); for (const z of [-0.6, 1.6]) b.box(0.5, 0.02, 1.9, M.paintDark, s * 0.5, -0.77, z, { r: 0 }); }
    nozzle(b, 0, 0.05, 6.1, 0.6, 1.2); b.box(0.4, 0.16, 0.5, glass(), 0, -0.52, -5.2, { rx: 0.35 }); } },
  // أوروبية: جناح مثلث وجنيح قدّام
  jet3: { p: EURO, eng: [[-0.48, -0.1, 6.1], [0.48, -0.1, 6.1]], draw(b, P, T, M) {
    b.add(loft([[-7.9, 0, 0.03, 0.03], [-7.2, 0.02, 0.28, 0.28], [-6.0, 0.08, 0.5, 0.54], [-4.4, 0.15, 0.62, 0.74], [-2.6, 0.1, 0.78, 0.86, 2.3], [0.5, 0, 1.0, 0.8, 2.8], [4, -0.02, 0.98, 0.66, 2.8], [6.0, -0.08, 0.85, 0.46, 2.5]]), P, { uv: 0.2 }); b.lathe([[0.001, 8.5], [0.03, 8.4], [0.03, 7.9], [0.14, 7.6]], M.dark, 0, 0.02, 0, 10); canopy(b, -4.5, 0.86, 0.44, 0.6, 1.8);
    b.add(loft([[-3.9, -0.72, 0.84, 0.36, 5], [-2.4, -0.72, 0.88, 0.42, 5], [0.6, -0.55, 0.85, 0.42, 3.5], [3, -0.35, 0.8, 0.3, 3]]), P, { uv: 0.2 }); for (const s of [-1, 1]) { b.box(0.74, 0.56, 0.08, M.dark, s * 0.42, -0.72, -3.93, { r: 0 });
      b.add(wing([[s * 0.7, -2.6], [s * 5.4, 4.0], [s * 5.4, 4.7], [s * 0.7, 5.3]], 0.16), P, { y: -0.12, uv: 0.2 }); b.add(wing([[s * 0.5, -6.1], [s * 2.1, -5.0], [s * 2.1, -4.6], [s * 0.5, -4.7]], 0.09, -0.12), P, { y: 0.22, uv: 0.2 }); b.lathe([[0.001, 1.5], [0.1, 1.1], [0.14, 0.4], [0.12, -1.3], [0.001, -1.6]], P, s * 5.45, -0.12, 4.0, 12);
      nozzle(b, s * 0.48, -0.1, 5.9, 0.44, 0.9); aam(b, s * 4.2, -0.42, 3.2); aam(b, s * 3.1, -0.5, 2.6, 1.15); b.box(0.1, 0.32, 1.2, P, s * 4.2, -0.22, 3.2); b.box(0.1, 0.32, 1.2, P, s * 3.1, -0.26, 2.6); b.box(0.9, 0.04, 0.8, T, s * 3, 0.02, 3, { r: 0 }); b.cyl(0.28, 0.28, 3.2, P, s * 2, -0.72, 1.8, { axis: 'z', seg: 14 }); b.lathe([[0.001, 1.1], [0.18, 0.6], [0.28, 0]], P, s * 2, -0.72, 0.2, 14); }
    b.add(tail([[1.7, 0], [4.7, 3.0], [5.8, 3.0], [6.1, 0]], 0.13), P, { y: 0.6, uv: 0.2 }); b.box(0.18, 0.55, 0.9, T, 0, 2.95, 5.0, { r: 0 }); } },
  // شبحية ثقيلة بمحركين وفوهات مسطحة
  jet4: { p: STEALTH, eng: [[-0.62, 0.02, 7], [0.62, 0.02, 7]], draw(b, P, T, M) {
    b.add(loft([[-8.5, -0.05, 0.03, 0.03, 1.4], [-7.4, 0, 0.5, 0.36, 1.45], [-5.8, 0.08, 0.86, 0.62, 1.55], [-4.2, 0.12, 1.15, 0.8, 1.7], [-2.4, 0.06, 1.9, 0.78, 2.4], [0.5, 0.02, 2.0, 0.74, 2.8], [4, 0, 1.75, 0.6, 3], [6.8, 0, 1.25, 0.36, 4]]), P, { uv: 0.2 }); canopy(b, -4.9, 0.8, 0.54, 0.6, 2.0, gold());
    for (const s of [-1, 1]) { b.box(0.82, 0.86, 0.1, M.dark, s * 1.5, 0, -2.85, { ry: s * 0.4, r: 0 }); b.add(loft([[-3.2, 0.02, 0.38, 0.5, 5], [-1.8, 0, 0.5, 0.62, 5], [1, 0, 0.45, 0.6, 3]]).translate(s * 1.52, 0, 0), P, { uv: 0.2 });
      b.add(wing([[s * 1.5, -1.6], [s * 6.1, 2.7], [s * 6.1, 3.3], [s * 3.4, 4.6], [s * 1.5, 4.5]], 0.18), P, { y: 0.12, uv: 0.2 }); b.add(wing([[s * 1.4, 5.0], [s * 3.9, 6.8], [s * 3.9, 7.4], [s * 2.6, 8.3], [s * 1.4, 7.6]], 0.12), P, { y: 0.02, uv: 0.2 });
      b.add(tail([[2.7, 0], [4.6, 2.7], [6.0, 2.7], [6.5, 0]], 0.12), P, { x: s * 1.55, y: 0.35, rz: -s * 0.47, uv: 0.2 }); b.box(0.15, 0.5, 0.9, T, s * 2.55, 2.3, 5.1, { rz: -s * 0.47, r: 0 }); b.box(0.98, 0.5, 1.5, hot(), s * 0.62, 0.02, 7.0); b.box(0.8, 0.3, 0.1, M.dark, s * 0.62, 0.02, 7.75, { r: 0 }); for (const q of [-1, 1]) b.box(0.9, 0.06, 0.8, hot(), s * 0.62, 0.02 + q * 0.2, 7.9, { rx: q * 0.12, r: 0 }); b.box(0.9, 0.04, 0.8, T, s * 4, 0.24, 2.4, { r: 0 }); } } },
  // القاذفة الشبحية B-2: جناح طاير، أعرض من أي طيارة ثانية
  jet5: { p: BLACK, eng: [[-2.9, 0.32, 3.2], [2.9, 0.32, 3.2]], draw(b, P, T, M) {
    b.add(loft([[-5.0, 0, 0.06, 0.03, 1.6], [-4.1, 0.14, 1.25, 0.46, 1.8], [-2.6, 0.28, 2.1, 0.88, 2], [-0.4, 0.3, 2.4, 0.98, 2], [2.0, 0.18, 1.9, 0.6, 2], [4.3, 0.04, 0.5, 0.1, 2]]), P, { uv: 0.2 });
    for (const s of [-1, 1]) { b.add(wing([[0, -5.0], [s * 11.6, 2.6], [s * 10.5, 3.7], [s * 6.9, 1.5], [s * 3.6, 4.0], [s * 1.9, 2.8], [0, 4.0]], 0.42, 0, 0.3), P, { uv: 0.2 });
      b.add(loft([[-1.7, 0.4, 0.8, 0.34, 3], [0.2, 0.42, 1.05, 0.52, 2.4], [2.5, 0.26, 0.85, 0.24, 2.4]]).translate(s * 2.95, 0, 0), P, { uv: 0.2 }); b.box(1.45, 0.48, 0.08, M.dark, s * 2.95, 0.44, -1.75, { r: 0 }); b.box(1.7, 0.13, 0.8, hot(), s * 2.95, 0.3, 2.6, { r: 0 }); b.box(1.2, 0.03, 0.9, T, s * 7.2, 0.24, 1.0, { r: 0 });
      b.box(0.5, 0.3, 0.06, glass(), s * 0.36, 0.8, -3.42, { rx: -0.7, ry: s * 0.25, r: 0 }); b.box(0.48, 0.28, 0.06, glass(), s * 0.94, 0.72, -3.12, { rx: -0.6, ry: s * 0.7, r: 0 }); for (const z of [0.4, 2.0]) b.box(0.03, 0.02, 1.2, M.paintDark, s * (6.4 + z), 0.22, z + 0.6, { r: 0 }); }
    b.box(1.5, 0.02, 3.2, M.paintDark, 0, -0.68, -0.4, { r: 0 }); } },
};
const drawn = new Map(); // كل نوع ينرسم مرة وحدة لكل طرف، والباقي نسخ
export function drawJet(id, side) {
  const key = `${id}-${side}`, J = JETS[id]; if (!drawn.has(key)) {
    const M = materials(), b = new Builder(), w = new Builder(); J.draw(b, J.p(), M.team[side], M);
    for (const [x, z] of id === 'jet5' ? [[0, -3], [-2.5, 1], [2.5, 1]] : [[0, -5], [-1.25, 1.6], [1.25, 1.6]]) { w.cyl(0.07, 0.07, 1.0, M.steel, x, -0.85, z, { seg: 8 }); for (const s of x ? [0] : [-0.13, 0.13]) w.cyl(0.27, 0.27, x ? 0.26 : 0.14, M.tire, x + s, -1.2, z, { axis: 'x', seg: 16 }); w.box(0.05, 0.6, 0.7, M.white, x + Math.sign(x) * 0.25, -0.75, z, { r: 0 }); }
    drawn.set(key, [b, w]);
  }
  const [body, wheels] = drawn.get(key), g = body.build(), gear = wheels.build(), bomb = makeBomb(), glow = new THREE.Group(); g.add(gear); bomb.position.set(0, -1.05, 0.4); g.add(bomb);
  glow.position.z = J.eng[0][2] + 0.6; for (const [x, y] of J.eng) { const f = flame(4.2, J.eng.length > 1 ? 0.36 : 0.48, 0xff9a50, 6); f.position.set(x, y, 0); glow.add(f); } g.add(glow);
  g.userData = { glow, gear, bomb }; return g;
}

// طيارة شحن بأربع مراوح، تقف في المطار الكبير
export function drawCargo(side) { const M = materials(), b = new Builder(), P = get('gc', () => paint([0x7f878c, 0x727a80], 806, { rough: 0.55, metal: 0.3, dirt: 0.2 })), T = M.team[side];
  b.add(loft([[-10.6, 2.3, 0.1, 0.1], [-10.2, 2.35, 0.75, 0.7], [-9.2, 2.55, 1.35, 1.35], [-7.6, 2.8, 1.75, 1.8], [-5, 2.85, 1.85, 1.9], [3.5, 2.85, 1.85, 1.9], [6, 3.15, 1.7, 1.6], [9, 3.8, 1.1, 1.0], [11.4, 4.3, 0.35, 0.4]], 30), P, { uv: 0.16 }); b.lathe([[0.001, 0.75], [0.4, 0.55], [0.72, 0]], M.dark, 0, 2.33, -10.15, 18); for (const s of [-1, 1]) { for (let i = 0; i < 3; i++) b.box(0.62, 0.55, 0.06, M.glass, s * (0.34 + i * 0.42), 3.72 - i * 0.05, -8.72 + i * 0.34, { rx: -0.55, ry: -s * (0.15 + i * 0.4), r: 0 }); b.box(0.06, 0.45, 0.7, M.glass, s * 1.55, 3.55, -7.5, { r: 0 }); for (const z of [-4, -1, 2]) b.cyl(0.2, 0.2, 0.05, M.glass, s * 1.84, 3.3, z, { axis: 'x', seg: 12 }); b.box(0.05, 1.7, 1.0, M.paintDark, s * 1.85, 2.7, 4, { r: 0 });
    b.add(wing([[0, -2.6], [s * 4.5, -2.6], [s * 12, -1.5], [s * 12, 0.0], [s * 4.5, 0.9], [0, 0.9]], 0.42, 0.25, 0.45), P, { y: 4.75, uv: 0.16 }); for (const x of [3.7, 7.6]) { b.add(loft([[-5.0, 0, 0.2, 0.2], [-4.6, 0, 0.42, 0.5], [-3, -0.05, 0.5, 0.6], [0.2, 0.05, 0.3, 0.34], [1.6, 0.1, 0.08, 0.1]], 16).translate(s * x, 4.55, 0), P, { uv: 0.16 }); b.lathe([[0.001, 0.5], [0.14, 0.3], [0.2, 0]], M.dark, s * x, 4.55, -5.0, 12); for (let k = 0; k < 6; k++) { const a = k * 1.047 + x; b.box(0.2, 1.75, 0.06, M.dark, s * x + Math.sin(a) * 0.95, 4.55 + Math.cos(a) * 0.95, -5.1, { rz: -a, ry: 0.3, r: 0 }); } b.cyl(0.42, 0.42, 3.4, P, s * 5.7, 4.1, -1, { axis: 'z', seg: 14 }); }
    b.add(wing([[0, 8.8], [s * 4.8, 9.6], [s * 4.8, 10.8], [0, 11.2]], 0.22, 0.05), P, { y: 4.5, uv: 0.16 }); b.box(0.8, 1.1, 5.4, P, s * 1.95, 1.35, 0.4, { r: 0.3 }); for (const z of [-0.8, 0.9]) b.cyl(0.62, 0.62, 0.42, M.tire, s * 1.95, 0.62, z, { axis: 'x', seg: 18 }); b.box(1.6, 0.04, 1.3, T, s * 9.6, 5.25, -0.9, { r: 0 }); b.box(0.06, 0.8, 1.4, T, s * 1.83, 3.9, -3.2, { rz: s * 0.4, r: 0 }); }
  b.add(tail([[6.6, 0], [9.4, 4.9], [11.2, 4.9], [11.6, 0]], 0.26), P, { y: 4.3, uv: 0.16 }); b.box(0.34, 0.9, 1.5, T, 0, 8.4, 10.2, { r: 0 }); for (const s of [-0.24, 0.24]) b.cyl(0.42, 0.42, 0.24, M.tire, s, 0.42, -7.8, { axis: 'x', seg: 16 }); b.cyl(0.1, 0.1, 1, M.steel, 0, 0.9, -7.8, { seg: 8 }); b.box(2.6, 0.12, 4.2, M.paintDark, 0, 0.95, 7.2, { rx: 0.42, r: 0 }); return b.build(); }

// B-2 أعرض طيارة عندنا: على المدرج أصغر ومايلة لجهة الساحة عشان ما تلمس الحظاير، وفوق تكبر شوي شوي
const B2 = { ground: 0.74, sky: 1.15, side: 2.4, half: 11.8, blend: 0.8 }, soft = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
export function growJet(mesh, id, y, inward) { if (id !== 5) return; mesh.scale.setScalar(B2.ground + (B2.sky - B2.ground) * soft(4, 32, y)); mesh.position.z += inward * B2.side * (1 - soft(1.6, 12, y)); }

// طيران القاذفة: ثقيلة، فتاخذ اللفة أوسع وأنعم. مكانها متوسط المسار حولها، واتجاهها وميلانها من نفس المتوسط
// at: مكانها في المسار بعد كم ثانية من الإقلاع. وقرب الأرض ما تميل أكثر من اللي يسمح به جناحها
// path وdt: إذا تغيّر المسار فجأة (انعطبت، أو وصلت لقطة جديدة في الأونلاين) تنتقل له بالتدريج
export function flyB2(mesh, at, s, dur, inward, path, dt) {
  const mid = (q) => { const w = Math.max(0, Math.min(B2.blend, q, dur - q)), o = { x: 0, y: 0, z: 0 }; let n = 0; for (let i = -5; i <= 5; i++) { const k = 1 - Math.abs(i) / 6, a = at(q + i / 5 * w); o.x += a.x * k; o.y += a.y * k; o.z += a.z * k; n += k; } o.x /= n; o.y /= n; o.z /= n; return o; };
  const yaw = (q) => { const a = mid(Math.max(0, q - 0.5)), b = mid(Math.min(dur, q + 0.5)); return [Math.atan2(b.x - a.x, b.z - a.z), Math.atan2(b.y - a.y, Math.hypot(b.x - a.x, b.z - a.z) + 0.01)]; };
  const P = mid(s), [h, pitch] = yaw(s), turn = Math.atan2(Math.sin(yaw(s + 0.35)[0] - yaw(s - 0.35)[0]), Math.cos(yaw(s + 0.35)[0] - yaw(s - 0.35)[0])) / 0.7;
  const u = mesh.userData, was = u.path && u.path !== path && Math.hypot(u.at.x - P.x, u.at.y - P.y, u.at.z - P.z) < 25;
  if (was) u.slip = { x: u.at.x - P.x, y: u.at.y - P.y, z: u.at.z - P.z }; u.path = path;
  if (u.slip) { const k = Math.exp(-dt * 2.5); for (const a of ['x', 'y', 'z']) P[a] += u.slip[a] *= k; } u.at = { ...P };
  mesh.position.set(P.x, P.y, P.z); growJet(mesh, 5, P.y, inward); mesh.position.y += 0.32 * (1 - soft(1.6, 4, P.y)); mesh.position.x += 9 * soft(24, 46, P.x) * (1 - soft(20, 32, P.y)); // تطلع أوسع عن أبراج السور
  const room = Math.max(0, Math.asin(Math.min(1, Math.max(0, P.y - 9) / (B2.half * mesh.scale.x))) - Math.abs(pitch) * 0.3), bank = Math.max(-0.75, Math.min(0.75, turn * 0.6));
  const old = u.turned && mesh.quaternion.copy(u.turned).clone(); mesh.rotation.set(Math.max(-0.5, Math.min(0.5, pitch)), h + Math.PI, Math.max(-room, Math.min(room, bank)), 'YXZ');
  if (old) mesh.quaternion.copy(old.slerp(mesh.quaternion, 1 - Math.exp(-dt * 9))); u.turned = mesh.quaternion.clone();
}
