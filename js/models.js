// مجسّمات المنصات والخيام والأسلحة. كل مجسّم يندمج في قطع قليلة حسب الخامة عشان يكون مفصّل وخفيف.
import * as THREE from 'three';
import { DUO, JET2 } from './layout.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { materials, runwayTex } from './textures.js';
import { ARMS, useRide } from './arms.js';
import { drawJet } from './jets.js';
import { seaAirfield, sinkCarrier } from './fleet.js';
import { bigAirfield } from './air.js';

// أي مستوى من كل سلاح وأي طيارة عند كل طرف. يتغير من المتجر، و0 هو الأساسي
const first = () => ({ AIR_DEFENSE: 0, RADAR: 0, DRONE_PAD: 0, MISSILE_LAUNCHER: 0, JET: 0, AIR: 0 });
export const GEN = { player: first(), enemy: first() };

export const MATERIALS = { get charred() { return materials().charred; } };
const TEAM_KEY = (team) => (team === 0xff4a3a ? 'enemy' : 'player');

// إسقاط الخامة حسب المقاس الحقيقي عشان ما تتمطط
function boxUV(g, scale, off) {
  const p = g.attributes.position, uv = new Float32Array(p.count * 2);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1).sub(a); c.fromBufferAttribute(p, i + 2).sub(a);
    b.cross(c); const x = Math.abs(b.x), y = Math.abs(b.y), z = Math.abs(b.z);
    for (let k = 0; k < 3; k++) {
      const px = p.getX(i + k), py = p.getY(i + k), pz = p.getZ(i + k);
      const u = x > y && x > z ? pz : px, v = y >= x && y > z ? pz : py;
      uv[(i + k) * 2] = u * scale + off; uv[(i + k) * 2 + 1] = v * scale + off * 1.7;
    }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

export class Builder {
  constructor() { this.parts = new Map(); this.n = 0; }
  add(geo, mat, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, uv = 0.13, keepUV = false } = {}) {
    let g = geo.index ? geo.toNonIndexed() : geo;
    if (!keepUV) boxUV(g, uv, (this.n++ * 0.37) % 1);
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
    if (!this.parts.has(mat)) this.parts.set(mat, []);
    this.parts.get(mat).push(g);
    return this;
  }
  box(w, h, d, mat, x, y, z, o = {}) {
    const m = Math.min(w, h, d), r = o.r ?? (m > 0.3 ? Math.min(0.09, m * 0.16) : 0);
    return this.add(r ? new RoundedBoxGeometry(w, h, d, 1, r) : new THREE.BoxGeometry(w, h, d), mat, { x, y, z, ...o });
  }
  cyl(r1, r2, h, mat, x, y, z, o = {}) {
    const g = new THREE.CylinderGeometry(r1, r2, h, o.seg || 14, 1, !!o.open);
    if (o.axis === 'x') g.rotateZ(Math.PI / 2); if (o.axis === 'z') g.rotateX(-Math.PI / 2);
    return this.add(g, mat, { x, y, z, ...o });
  }
  // شكل دوراني على محور z، ومقدمته باتجاه -z
  lathe(pts, mat, x = 0, y = 0, z = 0, seg = 20, o = {}) {
    // الوجه لازم يكون لبرا مهما كان ترتيب النقاط، وإلا الجسم يبان مجوّف
    let turn = 0; for (let i = 1; i < pts.length; i++) turn += (pts[i][0] + pts[i - 1][0]) * (pts[i][1] - pts[i - 1][1]); if (turn < 0) pts = [...pts].reverse();
    const g = new THREE.LatheGeometry(pts.map(([r, h]) => new THREE.Vector2(r, h)), seg); g.rotateX(-Math.PI / 2);
    return this.add(g, mat, { x, y, z, ...o });
  }
  geometries() {
    if (this.done) return this.done;
    this.done = [...this.parts].map(([mat, list]) => {
      const n = list.reduce((s, g) => s + g.attributes.position.count, 0);
      const out = new THREE.BufferGeometry();
      for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2]]) {
        const arr = new Float32Array(n * size); let o = 0;
        for (const g of list) { arr.set(g.attributes[name].array, o); o += g.attributes[name].array.length; }
        if (name === 'normal') for (let i = 0; i < arr.length; i += 3) if (!(arr[i] ** 2 + arr[i + 1] ** 2 + arr[i + 2] ** 2 > 1e-6)) { arr[i] = arr[i + 2] = 0; arr[i + 1] = 1; } // وجه مساحته صفر يطلع بقع سودا
        out.setAttribute(name, new THREE.BufferAttribute(arr, size));
      }
      // حدود كل قطعة ومركزها، عشان نقدر نركّبها وحدة وحدة وقت البناء
      let start = 0;
      out.userData.parts = list.map((g) => { g.computeBoundingBox(); const c = g.boundingBox.getCenter(new THREE.Vector3()), count = g.attributes.position.count; start += count; return { start: start - count, count, c: [c.x, c.y, c.z] }; });
      return [mat, out];
    });
    return this.done;
  }
  build() {
    const g = new THREE.Group();
    for (const [mat, geo] of this.geometries()) { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; g.add(m); }
    if (this.moves) g.userData.moves = this.moves; return g;
  }
}

// نبني كل شكل مرة وحدة ونعيد استخدامه
const cache = new Map();
export function piece(key, fn) {
  if (!cache.has(key)) { const b = new Builder(); fn(b); cache.set(key, b); }
  return cache.get(key).build();
}

export function lamp(color, x, y, z, s = 0.16) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(s, 8, 6), new THREE.MeshStandardMaterial({ color: 0x111111, emissive: color, emissiveIntensity: 2.6 }));
  m.position.set(x, y, z); return m;
}

