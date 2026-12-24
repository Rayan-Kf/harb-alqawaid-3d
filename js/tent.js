// أنت القائد داخل الخيمة: تسمع الصاروخ جاي، ينفجر فوقك، القماش يتمزق ويطيح عليك مع الأعمدة والطاولة،
// وتطيح على جنبك وتناظر قاعدتك من الباب ونظرك يغبّش لين تتسكر عيونك.
import * as THREE from 'three';
import { materials } from './textures.js';
import { Builder } from './models.js';
import { buildHall, hasHall, topple } from './hall.js';
import { furnish, quiet, STYLES } from './hq.js';
import { deckMat } from './fleet.js';
import { makeMissile, makeDroneMesh, makeJet } from './models.js';
import { bloodMaterial, splatMap, poolMap, Drops, DRY, WET } from './blood.js';

const STRIKE_AT = 3.5, SHUT_AT = 8.6;           // ثواني: متى ينفجر، ومتى تتسكر العيون. وقبلها القادة يخططون ثم يجي الإنذار
export const DEATH_SECONDS = 10.6, CALM_SECONDS = 9.4;          // بعدها تطلع النتيجة، وبينهم سواد
const FRONT = -4.4, BACK = 5.4;
const HIT = new THREE.Vector3(1.5, 3.1, -1.5); // وين ضرب الصاروخ في السقف
const rnd = (n) => (Math.random() - 0.5) * 2 * n;
const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const V = (x, y, z) => new THREE.Vector3(x, y, z);

function paint(w, h, fn) { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), c); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
const radarTex = () => paint(256, 160, (g) => { g.fillStyle = '#021008'; g.fillRect(0, 0, 256, 160); g.strokeStyle = '#3bd46e'; for (const r of [22, 44, 66]) { g.beginPath(); g.arc(128, 80, r, 0, 7); g.stroke(); } g.fillStyle = '#ff5140'; for (const [x, y] of [[128, 62], [140, 48], [116, 40]]) { g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); } });

