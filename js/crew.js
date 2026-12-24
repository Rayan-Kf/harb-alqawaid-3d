// طاقم القيادة: ضباط بمفاصل حقيقية (ظهر ورقبة وأكتاف وأكواع وركب). اليد والقدم نعطيها مكان وهي تحسب المفصل.
import * as THREE from 'three';
import { Builder } from './models.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), DOWN = V(0, -1, 0), once = {}, get = (k, f) => (once[k] ||= f());
const std = (o) => new THREE.MeshStandardMaterial(o);
const UP = 0.29, FORE = 0.27, THIGH = 0.43, SHIN = 0.42;

// جسم من مقاطع بيضاوية فوق بعض: [الارتفاع، نص العرض، نص العمق، إزاحة العمق]
function loft(rows, seg = 14, sq = 2) {
  const P = [], id = [], n = seg + 1;
  for (const [y, a, c, dz = 0, dx = 0] of rows) for (let i = 0; i <= seg; i++) { const t = (i / seg) * Math.PI * 2, u = Math.cos(t), w = Math.sin(t), q = 2 / sq; P.push(dx + Math.sign(u) * Math.abs(u) ** q * a, y, dz + Math.sign(w) * Math.abs(w) ** q * c); }
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < seg; i++) { const k = j * n + i; id.push(k, k + n, k + 1, k + 1, k + n, k + n + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.setIndex(id); g.computeVertexNormals();
  const N = g.attributes.normal; for (let j = 0; j < rows.length; j++) { const a = j * n, b = a + seg, v = V().fromBufferAttribute(N, a).add(V().fromBufferAttribute(N, b)).normalize(); N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z); }
  return g;
}
const ball = (r, s = [1, 1, 1]) => new THREE.SphereGeometry(r, 14, 10).scale(...s);