// يعلّم قطع تتحرك وقت المشي (كفر، رجل تثبيت، جنزير)، عشان عرض المتجر يفصلها ويحركها. باقي اللعبة ما يتأثر
export function moving(b, kind, at, fn) { const was = new Map([...b.parts].map(([m, l]) => [m, l.length])); fn(); (b.moves ||= []).push({ kind, ...at, list: [...b.parts].map(([m, l]) => [m, was.get(m) || 0, l.length]).filter(([, a, z]) => z > a) }); }
export function wheel(b, M, x, z, r = 0.74, w = 0.6) { moving(b, 'wheel', { x, y: r, z, r }, () => drawWheel(b, M, x, z, r, w)); }
function drawWheel(b, M, x, z, r, w) {
  const s = Math.sign(x), e = r * 0.86;
  const g = new THREE.LatheGeometry([[r * 0.55, -w / 2], [e, -w / 2], [r, -w * 0.32], [r, w * 0.32], [e, w / 2], [r * 0.55, w / 2]].map(([a, h]) => new THREE.Vector2(a, h)), 20);
  g.rotateZ(Math.PI / 2); b.add(g, M.tire, { x, y: r, z, uv: 0.9 });
  b.cyl(r * 0.56, r * 0.5, w * 0.7, M.paintDark, x + s * 0.03, r, z, { axis: 'x' });
  b.cyl(r * 0.2, r * 0.24, w * 1.05, M.steel, x + s * 0.03, r, z, { axis: 'x', seg: 8 });
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; b.cyl(0.045, 0.045, w * 0.86, M.steel, x + s * 0.03, r + Math.cos(a) * r * 0.36, z + Math.sin(a) * r * 0.36, { axis: 'x', seg: 5 }); }
}

// شاحنة عسكرية: كابينة وشاصي وعجلات. مقدمتها باتجاه -z
export function truck(b, M, P, { front, rear, axles }) {
  const len = rear - front, cz = (front + rear) / 2, cab = front + 1.15;
  b.box(1.0, 0.42, len, M.dark, 0, 1.06, cz);
  b.box(3.0, 0.22, len - 2.5, P, 0, 1.5, cz + 1.25);
  // الكابينة
  b.box(3.0, 1.0, 2.3, P, 0, 1.72, cab, { r: 0.14 });
  b.box(2.8, 1.0, 1.9, P, 0, 2.6, cab + 0.18, { r: 0.16 });
  b.box(2.5, 0.72, 0.1, M.glass, 0, 2.62, cab - 0.78, { rx: 0.1 });
  b.box(0.1, 0.8, 0.14, P, 0, 2.62, cab - 0.82, { rx: 0.1 });
  for (const s of [-1, 1]) {
    b.box(0.08, 0.6, 1.0, M.glass, s * 1.39, 2.66, cab + 0.12);
    b.box(0.06, 1.5, 0.05, M.dark, s * 1.52, 1.95, cab + 0.72); b.box(0.05, 0.07, 0.26, M.steel, s * 1.54, 1.98, cab + 0.5);
    b.box(0.12, 0.62, 0.3, M.dark, s * 1.78, 2.7, cab - 0.85); b.box(0.4, 0.05, 0.05, M.steel, s * 1.58, 2.9, cab - 0.85);
    b.cyl(0.17, 0.17, 0.1, M.lens, s * 1.12, 1.55, front - 0.03, { axis: 'z' }); b.cyl(0.22, 0.22, 0.08, M.dark, s * 1.12, 1.55, front - 0.01, { axis: 'z' });
    b.box(0.3, 0.12, 0.06, M.red, s * 1.25, 1.32, rear + 0.02);
    b.box(0.62, 0.1, len - 2.6, P, s * 1.4, 1.62, cz + 1.2);
    b.box(0.5, 0.05, 0.4, M.steel, s * 1.45, 0.95, cab + 0.5);
    b.box(0.04, 0.5, 0.6, M.tire, s * 1.4, 0.85, rear - 0.05, { rx: 0.05 });
  }
  b.box(3.05, 0.34, 0.34, M.dark, 0, 1.1, front - 0.08);
  for (let i = 0; i < 6; i++) b.box(1.6, 0.05, 0.05, M.dark, 0, 1.45 + i * 0.1, front - 0.02);
  b.cyl(0.3, 0.3, 0.08, P, 0.6, 3.14, cab + 0.3); b.cyl(0.02, 0.03, 1.9, M.dark, -1.2, 3.9, cab + 0.8, { seg: 5 });
  b.cyl(0.13, 0.13, 1.9, M.steel, 1.3, 2.5, front + 2.5); b.box(0.5, 0.6, 1.1, M.paintDark, 1.45, 1.05, cz + 0.2); b.cyl(0.34, 0.34, 1.2, P, -1.4, 1.0, cz + 0.2, { axis: 'z' });
  b.box(2.6, 1.3, 0.4, M.paintDark, 0, 2.2, front + 2.55);
  for (const z of axles) for (const s of [-1, 1]) wheel(b, M, s * 1.36, z);
}

export function jacks(b, M, zs) { for (const z of zs) for (const s of [-1, 1]) { b.box(0.7, 0.2, 0.24, M.paintDark, s * 1.75, 1.15, z); moving(b, 'leg', {}, () => { b.cyl(0.11, 0.11, 1.2, M.steel, s * 2.0, 0.65, z, { seg: 8 }); b.cyl(0.36, 0.42, 0.12, M.steel, s * 2.0, 0.07, z); }); } }

function fins(b, mat, { n = 4, r, z, span, chord, sweep = 0.4, off = Math.PI / 4 }) {
  for (let i = 0; i < n; i++) {
    const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(span, chord * sweep); sh.lineTo(span, chord); sh.lineTo(0, chord);
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: false }); g.translate(r, 0, -0.025); g.rotateX(Math.PI / 2); // الوتر على z
    g.rotateZ((i / n) * Math.PI * 2 + off); b.add(g, mat, { z });
  }
}