// نص السقف وجداره قطعة قماش وحدة: من القمة للحافة للأرض. محاكاة نقاط مربوطة ببعض
class Cloth {
  constructor(side, mats, shape) {
    this.side = side; this.nu = 17; this.nv = 20;
    const { nu, nv } = this, N = (nu + 1) * (nv + 1), total = shape.len, eaveRow = Math.round(shape.bend * nu); this.roofRows = eaveRow;
    this.p = new Float32Array(N * 3); this.q = new Float32Array(N * 3); this.pin = new Float32Array(N).fill(1e9); this.links = [];
    const uv = new Float32Array(N * 2), col = new Float32Array(N * 3);
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const n = j * (nu + 1) + i, d = (i / nu) * total, z = FRONT + (BACK - FRONT) * (j / nv);
      const [ax, y] = shape.at(i < eaveRow ? shape.bend * i / eaveRow : shape.bend + (1 - shape.bend) * (i - eaveRow) / (nu - eaveRow), z), x = side * ax;
      this.p.set([x, y, z], n * 3); uv[n * 2] = d * 0.22; uv[n * 2 + 1] = z * 0.22;
      const h = Math.hypot(x - HIT.x, y - HIT.y, z - HIT.z), burn = 0.18 + 0.82 * smooth(1.0, 2.7, h); col.set([burn, burn * 0.97, burn * 0.93], n * 3);
      // المثبّت: القمة والحافة والأرض. وكل نقطة لها وقت تنفك فيه، والأقرب للضربة أول
      const eave = i === eaveRow;
      if (shape.rigid && i && i < nu || j < 3) this.pin[n] = (side > 0 ? 0.03 : 0.3) + h * 0.09; else if (i === 0) this.pin[n] = side > 0 ? 0.02 + h * 0.055 : 0.3 + h * 0.06; else if (eave) this.pin[n] = side > 0 ? 0.18 + h * 0.1 : 0.75 + h * 0.08; else if (i === nu) this.pin[n] = side > 0 && Math.random() < 0.6 ? 0.5 + Math.random() * 0.5 : 1e8;
    }
    this.q.set(this.p); this.free = new Uint8Array(N); for (let n = 0; n < N; n++) this.free[n] = this.pin[n] === 1e9 ? 1 : 0;
    const link = (a, b) => { const x = this.p[a * 3] - this.p[b * 3], y = this.p[a * 3 + 1] - this.p[b * 3 + 1], z = this.p[a * 3 + 2] - this.p[b * 3 + 2]; this.links.push([a, b, Math.hypot(x, y, z) * 1.012]); };
    const idx = this.idx = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const n = j * (nu + 1) + i;
      if (i < nu) link(n, n + 1); if (j < nv) link(n, n + nu + 1); if (i < nu && j < nv) { link(n, n + nu + 2); idx.push(n, n + nu + 1, n + 1, n + 1, n + nu + 1, n + nu + 2); }
    }
    this.geo = new THREE.BufferGeometry(); this.attr = new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage);
    this.geo.setAttribute('position', this.attr); this.geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); this.geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); this.paint(idx);
    this.mesh = new THREE.Mesh(this.geo, mats); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false;
    for (let k = 0; k < 40; k++) this.step(1 / 60, -1, null);
    this.sync();
  }
  // السقف بقماش والجدار بقماش
  paint(idx) { const row = this.nu + 1, roof = [], wall = []; for (let k = 0; k < idx.length; k += 3) (Math.min(idx[k] % row, idx[k + 1] % row, idx[k + 2] % row) < this.roofRows ? roof : wall).push(idx[k], idx[k + 1], idx[k + 2]); this.geo.setIndex([...roof, ...wall]); this.geo.clearGroups(); this.geo.addGroup(0, roof.length, 0); this.geo.addGroup(roof.length, wall.length, 1); }
  // فتحة ممزقة مكان الضربة، والقماش حولها ينقذف
  tear() {
    const P = this.p, near = (n) => Math.hypot(P[n * 3] - HIT.x, P[n * 3 + 1] - HIT.y, P[n * 3 + 2] - HIT.z), keep = [];
    // والجزء اللي فوق الباب يتمزق ويطير، فالباقي يطيح عليك وقدامك فتحة تشوف منها
    const row = this.nu + 1, lost = (n) => near(n) < 0.95 || (P[n * 3 + 2] < 1.1 + Math.sin(n * 12.9) * 0.5 && n % row < this.nu * 0.8);
    for (let k = 0; k < this.idx.length; k += 3) { const t = this.idx.slice(k, k + 3); if (!t.some(lost)) keep.push(...t); }
    this.paint(keep);
    this.links = this.links.filter(([a, b]) => !lost(a) && !lost(b));
    for (let n = 0; n < P.length / 3; n++) {
      const d = near(n), f = (this.side > 0 ? 0.13 : 0.035) * Math.exp(-d * 0.6);
      for (let c = 0; c < 3; c++) this.q[n * 3 + c] -= ((P[n * 3 + c] - [HIT.x, HIT.y + 0.6, HIT.z][c]) / (d + 0.2)) * f;
    }
  }
  step(dt, since, head) {
    const P = this.p, Q = this.q, g = 9.8 * dt * dt;
    for (let n = 0; n < this.free.length; n++) {
      if (!this.free[n]) { if (since >= this.pin[n]) this.free[n] = 1; else continue; }
      const o = n * 3;
      for (let c = 0; c < 3; c++) { const v = (P[o + c] - Q[o + c]) * 0.985; Q[o + c] = P[o + c]; P[o + c] += v; }
      P[o + 1] -= g * (since < 0 ? 0.35 : 1);
    }
    for (let it = 0; it < 7; it++) for (const [a, b, len] of this.links) {
      const A = a * 3, B = b * 3, x = P[B] - P[A], y = P[B + 1] - P[A + 1], z = P[B + 2] - P[A + 2], d = Math.hypot(x, y, z) || 1e-6; if (d <= len) continue;
      const fa = this.free[a], fb = this.free[b], w = fa + fb; if (!w) continue;
      const k = (d - len) / d / w; if (fa) { P[A] += x * k; P[A + 1] += y * k; P[A + 2] += z * k; } if (fb) { P[B] -= x * k; P[B + 1] -= y * k; P[B + 2] -= z * k; }
    }
    if (since < 0) return;
    for (let n = 0; n < this.free.length; n++) {
      const o = n * 3; if (!this.free[n]) continue;
      // الأرض، والقماش ما يغطي الوجه عشان نشوف
      if (P[o + 1] < 0.05) { P[o + 1] = 0.05; Q[o] += (P[o] - Q[o]) * 0.6; Q[o + 2] += (P[o + 2] - Q[o + 2]) * 0.6; }
      const x = P[o] - head.x, y = P[o + 1] - head.y, z = P[o + 2] - head.z, wide = 0.95, d = Math.hypot(x * 0.8, y, z < 0 ? z * 0.42 : z);
      if (d < wide) { const k = (wide - d) / (d + 1e-4) * 0.35; P[o] += x * k * 0.4; P[o + 1] += Math.max(0.25, Math.abs(y)) * k * 1.3; if (z > 0) P[o + 2] += z * k; }
    }
  }
  sync() { this.attr.needsUpdate = true; this.geo.computeVertexNormals(); }
}

