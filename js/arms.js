// الجيل الجديد من البطاريات: نفس الأجزاء المتحركة اللي في models.js، وشكل ثاني.
import * as THREE from 'three';
import { Builder, piece, truck, jacks, lamp, makeDroneMesh } from './models.js';
import { materials } from './textures.js';

const none = () => new THREE.Object3D();
function launcher(k, team) {
  const M = materials(), P = M.paint[k], g = piece('ml2-' + k, (b) => { truck(b, M, P, { front: -6.8, rear: 6.2, axles: [-5.4, -3.6, 1.0, 2.8, 4.6] }); jacks(b, M, [-1.6, 5.6]); b.box(2.9, 1.0, 1.6, P, 0, 2.1, -2.6); for (const s of [-1, 1]) b.box(0.35, 1.0, 7, P, s * 1.42, 2.0, 1.6); b.box(0.6, 1.2, 0.8, M.paintDark, 0, 2.0, 5.2); });
  const pivot = new THREE.Group(); pivot.position.set(0, 2.5, 5.2);
  pivot.add(piece('ml2-arm-' + k, (b) => { for (const s of [-1, 1]) { b.cyl(0.62, 0.62, 8.0, P, s * 0.74, 0.8, -3.4, { axis: 'z', seg: 24 }); for (const z of [0.4, -1.4, -3.4, -5.4, -7.2]) b.cyl(0.68, 0.68, 0.2, M.paintDark, s * 0.74, 0.8, z, { axis: 'z', seg: 24 }); b.cyl(0.56, 0.56, 0.06, M.dark, s * 0.74, 0.8, -7.4, { axis: 'z', seg: 24 }); b.box(0.2, 0.3, 7.6, M.paintDark, s * 0.74, 0.1, -3.3); b.cyl(0.14, 0.14, 2.6, M.steel, s * 0.5, -0.1, -1.7, { axis: 'z', seg: 10 }); } b.box(2.4, 0.3, 7, M.paintDark, 0, 0.02, -3); }));
  const missile = piece('ml2-msl-' + k, (b) => { for (const s of [-1, 1]) { const og = []; for (let i = 0; i <= 8; i++) { const t = i / 8; og.push([0.44 * t ** 0.6 + 0.001, 9.1 - t * 1.75]); } b.lathe(og, M.paintDark, s * 0.74, 0.8, 0, 22); b.lathe([[0.45, 7.42], [0.45, 7.3]], M.team[k], s * 0.74, 0.8, 0, 22); } });
  pivot.add(missile); pivot.rotation.x = 0.95; g.add(pivot); const l = lamp(0x40ff70, 1.1, 3.3, -5); g.add(l);
  return { group: g, parts: { pivot, missile, lamp: l }, kind: 'MISSILE_LAUNCHER' };
}
function defense(k) {
  const M = materials(), P = M.paint[k], on = M.cap2 || (M.cap2 = new THREE.MeshStandardMaterial({ color: 0x9a8f78, roughness: 0.7 })), off = M.cap2off || (M.cap2off = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 1 }));
  const g = piece('ad2-' + k, (b) => {
    truck(b, M, P, { front: -6.4, rear: 5.0, axles: [-5.0, -3.2, 1.8, 3.6] }); jacks(b, M, [-1.6, 4.8]); b.box(2.9, 1.5, 1.8, P, 0, 2.4, -2.2); b.box(0.8, 0.8, 0.06, M.dark, 0.6, 2.5, -1.28);
    for (const s of [-1, 1]) for (const q of [-1, 1]) { const X = s * 0.72, Z = 4.4 + q * 0.72; b.cyl(0.56, 0.56, 7.0, P, X, 4.6, Z, { seg: 24 }); for (const y of [1.6, 3.2, 4.8, 6.4, 7.8]) b.cyl(0.62, 0.62, 0.16, M.paintDark, X, y, Z, { seg: 24 }); }
    b.box(2.7, 0.5, 2.7, M.paintDark, 0, 1.2, 4.4); for (const y of [2.4, 5.6]) b.box(0.5, 0.4, 2.9, M.paintDark, 0, y, 4.4); for (const s of [-1, 1]) b.cyl(0.14, 0.14, 4.4, M.steel, s * 0.7, 3.3, 1.9, { rx: 0.62 }); b.cyl(0.08, 0.12, 4.0, M.steel, -1.2, 4.7, -2.6); b.box(0.9, 0.6, 0.3, M.paintDark, -1.2, 6.8, -2.6);
  });
  // ثمان صواريخ في أربع أنابيب: كل غطا لصاروخين
  const tubes = [], cap = M.capGeo2 || (M.capGeo2 = new THREE.CylinderGeometry(0.5, 0.56, 0.22, 24)); for (let i = 0; i < 8; i++) { const t = new THREE.Mesh(cap, on); t.position.set((i & 2 ? 1 : -1) * 0.72, 8.2, 4.4 + (i & 4 ? 1 : -1) * 0.72); t.visible = !(i & 1); t.userData = { on, off }; g.add(t); tubes.push(t); }
  const l = lamp(0x40ff70, 1.1, 3.3, -4.6); g.add(l); return { group: g, parts: { turret: none(), elev: none(), tubes, lamp: l }, kind: 'AIR_DEFENSE' };
}
function radar(k) {
  const M = materials(), P = M.paint[k], g = piece('rd2-' + k, (b) => {
    truck(b, M, P, { front: -6, rear: 5, axles: [-4.6, 1.8, 3.5] }); jacks(b, M, [-1.8, 4.6]); b.box(3, 2.0, 2.4, P, 0, 2.6, -1.4);
    for (const s of [-1, 1]) for (const q of [-1, 1]) b.cyl(0.09, 0.09, 4.4, M.steel, s * 0.55, 3.8, 2.6 + q * 0.55, { seg: 8 }); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { b.box(1.2, 0.07, 0.07, M.steel, 0, 2 + i * 1.1, 2.6 + s * 0.55, { r: 0 }); b.box(0.07, 0.07, 1.2, M.steel, s * 0.55, 2 + i * 1.1, 2.6, { r: 0 }); b.box(0.05, 1.5, 0.05, M.steel, 0, 2.55 + i * 1.02, 2.6 + s * 0.55, { rz: i % 2 ? 0.8 : -0.8, r: 0 }); b.box(0.05, 1.5, 0.05, M.steel, s * 0.55, 2.55 + i * 1.02, 2.6, { rx: i % 2 ? 0.8 : -0.8, r: 0 }); }
    b.cyl(0.8, 0.9, 0.4, M.paintDark, 0, 6.1, 2.6, { seg: 20 });
  });
  // هوائي عريض مقوّس بشبك
  const head = new THREE.Group(); head.position.set(0, 6.3, 2.6); head.add(piece('rd2-head-' + k, (h) => {
    const at = (a) => [Math.sin(a) * 7.4, -(6.6 - Math.cos(a) * 7.4) - 0.6]; for (let i = 0; i < 12; i++) { const a = ((i + 0.5) / 12 - 0.5) * 1.15, [x, z] = at(a); h.box(0.72, 2.6, 0.05, M.array, x, 1.65, z + 0.08, { ry: -a, r: 0, uv: 0.34 }); for (const y of [0.3, 3.0]) h.box(0.8, 0.18, 0.22, P, x, y, z, { ry: -a, r: 0 }); for (const y of [1.0, 1.65, 2.3]) h.box(0.78, 0.07, 0.1, M.steel, x, y, z - 0.06, { ry: -a, r: 0 }); }
    for (let i = 0; i < 13; i++) { const a = (i / 12 - 0.5) * 1.15, [x, z] = at(a); h.box(0.07, 2.8, 0.14, M.steel, x, 1.65, z - 0.04, { ry: -a, r: 0 }); } for (const s of [-1, 1]) h.box(0.12, 0.12, 2.4, M.steel, s * 0.9, 0.4, 1.2, { ry: s * 0.4 }); h.box(1.5, 0.4, 0.4, M.paintDark, 0, 1.2, 2.2); h.box(0.12, 1.1, 0.12, M.steel, 0, 0.7, 2.2); h.box(1.2, 0.4, 1.2, M.paintDark, 0, 0.1, 0); h.box(3.8, 0.3, 0.2, M.array, 0, 3.3, 0.2);
  })); g.add(head); const l = lamp(0xff3030, 0, 3.7, 0.2); head.add(l); return { group: g, parts: { head, lamp: l }, kind: 'RADAR' };
}
function drones(k, team) {
  const M = materials(), P = M.paint[k], g = piece('dp2-' + k, (b) => { truck(b, M, P, { front: -5.8, rear: 5.2, axles: [-4.4, 1.8, 3.4] }); jacks(b, M, [-1.6, 4.8]); b.box(2.9, 1.0, 1.4, P, 0, 2.2, -2.2); for (const s of [-1, 1]) b.box(0.4, 0.8, 1.2, M.paintDark, s * 1.1, 2.0, 4.2); });
  const pivot = new THREE.Group(); pivot.position.set(0, 2.2, 4.4);
  pivot.add(piece('dp2-box-' + k, (a) => { for (let r = 0; r < 3; r++) for (let c = 0; c < 2; c++) { const X = (c - 0.5) * 1.5, Y = 0.7 + r * 0.95; for (const s of [-1, 1]) { a.box(1.42, 0.07, 5.2, P, X, Y + s * 0.44, -2.4, { r: 0 }); a.box(0.07, 0.9, 5.2, P, X + s * 0.71, Y, -2.4, { r: 0 }); } a.box(1.35, 0.85, 0.06, M.dark, X, Y, -1.2, { r: 0 }); } for (const z of [0, -2.4, -4.8]) { a.box(3.3, 0.14, 0.2, M.paintDark, 0, 3.15, z); for (const s of [-1, 1]) a.box(0.14, 2.95, 0.2, M.paintDark, s * 1.56, 1.7, z); } }));
  const cell = (r, c) => { const d = makeDroneMesh(team, 0.72); d.userData.disc.visible = false; d.scale.x = 0.36; d.position.set((c - 0.5) * 1.5, 0.62 + r * 0.95, -3.9); return d; }, drone = new THREE.Group(), rack = new THREE.Group(); drone.add(cell(2, 0)); for (const [r, c] of [[2, 1], [1, 0], [1, 1], [0, 0], [0, 1]]) rack.add(cell(r, c)); pivot.add(drone, rack);
  pivot.rotation.x = 0.28; g.add(pivot); const l = lamp(0x40ff70, 1.1, 3.3, -4.2); g.add(l); return { group: g, parts: { pivot, drone, lamp: l, rack }, kind: 'DRONE_PAD' };
}
export const ARMS = { MISSILE_LAUNCHER: launcher, AIR_DEFENSE: defense, RADAR: radar, DRONE_PAD: drones };