function missileBody(b, M, T, L = 7.2, r = 0.46) {
  const n = 1.9;
  const og = []; for (let i = 0; i <= 8; i++) { const t = i / 8; og.push([r * Math.pow(t, 0.62) + 0.001, L / 2 - t * n]); }
  b.lathe(og, M.paintDark, 0, 0, 0, 22);
  b.lathe([[r, L / 2 - n], [r, -L / 2 + 0.7], [r * 1.02, -L / 2 + 0.68], [r * 1.02, -L / 2 + 0.05], [r * 0.7, -L / 2], [0.001, -L / 2]], M.white, 0, 0, 0, 22);
  b.lathe([[r + 0.012, L / 2 - n - 0.25], [r + 0.012, L / 2 - n - 0.6]], T, 0, 0, 0, 22);
  b.lathe([[r + 0.008, 0.02], [r + 0.008, -0.05]], M.dark, 0, 0, 0, 22); b.lathe([[r + 0.008, -1.62], [r + 0.008, -1.68]], M.dark, 0, 0, 0, 22);
  b.box(0.12, 0.08, L * 0.55, M.paintDark, 0, r + 0.02, 0.6);
  b.lathe([[r * 0.42, -L / 2 + 0.1], [r * 0.72, -L / 2 - 0.35], [r * 0.68, -L / 2 - 0.35], [r * 0.36, -L / 2 + 0.1]], M.dark, 0, 0, 0, 16);
  fins(b, M.paintDark, { r: r * 0.95, z: L / 2 - 1.35, span: 0.62, chord: 1.2, sweep: 0.55 });
}

export function makeMissileLauncher(team) {
  const k = TEAM_KEY(team), M = materials(), P = M.paint[k];
  const g = piece('ml-' + k, (b) => {
    truck(b, M, P, { front: -6, rear: 5.4, axles: [-4.6, -2.7, 2.2, 3.9] });
    jacks(b, M, [-1.2, 4.9]);
    b.box(0.5, 0.9, 5.2, P, -1.2, 2.05, 1.2); b.box(0.5, 0.9, 5.2, P, 1.2, 2.05, 1.2);
    for (const s of [-1, 1]) { b.box(0.3, 1.1, 0.7, M.paintDark, s * 0.85, 2.1, 4.7); b.cyl(0.13, 0.13, 2.4, M.steel, s * 0.5, 1.95, 1.6, { axis: 'z' }); }
  });
  const pivot = new THREE.Group(); pivot.position.set(0, 2.2, 4.7);
  pivot.add(piece('ml-arm-' + k, (b) => {
    b.box(0.35, 0.35, 7.4, P, -0.42, 0.05, -3.4); b.box(0.35, 0.35, 7.4, P, 0.42, 0.05, -3.4);
    for (let i = 0; i < 7; i++) b.box(0.8, 0.16, 0.2, M.paintDark, 0, 0.05, -0.3 - i * 1.05);
    for (const z of [-1.4, -4.6]) { b.box(1.3, 0.3, 0.35, M.paintDark, 0, 0.32, z); for (const s of [-1, 1]) b.box(0.16, 0.7, 0.35, M.paintDark, s * 0.6, 0.62, z, { rz: s * 0.25 }); }
    b.box(1.5, 0.9, 0.3, P, 0, 0.5, 0.75);
  }));
  const missile = piece('ml-msl-' + k, (b) => missileBody(b, M, M.team[k]));
  missile.position.set(0, 0.88, -3.2); pivot.add(missile); pivot.rotation.x = 0.95; g.add(pivot);
  const l = lamp(0x40ff70, 1.1, 3.3, -4.2); g.add(l);
  return { group: g, parts: { pivot, missile, lamp: l }, kind: 'MISSILE_LAUNCHER' };
}

export function makeDroneMesh(team, scale = 1) {
  const k = TEAM_KEY(team), M = materials();
  const g = piece('drone-' + k, (b) => {
    // جناح دلتا بسماكة، وجسم أسطواني ومحرك خلفي
    const sh = new THREE.Shape(); sh.moveTo(0, 1.35); sh.lineTo(0.3, 1.05); sh.lineTo(1.75, -0.75); sh.lineTo(1.75, -1.2); sh.lineTo(0.4, -1.15); sh.lineTo(-0.4, -1.15); sh.lineTo(-1.75, -1.2); sh.lineTo(-1.75, -0.75); sh.lineTo(-0.3, 1.05);
    const w = new THREE.ExtrudeGeometry(sh, { depth: 0.07, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.04, bevelSegments: 2 }); w.rotateX(-Math.PI / 2);
    b.add(w, M.drone, { uv: 0.3 });
    b.lathe([[0.001, 1.85], [0.1, 1.78], [0.2, 1.55], [0.26, 1.1], [0.27, -0.7], [0.2, -1.25], [0.001, -1.27]], M.drone, 0, 0.1, 0, 16, { uv: 0.3 });
    b.lathe([[0.262, 0.95], [0.27, 0.7]], M.team[k], 0, 0.1, 0, 16);
    for (const s of [-1, 1]) { b.box(0.05, 0.75, 0.42, M.drone, s * 1.77, 0.05, 0.98); b.box(0.5, 0.03, 0.05, M.dark, s * 1.1, 0.13, 1.1); b.cyl(0.09, 0.09, 0.3, M.steel, s * 0.22, 0.12, 1.2, { axis: 'x', seg: 8 }); }
    b.box(0.26, 0.24, 0.3, M.dark, 0, 0.12, 1.25); b.cyl(0.05, 0.05, 0.3, M.steel, 0, 0.12, 1.5, { axis: 'z', seg: 8 }); b.cyl(0.04, 0.04, 0.14, M.white, 0, 0.42, -0.3, { seg: 8 });
  });
  const prop = new THREE.Group(); prop.position.set(0, 0.12, 1.62);
  prop.add(piece('prop', (b) => { b.box(1.1, 0.06, 0.02, M.dark, 0, 0, 0, { rx: 0.3 }); b.cyl(0.02, 0.07, 0.14, M.steel, 0, 0, 0.05, { axis: 'z', seg: 8 }); }));
  const disc = new THREE.Mesh(new THREE.CircleGeometry(0.58, 20), new THREE.MeshBasicMaterial({ color: 0x222222, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false }));
  prop.add(disc); g.add(prop); g.scale.setScalar(scale); g.userData.prop = prop; g.userData.disc = disc;
  return g;
}

