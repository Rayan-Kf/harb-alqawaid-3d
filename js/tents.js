// مقر القائد: الخيام الثلاث تتطور مع بعض من خيمة عسكرية إلى ملجأ بطابقين. شكل بس، والمجسمات في mil.js.
import * as THREE from 'three';
import { Builder } from './models.js';
import { materials } from './textures.js';
import { HOUSES } from './mil.js';

const TOP = { tent0: 7.2, tent1: 9.4, tent2: 9.8, tent3: 10.6, tent4: 6.8, tent5: 8.4, tent6: 11, tent7: 5.6, tent8: 6.4, tent9: 11.6 };
export const starHeight = (id) => TOP[id] || 7.2;
export function makeHouse(id, L) { if (!HOUSES[id]) return null; const b = new Builder(), g = new THREE.Group(); HOUSES[id](b, materials(), L, g); g.add(b.build()); return g; }
// نفس المبنى بعد ما ينضرب: طايح نصه ومحترق
export function ruinHouse(house) { const g = house.clone(), M = materials(); g.scale.set(1, 0.34, 0.97); g.rotation.z = 0.06; g.traverse((m) => { if (m.isMesh) m.material = M.charred; }); return g; }