// قماش مموّه صحراوي
function camo() {
  const n = 512, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'); g.fillStyle = '#ab9970'; g.fillRect(0, 0, n, n); let s = 9; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (const [col, k, z] of [['#8a7650', 46, 46], ['#6d6242', 34, 34], ['#c9ba92', 34, 26], ['#51492f', 26, 17]]) for (let i = 0; i < k; i++) { const x = r() * n, y = r() * n, w = z * (0.5 + r()); g.fillStyle = col; for (const ox of [0, -n, n]) for (const oy of [0, -n, n]) { g.beginPath(); for (let a = 0; a < 9; a++) { const q = a / 9 * 6.283, d = w * (0.55 + 0.45 * Math.sin(a * 2.4 + i)); g.lineTo(x + ox + Math.cos(q) * d * 1.7, y + oy + Math.sin(q) * d); } g.fill(); } }
  g.globalAlpha = 0.09; for (let i = 0; i < n; i += 2) { g.fillStyle = i % 4 ? '#000' : '#fff'; g.fillRect(i, 0, 1, n); g.fillRect(0, i, n, 1); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return std({ map: t, roughness: 0.95 });
}
const KIT = () => get('kit', () => ({ cloth: camo(), belt: std({ color: 0x3f3524, roughness: 0.8 }), boot: std({ color: 0x4a3a27, roughness: 0.75 }), sole: std({ color: 0x17130e, roughness: 0.9 }), gold: std({ color: 0xe0b04a, metalness: 0.85, roughness: 0.32 }), board: std({ color: 0x2c4a1f, roughness: 0.8 }), dark: std({ color: 0x15130f, roughness: 0.45 }), white: std({ color: 0xe9e4d8, roughness: 0.3 }), iris: std({ color: 0x1d120a, roughness: 0.15 }), lip: std({ color: 0x5e2c22, roughness: 0.7 }), hat: { cap: std({ color: 0x8d8152, roughness: 0.9 }), green: std({ color: 0x34482c, roughness: 0.95 }), red: std({ color: 0x66231f, roughness: 0.95 }), band: std({ color: 0x5c1f1a, roughness: 0.8 }) } }));
const SKIN = [0xc58d62, 0xb07a50, 0xd2a076, 0x9c6a45], HAIR = [0x1c130c, 0x77726a, 0x2a1c12];

// look: { skin, hair, hat: cap|green|red, mustache, beard, headset, stars }
export class Officer {
  constructor(look = {}) {
    const K = KIT(), skin = get(`skin${look.skin || 0}`, () => std({ color: SKIN[look.skin || 0], roughness: 0.62 })), hair = get(`hair${look.hair || 0}`, () => std({ color: HAIR[look.hair || 0], roughness: 0.95 })), U = { uv: 1.5 };
    this.geos = []; const part = (parent, fn, x = 0, y = 0, z = 0) => { const g = new THREE.Group(), b = new Builder(); fn(b); const m = b.build(); m.traverse((o) => { if (o.isMesh) { this.geos.push(o.geometry); o.frustumCulled = false; } }); g.add(m); g.position.set(x, y, z); parent.add(g); return g; };
    this.root = new THREE.Group(); this.hips = part(this.root, (b) => { b.add(loft([[-0.1, 0.02, 0.02], [-0.095, 0.13, 0.1], [-0.02, 0.168, 0.122], [0.06, 0.16, 0.115], [0.1, 0.152, 0.108]], 16, 2.3), K.cloth, U); b.add(loft([[0.045, 0.166, 0.122], [0.09, 0.163, 0.12]], 16, 2.3), K.belt); b.box(0.06, 0.045, 0.02, K.gold, 0, 0.067, 0.122); b.box(0.06, 0.17, 0.1, K.dark, -0.185, -0.06, 0.02); });
    this.spine = part(this.hips, (b) => {
      b.add(loft([[-0.05, 0.15, 0.108], [0.06, 0.153, 0.108], [0.18, 0.172, 0.118, 0.005], [0.3, 0.19, 0.128, 0.008], [0.39, 0.186, 0.115, 0], [0.445, 0.15, 0.09, -0.005], [0.475, 0.09, 0.068, -0.005], [0.485, 0.05, 0.05, 0]], 20, 2.4), K.cloth, U);
      b.add(loft([[0.452, 0.077, 0.074, 0.006], [0.5, 0.066, 0.066, 0.01], [0.512, 0.062, 0.062, 0.01]], 14), K.cloth, U);
      for (const s of [-1, 1]) { b.box(0.095, 0.1, 0.025, K.cloth, s * 0.088, 0.275, 0.128, { ...U, r: 0.01, rx: -0.06 }); b.box(0.097, 0.03, 0.03, K.cloth, s * 0.088, 0.325, 0.128, { ...U, r: 0.008 }); b.box(0.06, 0.014, 0.105, K.board, s * 0.145, 0.458, -0.002, { rz: -s * 0.3, r: 0 }); for (let i = 0; i < (look.stars || 2); i++) b.add(new THREE.OctahedronGeometry(0.013), K.gold, { x: s * 0.145, y: 0.471, z: -0.036 + i * 0.03 }); }
      b.box(0.075, 0.018, 0.008, K.board, 0.088, 0.358, 0.131, { r: 0 }); if (look.stars > 2) for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) b.box(0.022, 0.012, 0.008, [K.gold, K.hat.red, K.hat.green][(i + j) % 3], -0.112 + i * 0.024, 0.362 + j * 0.014, 0.131, { r: 0 });
    }, 0, 0.1, 0);
    this.head = part(this.spine, (b) => {
      b.add(loft([[-0.04, 0.052, 0.054, 0.0], [0.07, 0.05, 0.053, 0.008]], 14), skin); const o = 0.13;
      b.add(loft([[o - 0.112, 0.012, 0.012, 0.052], [o - 0.108, 0.03, 0.03, 0.045], [o - 0.085, 0.05, 0.056, 0.028], [o - 0.045, 0.064, 0.082, 0.01], [o, 0.071, 0.092, 0.002], [o + 0.045, 0.075, 0.098, -0.004], [o + 0.085, 0.07, 0.093, -0.008], [o + 0.115, 0.048, 0.066, -0.01], [o + 0.128, 0.004, 0.005, -0.01]], 20, 2.15), skin);
      b.add(new THREE.ConeGeometry(0.017, 0.052, 7).rotateX(-0.28), skin, { y: o - 0.012, z: 0.099 }); b.add(ball(0.013, [1.2, 0.8, 1]), skin, { y: o - 0.032, z: 0.102 });
      for (const s of [-1, 1]) { b.add(ball(0.02, [0.45, 1.1, 0.8]), skin, { x: s * 0.075, y: o, z: -0.002 }); b.add(ball(0.0125, [1.15, 0.72, 0.7]), K.white, { x: s * 0.029, y: o + 0.016, z: 0.082 }); b.add(ball(0.0068), K.iris, { x: s * 0.029, y: o + 0.0155, z: 0.0875 }); b.box(0.036, 0.0085, 0.012, hair, s * 0.03, o + 0.035, 0.087, { rz: -s * 0.12, r: 0 }); }
      // الشعر ورا وعلى الجنب
      b.add(loft([[o - 0.03, 0.062, 0.06, -0.034], [o + 0.03, 0.0765, 0.082, -0.022], [o + 0.075, 0.0755, 0.088, -0.016], [o + 0.1, 0.066, 0.08, -0.014]], 18), hair);
      if (look.beard) b.add(loft([[o - 0.125, 0.012, 0.012, 0.055], [o - 0.12, 0.033, 0.034, 0.046], [o - 0.09, 0.054, 0.06, 0.03], [o - 0.05, 0.068, 0.085, 0.0095], [o - 0.03, 0.0715, 0.075, -0.012]], 18, 2.15), hair);
      if (look.mustache || look.beard) b.box(0.058, 0.014, 0.014, hair, 0, o - 0.043, 0.093, { r: 0.005 });
      if (look.hat === 'cap') { b.add(loft([[o + 0.05, 0.081, 0.103, -0.004], [o + 0.09, 0.082, 0.104, -0.004]], 22), K.hat.band); b.add(loft([[o + 0.088, 0.082, 0.104, -0.004], [o + 0.114, 0.107, 0.13, 0], [o + 0.132, 0.111, 0.135, 0.002], [o + 0.146, 0.09, 0.112, 0], [o + 0.155, 0.005, 0.005, 0]], 24), K.hat.cap); b.add(new THREE.CylinderGeometry(0.098, 0.102, 0.008, 20, 1, false, -1.15, 2.3).scale(0.84, 1, 1.28).rotateX(0.2), K.dark, { y: o + 0.069, z: 0.02 }); b.add(ball(0.016, [1, 1, 0.5]), K.gold, { y: o + 0.11, z: 0.128 }); }
      else { const H = K.hat[look.hat] || K.hat.green; b.add(loft([[o + 0.05, 0.08, 0.102, -0.004], [o + 0.068, 0.081, 0.103, -0.004]], 22), K.dark); b.add(loft([[o + 0.065, 0.081, 0.103, -0.004], [o + 0.095, 0.1, 0.116, 0, -0.018], [o + 0.12, 0.093, 0.105, 0, -0.024], [o + 0.135, 0.055, 0.065, 0, -0.022], [o + 0.138, 0.004, 0.004, 0, -0.02]], 22), H); b.add(ball(0.013, [1, 1, 0.5]), K.gold, { x: 0.035, y: o + 0.087, z: 0.104 }); }
      if (look.headset) { b.add(new THREE.TorusGeometry(0.098, 0.007, 6, 20, Math.PI), K.dark, { y: o + 0.03 }); for (const s of [-1, 1]) b.cyl(0.03, 0.03, 0.022, K.dark, s * 0.086, o + 0.005, 0, { axis: 'x', seg: 14 }); b.cyl(0.0035, 0.0035, 0.09, K.dark, 0.07, o - 0.035, 0.05, { seg: 5, rx: 1.15 }); b.add(ball(0.009), K.dark, { x: 0.05, y: o - 0.052, z: 0.095 }); }
    }, 0, 0.485, 0.008);
    this.mouth = new THREE.Mesh(get('mouth', () => ball(0.019, [1, 0.55, 0.4])), K.lip); this.mouth.position.set(0, 0.067, 0.09); this.mouth.scale.y = 0.18; this.head.add(this.mouth);
    this.arms = [-1, 1].map((s) => {
      const a = part(this.spine, (b) => b.add(loft([[-UP - 0.01, 0.044, 0.046], [-0.16, 0.052, 0.055], [-0.03, 0.062, 0.066], [0.025, 0.055, 0.058], [0.05, 0.02, 0.02]], 12), K.cloth, U), s * 0.187, 0.405, 0);
      const f = part(a, (b) => { b.add(ball(0.047), K.cloth, U); b.add(loft([[-FORE + 0.02, 0.034, 0.036], [-0.12, 0.043, 0.045], [0, 0.047, 0.048]], 12), K.cloth, U); b.add(loft([[-FORE - 0.02, 0.024, 0.019], [-FORE + 0.03, 0.026, 0.021]], 10), skin); }, 0, -UP, 0);
      const h = part(f, (b) => { b.box(0.034, 0.085, 0.078, skin, 0, -0.045, 0, { r: 0.012 }); for (let i = 0; i < 4; i++) b.box(0.017, 0.075 - Math.abs(i - 1.4) * 0.009, 0.0165, skin, -s * 0.004, -0.115 + Math.abs(i - 1.4) * 0.003, -0.029 + i * 0.0192, { r: 0.006, rz: s * 0.12 }); b.box(0.018, 0.058, 0.02, skin, -s * 0.01, -0.052, 0.049, { r: 0.007, rx: -0.55 }); }, 0, -FORE, 0);
      return { a, f, h, s };
    });
    this.legs = [-1, 1].map((s) => {
      const a = part(this.hips, (b) => { b.add(loft([[-THIGH - 0.01, 0.058, 0.063], [-0.2, 0.075, 0.082], [-0.05, 0.089, 0.098], [0.03, 0.08, 0.09]], 14), K.cloth, U); b.box(0.03, 0.15, 0.11, K.cloth, s * 0.078, -0.25, 0, { ...U, r: 0.012 }); }, s * 0.088, -0.04, 0);
      const f = part(a, (b) => { b.add(ball(0.06), K.cloth, U); b.add(loft([[-0.27, 0.052, 0.057], [-0.12, 0.062, 0.069, -0.008], [0, 0.06, 0.063]], 13), K.cloth, U); b.add(loft([[-SHIN - 0.02, 0.043, 0.05], [-0.34, 0.046, 0.053], [-0.24, 0.055, 0.061]], 13), K.boot); }, 0, -THIGH, 0);
      const h = part(f, (b) => { b.add(loft([[-0.075, 0.046, 0.128, 0.045], [-0.04, 0.047, 0.125, 0.045], [-0.01, 0.043, 0.085, 0.02], [0.03, 0.041, 0.05, 0]], 16, 2.6), K.boot); b.add(loft([[-0.092, 0.049, 0.134, 0.046], [-0.072, 0.05, 0.134, 0.046]], 16, 2.6), K.sole); b.add(loft([[-0.0921, 0.002, 0.002, 0.046], [-0.092, 0.049, 0.134, 0.046]], 16, 2.6), K.sole); }, 0, -SHIN, 0);
      return { a, f, h, s };
    });
    this.root.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = true; });
  }

  // عضو بمفصلين يوصل لمكان، والمفصل يميل باتجاه hint
  limb(o, at, A, B, hint) {
    const p = o.a.position, d = V().subVectors(at, p), L = Math.min(A + B - 0.002, Math.max(0.12, d.length())); d.normalize();
    const h = hint.clone().addScaledVector(d, -hint.dot(d)).normalize(), x = (A * A - B * B + L * L) / (2 * L), y = Math.sqrt(Math.max(0, A * A - x * x)), e = d.clone().multiplyScalar(x).addScaledVector(h, y), end = d.clone().multiplyScalar(L).sub(e).normalize();
    o.a.quaternion.setFromUnitVectors(DOWN, e.normalize()); o.f.quaternion.copy(o.a.quaternion).invert().multiply(new THREE.Quaternion().setFromUnitVectors(DOWN, end));
  }

  // كل الأماكن بالنسبة للأرض تحت الشخص، ووجهه باتجاه +z
  set(p) {
    this.pose = p; const [lh, rh, lf, rf] = [p.lh, p.rh, p.lf, p.rf]; this.root.position.set(p.x, 0, p.z); this.root.rotation.y = p.ry;
    this.hips.position.set(0, p.y, p.dz); this.hips.rotation.set(p.rx, 0, p.rz); this.spine.rotation.set(p.sp, p.sy, p.sr); this.head.rotation.set(p.hp, p.hy, 0);
    this.hips.updateMatrix(); this.spine.updateMatrix(); const inv = this.hips.matrix.clone().invert(), top = this.hips.matrix.clone().multiply(this.spine.matrix).invert();
    [[this.arms[0], lh], [this.arms[1], rh]].forEach(([o, t]) => { this.limb(o, V(...t).applyMatrix4(top), UP, FORE + 0.06, V(o.s * p.el[0], p.el[1], p.el[2])); });
    [[this.legs[0], lf], [this.legs[1], rf]].forEach(([o, t]) => { this.limb(o, V(...t).applyMatrix4(inv), THIGH, SHIN, V(o.s * 0.16, 0, 1)); o.h.quaternion.copy(this.hips.quaternion).multiply(o.a.quaternion).multiply(o.f.quaternion).invert().slerp(new THREE.Quaternion(), Math.min(1, Math.abs(p.rx))); });
    this.mouth.scale.y = 0.18 + p.talk * 1.1;
  }
  dispose() { for (const g of this.geos) g.dispose(); }
}