export function makeDronePad(team) {
  const k = TEAM_KEY(team), M = materials(), P = M.paint[k];
  const g = piece('dp-' + k, (b) => {
    truck(b, M, P, { front: -5.6, rear: 4.6, axles: [-4.2, 1.6, 3.2] }); jacks(b, M, [-1.6, 4.2]);
    b.box(3.1, 0.5, 6.2, P, 0, 1.86, 1.4); for (const s of [-1, 1]) for (let i = 0; i < 6; i++) b.box(0.1, 0.55, 0.12, M.paintDark, s * 1.57, 1.86, -1.2 + i * 1.05);
    b.box(1.0, 0.7, 0.9, M.crate, 1.0, 2.45, -1.0); b.box(0.8, 0.5, 0.7, M.crate, -1.0, 2.35, -1.0);
  });
  const pivot = new THREE.Group(); pivot.position.set(0, 2.2, 4.0);
  pivot.add(piece('dp-rail-' + k, (b) => {
    for (const s of [-1, 1]) { b.box(0.14, 0.2, 5.6, M.steel, s * 0.32, 0.2, -2.6); b.cyl(0.06, 0.06, 1.6, M.steel, s * 0.5, -0.1, -2.4, { rx: 0.5, seg: 8 }); }
    for (let i = 0; i < 7; i++) b.box(0.7, 0.08, 0.1, M.paintDark, 0, 0.18, -0.2 - i * 0.82);
    b.cyl(0.13, 0.13, 1.7, M.red, 0, 0.42, -0.6, { axis: 'z' });
  }));
  const drone = makeDroneMesh(team, 1.25); drone.userData.disc.visible = false; drone.position.set(0, 0.62, -3.0); pivot.add(drone); pivot.rotation.x = 0.28; g.add(pivot);
  const rack = new THREE.Group();
  rack.add(piece('dp-rack', (b) => { for (const s of [-1, 1]) { b.box(3.0, 0.12, 0.12, M.steel, s * 4, 0.55, -1); b.box(3.0, 0.12, 0.12, M.steel, s * 4, 0.55, 1); for (const q of [-1, 1]) for (const z of [-1, 1]) b.box(0.1, 0.55, 0.1, M.steel, s * 4 + q * 1.3, 0.28, z); } }));
  for (const s of [-1, 1]) { const d = makeDroneMesh(team, 0.95); d.userData.disc.visible = false; d.position.set(s * 4, 0.75, 0); rack.add(d); }
  g.add(rack);
  const l = lamp(0x40ff70, 1.1, 3.3, -3.8); g.add(l);
  return { group: g, parts: { pivot, drone, lamp: l, rack }, kind: 'DRONE_PAD' };
}

export function makeRadar(team) {
  const k = TEAM_KEY(team), M = materials(), P = M.paint[k];
  const g = piece('rd-' + k, (b) => {
    truck(b, M, P, { front: -5.4, rear: 4.6, axles: [-4.0, 1.6, 3.2] }); jacks(b, M, [-1.6, 4.2]);
    b.box(3.0, 1.9, 3.0, P, 0, 2.55, -0.9); b.box(0.9, 1.4, 0.06, M.paintDark, 0.7, 2.4, 0.62); b.box(1.0, 0.7, 0.08, M.dark, -0.8, 2.8, 0.62);
    for (let i = 0; i < 5; i++) b.box(0.9, 0.05, 0.06, M.steel, -0.8, 2.55 + i * 0.12, 0.66);
    b.box(1.3, 0.8, 0.9, M.paintDark, -0.5, 3.8, -1.4); b.cyl(1.15, 1.35, 0.5, M.paintDark, 0, 1.85, 2.6); b.cyl(0.55, 0.7, 1.2, M.steel, 0, 2.6, 2.6);
    // مولّد كهرباء وكيابل
    b.box(1.6, 1.2, 2.4, P, 4.4, 0.95, 1.5); b.box(1.2, 0.7, 0.06, M.dark, 4.4, 1.0, 0.28); b.cyl(0.08, 0.08, 0.7, M.steel, 4.9, 1.8, 2.2); for (const s of [-1, 1]) wheel(b, M, 4.4 + s * 0.85, 1.6, 0.4, 0.3);
    b.cyl(0.06, 0.06, 2.6, M.dark, 2.7, 0.1, 1.5, { axis: 'x', seg: 6 });
  });
  const head = new THREE.Group(); head.position.set(0, 3.2, 2.6);
  head.add(piece('rd-head-' + k, (b) => {
    b.box(1.5, 0.5, 1.3, M.paintDark, 0, 0.2, 0);
    b.box(6.2, 3.7, 0.5, P, 0, 2.35, -0.25, { rx: 0.22 }); b.box(5.8, 3.3, 0.06, M.array, 0, 2.29, -0.54, { rx: 0.22, uv: 0.34 });
    b.box(6.0, 0.35, 0.3, M.array, 0, 4.42, 0.1, { rx: 0.22, uv: 0.34 });
    for (const s of [-1, 1]) { b.cyl(0.08, 0.08, 2.7, M.steel, s * 1.4, 1.5, 0.75, { rx: -0.42, seg: 8 }); b.box(0.2, 3.3, 0.2, M.paintDark, s * 2.2, 2.4, 0.12, { rx: 0.22 }); }
    for (const y of [1.3, 2.4, 3.4]) b.box(5.6, 0.14, 0.18, M.paintDark, 0, y, 0.1 + (y - 2.4) * 0.22);
  }));
  g.add(head);
  const l = lamp(0xff3030, 0, 4.85, 0.3); head.add(l);
  return { group: g, parts: { head, lamp: l }, kind: 'RADAR' };
}

