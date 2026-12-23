// داخل المقر من جوا وقت مشهد الموت: قصر أو قلعة أو مقر مصفّح. السقف والجدار اليمين مبنيين قطع كبيرة تتهدم،
// والجدار اليسار يبقى واقف، وقدامك فتحة الباب تشوف منها قاعدتك.
import * as THREE from 'three';
import { materials } from './textures.js';
import { gold, white, stone, trim, steel, night, onyx, lathe, plate, arch, rect, frame } from './base.js';

const W = 4.7, H = 4.7, FRONT = -4.4, BACK = 5.4, D = BACK - FRONT, HALF = Math.PI / 2;
const rnd = (n) => (Math.random() - 0.5) * 2 * n;

const STYLE = {
  tent2: () => ({ wall: steel(), trim: night(), floor: night(), accent: 'neon', uv: 0.16 }),
  tent3: () => ({ wall: stone(), trim: trim(), floor: trim(), accent: 'gold', uv: 0.2 }),
  tent4: () => ({ wall: white(), trim: white(), floor: onyx(), accent: 'gold', uv: 0.09 }),
};
export const hasHall = (id) => !!STYLE[id];

// L مواد لاعبنا (لون علمه). built يبني مجموعة، وbody يخليها تطيح، وfall يطيّح عمود من قاعدته
export function buildHall(id, L, { built, body }) {
  const S = STYLE[id](), M = materials(), A = S.accent === 'gold' ? gold() : L.neon, U = { uv: S.uv, r: 0 }, fallers = [];
  built((b) => {
    b.box(W * 2 + 1, 0.06, D + 1.6, S.floor, 0, 0, (BACK + FRONT) / 2, U); b.box(2.0, 0.05, 6.4, L.drape, 0, 0.03, -1.6, { r: 0 }); for (const s of [-1, 1]) b.box(0.09, 0.055, 6.4, A, s * 0.98, 0.032, -1.6, { r: 0 });
    // اليسار واقف: نوافذ مقوسة بينها أعمدة ملاصقة
    b.box(0.5, H, D, S.wall, -W - 0.25, H / 2, (BACK + FRONT) / 2, U); b.box(0.62, 0.3, D, A, -W - 0.22, 0.25, (BACK + FRONT) / 2, { r: 0 }); b.box(0.7, 0.16, D, A, -W - 0.2, H - 0.7, (BACK + FRONT) / 2, { r: 0 });
    for (const z of [-2.9, -0.5, 1.9, 4.2]) { b.add(plate(arch(new THREE.Shape(), 1.15, 2.7), 0.06), L.lamp, { x: -W + 0.03, y: 0.95, z, ry: HALF }); b.add(plate(frame(1.15, 2.7, 0.13), 0.16), A, { x: -W + 0.05, y: 0.95, z, ry: HALF }); }
    for (const z of [-4.0, -1.7, 0.7, 3.05]) b.box(0.22, H - 0.7, 0.42, S.trim, -W + 0.08, (H - 0.7) / 2, z, U);
    // الواجهة وفيها الباب، وأسفل اليمين والخلف
    const f = rect(W * 2, 3.3); f.holes.push(arch(new THREE.Path(), 3.3, 3.1, 0.02)); b.add(plate(f, 0.45, 10), S.wall, { z: FRONT, ...U }); b.add(plate(frame(3.3, 3.1, 0.2), 0.62, 10), A, { z: FRONT });
    b.box(0.5, 1.25, D, S.wall, W + 0.25, 0.62, (BACK + FRONT) / 2, U); b.box(W * 2, 3.2, 0.5, S.wall, 0, 1.6, BACK + 0.25, U);
  });
  const block = (w, h, d, x, y, z, push, wait, band) => { const g = built((b) => { b.box(w, h, d, S.wall, 0, 0, 0, U); if (band) b.box(w * (w < 0.6 ? 1.1 : 1), 0.12, d * (d < 0.6 ? 1.1 : 1), A, 0, -h * 0.3, 0, { r: 0 }); }); g.position.set(x, y, z); const o = body(g, Math.min(w, h, d) / 2 + 0.05, push, wait); return o; };
  const near = (x, z) => Math.hypot(x - 1.5, z + 1.5);
  // اليمين فوق
  for (let r = 0; r < 2; r++) for (let i = 0; i < 6; i++) { const z = FRONT + (i + 0.5) * (D / 6); block(0.48, 1.7, D / 6 - 0.02, W + 0.25, 2.12 + r * 1.72, z, 0.9, 0.02 + near(W, z) * 0.05 + (1 - r) * 0.12, r === 1); }
  // فوق الباب
  for (let i = 0; i < 6; i++) { const x = -W + (i + 0.5) * (W / 3); block(W / 3 - 0.02, 1.4, 0.45, x, 4.0, FRONT, x > -1 ? 0.8 : 0.2, x > -1 ? 0.1 + Math.random() * 0.2 : 1e8, true); }
  for (let i = 0; i < 5; i++) { const x = -W + (i + 0.5) * (W / 2.5); block(W / 2.5 - 0.02, 1.5, 0.48, x, 3.95, BACK + 0.25, 0.3, 1e8, true); }
  // السقف: القطع اللي فوق راسك تنقذف لبعيد، واليسار يبقى معلّق شوي ثم يطيح
  for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) {
    const x = -W + (i + 0.5) * (W / 3), z = FRONT + (j + 0.5) * (D / 6), far = near(x, z); const m = block(W / 3 - 0.03, 0.34, D / 6 - 0.03, x, H + 0.17, z, 0.7, i === 0 ? (j % 2 ? 1e8 : 2.2 + j * 0.2) : 0.04 + far * 0.07);
    m.userData.aside = x > -1.1 ? 1 : -1;
  }
  // أعمدة تطيح من قاعدتها
  const col = lathe([[0.01, 0], [0.42, 0], [0.42, 0.3], [0.27, 0.45], [0.24, 3.9], [0.42, 4.35], [0.45, H], [0.01, H]], 18), ring = lathe([[0.25, -0.07], [0.34, 0], [0.25, 0.07]], 18);
  for (const [x, z, wait, dx, dz] of [[2.9, -2.9, 0.1, 1, 0.3], [2.9, 1.2, 0.3, 1, -0.2], [-2.9, -2.9, 1.5, -0.8, -1], [-3.1, 4.4, 1e8, 0, 0]]) { const g = built((b) => { if (id === 'tent2') b.box(0.5, H, 0.5, S.trim, 0, H / 2, 0, U), b.box(0.1, H - 0.6, 0.54, A, 0, H / 2, 0, { r: 0 }); else { b.add(col.clone(), S.trim, U); for (const y of [0.5, 3.85]) b.add(ring.clone(), A, { y }); } }); g.position.set(x, 0.03, z); fallers.push({ m: g, wait, dx, dz }); }
  return {
    fallers, dust: id === 'tent2' ? [0.3, 0.3, 0.32] : [0.62, 0.58, 0.52],
    // وقت الانفجار: ولا قطعة تطيح على وجهك أو تسد الباب
    kick(b) { const s = b.m.userData.aside; if (!s) return; b.v.set(s * (1.6 + Math.random() * 1.6), -0.4 - Math.random(), rnd(0.8)); if (b.m.position.x > -2.8 && b.m.position.x < 0.4) b.v.x = s * 4.2; b.w.set(rnd(1.6), rnd(0.8), rnd(1.6)); },
    lamp(b) { b.cyl(0.02, 0.02, 0.8, A, 0, -0.4, 0, { seg: 6 }); if (id === 'tent2') { b.box(1.5, 0.1, 0.3, S.trim, 0, -0.95, 0, { r: 0 }); b.box(1.4, 0.05, 0.2, L.lamp, 0, -1.02, 0, { r: 0 }); return; } b.add(new THREE.TorusGeometry(0.62, 0.04, 8, 28).rotateX(HALF), A, { y: -1.0 }); b.add(new THREE.TorusGeometry(0.34, 0.035, 8, 22).rotateX(HALF), A, { y: -0.72 }); b.add(new THREE.SphereGeometry(0.13, 12, 10), A, { y: -0.9 }); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; b.cyl(0.045, 0.045, 0.2, M.white, Math.cos(a) * 0.62, -0.88, Math.sin(a) * 0.62, { seg: 8 }); b.add(new THREE.SphereGeometry(0.06, 8, 6), L.lamp, { x: Math.cos(a) * 0.62, y: -0.74, z: Math.sin(a) * 0.62 }); b.cyl(0.015, 0.015, 0.64, A, Math.cos(a) * 0.31, -0.96, Math.sin(a) * 0.31, { axis: 'x', ry: -a, seg: 5 }); } },
    chest: { box: S.trim, band: A },
  };
}
export function topple(f, q) { if (q < f.wait) return; const k = Math.min(1, (q - f.wait) / 1.15), e = k * k * (1.49 + (k > 0.98 ? 0.02 : 0)); f.m.rotation.set(f.dz * e / Math.hypot(f.dx, f.dz), 0, -f.dx * e / Math.hypot(f.dx, f.dz)); }
