// وش ارتفاع اللي تحت السلاح؟ عشان المسيّرة والصاروخ يمرون من فوق السور والبوابة والأعلام، مو من داخلها.
// صناديق بسيطة لكل شكل سور ومقر، بدون رسم. كل المقاسات متماثلة يمين ويسار، فتنفع للطرفين وللأونلاين.
import { GAME_RULES as R } from './rules.js';
import { BASE_Z, DIR, SLOT_LOCAL, TENT_LOCAL } from './layout.js';

//            السور، البوابة، أبراج الزوايا
const WALL = { wall0: [2.1, 2.1, 0], wall1: [4.4, 4.4, 12.6], wall2: [5.8, 10.4, 15.4], wall3: [6.6, 10.4, 15.4], wall4: [5.4, 5.4, 12.6], wall5: [3.8, 4.4, 12.6], wall6: [6.2, 8.5, 8.5], wall7: [5.4, 10.4, 15.4], wall8: [9, 10.4, 15.4] };
const TENT = { tent0: 6.6, tent1: 7.6, tent2: 11.4, tent3: 14, tent4: 6.4, tent5: 8, tent6: 10.6, tent7: 5, tent8: 5.6, tent9: 11 };
const MARK = { mark1: [[25, 44, 20, 31, 5.5]], mark2: [[25, 44, 20, 32, 5.5], [10.5, 16, -32, -25, 23], [35, 42, -34, -26, 12]], mark3: [[24, 46, 18.5, 34, 7.6], [10, 18, -33, -25, 27.5], [37.5, 44.5, -33, -25, 13], [38, 49.5, -21, 2, 6]] };
const LAMPS = [[12.6, 15.4, -14.4, -11.6, 9], [12.6, 15.4, 19.6, 22.4, 9]];
const looks = { player: {}, enemy: {} }, boxes = { player: null, enemy: null };
export function setLook(side, look) { looks[side] = { wall: look.wall, tent: look.tent, mark: look.mark, light: look.light }; boxes[side] = null; }

// كل صندوق: x من وإلى (بدون إشارة إذا متماثل)، وf قدّام القاعدة من وإلى، والارتفاع
function build(side) {
  const L = looks[side], [w, gate, corner] = WALL[L.wall] || WALL.wall0, out = [], add = (x0, x1, f0, f1, top, o) => { if (top > 0) out.push({ x0, x1, f0, f1, top, ...o }); };
  const both = (x0, x1, f0, f1, top, o) => { add(x0, x1, f0, f1, top, o); add(-x1, -x0, f0, f1, top, o); };
  add(-52, 52, 33.7, 36.3, w); add(-52, 52, -36.3, -33.7, w); both(49.7, 52.3, -36, 36, w);
  add(-13.2, 13.2, 31.8, 38.2, gate); for (const f of [33, -33]) both(44.3, 54, f - 5, f + 5, corner);
  if (L.wall === 'wall5') { both(9, 52, 31.5, 42, 3.8); add(-52, 52, -38.5, -31.5, 3.8); }
  if (L.wall === 'wall0' || !L.wall) both(42.3, 47.7, 26.3, 31.7, 11.4);
  both(44, 48, -14, -10, 12);
  both(13.4, 29.4, 25.4, 28.6, 14.9, { thin: true }); // الأعلام وساريتها
  SLOT_LOCAL.forEach((s, index) => add(s.x - 5, s.x + 5, s.f - 5, s.f + 5, 11, { kind: 'slot', index }));
  TENT_LOCAL.forEach((s, index) => add(s.x - 7, s.x + 7, s.f - 7, s.f + 7, TENT[L.tent] || TENT.tent0, { kind: 'tent', index }));
  if (L.light && L.light !== 'light0') { for (const l of LAMPS) both(...l); if (L.light !== 'light1') { add(-50, 50, 31.5, 34, 8.6); add(-50, 50, -34, -31.5, 8.6); } }
  for (const [x0, x1, f0, f1, top] of MARK[L.mark] || []) both(x0, x1, f0, f1, top);
  return out;
}
// أعلى شي في هالنقطة. skip: الصندوق اللي طالع منه السلاح أو رايح له
export function topAt(x, z, m = 0, skip) {
  let top = 0;
  for (const side of ['player', 'enemy']) {
    const f = (z - BASE_Z[side]) * DIR[side]; if (f > 45 || f < -45) continue;
    for (const b of (boxes[side] ||= build(side))) if (b.top > top && x > b.x0 - m && x < b.x1 + m && f > b.f0 - m && f < b.f1 + m && !skip?.(b, side)) top = b.top;
  }
  return top;
}

// ارتفاع المسيّرة على طول طريقها: طيران منخفض، وترتفع بهدوء قبل السور وتنزل بعده على الهدف
const N = 200, plans = new Map();
export function droneY(p, t, at) {
  const key = `${p.id}|${p.from.x}|${p.to.x}|${p.to.z}|${p.weave}|${JSON.stringify(looks)}`; let y = plans.get(key);
  if (!y) {
    const low = R.WEAPONS.DRONE.altitude, step = Math.hypot(p.to.x - p.from.x, p.to.z - p.from.z) / N, skip = (b, side) => (side === p.owner ? b.kind === 'slot' && b.index === p.padIndex : b.kind === p.target.kind && b.index === p.target.index);
    y = Array.from({ length: N + 1 }, (_, i) => { const a = at(i / N), top = topAt(a.x, a.z, 1.4, skip); return Math.max(low, top && top + 2.2); });
    const r = Math.ceil(4 / step), wide = y.map((_, i) => Math.max(...y.slice(Math.max(0, i - r), i + r + 1))); // نوسّع القمة عشان التنعيم ما ينقصها
    for (let i = 1; i <= N; i++) wide[i] = Math.max(wide[i], wide[i - 1] - step * 0.62);
    for (let i = N - 1; i >= 0; i--) wide[i] = Math.max(wide[i], wide[i + 1] - step * 0.5);
    y = wide.map((_, i) => { let s = 0, n = 0; for (let k = Math.max(0, i - r); k <= Math.min(N, i + r); k++) { s += wide[k]; n++; } return s / n; });
    // الإقلاع من المنصة والنزول على الهدف
    const last = Math.max(16 / step, 1); for (let i = 0; i <= N; i++) { const d = (N - i) * step, k = Math.min(1, (N - i) / last); y[i] = Math.min(y[i] - (low - p.to.y) * (1 - k), p.from.y + i * step * 1.05, p.to.y + d * 1.35); }
    if (plans.size > 60) plans.clear(); plans.set(key, y);
  }
  const u = Math.max(0, Math.min(1, t)) * N, i = Math.min(N - 1, Math.floor(u)); return y[i] + (y[i + 1] - y[i]) * (u - i);
}

// كم يقوّس صاروخ الاعتراض عشان يطلع من فوق السور
export function hump(from, aimAt, slot, side) {
  let h = 6; const skip = (b, s) => s === side && b.kind === 'slot' && b.index === slot;
  for (let e = 0.06; e < 0.95; e += 0.015) { const aim = aimAt(e), k = e * e * (3 - 2 * e) * 0.35 + e * 0.65, top = topAt(from.x + (aim.x - from.x) * k, from.z + (aim.z - from.z) * k, 0.8, skip); if (top) h = Math.max(h, (top + 1 - from.y - (aim.y - from.y) * k) / Math.sin(e * Math.PI)); }
  return Math.min(30, h);
}