export function makeAirDefense(team) {
  const k = TEAM_KEY(team), M = materials(), P = M.paint[k];
  const g = piece('ad-' + k, (b) => {
    truck(b, M, P, { front: -6.2, rear: 4.8, axles: [-4.8, -2.9, 1.8, 3.5] }); jacks(b, M, [-1.5, 4.4]);
    b.box(2.6, 1.0, 1.2, P, 0, 2.1, -2.4); b.cyl(1.4, 1.5, 0.3, M.paintDark, 0, 1.75, 1.2, { seg: 24 });
    b.cyl(0.07, 0.1, 3.2, M.steel, -1.3, 3.3, -2.6, { seg: 8 }); b.box(0.5, 0.5, 0.5, M.paintDark, -1.3, 4.9, -2.6);
  });
  const turret = new THREE.Group(); turret.position.set(0, 1.9, 1.2);
  turret.add(piece('ad-tur-' + k, (b) => { b.cyl(1.25, 1.35, 0.4, M.paintDark, 0, 0.1, 0, { seg: 24 }); for (const s of [-1, 1]) { b.box(0.28, 1.5, 1.5, P, s * 1.0, 0.85, 1.0, { rx: -0.2 }); b.cyl(0.12, 0.12, 1.5, M.steel, s * 0.6, 0.7, -0.4, { rx: 0.7, seg: 8 }); } }));
  const elev = new THREE.Group(); elev.position.set(0, 1.35, 1.2);
  elev.add(piece('ad-box-' + k, (b) => {
    for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) b.box(0.84, 0.94, 6.0, P, -1.32 + c * 0.88, 0.35 + r * 0.98, -2.2);
    for (const z of [0.2, -1.6, -3.6, -4.9]) { b.box(3.7, 0.12, 0.2, M.paintDark, 0, 1.86, z); b.box(3.7, 0.14, 0.2, M.paintDark, 0, -0.18, z); for (const s of [-1, 1]) b.box(0.12, 2.1, 0.2, M.paintDark, s * 1.8, 0.84, z); }
    b.box(2.2, 0.35, 5.0, M.paintDark, 0, -0.38, -1.8);
  }));
  const on = M.capOn || (M.capOn = new THREE.MeshStandardMaterial({ color: 0x9a8f78, roughness: 0.7 })), off = M.capOff || (M.capOff = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 1 }));
  const cg = cache.capGeo || (cache.capGeo = new THREE.BoxGeometry(0.68, 0.78, 0.06)), tubes = [];
  for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) { const t = new THREE.Mesh(cg, on); t.position.set(-1.32 + c * 0.88, 0.35 + r * 0.98, -5.21); t.userData = { on, off }; elev.add(t); tubes.push(t); }
  elev.rotation.x = 0.55; turret.add(elev); g.add(turret);
  const l = lamp(0x40ff70, 1.1, 3.3, -4.4); g.add(l);
  return { group: g, parts: { turret, elev, tubes, lamp: l }, kind: 'AIR_DEFENSE' };
}

export function makePlatform(type, team) { const k = TEAM_KEY(team), gen = GEN[k][type]; return Object.assign(gen ? (useRide(gen), ARMS[type](k, team)) : platform(type, team), { team: `${k}-${gen}` }); }
function platform(type, team) {
  switch (type) {
    case 'MISSILE_LAUNCHER': return makeMissileLauncher(team);
    case 'DRONE_PAD': return makeDronePad(team);
    case 'RADAR': return makeRadar(team);
    case 'AIR_DEFENSE': return makeAirDefense(team);
  }
  return null;
}

// خيمة قماش بترهّل طبيعي وحبال وأوتاد
export function makeTent(side = 'player') {
  const M = materials(), W = 3.3, L = 9;
  const g = piece('tent-' + side, (b) => {
    const C = M.canvas[side], prof = [[-W, 0], [-W * 0.97, 1.75], [-W * 0.5, 2.75], [0, 3.75], [W * 0.5, 2.75], [W * 0.97, 1.75], [W, 0]], N = 16, pos = [];
    const pt = (i, j) => { const [x, y] = prof[i], z = (j / N - 0.5) * L, sag = Math.abs(Math.sin((j / N) * Math.PI * 4)); const e = i === 0 || i === 6 ? 0 : 1; return [x + (i === 1 || i === 5 ? -Math.sign(x) * (1 - sag) * 0.0 : 0), y - e * (1 - sag * 0.0) * (0.16 * Math.sin((j / N) * Math.PI * 4) ** 2) , z]; };
    for (let j = 0; j < N; j++) for (let i = 0; i < 6; i++) { const a = pt(i, j), q = pt(i + 1, j), c = pt(i + 1, j + 1), d = pt(i, j + 1); pos.push(...a, ...d, ...q, ...q, ...d, ...c); }
    const s = new THREE.BufferGeometry(); s.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); s.computeVertexNormals(); b.add(s, C, { uv: 0.2 });
    for (const z of [-L / 2, L / 2]) {
      const sh = new THREE.Shape(); prof.forEach(([x, y], i) => (i ? sh.lineTo(x, y) : sh.moveTo(x, y))); const e = new THREE.ShapeGeometry(sh); if (z < 0) e.rotateY(Math.PI); b.add(e, C, { z, uv: 0.2 });
    }
    b.box(1.5, 2.1, 0.08, M.dark, 0, 1.05, -L / 2 - 0.03); for (const q of [-1, 1]) b.box(0.55, 2.2, 0.1, C, q * 0.95, 1.1, -L / 2 - 0.1, { ry: q * 0.5 });
    b.box(2.2, 0.06, 1.7, C, 0, 2.35, -L / 2 - 0.85, { rx: -0.12 }); for (const q of [-1, 1]) b.cyl(0.04, 0.04, 2.3, M.steel, q * 1.0, 1.15, -L / 2 - 1.6, { seg: 6 });
    for (const q of [-1, 1]) for (const z of [-3.6, 0, 3.6]) { b.cyl(0.025, 0.025, 2.4, M.bag, q * 4.0, 0.88, z, { rz: q * 0.75, seg: 4 }); b.cyl(0.05, 0.03, 0.4, M.steel, q * 4.8, 0.1, z, { seg: 5 }); }
    for (const z of [-2.2, 2.2]) b.box(0.08, 0.6, 0.9, M.dark, W * 0.985, 1.05, z), b.box(0.08, 0.6, 0.9, M.dark, -W * 0.985, 1.05, z);
    b.box(1.0, 0.8, 1.2, M.paint[side], 4.1, 0.5, 1.8); b.cyl(0.18, 0.18, 1.0, M.dark, 3.5, 0.8, 1.8, { axis: 'x' });
    b.box(0.8, 0.5, 0.6, M.crate, -4.1, 0.3, -3.6); b.box(0.8, 0.5, 0.6, M.crate, -4.1, 0.82, -3.55, { ry: 0.3 });
    b.cyl(0.03, 0.05, 4.4, M.steel, -2.6, 2.6, 4.2, { seg: 6 });
  });
  return { group: g, body: g };
}