// scene مشهد اللعبة، pos مكان الخيمة، flag يرسم علم اللاعب. frame تنادى كل لقطة، وdone لما تتسكر العيون
export function tentDeath({ scene, director, effects, audio, view, blur, pos, flag, look: dress, feeds, foeFlag, frame, done }) {
  // calm: انتهى الوقت والمعنويات انهارت. نفس الغرفة بس بدون ضربة
  const calm = quiet(feeds.kind), BOOM = calm ? 1e6 : STRIKE_AT, CLOSED = calm ? 8.7 : SHUT_AT;
  const M = materials(), root = new THREE.Group(), trash = [], own = (x) => { trash.push(x); return x; };
  root.position.set(pos.x, 0.46, pos.z); scene.add(root);
  const sea = !!dress?.atSea, home = sea && (dress.now.tent || 'tent0') === 'tent0' ? 'sea0' : dress?.now.tent, grand = hasHall(home), Z = STYLES[home] || STYLES.tent0, HALF = Z.half, EAVE = Z.eave, RIDGE = Z.top;
  const fabric = (m) => { const c = own(m.clone()); c.side = THREE.DoubleSide; c.vertexColors = true; c.emissive = new THREE.Color(Z.steel ? 0x323b40 : 0x6b5230); c.emissiveIntensity = 0.5; return c; }, roofCloth = fabric(Z.roof?.() || M.canvas.player), cloth = fabric(Z.wall?.() || M.canvas.player);
  if (Z.shape) HIT.y = Z.shape.at(Z.shape.bend * 1.5 / HALF, HIT.z)[1] - 0.15; else HIT.y = 3.1;
  const sheets = grand ? [] : [new Cloth(-1, [roofCloth, cloth], Z.shape), new Cloth(1, [roofCloth, cloth], Z.shape)]; for (const s of sheets) { root.add(s.mesh); trash.push(s.geo); }

  // الواجهة وفيها الباب، والخلفية. وكل وحدة تطيح من قاعدتها
  const gable = (door) => {
    const s = new THREE.Shape(); const zz = door ? FRONT : BACK, n = 14, edge = Array.from({ length: n + 1 }, (_, i) => Z.shape.at(i / n < Z.shape.bend ? i / n : i / n, zz)); edge.push(Z.shape.at(1, zz)); s.moveTo(-edge[n][0], 0); for (let i = n; i >= 0; i--) s.lineTo(-edge[i][0], Math.max(0.001, edge[i][1])); for (let i = 1; i <= n; i++) s.lineTo(edge[i][0], Math.max(0.001, edge[i][1])); s.closePath();
    if (door) { const h = new THREE.Path(), w = Z.wide ? 1.75 : 1.25, dh = Math.min(2.45, EAVE + 0.4); h.moveTo(-w, 0.02); h.lineTo(w, 0.02); h.lineTo(w * 0.78, dh); h.lineTo(-w * 0.78, dh); s.holes.push(h); }
    const g = own(new THREE.ShapeGeometry(s)), uv = g.attributes.uv, white = new Float32Array(uv.count * 3).fill(0.92);
    for (let n = 0; n < uv.count; n++) uv.setXY(n, uv.getX(n) * 0.22, uv.getY(n) * 0.22); g.setAttribute('color', new THREE.BufferAttribute(white, 3));
    const m = new THREE.Mesh(g, cloth); m.castShadow = m.receiveShadow = true; root.add(m); return m;
  };
  const front = grand ? new THREE.Group() : gable(true), back = grand ? new THREE.Group() : gable(false); front.position.z = FRONT; back.position.z = BACK;
  const built = (fn, shadow = true) => { const b = new Builder(); fn(b); const g = b.build(); g.traverse((m) => { if (m.isMesh) { trash.push(m.geometry); m.castShadow = shadow; } }); root.add(g); return g; };
  if (!grand) built((b) => { b.box(HALF * 2 + 0.6, 0.06, BACK - FRONT + 0.4, Z.steel ? deckMat() : M.bag, 0, 0, (BACK + FRONT) / 2, { r: 0 }); b.box(1.9, 0.05, 5, M.paintDark, 0, 0.03, -1.4, { r: 0 }); });

  let hall = null; const away = Z.sofa || Z.majlis;
  // أغراض الخيمة، وكلها تنقذف: { m, v, w, h } السرعة واللف ونص الارتفاع
  const late = [], bodies = [], body = (m, h, push = 1, wait = 0) => { bodies.push({ m, h, push, wait, v: V(0, 0, 0), w: V(0, 0, 0), live: false }); return m; };
  const at = (g, x, y, z, ry = 0) => { g.position.set(x, y, z); g.rotation.y = ry; return g; };
  const std = (o) => own(new THREE.MeshStandardMaterial(o)), plane = (w, h, mat) => { const m = new THREE.Mesh(own(new THREE.PlaneGeometry(w, h)), mat); m.receiveShadow = true; root.add(m); return m; };
  const later = (g, h, push, wait) => { late.push([g, h, push, wait]); return g; };
  if (grand) hall = buildHall(home, dress, { built, body: later });
  const hq = furnish(home, dress, feeds, { built, body: later, plane, std, own, root });
  body(at(built((b) => { b.box(2.5, 0.07, 1.25, M.crate, 0, 0, 0); for (const x of [-1.1, 1.1]) for (const z of [-0.5, 0.5]) b.box(0.07, 0.82, 0.07, M.paintDark, x, -0.44, z, { r: 0 }); }), -0.35, 0.87, -0.7, 0.06), 0.1, 0.55);
  const map = body(hq.map, 0.03, 1.5);
  const laptop = built((b) => { b.box(0.56, 0.035, 0.38, M.dark, 0, 0, 0); b.box(0.56, 0.38, 0.03, M.dark, 0, 0.19, -0.2, { rx: -0.2 }); }); const lcd = plane(0.5, 0.32, std({ color: 0, emissive: 0xffffff, emissiveMap: own(radarTex()), emissiveIntensity: 1.1 })); laptop.add(lcd); lcd.position.set(0, 0.195, -0.178); lcd.rotation.x = -0.2;
  body(at(laptop, 0.88, 0.93, -0.5, -0.35), 0.06, 1.7);
  body(at(built((b) => { b.box(0.5, 0.34, 0.32, M.paint.player, 0, 0, 0); b.cyl(0.05, 0.05, 0.05, M.steel, -0.13, 0.03, 0.17, { axis: 'z' }); b.box(0.2, 0.12, 0.02, M.dark, 0.1, 0.04, 0.165); b.cyl(0.008, 0.012, 1.1, M.dark, 0.2, 0.7, -0.08, { seg: 5 }); }), -1.34, 1.08, -1.0, 0.45), 0.18, 1.4);
  body(at(built((b) => { b.cyl(0.05, 0.045, 0.11, M.steel, 0, 0, 0); }), 0.55, 0.965, -0.2), 0.05, 2);
  for (const [x, y, z, r] of [[-HALF + (grand ? 1 : 0.66), 0.42, away ? 4.4 : 0.75, 0.1], [-HALF + (grand ? 1.02 : 0.7), 1.13, away ? 4.4 : 0.7, 0.35], [HALF - 0.68, 0.42, away ? 4.4 : 0.35, -0.2]]) body(at(built((b) => { b.box(1.05, 0.7, 0.75, grand ? hall.chest.box : M.crate, 0, 0, 0); b.box(1.08, 0.06, 0.78, grand ? hall.chest.band : M.paintDark, 0, 0.16, 0); }), x, y, z, r), 0.36, 0.7);
  body(at(built((b) => { b.box(0.85, 0.1, 2.1, M.bag, 0, 0, 0); b.box(0.7, 0.13, 0.4, M.white, 0, 0.1, 0.8); for (const z of [-0.9, 0.9]) b.box(0.8, 0.36, 0.05, M.steel, 0, -0.2, z, { r: 0 }); }), HALF - 0.7, 0.44, away ? 3.9 : 2.0), 0.1, 0.4);
  // علم اللاعب معلّق فوق الباب
  const doorTop = grand ? 3.2 : Math.min(2.45, EAVE + 0.4), room = (grand ? 4.6 : Z.shape.at(0, FRONT)[1]) - doorTop, fh = Math.min(0.86, room * 0.62), pole = built((b) => { b.cyl(0.02, 0.02, fh * 1.68 + 0.2, M.steel, 0, 0, 0, { axis: 'x', seg: 8 }); });
  const cv = document.createElement('canvas'); cv.width = 450; cv.height = 267; flag(cv); const ft = own(new THREE.CanvasTexture(cv)); ft.colorSpace = THREE.SRGBColorSpace;
  const banner = plane(fh * 1.68, fh, std({ map: ft, roughness: 0.9, side: THREE.DoubleSide })); pole.add(banner); banner.position.set(0, -fh / 2 - 0.02, 0); body(at(pole, 0, doorTop + fh + 0.06, FRONT + 0.3), 0.06, 0.8, 0.15);
  // أعمدة الخيمة
  const ribs = Z.ribs || Z.lattice || Z.steel; if (!grand) for (const [x, z, h, wait] of ribs ? [] : [[-1.42, -4.3, Z.shape.at(Z.shape.bend * 1.42 / HALF, FRONT)[1], 0.3], [1.42, -4.3, Z.shape.at(Z.shape.bend * 1.42 / HALF, FRONT)[1], 0.12], [0, 4.9, RIDGE, 0.5], [-HALF, -1.5, EAVE, 0.45], [HALF, -1.5, EAVE, 0.05], [-HALF, 2.5, EAVE, 0.6], [HALF, 2.5, EAVE, 0.3]]) body(at(built((b) => b.cyl(Z.wood ? 0.06 : 0.045, Z.wood ? 0.07 : 0.05, h, Z.wood ? M.crate : M.steel, 0, 0, 0, { seg: 8 })), x, h / 2, z), 0.06, 0.25, wait);
  // أضلاع الخيمة الهوائية وهيكل القبة
  // غرفة السفينة: جسور حديد في السقف ومواسير على الجدار بدل الأعمدة
  if (Z.steel) { for (let k = 0; k < 6; k++) { const z = FRONT + 0.4 + k * 1.8; body(at(built((b) => { b.box(HALF * 2, 0.16, 0.12, M.steel, 0, 0, 0, { r: 0 }); for (const s of [-1, 1]) b.box(0.12, EAVE, 0.14, M.steel, s * (HALF - 0.06), -EAVE / 2, 0, { r: 0 }); }), 0, EAVE + 0.02, z), 0.1, 0.2, 0.1 + k * 0.1); } body(at(built((b) => { for (const [y, r, m] of [[0, 0.07, M.red], [-0.2, 0.05, M.white], [-0.36, 0.04, M.scaffold]]) b.cyl(r, r, BACK - FRONT, m, 0, y, 0, { axis: 'z', seg: 10 }); }), HALF - 0.2, EAVE - 0.2, (BACK + FRONT) / 2), 0.08, 0.3, 0.2); }
  if (Z.ribs || Z.lattice) for (let k = 0; k <= 6; k++) { const z = FRONT + 0.05 + k * (BACK - FRONT - 0.1) / 6, P = []; for (let i = -14; i <= 14; i++) { const [x, y] = Z.shape.at(Math.abs(i) / 14, z); P.push(V(Math.sign(i) * x * 0.975, y * 0.975 - 1.8, 0)); } body(at(built((b) => { b.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), 44, Z.ribs ? 0.15 : 0.035, 8), Z.ribs ? (k % 6 ? Z.wall() : dress.drape) : M.steel, { uv: 0.2 }); }), 0, 1.8, z), Z.ribs ? 0.4 : 0.2, 0.22, 0.05 + Math.abs(z + 1.5) * 0.12); }
  if (Z.lattice) for (const s of [-1, 1]) for (const u of [0.26, 0.55, 0.8]) { const P = []; for (let i = 0; i <= 12; i++) { const z = FRONT + (BACK - FRONT) * i / 12, [x, y] = Z.shape.at(Math.max(0.02, u + (i % 4 < 2 ? 0.09 : -0.09) * (u < 0.8)), z); P.push(V(s * x * 0.975, y * 0.975 - 1.8, z)); } body(at(built((b) => { for (let i = 0; i < 12; i++) b.add(new THREE.TubeGeometry(new THREE.LineCurve3(P[i], P[i + 1]), 1, 0.028, 6), M.steel); }), 0, 1.8, 0), 0.2, 0.2, 0.3 + u * 0.4); }
  if (!grand && !ribs && !Z.majlis && !Z.trim) body(at(built((b) => b.cyl(0.05, 0.05, BACK - FRONT, M.steel, 0, 0, 0, { axis: 'z', seg: 8 })), 0, RIDGE - 0.07, (BACK + FRONT) / 2), 0.07, 0.3, 0.12);
  const paper = std({ color: 0xe9e2cc, roughness: 0.95, side: THREE.DoubleSide }), sheetsOfPaper = [];
  for (let n = 0; n < 16; n++) { const m = plane(0.21, 0.29, paper); m.position.set((n % 2 ? 0.82 : -1.28) + rnd(0.16), 0.915 + n * 0.0015, -0.7 + rnd(0.45)); m.rotation.set(-Math.PI / 2, 0, rnd(1)); sheetsOfPaper.push({ m, v: V(0, 0, 0), s: Math.random() * 9 }); }
  // الفانوس يتأرجح
  const lamp = new THREE.Group(); lamp.position.set(-0.35, RIDGE - 0.12, -0.9); root.add(lamp);
  const bulb = built((b) => { if (grand) { hall.lamp(b); return; } b.cyl(0.008, 0.008, 0.95, M.dark, 0, -0.47, 0, { seg: 4 }); b.cyl(0.1, 0.12, 0.06, M.dark, 0, -0.96, 0); b.cyl(0.085, 0.085, 0.17, M.lens, 0, -1.08, 0); b.cyl(0.12, 0.1, 0.05, M.dark, 0, -1.19, 0); }, false); lamp.add(bulb);
  let swing = 0.05, sv = 0; const glow = V(0, 0, 0);
  effects.hold = { pos: glow, power: 0 };

  const flash = document.createElement('div'), eyes = document.createElement('div'), lids = [document.createElement('i'), document.createElement('i')];
  // الدم يطرطش على كل شي حولك ويبقى مكانه: القماش والواجهة والأرض والأغراض
  const cut = { value: DRY }, poolCut = { value: DRY }, U = 0.22, slope = Z.shape?.len || 5, deep = BACK - FRONT, up = -Math.PI / 2;
  const stain = (geo, parent, map, c = cut, rough) => { const m = new THREE.Mesh(geo, own(bloodMaterial(own(map), c, rough))); m.frustumCulled = false; m.renderOrder = 2; parent.add(m); return m; };
  const face = (parent, w, h, sprays, place) => { const m = stain(own(new THREE.PlaneGeometry(w, h)), parent, splatMap(w, h, sprays, 220)); place(m); return m; };
  sheets.forEach((s, n) => {
    // u من القمة للأرض، وv على طول الخيمة، وأعلى الصورة ورا
    const y = (z) => BACK - z, map = splatMap(slope, deep, n ? [[2.6, y(1.7), up, 1.1, 150, 2.6, 1.3], [1.3, y(0.4), 2.6, 1.2, 110, 1.9, 1], [4.6, y(0.6), 0.6, 1.3, 90, 1.5, 1], [1.8, y(3.4), 1.6, 1.4, 70, 1.6, 1]] : [[2.2, y(1.5), up + 0.5, 1.2, 170, 2.8, 1.35], [3.6, y(0.2), 0.4, 1.3, 120, 2, 1.1], [1.1, y(2.7), 2.8, 1.3, 90, 1.7, 1], [4.9, y(2.2), 0.2, 1.3, 80, 1.4, 1]], 110);
    map.repeat.set(1 / (slope * U), 1 / (deep * U)); map.offset.set(0, -FRONT / deep); stain(s.geo, root, map);
  });
  if (grand) { const m = face(root, 7.6, 3.6, [[4.6, 1.6, up, 1.3, 260, 3.4, 1.4], [2.6, 1.2, -0.4, 1.2, 130, 2.2, 1.1]], (x) => { x.rotation.y = Math.PI / 2; x.position.set(-4.36, 1.9, 0.6); }); m.renderOrder = 3; }
  else { const map = splatMap(HALF * 2, RIDGE, [[1.7, 2.3, -0.5, 1, 110, 1.9, 1], [5, 2.2, up, 1.2, 100, 1.8, 1]], 130); map.repeat.set(1 / (HALF * 2 * U), 1 / (RIDGE * U)); map.offset.set(0.5, 0); stain(front.geometry, front, map); }
  const flat = (x, y, z) => (m) => { m.rotation.x = up; m.position.set(x, y, z); };
  face(root, 6, 7, [[3, 5.4, up, 0.75, 260, 4.4, 1.3], [2, 4.4, up - 0.6, 0.9, 130, 2.4, 1.2], [4.2, 4.2, up + 0.5, 0.9, 130, 2.6, 1.1], [1.6, 5.6, 2.8, 1.2, 80, 1.5, 1.2]], flat(-0.3, 0.075, -0.6));
  const [desk, , , radio, , box1, box2, box3, cot] = bodies.map((b) => b.m);
  face(desk, 2.5, 1.25, [[1.5, 1.25, up, 0.9, 150, 1.5, 1], [0.5, 1.2, up + 0.4, 0.8, 60, 1.1, 0.8]], flat(0, 0.045, 0));
  face(desk, 2.4, 0.8, [[1.2, 0.1, 1.6, 1.2, 60, 0.8, 0.7]], (m) => m.position.set(0, -0.44, 0.56));
  face(map, 1.35, 0.84, [[0.9, 0.84, up, 0.9, 80, 1, 0.7]], (m) => { m.position.z = 0.004; });
  face(radio, 0.5, 0.34, [[0.3, 0.2, 0, 3, 40, 0.3, 0.4]], (m) => { m.position.z = 0.2; });
  for (const b of [box1, box2, box3]) face(b, 1.05, 0.7, [[0.5, 0.3, up, 1.6, 90, 0.8, 0.9]], (m) => { m.position.z = 0.4; });
  face(cot, 0.85, 2.1, [[0.3, 1.2, up, 1.1, 110, 1.3, 1]], flat(0, 0.056, 0));
  const pool = stain(own(new THREE.PlaneGeometry(2.3, 2.3)), root, poolMap(), poolCut, 0.45); flat(-1.25, 0.082, 1.75)(pool);
  for (const [g, h, push, wait] of late) body(g, h, push, wait);
  // السلاح نفسه ينشاف من الباب وهو جاي: صاروخ نازل، أو مسيّرة واطية، أو طيارة تعدي وترمي
  const jetIn = feeds.kind === 'BOMB', droneIn = feeds.kind === 'DRONE', weapon = jetIn ? makeJet(0xc23a2c) : droneIn ? makeDroneMesh(0xc23a2c, 1.4) : makeMissile(0xc23a2c), way = jetIn ? [V(-9, 12, -190), V(2, 12, 30)] : droneIn ? [V(2.5, 5.6, -70), HIT.clone()] : [V(5, 9, -140), HIT.clone()], trip = jetIn ? 1.7 : droneIn ? 1.95 : 1.3;
  if (jetIn) for (const k of ['gear', 'bomb']) if (weapon.userData[k]) weapon.userData[k].visible = false; weapon.visible = false; root.add(weapon);
  const drops = own(new Drops(root, 420, 0.085));
  flash.className = 'death-flash'; eyes.className = 'death-eyes'; eyes.append(...lids); document.body.append(eyes, flash);
  if (calm) audio.standDown(); else audio.hqRoom(hq.ALARM, BOOM); if (sea) audio.ship(calm ? 5.2 : hq.ALARM, !calm); const lead = feeds.kind === 'DRONE' ? 1.9 : feeds.kind === 'BOMB' ? 1.7 : 1.35, whistle = calm ? 0 : setTimeout(() => audio.incoming(lead, feeds.kind), (BOOM - lead) * 1000);
  // برا الباب: علمك ينزل وعلم الخصم يرتفع مكانه
  let mast = null; if (calm) { mast = new THREE.Group(); root.add(mast); mast.position.set(-1.75, 0, -18); const stick = built((b) => { b.cyl(0.07, 0.11, 10.5, M.steel, 0, 5.25, 0, { seg: 12 }); b.cyl(0.7, 0.85, 0.5, M.concrete, 0, 0.2, 0, { seg: 20 }); }); mast.add(stick); mast.cloth = [flag, foeFlag].map((draw, i) => { const c = document.createElement('canvas'); c.width = 450; c.height = 267; draw(c); const t = own(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace; const g = own(new THREE.PlaneGeometry(3.5, 2.08, 18, 6)), m = new THREE.Mesh(g, std({ map: t, roughness: 0.9, side: THREE.DoubleSide })); m.castShadow = true; mast.add(m); return m; }); }

  const t0 = performance.now(), head = V(0.35, 1.72, 2.5), look = V(0, 0, 0), world = (v) => root.localToWorld(v.clone()), last = { t: 0 };
  let boomed = false, finished = false, gone = false;
  const BLINK = calm ? [[0, 0], [99, 0]] : [[0, 0], [BOOM + 2.5, 0], [BOOM + 2.75, 0.75], [BOOM + 3, 0.12], [BOOM + 3.9, 0.22], [BOOM + 4.2, 0.9], [BOOM + 4.5, 0.4], [CLOSED, 1], [99, 1]], BLUR = calm ? [[0, 0], [99, 0]] : [[0, 0], [BOOM, 0], [BOOM + 0.1, 6], [BOOM + 0.75, 4], [BOOM + 1.4, 0.4], [BOOM + 2.7, 2], [BOOM + 3.4, 1], [BOOM + 4.4, 9], [CLOSED, 14], [99, 14]];
  const curve = (list, t) => { const n = list.findIndex((p) => p[0] > t), [a, x] = list[n - 1], [b, y] = list[n]; return x + (y - x) * smooth(a, b, t); };

  function boom() {
    boomed = true; audio.explosion(0, 1.7); audio.dying(); director.shake('DOOM');
    for (const s of sheets) s.tear();
    for (const b of bodies) {
      const d = b.m.position.clone().sub(HIT), l = d.length();
      b.v.copy(d).multiplyScalar((7 * b.push) / (l * l * 0.35 + 1)); b.v.y = Math.abs(b.v.y) * 0.25 + 1.6 * b.push; b.w.set(rnd(3), rnd(2), rnd(3)).multiplyScalar(b.push); hall?.kick(b);
    }
    drops.burst(V(head.x, head.y - 0.25, head.z - 0.45), V(-0.15, 0.25, -1), 300, 4.2); drops.burst(V(head.x - 0.2, 1.1, head.z - 0.3), V(-0.6, 0.5, -0.5), 120, 2.6);
    for (const p of sheetsOfPaper) p.v.set(rnd(2.6), 1.5 + Math.random() * 3.2, 0.6 + rnd(2.4));
    const h = world(HIT);
    effects.flash(h, 26, 0.5);
    for (let n = 0; n < 26; n++) effects.fire.emit({ x: h.x + rnd(0.5), y: h.y + rnd(0.4), z: h.z + rnd(0.5), vx: rnd(3.5), vy: rnd(2.5), vz: rnd(3.5), life: 0.25 + Math.random() * 0.45, size: 0.7, sizeEnd: 1.9, color: [6, 3, 1], colorEnd: [1.4, 0.25, 0.05] });
    for (let n = 0; n < 60; n++) effects.fire.emit({ x: h.x, y: h.y, z: h.z, vx: rnd(8), vy: rnd(5), vz: rnd(8), life: 0.6 + Math.random() * 1.3, size: 0.06, color: [7, 3.6, 1.2], colorEnd: [2, 0.4, 0.1], grav: 6, drag: 0.5 });
    // برا الخيمة: القاعدة تنضرب قدامك
    for (const [sec, x, z, big] of [[0.7, -9, -24, 0.9], [1.6, 12, -30, 1.1], [2.5, -3, -42, 1.3], [3.4, 8, -24, 0.9]]) effects.after(sec, () => { if (gone) return; const p = world(V(x, 0.6, z)); effects.explosion(p, big); audio.explosion(0.25, big); director.shake('DRONE'); });
  }

  function clean() {
    if (gone) return; gone = true; clearTimeout(whistle);
    scene.remove(root); for (const x of trash) x.dispose(); effects.hold = null; view.style.filter = ''; flash.remove();
  }

  director.playScene((cam) => {
    if (gone) return false;
    const t = (performance.now() - t0) / 1000, dt = Math.min(0.05, t - last.t), q = t - BOOM; last.t = t;
    frame(); hq.update(t, q, BOOM);
    if (!calm) { const k = (t - (BOOM - trip - (jetIn ? 0.12 : 0))) / trip; weapon.visible = k > 0 && k < 1; if (weapon.visible) { weapon.position.lerpVectors(way[0], way[1], jetIn ? k : k ** (droneIn ? 1.1 : 1.35)); if (droneIn) weapon.position.x += Math.sin(k * 9) * 1.6 * (1 - k); const to = root.localToWorld(way[1].clone()), at = root.localToWorld(weapon.position.clone()); weapon.lookAt(at.multiplyScalar(2).sub(to)); } }
    if (q >= 0 && !boomed) boom();
    // الطيحة: ترتد من الانفجار، ثم على جنبك
    const fall = smooth(0.12, 1.0, q) ** 1.4, thud = q > 0.95 ? Math.exp(-(q - 0.95) * 6) * Math.abs(Math.sin((q - 0.95) * 13)) * 0.12 : 0, breath = Math.sin(t * 2.1) * 0.012;
    const eye = V(head.x - fall * 1.75, head.y + breath - fall * 1.36 + thud, head.z + fall * 0.75);
    if (dt > 0) {
      const n = Math.max(1, Math.round(dt * 60));
      for (let k = 0; k < n; k++) for (const s of sheets) s.step(dt / n, q, eye);
      for (const s of sheets) s.sync();
      if (boomed) for (const b of bodies) {
        if (q < b.wait || b.rest) continue;
        const p = b.m.position; b.v.y -= 9.8 * dt; p.addScaledVector(b.v, dt); b.m.rotation.x += b.w.x * dt; b.m.rotation.y += b.w.y * dt; b.m.rotation.z += b.w.z * dt;
        if (p.y < b.h) { p.y = b.h; if (Math.abs(b.v.y) < 0.7 && b.v.length() < 0.9) b.rest = true; b.v.y *= -0.28; b.v.x *= 0.6; b.v.z *= 0.6; b.w.multiplyScalar(0.55); }
      }
      if (boomed) for (const p of sheetsOfPaper) {
        if (p.m.position.y <= 0.09 && p.v.y < 0) continue;
        p.v.y = Math.max(-0.9, p.v.y - 4 * dt); p.v.x *= 1 - dt * 0.9; p.v.z *= 1 - dt * 0.9; p.m.position.addScaledVector(p.v, dt); p.m.position.x += Math.sin(t * 5 + p.s) * dt * 0.5; p.m.rotation.x += dt * (2 + p.s * 0.3); p.m.rotation.y += dt * 2; p.m.position.y = Math.max(0.08, p.m.position.y);
      }
      if (hall) for (const f of hall.fallers) topple(f, q);
      const fz = Math.min(1, Math.max(0, q / 1.2)); front.rotation.x = -fz * fz * 1.5; back.rotation.x = -(smooth(0.2, 1.3, q) ** 2) * 1.15;
      sv += (-swing * 11 - sv * 0.5 + (sea ? Math.sin(t * 0.95) * 1.7 : 0) + (t > BOOM - 0.9 && !boomed ? rnd(5) : 0)) * dt; swing += sv * dt; lamp.rotation.z = swing; lamp.rotation.x = swing * 0.6;
      if (boomed) { lamp.position.y = Math.max(0.35, lamp.position.y - Math.max(0, q - 0.12) * dt * 7); if (q < dt * 1.5) sv += 6; }
      if (boomed && Math.random() < 0.5) { const w = world(V(rnd(2.4), 0.3 + Math.random() * 1.6, -1 + rnd(2.6))); effects.smoke.emit({ x: w.x, y: w.y, z: w.z, vx: rnd(0.25), vy: -0.05 + rnd(0.15), vz: rnd(0.25), life: 1.6 + Math.random() * 1.6, size: 0.5, sizeEnd: 1.7, color: hall ? hall.dust : [0.5, 0.42, 0.32], alpha: 0.2 }); }
      if (q > 0.3 && Math.random() < 0.55) { const w = world(V(rnd(3), 0.2 + Math.random() * 2, -2 + rnd(2.5))); effects.fire.emit({ x: w.x, y: w.y, z: w.z, vx: rnd(0.5), vy: 0.5 + Math.random() * 0.8, vz: rnd(0.4), life: 1 + Math.random() * 1.4, size: 0.045, color: [6, 2.4, 0.6], colorEnd: [2, 0.3, 0.05] }); }
    }
    root.updateMatrixWorld(); bulb.children[0].localToWorld(glow.set(0, -1.05, 0)); if (boomed) glow.copy(world(V(1.6, 1.2, -3)));
    effects.hold.power = boomed ? 7 + Math.random() * 6 + Math.max(0, 1 - q) * 30 : 9 + rnd(t > BOOM - 0.9 ? 3 : 0.4);
    roofCloth.emissiveIntensity = cloth.emissiveIntensity = boomed ? 0.35 + Math.random() * 0.12 : 0.5;

    // من الطاولة والباب، لفوق وين الصوت، ثم للأرض
    const up = smooth(BOOM - 0.85, BOOM - 0.25, t) * (1 - smooth(0.05, 0.5, q)), side = smooth(hq.ALARM + 0.1, hq.ALARM + 0.6, t) * (1 - smooth(BOOM - 1.0, BOOM - 0.5, t)) * 0.62;
    if (!calm) eye.z += (1 - smooth(0, 2.2, t)) * 0.45; look.set(-0.3, 1.18, -2.6).lerp(V(...hq.eye), side).lerp(V(1.4, 2.9, -1.7), up).lerp(V(-0.9, 0.95, -7), smooth(0.1, 1.1, q));
    if (calm) {
      // تمشي بهدوء جنب الطاولة لين الباب، وترفع نظرك للعلم
      const g = smooth(3.9, 6.6, t), s = Math.sin(t * 5.2) * 0.018 * Math.sin(g * Math.PI); eye.set(0.35 + 1.5 * smooth(3.7, 4.8, t) - 1.75 * smooth(5.0, 6.4, t), 1.72 + s, 2.75 - 6.75 * g); look.set(-0.45, 1.22, -2.4).lerp(V(0, 5.0, -18), smooth(4.2, 6.2, t));
      mast.cloth.forEach((m, i) => { const k = smooth(5.4, 8.3, t), y = i ? 2 + 6.9 * k : 8.9 - 6.9 * k, p = m.geometry.attributes.position; m.position.set(1.85, y, i ? 0.3 : -0.12); m.visible = i ? k > 0.02 : k < 0.985; for (let n = 0; n < p.count; n++) { const x = p.getX(n) + 1.75; p.setZ(n, Math.sin(t * 3.6 - x * 1.7 + i) * 0.16 * Math.min(1, x)); } p.needsUpdate = true; m.geometry.computeVertexNormals(); });
    }
    cam.position.copy(world(eye)); cam.up.set(0, 1, 0); cam.lookAt(world(look)); cam.rotateZ(-fall * 0.8 + Math.sin(t * 1.7) * 0.012 + thud * 0.4 + (sea ? Math.sin(t * 0.95) * 0.03 : 0)); // الموج يميّل الغرفة

    // ينرش لحظة الضربة، والبركة تتوسع بعد ما تطيح
    if (q >= 0) { cut.value = DRY - (DRY - WET) * smooth(0.02, 0.42, q); poolCut.value = q < 1 ? DRY : 1 - 0.68 * smooth(1, 5.4, q) ** 0.65; if (dt > 0) drops.step(dt); }
    flash.style.opacity = q < 0 ? 0 : Math.max(0, q < 0.07 ? 1 : 0.9 * (1 - (q - 0.07) / 0.6) ** 2 * (q < 0.67));
    if (blur) view.style.filter = q < 0 ? '' : `blur(${curve(BLUR, t).toFixed(1)}px) saturate(${(1 - smooth(BOOM, CLOSED, t) * 0.7).toFixed(2)})`;
    const v = curve(BLINK, t); lids.forEach((e, n) => { e.style.transform = `translateY(${(n ? 1 : -1) * (1 - v) * 100}%)`; });
    eyes.style.backgroundColor = calm ? `rgba(0,0,0,${smooth(7.9, CLOSED, t)})` : `rgba(${40 * (1 - smooth(4, CLOSED, t))},0,0,${q < 0 ? 0 : 0.1 + 0.28 * smooth(2.6, CLOSED, t)})`;
    if (t > CLOSED + 0.3) { finished = true; clean(); done(); return false; }
    return true;
  });

  // تنظيف: لو بدت جولة جديدة قبل ما يخلص. وfade بعد ما تطلع النتيجة ينفتح السواد على القاعدة المحروقة
  const stop = () => { clean(); eyes.remove(); };
  stop.fade = () => { clean(); if (!finished) done(); finished = true; eyes.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 1800, delay: 500, fill: 'both' }).finished.then(() => eyes.remove()).catch(() => {}); };
  return stop;
}
