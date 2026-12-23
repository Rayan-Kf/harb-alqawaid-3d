// مواقع القواعد والخانات والخيام في العالم. وحدة المسافة = كيلومتر.
export const BASE_Z = { player: 130, enemy: -130 };
export const DIR = { player: -1, enemy: 1 }; // اتجاه العدو على محور z

// x = يمين ويسار، f = قدّام باتجاه العدو
export const SLOT_LOCAL = [
  { x: -30, f: 8 }, { x: -10, f: 8 }, { x: 10, f: 8 }, { x: 30, f: 8 },
  { x: -20, f: -5 }, { x: 0, f: -5 }, { x: 20, f: -5 },
];
export const TENT_LOCAL = [
  { x: -32, f: -21 }, { x: -16, f: -23 }, { x: 0, f: -21 }, { x: 16, f: -23 }, { x: 32, f: -21 },
];

// المطار خلف القاعدة: المدرج على محور x، والطيارة توقف عند الطرف اليسار
export const AIR_F = -52;
export const JET_PARK_X = -48;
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