// حطام نفس المركبة محترقة، مو كومة عشوائية
export function makeRuins(scale = 1, type = null, team = 0, house = null) {
  const M = materials(), g = new THREE.Group();
  const char = (o) => o.traverse((m) => { if (m.isMesh) { if (m.material.transparent) m.visible = false; else m.material = M.charred; } });
  if (type) {
    const w = makePlatform(type, team); const p = w.parts; p.lamp.visible = false;
    if (p.missile) { p.missile.visible = false; p.pivot.rotation.set(0.32, 0.2, 0.35); }
    if (p.drone) { p.drone.visible = false; p.rack.visible = false; p.pivot.rotation.set(0.1, 0.4, 0.5); }
    if (p.head) { p.head.position.set(2.6, 0.2, 4.2); p.head.rotation.set(1.1, 0.7, 0.3); }
    if (p.turret) { p.turret.position.set(0.9, 1.0, 1.6); p.turret.rotation.set(-0.1, 0.9, 0.42); p.elev.rotation.x = 0.05; }
    w.group.rotation.set(0.05, 0.12, 0.13); w.group.position.y = -0.35; char(w.group); g.add(w.group);
  } else if (house) g.add(house);
  else {
    const t = makeTent(team === 0xff4a3a ? 'enemy' : 'player').group; t.scale.set(1.1, 0.2, 1.0); t.rotation.z = 0.05; char(t); g.add(t);
  }
  const b = new Builder();
  for (let i = 0; i < 26; i++) {
    const a = Math.random() * 6.28, r = 1.5 + Math.random() * 5 * scale, s = 0.15 + Math.random() ** 2 * 1.1;
    b.box(s, s * (0.2 + Math.random() * 0.5), s * (0.5 + Math.random()), M.charred, Math.cos(a) * r, s * 0.15, Math.sin(a) * r, { rx: Math.random(), ry: Math.random() * 3, rz: Math.random(), r: 0 });
  }
  g.add(b.build());
  return g;
}

export function flame(len, r, color, power) {
  const g = new THREE.ConeGeometry(r, len, 12, 1, true); g.rotateX(Math.PI / 2); g.translate(0, 0, len / 2);
  return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
}

export function makeMissile(team) {
  const k = TEAM_KEY(team), M = materials(), g = piece('ml-msl-' + k, (b) => missileBody(b, M, M.team[k]));
  const glow = flame(2.6, 0.34, 0xff9a40, 5); glow.position.z = 3.8; g.add(glow); g.userData.glow = glow;
  return g;
}

