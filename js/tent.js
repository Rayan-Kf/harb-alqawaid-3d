// أنت القائد داخل الخيمة: تسمع الصاروخ جاي، ينفجر فوقك، القماش يتمزق ويطيح عليك مع الأعمدة والطاولة،
// وتطيح على جنبك وتناظر قاعدتك من الباب ونظرك يغبّش لين تتسكر عيونك.
import * as THREE from 'three';
import { materials } from './textures.js';
import { Builder } from './models.js';
import { buildHall, hasHall, topple } from './hall.js';
import { bloodMaterial, splatMap, poolMap, Drops, DRY, WET } from './blood.js';

const BOOM = 1.25, CLOSED = 6.0;          // ثواني: متى ينفجر، ومتى تتسكر العيون
export const DEATH_SECONDS = 8;           // بعدها تطلع النتيجة، وبينهم سواد
const HALF = 3.4, EAVE = 2.05, RIDGE = 3.9, FRONT = -4.4, BACK = 5.4;
const HIT = new THREE.Vector3(1.5, 3.1, -1.5); // وين ضرب الصاروخ في السقف
const rnd = (n) => (Math.random() - 0.5) * 2 * n;
const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const V = (x, y, z) => new THREE.Vector3(x, y, z);

function paint(w, h, fn) { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), c); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
const mapTex = () => paint(512, 320, (g) => {
  g.fillStyle = '#d9c79a'; g.fillRect(0, 0, 512, 320);
  g.strokeStyle = 'rgba(120,88,48,.45)'; for (let k = 0; k < 9; k++) { g.beginPath(); for (let a = 0; a < 6.4; a += 0.2) { const r = 18 + k * 13 + Math.sin(a * 3 + k) * 8; g.lineTo(150 + Math.cos(a) * r * 1.5, 120 + Math.sin(a) * r); } g.stroke(); }
  g.strokeStyle = 'rgba(40,40,40,.25)'; for (let x = 0; x < 512; x += 40) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 320); g.stroke(); } for (let y = 0; y < 320; y += 40) { g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke(); }
  g.fillStyle = '#23518f'; g.fillRect(196, 262, 120, 34); g.fillStyle = '#a42a1d'; g.fillRect(196, 24, 120, 34);
  g.strokeStyle = '#a42a1d'; g.lineWidth = 5; g.beginPath(); g.moveTo(256, 256); g.quadraticCurveTo(330, 160, 262, 66); g.stroke(); g.beginPath(); g.moveTo(248, 82); g.lineTo(262, 64); g.lineTo(276, 82); g.stroke();
});
const radarTex = () => paint(256, 160, (g) => { g.fillStyle = '#021008'; g.fillRect(0, 0, 256, 160); g.strokeStyle = '#3bd46e'; for (const r of [22, 44, 66]) { g.beginPath(); g.arc(128, 80, r, 0, 7); g.stroke(); } g.fillStyle = '#ff5140'; for (const [x, y] of [[128, 62], [140, 48], [116, 40]]) { g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); } });