// وقفات. كل رقم فيها ينمزج مع غيره
const P = (o) => ({ x: 0, z: 0, ry: 0, y: 0.94, dz: 0, rx: 0, rz: 0, sp: 0, sy: 0, sr: 0, hp: 0, hy: 0, talk: 0, lh: [-0.29, 0.84, 0.1], rh: [0.29, 0.84, 0.1], lf: [-0.12, 0.09, 0], rf: [0.12, 0.09, 0], el: [0.75, -0.75, -0.55], ...o });
export const POSES = {
  stand: P({}), hands: P({ lh: [-0.1, 0.95, -0.2], rh: [0.1, 0.95, -0.2], sp: -0.03 }),
  lean: P({ y: 0.9, dz: -0.1, sp: 0.5, hp: 0.05, lh: [-0.33, 0.97, 0.38], rh: [0.33, 0.97, 0.38], lf: [-0.15, 0.09, -0.05], rf: [0.16, 0.09, -0.2] }),
  plan: P({ y: 0.9, dz: -0.06, sp: 0.52, sy: -0.12, hp: 0.12, lh: [-0.34, 0.97, 0.34], rh: [0.16, 0.99, 0.55], lf: [-0.15, 0.09, 0.02], rf: [0.16, 0.09, -0.18] }),
  sit: P({ y: 0.56, dz: -0.05, sp: 0.1, hp: 0.02, lh: [-0.17, 0.85, 0.4], rh: [0.19, 0.85, 0.4], lf: [-0.15, 0.09, 0.4], rf: [0.17, 0.09, 0.34] }),
  shout: P({ sp: -0.08, sy: 0.2, hp: -0.2, talk: 1, lh: [-0.4, 1.05, 0.25], rh: [0.3, 1.75, 0.42], lf: [-0.17, 0.09, 0.15], rf: [0.17, 0.09, -0.12] }),
  brace: P({ y: 0.72, dz: -0.05, sp: 0.42, hp: 0.35, lh: [-0.13, 1.44, 0.36], rh: [0.15, 1.47, 0.32], el: [0.5, -0.7, 0.8], lf: [-0.2, 0.09, 0.2], rf: [0.2, 0.09, -0.24] }),
  dash: P({ y: 0.84, dz: 0.05, sp: 0.4, hp: -0.3, talk: 1, lh: [-0.22, 1.2, 0.5], rh: [0.22, 1.3, 0.55], lf: [-0.13, 0.09, 0.34], rf: [0.13, 0.16, -0.42] }),
  prone: P({ y: 0.16, rx: 1.42, sp: -0.12, hp: -0.55, hy: 0.25, lh: [-0.42, 0.06, 0.62], rh: [0.36, 0.06, 0.8], lf: [-0.2, 0.1, -0.84], rf: [0.24, 0.1, -0.74] }),
  reach: P({ y: 0.17, rx: 1.36, sp: -0.32, sy: 0.12, hp: -0.72, talk: 0.7, lh: [-0.36, 0.05, 0.56], rh: [0.12, 0.34, 0.98], lf: [-0.2, 0.1, -0.84], rf: [0.26, 0.1, -0.68] }),
  back: P({ y: 0.14, rx: -1.5, sp: 0.05, hp: 0.1, hy: 0.6, lh: [-0.55, 0.06, -0.35], rh: [0.42, 0.06, -0.12], lf: [-0.22, 0.09, 0.82], rf: [0.24, 0.1, 0.56] }),
  side: P({ y: 0.16, rx: -1.45, rz: 0.4, sp: 0.35, hp: 0.25, hy: -0.5, lh: [-0.2, 0.08, -0.05], rh: [0.5, 0.06, -0.3], lf: [-0.1, 0.1, 0.7], rf: [0.3, 0.1, 0.5] }),
};
export const mixPose = (a, b, k) => { if (k <= 0) return a; if (k >= 1) return b; const o = {}; for (const i in a) o[i] = Array.isArray(a[i]) ? a[i].map((v, n) => v + (b[i][n] - v) * k) : a[i] + (b[i] - a[i]) * k; return o; };