// طيارة حربية بجناح مائل وذيلين. مقدمتها باتجاه -z
export function makeJet(team) {
  const k = TEAM_KEY(team); if (GEN[k].JET) return drawJet(`jet${GEN[k].JET}`, k); const M = materials(), P = M.jet[k];
  const slab = (pts, d) => { const sh = new THREE.Shape(); pts.forEach(([x, z], i) => (i ? sh.lineTo(x, z) : sh.moveTo(x, z))); const g = new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 1 }); g.rotateX(-Math.PI / 2); return g; };
  const g = piece('jet-' + k, (b) => {
    // الجسم: أنف مدبب وبدن ينتهي بفوهة المحرك
    b.lathe([[0.001, 7.4], [0.1, 7.0], [0.3, 6.1], [0.52, 4.9], [0.68, 3.4], [0.78, 1.5], [0.82, -2.5], [0.74, -4.6], [0.62, -5.3], [0.001, -5.3]], P, 0, 0, 0, 20, { uv: 0.22 });
    b.lathe([[0.001, 7.42], [0.1, 7.02], [0.24, 6.4]], M.dark, 0, 0, 0, 14);
    b.lathe([[0.6, -5.2], [0.66, -5.35], [0.56, -6.1], [0.46, -6.1], [0.44, -5.2]], M.dark, 0, 0, 0, 18);
    b.lathe([[0.001, 1.5], [0.2, 1.2], [0.4, 0.45], [0.42, -0.3], [0.26, -1.4], [0.001, -2.2]], M.canopy || (M.canopy = new THREE.MeshStandardMaterial({ color: 0x2b4a58, roughness: 0.06, metalness: 0.55, envMapIntensity: 2.2 })), 0, 0.66, -3.1, 18);
    b.box(0.86, 0.05, 0.08, P, 0, 0.98, -3.2, { rz: 0 });
    for (const s of [-1, 1]) {
      b.box(0.72, 0.95, 5.6, P, s * 0.98, -0.12, 0.7, { r: 0.12 }); b.box(0.56, 0.74, 0.08, M.dark, s * 0.98, -0.12, -2.13);
      b.add(slab([[s * 0.9, 2.2], [s * 5.0, -1.9], [s * 5.0, -3.0], [s * 0.9, -3.5]], 0.1), P, { y: -0.08, uv: 0.22 });
      b.add(slab([[s * 0.8, -3.9], [s * 2.6, -5.3], [s * 2.6, -6.0], [s * 0.8, -5.7]], 0.08), P, { y: -0.05, uv: 0.22 });
      const fin = new THREE.Shape(); fin.moveTo(0, 0); fin.lineTo(1.3, 2.1); fin.lineTo(2.1, 2.1); fin.lineTo(2.2, 0); const fg = new THREE.ExtrudeGeometry(fin, { depth: 0.09, bevelEnabled: false }); fg.rotateY(-Math.PI / 2); // الوتر على z
      b.add(fg, P, { x: s * 0.95, y: 0.35, z: 3.0, rz: -s * 0.28, uv: 0.22 });
      b.box(0.1, 0.42, 0.75, M.team[k], s * 1.44, 2.1, 4.75, { rz: -s * 0.28 });
      b.cyl(0.05, 0.05, 2.7, M.white, s * 5.06, -0.02, 1.7, { axis: 'z', seg: 8 });
      b.box(0.12, 0.3, 1.1, M.dark, s * 2.7, -0.28, 1.2); b.cyl(0.12, 0.12, 2.4, M.white, s * 2.7, -0.5, 1.1, { axis: 'z', seg: 10 });
      b.box(0.7, 0.03, 0.7, M.team[k], s * 3.2, 0.09, 1.4);
    }
  });
  const gear = piece('jet-gear', (b) => { for (const [x, z] of [[0, -3.6], [-1.1, 1.4], [1.1, 1.4]]) { b.cyl(0.06, 0.06, 0.9, M.steel, x, -0.85, z, { seg: 6 }); b.cyl(0.24, 0.24, 0.18, M.tire, x, -1.2, z, { axis: 'x', seg: 12 }); } });
  g.add(gear);
  const bomb = makeBomb(); bomb.position.set(0, -0.98, 0.4); g.add(bomb);
  const glow = flame(4.6, 0.46, 0xff9a50, 6); glow.position.z = 6.0; g.add(glow);
  g.userData = { glow, gear, bomb };
  return g;
}

export function makeBomb() {
  const M = materials();
  return piece('bomb', (b) => {
    b.lathe([[0.001, 1.5], [0.16, 1.2], [0.27, 0.6], [0.28, -0.5], [0.16, -1.2], [0.001, -1.25]], M.paintDark, 0, 0, 0, 14);
    b.lathe([[0.285, 0.55], [0.285, 0.4]], M.scaffold, 0, 0, 0, 14);
    fins(b, M.steel, { r: 0.12, z: 0.75, span: 0.32, chord: 0.6 });
  });
}

const runwayMat = () => cache.rwMat || (cache.rwMat = new THREE.MeshStandardMaterial({ map: runwayTex(), roughness: 0.95 }));
// المدرج مقسوم بلاطات، يطلع وقت البناء بس
export function tilesPiece() {
  const M = materials(); return piece('af-tiles', (b) => {
    const N = 16, w = 124 / N;
    for (let i = 0; i < N; i++) {
      const x = -62 + (i + 0.5) * w, top = new THREE.PlaneGeometry(w, 11.6).rotateX(-Math.PI / 2), uv = top.attributes.uv;
      for (let q = 0; q < uv.count; q++) uv.setX(q, (i + uv.getX(q)) / N);
      b.box(w, 0.46, 11.6, M.concrete, x, 0.06, 0, { r: 0 }); b.add(top, runwayMat(), { x, y: 0.31, keepUV: true });
    }
  });
}