// نص السقف وجداره قطعة قماش وحدة: من القمة للحافة للأرض. محاكاة نقاط مربوطة ببعض
class Cloth {
  constructor(side, mat) {
    this.side = side; this.nu = 15; this.nv = 20;
    const { nu, nv } = this, N = (nu + 1) * (nv + 1), slope = Math.hypot(HALF, RIDGE - EAVE), total = slope + EAVE;
    this.p = new Float32Array(N * 3); this.q = new Float32Array(N * 3); this.pin = new Float32Array(N).fill(1e9); this.links = [];
    const uv = new Float32Array(N * 2), col = new Float32Array(N * 3);
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const n = j * (nu + 1) + i, d = (i / nu) * total, z = FRONT + (BACK - FRONT) * (j / nv), k = Math.min(1, d / slope);
      const x = side * HALF * k, y = d <= slope ? RIDGE - (RIDGE - EAVE) * k : EAVE - (d - slope);
      this.p.set([x, y, z], n * 3); uv[n * 2] = d * 0.22; uv[n * 2 + 1] = z * 0.22;
      const h = Math.hypot(x - HIT.x, y - HIT.y, z - HIT.z), burn = 0.18 + 0.82 * smooth(1.0, 2.7, h); col.set([burn, burn * 0.97, burn * 0.93], n * 3);
      // المثبّت: القمة والحافة والأرض. وكل نقطة لها وقت تنفك فيه، والأقرب للضربة أول
      const eave = Math.abs(d - slope) < total / nu / 2;
      if (i === 0) this.pin[n] = side > 0 ? 0.02 + h * 0.055 : 0.3 + h * 0.06; else if (eave) this.pin[n] = side > 0 ? 0.18 + h * 0.1 : 0.75 + h * 0.08; else if (i === nu) this.pin[n] = side > 0 && Math.random() < 0.6 ? 0.5 + Math.random() * 0.5 : 1e8;
    }
    this.q.set(this.p); this.free = new Uint8Array(N); for (let n = 0; n < N; n++) this.free[n] = this.pin[n] === 1e9 ? 1 : 0;
    const link = (a, b) => { const x = this.p[a * 3] - this.p[b * 3], y = this.p[a * 3 + 1] - this.p[b * 3 + 1], z = this.p[a * 3 + 2] - this.p[b * 3 + 2]; this.links.push([a, b, Math.hypot(x, y, z) * 1.012]); };
    const idx = this.idx = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const n = j * (nu + 1) + i;
      if (i < nu) link(n, n + 1); if (j < nv) link(n, n + nu + 1); if (i < nu && j < nv) { link(n, n + nu + 2); idx.push(n, n + nu + 1, n + 1, n + 1, n + nu + 1, n + nu + 2); }
    }
    this.geo = new THREE.BufferGeometry(); this.attr = new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage);
    this.geo.setAttribute('position', this.attr); this.geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); this.geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); this.geo.setIndex(idx);
    this.mesh = new THREE.Mesh(this.geo, mat); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false;
    for (let k = 0; k < 40; k++) this.step(1 / 60, -1, null);
    this.sync();
  }
  // فتحة ممزقة مكان الضربة، والقماش حولها ينقذف
  tear() {
    const P = this.p, near = (n) => Math.hypot(P[n * 3] - HIT.x, P[n * 3 + 1] - HIT.y, P[n * 3 + 2] - HIT.z), keep = [];
    // والجزء اللي فوق الباب يتمزق ويطير، فالباقي يطيح عليك وقدامك فتحة تشوف منها
    const row = this.nu + 1, lost = (n) => near(n) < 0.95 || (P[n * 3 + 2] < -1.15 + Math.sin(n * 12.9) * 0.4 && n % row < this.nu * 0.8);
    for (let k = 0; k < this.idx.length; k += 3) { const t = this.idx.slice(k, k + 3); if (!t.some(lost)) keep.push(...t); }
    this.geo.setIndex(keep);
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
export function tentDeath({ scene, director, effects, audio, view, blur, pos, flag, look: dress, frame, done }) {
  const M = materials(), root = new THREE.Group(), trash = [], own = (x) => { trash.push(x); return x; };
  root.position.set(pos.x, 0.46, pos.z); scene.add(root);
  const cloth = own(M.canvas.player.clone()); cloth.side = THREE.DoubleSide; cloth.vertexColors = true; cloth.emissive = new THREE.Color(0x6b5230); cloth.emissiveIntensity = 0.5;
  const home = dress?.now.tent, grand = hasHall(home); if (home === 'tent1') { cloth.map = null; cloth.color.set(0xe9dcc0); }
  const sheets = grand ? [] : [new Cloth(-1, cloth), new Cloth(1, cloth)]; for (const s of sheets) { root.add(s.mesh); trash.push(s.geo); }

  // الواجهة وفيها الباب، والخلفية. وكل وحدة تطيح من قاعدتها
  const gable = (door) => {
    const s = new THREE.Shape(); s.moveTo(-HALF, 0); s.lineTo(-HALF, EAVE); s.lineTo(0, RIDGE); s.lineTo(HALF, EAVE); s.lineTo(HALF, 0); s.lineTo(-HALF, 0);
    if (door) { const h = new THREE.Path(); h.moveTo(-1.25, 0.02); h.lineTo(1.25, 0.02); h.lineTo(0.95, 2.45); h.lineTo(-0.95, 2.45); s.holes.push(h); }
    const g = own(new THREE.ShapeGeometry(s)), uv = g.attributes.uv, white = new Float32Array(uv.count * 3).fill(0.92);
    for (let n = 0; n < uv.count; n++) uv.setXY(n, uv.getX(n) * 0.22, uv.getY(n) * 0.22); g.setAttribute('color', new THREE.BufferAttribute(white, 3));
    const m = new THREE.Mesh(g, cloth); m.castShadow = m.receiveShadow = true; root.add(m); return m;
  };
  const front = grand ? new THREE.Group() : gable(true), back = grand ? new THREE.Group() : gable(false); front.position.z = FRONT; back.position.z = BACK;
  const built = (fn, shadow = true) => { const b = new Builder(); fn(b); const g = b.build(); g.traverse((m) => { if (m.isMesh) { trash.push(m.geometry); m.castShadow = shadow; } }); root.add(g); return g; };
  if (!grand) built((b) => { b.box(HALF * 2 + 0.6, 0.06, BACK - FRONT + 0.4, M.bag, 0, 0, (BACK + FRONT) / 2, { r: 0 }); b.box(1.9, 0.05, 5, M.paintDark, 0, 0.03, -1.4, { r: 0 }); });

  let hall = null;
  // أغراض الخيمة، وكلها تنقذف: { m, v, w, h } السرعة واللف ونص الارتفاع
  const late = [], bodies = [], body = (m, h, push = 1, wait = 0) => { bodies.push({ m, h, push, wait, v: V(0, 0, 0), w: V(0, 0, 0), live: false }); return m; };
  const at = (g, x, y, z, ry = 0) => { g.position.set(x, y, z); g.rotation.y = ry; return g; };
  const std = (o) => own(new THREE.MeshStandardMaterial(o)), plane = (w, h, mat) => { const m = new THREE.Mesh(own(new THREE.PlaneGeometry(w, h)), mat); m.receiveShadow = true; root.add(m); return m; };
  if (grand) hall = buildHall(home, dress, { built, body: (g, h, push, wait) => { late.push([g, h, push, wait]); return g; } });
  body(at(built((b) => { b.box(2.5, 0.07, 1.25, M.crate, 0, 0, 0); for (const x of [-1.1, 1.1]) for (const z of [-0.5, 0.5]) b.box(0.07, 0.82, 0.07, M.paintDark, x, -0.44, z, { r: 0 }); }), -0.35, 0.87, -0.7, 0.06), 0.1, 0.55);
  const map = body(plane(1.35, 0.84, std({ map: own(mapTex()), roughness: 0.9, side: THREE.DoubleSide })), 0.03, 1.5); map.rotation.set(-Math.PI / 2, 0, 0.12); map.position.set(-0.6, 0.915, -0.68);
  const laptop = built((b) => { b.box(0.56, 0.035, 0.38, M.dark, 0, 0, 0); b.box(0.56, 0.38, 0.03, M.dark, 0, 0.19, -0.2, { rx: -0.2 }); }); const lcd = plane(0.5, 0.32, std({ color: 0, emissive: 0xffffff, emissiveMap: own(radarTex()), emissiveIntensity: 1.1 })); laptop.add(lcd); lcd.position.set(0, 0.195, -0.178); lcd.rotation.x = -0.2;
  body(at(laptop, 0.52, 0.93, -0.72, -0.2), 0.06, 1.7);
  body(at(built((b) => { b.box(0.5, 0.34, 0.32, M.paint.player, 0, 0, 0); b.cyl(0.05, 0.05, 0.05, M.steel, -0.13, 0.03, 0.17, { axis: 'z' }); b.box(0.2, 0.12, 0.02, M.dark, 0.1, 0.04, 0.165); b.cyl(0.008, 0.012, 1.1, M.dark, 0.2, 0.7, -0.08, { seg: 5 }); }), -1.32, 1.08, -0.85, 0.35), 0.18, 1.4);
  body(at(built((b) => { b.cyl(0.05, 0.045, 0.11, M.steel, 0, 0, 0); }), 0.12, 0.965, -0.35), 0.05, 2);
  for (const [x, y, z, r] of [[-2.65, 0.42, -2.7, 0.1], [-2.6, 1.13, -2.75, 0.35], [2.6, 0.42, -3.1, -0.2]]) body(at(built((b) => { b.box(1.05, 0.7, 0.75, grand ? hall.chest.box : M.crate, 0, 0, 0); b.box(1.08, 0.06, 0.78, grand ? hall.chest.band : M.paintDark, 0, 0.16, 0); }), x, y, z, r), 0.36, 0.7);
  body(at(built((b) => { b.box(0.85, 0.1, 2.1, M.bag, 0, 0, 0); b.box(0.7, 0.13, 0.4, M.white, 0, 0.1, 0.8); for (const z of [-0.9, 0.9]) b.box(0.8, 0.36, 0.05, M.steel, 0, -0.2, z, { r: 0 }); }), 2.7, 0.44, 0.1), 0.1, 0.4);
  // علم اللاعب على سارية جنب الباب
  const pole = built((b) => { b.cyl(0.025, 0.03, 2.7, M.steel, 0, 0, 0, { seg: 8 }); b.cyl(0.22, 0.26, 0.08, M.dark, 0, -1.32, 0); });
  const cv = document.createElement('canvas'); cv.width = 450; cv.height = 267; flag(cv); const ft = own(new THREE.CanvasTexture(cv)); ft.colorSpace = THREE.SRGBColorSpace;
  const banner = plane(1.25, 0.74, std({ map: ft, roughness: 0.9, side: THREE.DoubleSide })); pole.add(banner); banner.position.set(-0.64, 0.92, 0); body(at(pole, -1.45, 1.4, -3.5, 0.15), 0.06, 0.8, 0.15);
  // أعمدة الخيمة
  if (!grand) for (const [x, z, h, wait] of [[0, -3.9, RIDGE, 0.3], [0, 4.9, RIDGE, 0.5], [-HALF, -1.5, EAVE, 0.45], [HALF, -1.5, EAVE, 0.05], [-HALF, 2.5, EAVE, 0.6], [HALF, 2.5, EAVE, 0.3]]) body(at(built((b) => b.cyl(0.045, 0.05, h, M.steel, 0, 0, 0, { seg: 8 })), x, h / 2, z), 0.06, 0.25, wait);
  if (!grand) body(at(built((b) => b.cyl(0.05, 0.05, BACK - FRONT, M.steel, 0, 0, 0, { axis: 'z', seg: 8 })), 0, RIDGE - 0.07, (BACK + FRONT) / 2), 0.07, 0.3, 0.12);
  const paper = std({ color: 0xe9e2cc, roughness: 0.95, side: THREE.DoubleSide }), sheetsOfPaper = [];
  for (let n = 0; n < 16; n++) { const m = plane(0.21, 0.29, paper); m.position.set(-0.35 + rnd(1.1), 0.915 + n * 0.0015, -0.7 + rnd(0.45)); m.rotation.set(-Math.PI / 2, 0, rnd(1)); sheetsOfPaper.push({ m, v: V(0, 0, 0), s: Math.random() * 9 }); }
  // الفانوس يتأرجح
  const lamp = new THREE.Group(); lamp.position.set(-0.35, RIDGE - 0.12, -0.9); root.add(lamp);
  const bulb = built((b) => { if (grand) { hall.lamp(b); return; } b.cyl(0.008, 0.008, 0.95, M.dark, 0, -0.47, 0, { seg: 4 }); b.cyl(0.1, 0.12, 0.06, M.dark, 0, -0.96, 0); b.cyl(0.085, 0.085, 0.17, M.lens, 0, -1.08, 0); b.cyl(0.12, 0.1, 0.05, M.dark, 0, -1.19, 0); }, false); lamp.add(bulb);
  let swing = 0.05, sv = 0; const glow = V(0, 0, 0);
  effects.hold = { pos: glow, power: 0 };

  const flash = document.createElement('div'), eyes = document.createElement('div'), lids = [document.createElement('i'), document.createElement('i')];
  // الدم يطرطش على كل شي حولك ويبقى مكانه: القماش والواجهة والأرض والأغراض
  const cut = { value: DRY }, poolCut = { value: DRY }, U = 0.22, slope = Math.hypot(HALF, RIDGE - EAVE) + EAVE, deep = BACK - FRONT, up = -Math.PI / 2;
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
  const drops = own(new Drops(root, 420, 0.085));
  flash.className = 'death-flash'; eyes.className = 'death-eyes'; eyes.append(...lids); document.body.append(eyes, flash);
  audio.incoming(BOOM);

  const t0 = performance.now(), head = V(0.35, 1.72, 2.5), look = V(0, 0, 0), world = (v) => root.localToWorld(v.clone()), last = { t: 0 };
  let boomed = false, finished = false, gone = false;
  const BLINK = [[0, 0], [3.3, 0], [3.65, 0.75], [4.0, 0.2], [4.6, 0.28], [4.95, 0.9], [5.3, 0.45], [CLOSED, 1], [99, 1]], BLUR = [[0, 0], [BOOM, 0], [BOOM + 0.1, 6], [2.0, 5], [2.9, 1], [3.8, 5], [4.5, 2], [5.4, 10], [CLOSED, 14], [99, 14]];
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
    if (gone) return; gone = true;
    scene.remove(root); for (const x of trash) x.dispose(); effects.hold = null; view.style.filter = ''; flash.remove();
  }

  director.playScene((cam) => {
    if (gone) return false;
    const t = (performance.now() - t0) / 1000, dt = Math.min(0.05, t - last.t), q = t - BOOM; last.t = t;
    frame();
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
      sv += (-swing * 11 - sv * 0.5 + (t > 0.4 && !boomed ? rnd(5) : 0)) * dt; swing += sv * dt; lamp.rotation.z = swing; lamp.rotation.x = swing * 0.6;
      if (boomed) { lamp.position.y = Math.max(0.35, lamp.position.y - Math.max(0, q - 0.12) * dt * 7); if (q < dt * 1.5) sv += 6; }
      if (boomed && Math.random() < 0.5) { const w = world(V(rnd(2.4), 0.3 + Math.random() * 1.6, -1 + rnd(2.6))); effects.smoke.emit({ x: w.x, y: w.y, z: w.z, vx: rnd(0.25), vy: -0.05 + rnd(0.15), vz: rnd(0.25), life: 1.6 + Math.random() * 1.6, size: 0.5, sizeEnd: 1.7, color: hall ? hall.dust : [0.5, 0.42, 0.32], alpha: 0.2 }); }
      if (q > 0.3 && Math.random() < 0.55) { const w = world(V(rnd(3), 0.2 + Math.random() * 2, -2 + rnd(2.5))); effects.fire.emit({ x: w.x, y: w.y, z: w.z, vx: rnd(0.5), vy: 0.5 + Math.random() * 0.8, vz: rnd(0.4), life: 1 + Math.random() * 1.4, size: 0.045, color: [6, 2.4, 0.6], colorEnd: [2, 0.3, 0.05] }); }
    }
    root.updateMatrixWorld(); bulb.children[0].localToWorld(glow.set(0, -1.05, 0)); if (boomed) glow.copy(world(V(1.6, 1.2, -3)));
    effects.hold.power = boomed ? 7 + Math.random() * 6 + Math.max(0, 1 - q) * 30 : 9 + rnd(t > 0.5 ? 3 : 0.4);
    cloth.emissiveIntensity = boomed ? 0.35 + Math.random() * 0.12 : 0.5;

    // من الطاولة والباب، لفوق وين الصوت، ثم للأرض
    const up = smooth(0.4, 0.95, t) * (1 - smooth(0.05, 0.5, q));
    look.set(-0.35 + 1.75 * up, 1.15 + 1.75 * up, -2.6 + 0.9 * up).lerp(V(-0.9, 0.95, -7), smooth(0.1, 1.1, q));
    cam.position.copy(world(eye)); cam.up.set(0, 1, 0); cam.lookAt(world(look)); cam.rotateZ(-fall * 1.05 + Math.sin(t * 1.7) * 0.012 + thud * 0.4);

    // ينرش لحظة الضربة، والبركة تتوسع بعد ما تطيح
    if (q >= 0) { cut.value = DRY - (DRY - WET) * smooth(0.02, 0.42, q); poolCut.value = q < 1 ? DRY : 1 - 0.68 * smooth(1, 5.4, q) ** 0.65; if (dt > 0) drops.step(dt); }
    flash.style.opacity = q < 0 ? 0 : Math.max(0, q < 0.07 ? 1 : 0.9 * (1 - (q - 0.07) / 0.6) ** 2 * (q < 0.67));
    if (blur) view.style.filter = q < 0 ? '' : `blur(${curve(BLUR, t).toFixed(1)}px) saturate(${(1 - smooth(BOOM, CLOSED, t) * 0.7).toFixed(2)})`;
    const v = curve(BLINK, t); lids.forEach((e, n) => { e.style.transform = `translateY(${(n ? 1 : -1) * (1 - v) * 100}%)`; });
    eyes.style.backgroundColor = `rgba(${40 * (1 - smooth(4, CLOSED, t))},0,0,${q < 0 ? 0 : 0.1 + 0.28 * smooth(2.6, CLOSED, t)})`;
    if (t > CLOSED + 0.3) { finished = true; clean(); done(); return false; }
    return true;
  });

  // تنظيف: لو بدت جولة جديدة قبل ما يخلص. وfade بعد ما تطلع النتيجة ينفتح السواد على القاعدة المحروقة
  const stop = () => { clean(); eyes.remove(); };
  stop.fade = () => { clean(); if (!finished) done(); finished = true; eyes.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 1800, delay: 500, fill: 'both' }).finished.then(() => eyes.remove()).catch(() => {}); };
  return stop;
}
