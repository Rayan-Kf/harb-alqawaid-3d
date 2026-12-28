// مواقع القواعد والخانات والخيام في العالم. وحدة المسافة = كيلومتر.
export const BASE_Z = { player: 130, enemy: -130 };
export const DIR = { player: -1, enemy: 1 }; // اتجاه العدو على محور z

// x = يمين ويسار، f = قدّام باتجاه العدو
// 2 ضد 2: الصفحة تتحمّل من جديد بقاعدة أكبر، فالجولة العادية ما يتغير فيها شي
export const DUO = (() => { if (globalThis.TEST_DUO) return true; try { return new URLSearchParams(location.search).get('duo') === '1' || sessionStorage.getItem('7rb.duo') === '1'; } catch { return false; } })();
// تفتح الصفحة من جديد على القاعدة الكبيرة، أو ترجعها للعادية
const turn = (on) => { try { if (on) sessionStorage.setItem('7rb.duo', '1'); else sessionStorage.removeItem('7rb.duo'); } catch { /* بدون تخزين */ } location.href = location.pathname; };
export const enterDuo = () => turn(true), leaveDuo = () => turn(false);
export const E = DUO ? 15 : 0; // زيادة عرض القاعدة من كل جهة
export const pull = (x) => Math.sign(x) * Math.max(0, Math.abs(x) - E); // الجبال والشجر تبعد بنفس الزيادة
export const SLOT_LOCAL = DUO ? [12, -5].flatMap((f) => [-47.5, -28.5, -9.5, 9.5, 28.5, 47.5].map((x) => ({ x, f }))) : [
  { x: -30, f: 8 }, { x: -10, f: 8 }, { x: 10, f: 8 }, { x: 30, f: 8 },
  { x: -20, f: -5 }, { x: 0, f: -5 }, { x: 20, f: -5 },
];
export const TENT_LOCAL = DUO ? [-50, -25, 0, 25, 50].map((x) => ({ x, f: -24 })) : [
  { x: -26, f: -21 }, { x: 0, f: -23 }, { x: 26, f: -21 },
];

// المطار خلف القاعدة: المدرج على محور x، والطيارة توقف عند الطرف اليسار
export const AIR_F = -52;
export const JET_PARK_X = -48;
export const JET2 = { x: -29, z: 11 }; // الطائرة الثانية في 2 ضد 2: على الساحة جنب المدرج، وz لبرا القاعدة
export const other = (side) => (side === 'player' ? 'enemy' : 'player');

export function toWorld(side, local, y = 0) {
  return { x: local.x, y, z: BASE_Z[side] + DIR[side] * local.f };
}
export const slotPos = (side, i) => toWorld(side, SLOT_LOCAL[i]);
export const tentPos = (side, i) => toWorld(side, TENT_LOCAL[i]);
export const airPos = (side) => toWorld(side, { x: 0, f: AIR_F });
export const airTarget = (side) => toWorld(side, { x: -34, f: AIR_F });
export const baseCenter = (side) => ({ x: 0, y: 0, z: BASE_Z[side] });

export function targetPos(side, target) {
  if (target.kind === 'air') return airTarget(side);
  return target.kind === 'tent' ? tentPos(side, target.index) : slotPos(side, target.index);
}

export const dist2D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