// المطار: مدرج وحظيرة وبرج مراقبة. out = اتجاه بعيد عن الساحة على محور z
export function makeAirfield(team) {
  const a = airfield(team); if (!DUO) return a;
  const out = TEAM_KEY(team) === 'player' ? 1 : -1, j = a.parts.jet2 = makeJet(team); j.position.set(JET2.x, 1.62, JET2.z * out); j.userData.glow.visible = false; j.userData.bomb.visible = false; j.rotation.y = Math.PI / 2 + 0.5 * out;
  a.group.add(j); return a;
}
function airfield(team) {
  const k = TEAM_KEY(team), tag = `${GEN[k].AIR}-${GEN[k].JET}`; if (GEN.sea) return seaAirfield(k, team, tag, GEN[k].AIR); if (GEN[k].AIR) return bigAirfield(GEN[k].AIR + 1, k, team, tag);
  const M = materials(), P = M.paint[k], out = k === 'player' ? 1 : -1, g = new THREE.Group();
  const rw = new THREE.Mesh(new THREE.BoxGeometry(124, 0.5, 11.6), [M.concrete, M.concrete, runwayMat(), M.concrete, M.concrete, M.concrete]);
  rw.position.y = 0.06; rw.receiveShadow = true; g.add(rw);
  const tiles = tilesPiece();
  tiles.visible = false; g.add(tiles);
  const base = piece('af-base-' + k, (b) => {
    b.box(46, 0.4, 13, M.concrete, -38, 0.04, out * 12.2, { r: 0, uv: 1 / 12 });
    // خزانات وقود وعربة ذخيرة وصناديق
    for (let i = 0; i < 3; i++) { b.cyl(1.5, 1.5, 4.4, M.white, 2 + i * 3.6, 1.9, out * 13, { axis: 'z', seg: 20 }); for (const z of [-1.4, 1.4]) b.box(2.6, 0.7, 0.3, M.paintDark, 2 + i * 3.6, 0.5, out * 13 + z); }
    b.cyl(0.1, 0.1, 9, M.steel, 5.6, 3.5, out * 13, { axis: 'x', seg: 8 });
    b.box(1.6, 0.25, 3, M.paintDark, -36, 0.8, out * 9); for (const x of [-0.4, 0.4]) b.cyl(0.24, 0.24, 2.4, M.white, -36 + x, 1.15, out * 9, { axis: 'z', seg: 10 });
    for (let i = 0; i < 7; i++) b.box(1.5, 0.8, 1, M.crate, -28 + (i % 3) * 1.7, 0.65 + Math.floor(i / 3) * 0.82, out * 15.5);
    for (let i = 0; i <= 12; i++) for (const s of [-1, 1]) { b.cyl(0.12, 0.16, 0.5, M.dark, -60 + i * 10, 0.55, s * 5.9, { seg: 6 }); b.cyl(0.1, 0.1, 0.14, M.lens, -60 + i * 10, 0.86, s * 5.9, { seg: 6 }); }
    b.cyl(0.07, 0.1, 6, M.steel, 22, 3, out * 9, { seg: 6 }); b.cyl(0.55, 0.22, 2.6, M.red, 23.4, 5.7, out * 9, { axis: 'x', seg: 10, open: true });
  });
  g.add(base);
  const hangar = piece('af-hangar-' + k, (b) => {
    const N = 11, r = 7.4;
    for (let i = 0; i < N; i++) { const a = ((i + 0.5) / N) * Math.PI; b.box((Math.PI * r) / N + 0.12, 0.26, 12.4, P, Math.cos(a) * r, Math.sin(a) * r * 0.92, 0, { rz: a + Math.PI / 2, r: 0.04 }); }
    for (const z of [-6, -3, 0, 3, 6]) for (let i = 0; i < N; i++) { const a = ((i + 0.5) / N) * Math.PI; b.box((Math.PI * r) / N + 0.2, 0.2, 0.3, M.paintDark, Math.cos(a) * (r + 0.18), Math.sin(a) * (r + 0.18) * 0.92, z, { rz: a + Math.PI / 2, r: 0 }); }
    const sh = new THREE.Shape(); sh.moveTo(-r, 0); for (let i = 0; i <= 16; i++) { const a = Math.PI - (i / 16) * Math.PI; sh.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.92); } sh.lineTo(r, 0);
    b.add(new THREE.ExtrudeGeometry(sh, { depth: 0.25, bevelEnabled: false }), M.container, { z: out * 6 - 0.12 });
    for (const s of [-1, 1]) b.box(2.6, 5.4, 0.25, M.container, s * 6.6, 2.7, -out * 6.2);
  });
  hangar.position.set(-48, 0.2, out * 13.2); g.add(hangar);
  const tower = new THREE.Group(); tower.position.set(-14, 0.2, out * 12);
  tower.add(piece('af-tower-' + k, (b) => {
    for (let i = 0; i < 6; i++) b.box(3.6, 1.5, 3.6, P, 0, 0.75 + i * 1.5, 0, { r: 0 }); b.box(4.8, 0.4, 4.8, M.concrete, 0, 9.1, 0); b.box(4.2, 1.9, 4.2, M.glass, 0, 10.2, 0, { r: 0.05 });
    for (const x of [-1, 1]) for (const z of [-1, 1]) b.box(0.22, 2, 0.22, M.paintDark, x * 2.1, 10.2, z * 2.1);
    b.box(5, 0.35, 5, P, 0, 11.4, 0); b.cyl(0.05, 0.07, 3.4, M.dark, 1.2, 13.2, 1.2, { seg: 5 }); b.box(1.1, 2.1, 0.1, M.dark, 0, 1.05, -out * 1.84);
    for (let i = 0; i < 3; i++) b.box(1.4, 0.7, 0.08, M.glass, 0, 3.6 + i * 1.9, -out * 1.84);
    b.box(7, 3, 4.4, P, 5, 1.5, 0); for (let i = 0; i < 3; i++) b.box(1.2, 0.9, 0.08, M.glass, 3.2 + i * 1.9, 1.9, -out * 2.23);
  }));
  const l = lamp(0xff3030, 0, 11.9, 0, 0.26); tower.add(l); g.add(tower);
  const jet = makeJet(team); jet.position.set(-48, 1.62, 0); jet.userData.glow.visible = false; g.add(jet);
  return { group: g, tag, parts: { hangar, tower, lamp: l, jet, runway: rw, tiles, base } };
}

export function burnAirfield(a) {
  a.group.userData.burnt = true; if (a.side) { sinkCarrier(a); return; }
  const M = materials();
  for (const p of [a.parts.hangar, a.parts.tower]) p.traverse((m) => { if (m.isMesh) m.material = M.charred; });
  a.parts.lamp.visible = false;
  a.parts.hangar.scale.y = 0.42; a.parts.hangar.rotation.x = 0.06;
  a.parts.tower.rotation.z = 0.22; a.parts.tower.position.y = -0.8;
}

export function charJet(j) { const M = materials(); j.traverse((m) => { if (m.isMesh) { if (m.material.transparent) m.visible = false; else m.material = M.charred; } }); j.rotation.z = 0.2; j.position.y = 1.1; }

export function makeInterceptor() {
  const M = materials();
  const g = piece('itc', (b) => {
    b.lathe([[0.001, 2.2], [0.09, 1.85], [0.15, 1.4], [0.17, 1.0], [0.17, -1.9], [0.001, -1.9]], M.white, 0, 0, 0, 12, { uv: 0.4 });
    fins(b, M.dark, { r: 0.16, z: 1.25, span: 0.3, chord: 0.55 }); fins(b, M.dark, { r: 0.16, z: -0.6, span: 0.2, chord: 0.35, off: 0 });
  });
  const f = flame(1.7, 0.16, 0xffd890, 8); f.position.z = 1.9; g.add(f);
  return g;
}

// علامة الإسقاط تحت الهدف
export function makeMarker(color) {
  const m = new THREE.Mesh(new THREE.RingGeometry(3.4, 4.2, 32), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide }));
  m.rotation.x = -Math.PI / 2;
  return m;
}
