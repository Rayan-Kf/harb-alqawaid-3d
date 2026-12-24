// داخل الملجأ وقت مشهد الموت: خرسانة وحديد وشاشات. السقف والجدار اليمين مبنيين قطع كبيرة تتهدم،
// والجدار اليسار يبقى واقف، وقدامك فتحة الباب تشوف منها قاعدتك.
import * as THREE from 'three';
import { materials } from './textures.js';

const W = 4.7, H = 4.7, FRONT = -4.4, BACK = 5.4, D = BACK - FRONT, HALF = Math.PI / 2;
const rnd = (n) => (Math.random() - 0.5) * 2 * n;

const std = (o) => new THREE.MeshStandardMaterial(o), rect = (w, h) => { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.lineTo(-w / 2, h); s.closePath(); return s; };
let screens = null; // شاشات العمليات على الجدار
function screen() {
  if (screens) return screens; const c = document.createElement('canvas'); c.width = 512; c.height = 288; const g = c.getContext('2d'); g.fillStyle = '#04100a'; g.fillRect(0, 0, 512, 288); g.strokeStyle = 'rgba(70,200,120,.35)'; for (let i = 0; i < 17; i++) { g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32, 288); g.moveTo(0, i * 32); g.lineTo(512, i * 32); g.stroke(); } g.strokeStyle = '#59e08c'; g.lineWidth = 2; for (const r of [36, 74, 112]) { g.beginPath(); g.arc(180, 144, r, 0, 7); g.stroke(); } g.fillStyle = 'rgba(89,224,140,.28)'; g.beginPath(); g.moveTo(180, 144); g.arc(180, 144, 112, -1.2, -0.5); g.fill(); g.fillStyle = '#ff5a40'; for (const [x, y] of [[214, 86], [232, 104], [150, 70]]) { g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); } g.fillStyle = '#59e08c'; for (let i = 0; i < 9; i++) g.fillRect(338, 44 + i * 23, 50 + (i * 47) % 96, 7);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return (screens = std({ color: 0, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 1.3 }));
}
export const hasHall = (id) => id === 'tent2' || id === 'tent3';

// L مواد لاعبنا (لون علمه). built يبني مجموعة، وbody يخليها تطيح، وfall يطيّح عمود من قاعدته
export function buildHall(id, L, { built, body }) {
  const M = materials(), S = { wall: M.concrete, trim: M.paintDark, floor: M.concrete }, A = M.steel, U = { uv: 0.1, r: 0 }, fallers = [];
  built((b) => {
    b.box(W * 2 + 1, 0.06, D + 1.6, S.floor, 0, 0, (BACK + FRONT) / 2, U); b.box(2.0, 0.05, 6.4, M.paintDark, 0, 0.03, -1.6, { r: 0 });
    // اليسار واقف: شاشات ولوحات كهرباء بين أعمدة حديد، ومواسير فوقها
    b.box(0.5, H, D, S.wall, -W - 0.25, H / 2, (BACK + FRONT) / 2, U); for (const y of [H - 0.55, H - 0.8]) b.cyl(0.07, 0.07, D, A, -W + 0.12, y, (BACK + FRONT) / 2, { axis: 'z', seg: 8 });
    for (const z of [-2.9, -0.5, 1.9]) { b.box(0.12, 1.25, 2.0, M.dark, -W + 0.06, 2.2, z); b.add(new THREE.PlaneGeometry(1.8, 1.05), screen(), { x: -W + 0.13, y: 2.2, z, ry: HALF, keepUV: true }); b.box(0.55, 0.75, 1.9, S.trim, -W + 0.3, 0.42, z); } b.box(0.35, 1.7, 1.0, A, -W + 0.18, 1.4, 4.2);
    for (const z of [-4.0, -1.7, 0.7, 3.05]) b.box(0.22, H - 0.7, 0.42, S.trim, -W + 0.08, (H - 0.7) / 2, z, U);
    // الواجهة وفيها الباب، وأسفل اليمين والخلف
    const f = rect(W * 2, 3.3), door = new THREE.Path(); door.moveTo(-1.65, 0.02); door.lineTo(1.65, 0.02); door.lineTo(1.65, 3.0); door.lineTo(-1.65, 3.0); door.closePath(); f.holes.push(door); b.add(new THREE.ExtrudeGeometry(f, { depth: 0.45, bevelEnabled: false }).translate(0, 0, -0.225), S.wall, { z: FRONT, ...U }); for (const s of [-1, 1]) b.box(0.2, 3.0, 0.62, S.trim, s * 1.7, 1.5, FRONT, { r: 0 }); b.box(3.6, 0.2, 0.62, S.trim, 0, 3.08, FRONT, { r: 0 });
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
  for (const [x, z, wait, dx, dz] of [[2.9, -2.9, 0.1, 1, 0.3], [2.9, 1.2, 0.3, 1, -0.2], [-2.9, -2.9, 1.5, -0.8, -1], [-3.1, 4.4, 1e8, 0, 0]]) { const g = built((b) => { for (const s of [-1, 1]) b.box(0.42, H, 0.07, S.trim, 0, H / 2, s * 0.17, U); b.box(0.07, H, 0.3, S.trim, 0, H / 2, 0, U); for (const y of [0.05, H - 0.05]) b.box(0.62, 0.1, 0.62, A, 0, y, 0, { r: 0 }); }); g.position.set(x, 0.03, z); fallers.push({ m: g, wait, dx, dz }); }
  return {
    fallers, dust: [0.5, 0.47, 0.42],
    // وقت الانفجار: ولا قطعة تطيح على وجهك أو تسد الباب
    kick(b) { const s = b.m.userData.aside; if (!s) return; b.v.set(s * (1.6 + Math.random() * 1.6), -0.4 - Math.random(), rnd(0.8)); if (b.m.position.x > -2.8 && b.m.position.x < 0.4) b.v.x = s * 4.2; b.w.set(rnd(1.6), rnd(0.8), rnd(1.6)); },
    lamp(b) { b.cyl(0.02, 0.02, 0.8, A, 0, -0.4, 0, { seg: 6 }); b.box(1.5, 0.1, 0.3, S.trim, 0, -0.95, 0, { r: 0 }); b.box(1.4, 0.05, 0.2, L.lamp, 0, -1.02, 0, { r: 0 }); },
    chest: { box: S.trim, band: A },
  };
}
export function topple(f, q) { if (q < f.wait) return; const k = Math.min(1, (q - f.wait) / 1.15), e = k * k * (1.49 + (k > 0.98 ? 0.02 : 0)); f.m.rotation.set(f.dz * e / Math.hypot(f.dx, f.dz), 0, -f.dx * e / Math.hypot(f.dx, f.dz)); }
