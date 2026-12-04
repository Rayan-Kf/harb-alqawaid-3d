// مجسّمات المنصات والخيام والأسلحة، كلها مرسومة بالكود.
import * as THREE from 'three';

const M = {
  olive: new THREE.MeshStandardMaterial({ color: 0x5b6140, roughness: 0.8, metalness: 0.15, flatShading: true }),
  oliveDark: new THREE.MeshStandardMaterial({ color: 0x3f4430, roughness: 0.85, metalness: 0.1, flatShading: true }),
  sandCamo: new THREE.MeshStandardMaterial({ color: 0xa08a62, roughness: 0.85, flatShading: true }),
  steel: new THREE.MeshStandardMaterial({ color: 0x8a8f94, roughness: 0.45, metalness: 0.7 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x23262a, roughness: 0.7, metalness: 0.3 }),
  tire: new THREE.MeshStandardMaterial({ color: 0x1b1b1b, roughness: 0.95 }),
  white: new THREE.MeshStandardMaterial({ color: 0xe8e6e0, roughness: 0.5, metalness: 0.2 }),
  charred: new THREE.MeshStandardMaterial({ color: 0x1e1a17, roughness: 1, flatShading: true }),
  scaffold: new THREE.MeshStandardMaterial({ color: 0xd9a441, roughness: 0.6, metalness: 0.4 }),
  canvas: new THREE.MeshStandardMaterial({ color: 0x8c8158, roughness: 0.95, flatShading: true }),
};
export const MATERIALS = M;

function box(w, h, d, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
function cyl(rt, rb, h, mat, seg = 10) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
function light(color, size = 0.35) {
  const mat = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: color, emissiveIntensity: 3 });
  const m = new THREE.Mesh(new THREE.SphereGeometry(size, 8, 6), mat);
  return m;
}
function wheels(group, n, x0, dx, z, y = 0.55) {
  for (let i = 0; i < n; i++) {
    for (const s of [-1, 1]) {
      const w = cyl(0.55, 0.55, 0.45, M.tire, 12);
      w.rotation.z = Math.PI / 2;
      w.position.set(s * 1.25, y, x0 + i * dx);
      group.add(w);
    }
  }
}

// كل المنصات تطالع "قدّام" باتجاه -z في إحداثياتها، وبعدين نلفها باتجاه العدو
export function makeMissileLauncher(team) {
  const g = new THREE.Group();
  g.add(box(2.8, 1.0, 7.2, M.olive, 0, 1.2, 0));
  g.add(box(2.6, 1.6, 1.8, M.oliveDark, 0, 2.2, -2.8));
  g.add(box(2.3, 0.6, 1.0, M.dark, 0, 2.35, -3.7));
  wheels(g, 4, -2.6, 1.6, 0);
  const pivot = new THREE.Group();
  pivot.position.set(0, 1.9, 2.6);
  const rail = box(1.4, 0.4, 6.2, M.oliveDark, 0, 0.2, -3.0);
  pivot.add(rail);
  const missile = new THREE.Group();
  const body = cyl(0.42, 0.42, 5.4, M.white, 12); body.rotation.x = Math.PI / 2; missile.add(body);
  const nose = cyl(0.02, 0.42, 1.3, M.white, 12); nose.rotation.x = -Math.PI / 2; nose.position.z = -3.3; missile.add(nose);
  const band = cyl(0.44, 0.44, 0.35, new THREE.MeshStandardMaterial({ color: team, roughness: 0.6 }), 12); band.rotation.x = Math.PI / 2; band.position.z = -1.6; missile.add(band);
  for (let i = 0; i < 4; i++) {
    const f = box(0.06, 0.9, 0.8, M.steel, 0, 0, 2.2);
    f.rotation.z = (i * Math.PI) / 2; f.position.x = Math.cos(i * Math.PI / 2) * 0.45; f.position.y = Math.sin(i * Math.PI / 2) * 0.45;
    missile.add(f);
  }
  missile.position.set(0, 0.85, -3.0);
  pivot.add(missile);
  pivot.rotation.x = 0.95;
  g.add(pivot);
  const lamp = light(0x40ff70); lamp.position.set(0.9, 3.1, -2.6); g.add(lamp);
  return { group: g, parts: { pivot, missile, lamp }, kind: 'MISSILE_LAUNCHER' };
}

export function makeDroneMesh(team, scale = 1) {
  const g = new THREE.Group();
  const shape = new THREE.Shape();
  shape.moveTo(0, -1.4); shape.lineTo(1.5, 0.9); shape.lineTo(0.35, 0.75); shape.lineTo(0, 1.0); shape.lineTo(-0.35, 0.75); shape.lineTo(-1.5, 0.9); shape.lineTo(0, -1.4);
  const wing = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.12, bevelEnabled: false }), new THREE.MeshStandardMaterial({ color: 0xb9b4a6, roughness: 0.6, flatShading: true }));
  wing.rotation.x = -Math.PI / 2; wing.castShadow = true;
  g.add(wing);
  const fus = cyl(0.16, 0.2, 2.3, new THREE.MeshStandardMaterial({ color: 0x9d998d, roughness: 0.6 }), 8);
  fus.rotation.x = Math.PI / 2; fus.position.y = 0.1; g.add(fus);
  for (const s of [-1, 1]) { const fin = box(0.05, 0.45, 0.5, M.steel, s * 1.4, 0.25, 0.75); g.add(fin); }
  const prop = box(0.9, 0.05, 0.08, M.dark, 0, 0.1, 1.2); g.add(prop);
  const stripe = box(0.4, 0.14, 0.3, new THREE.MeshStandardMaterial({ color: team }), 0, 0.12, -0.4); g.add(stripe);
  g.scale.setScalar(scale);
  g.userData.prop = prop;
  return g;
}

export function makeDronePad(team) {
  const g = new THREE.Group();
  g.add(box(7, 0.8, 7, M.sandCamo, 0, 0.9, 0));
  const pivot = new THREE.Group();
  pivot.position.set(0, 1.3, 1.6);
  pivot.add(box(0.5, 0.35, 5.5, M.steel, 0, 0.3, -2.4));
  pivot.add(box(1.6, 0.8, 1.0, M.oliveDark, 0, 0.4, 0.2));
  const drone = makeDroneMesh(team, 1.05);
  drone.position.set(0, 0.85, -2.4);
  pivot.add(drone);
  pivot.rotation.x = 0.28;
  g.add(pivot);
  // مسيّرات احتياط على الرف
  const rack = new THREE.Group();
  for (let i = 0; i < 2; i++) { const d = makeDroneMesh(team, 0.7); d.position.set(-2.4 + i * 4.8, 1.5, 2.3); d.rotation.y = Math.PI; rack.add(d); }
  g.add(rack);
  g.add(box(1.4, 1.6, 1.2, M.oliveDark, 2.7, 2.0, -2.3));
  const lamp = light(0x40ff70); lamp.position.set(2.7, 3.0, -2.3); g.add(lamp);
  return { group: g, parts: { pivot, drone, lamp, rack }, kind: 'DRONE_PAD' };
}

export function makeRadar(team) {
  const g = new THREE.Group();
  g.add(box(5, 1.2, 5, M.olive, 0, 1.1, 0));
  g.add(box(3, 2.2, 2.4, M.oliveDark, 0, 2.8, 1.0));
  const mast = cyl(0.3, 0.4, 5, M.steel, 8); mast.position.set(0, 4.2, -0.6); g.add(mast);
  const head = new THREE.Group();
  head.position.set(0, 6.8, -0.6);
  const dish = new THREE.Mesh(new THREE.SphereGeometry(2.6, 16, 8, 0, Math.PI * 2, 0, 0.55), new THREE.MeshStandardMaterial({ color: 0xd9d6cc, roughness: 0.4, metalness: 0.3, side: THREE.DoubleSide }));
  dish.rotation.x = Math.PI / 2 - 0.3; dish.position.z = -0.3; dish.castShadow = true;
  head.add(dish);
  const feed = cyl(0.06, 0.06, 2, M.steel, 6); feed.rotation.x = Math.PI / 2 - 0.3; feed.position.set(0, 0.3, -1.4); head.add(feed);
  const panel = box(4.2, 1.2, 0.25, M.oliveDark, 0, -0.6, 0.5); head.add(panel);
  g.add(head);
  const lamp = light(0xff3030, 0.3); lamp.position.set(0, 8.4, -0.6); g.add(lamp);
  return { group: g, parts: { head, lamp }, kind: 'RADAR' };
}

export function makeAirDefense(team) {
  const g = new THREE.Group();
  g.add(box(3, 1.0, 6.4, M.olive, 0, 1.2, 0));
  wheels(g, 3, -1.8, 1.8, 0);
  const turret = new THREE.Group();
  turret.position.set(0, 1.9, 0.4);
  turret.add(cyl(1.3, 1.5, 0.6, M.oliveDark, 12));
  const elev = new THREE.Group();
  elev.position.set(0, 0.6, 0);
  const launcher = box(3.0, 2.0, 4.6, M.olive, 0, 0.9, -0.6);
  elev.add(launcher);
  const tubes = [];
  const capOn = new THREE.MeshStandardMaterial({ color: 0x2f3324, emissive: team, emissiveIntensity: 0.35 });
  const capOff = new THREE.MeshStandardMaterial({ color: 0x0c0c0c });
  for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) {
    const cap = cyl(0.3, 0.3, 0.12, capOn, 10);
    cap.rotation.x = Math.PI / 2;
    cap.position.set(-1.05 + c * 0.7, 0.45 + r * 0.85, -2.95);
    cap.userData = { on: capOn, off: capOff };
    elev.add(cap); tubes.push(cap);
  }
  elev.rotation.x = 0.55;
  turret.add(elev);
  g.add(turret);
  const radar = box(1.6, 1.2, 0.2, M.oliveDark, 0, 3.6, 2.8); g.add(radar);
  const lamp = light(0x40ff70); lamp.position.set(1.2, 2.6, 2.6); g.add(lamp);
  return { group: g, parts: { turret, elev, tubes, lamp }, kind: 'AIR_DEFENSE' };
}

export function makePlatform(type, team) {
  switch (type) {
    case 'MISSILE_LAUNCHER': return makeMissileLauncher(team);
    case 'DRONE_PAD': return makeDronePad(team);
    case 'RADAR': return makeRadar(team);
    case 'AIR_DEFENSE': return makeAirDefense(team);
  }
  return null;
}

export function makeTent() {
  const g = new THREE.Group();
  const body = cyl(2.6, 2.6, 7, M.canvas, 3);
  body.rotation.z = Math.PI / 2; body.rotation.y = Math.PI / 2;
  body.scale.set(1, 1, 1.25);
  body.position.y = 1.4;
  g.add(body);
  g.add(box(5.6, 0.25, 7.4, M.oliveDark, 0, 0.15, 0));
  const door = box(1.4, 1.8, 0.1, M.dark, 0, 1.0, -3.52); g.add(door);
  const pole = cyl(0.06, 0.06, 2.4, M.steel, 6); pole.position.set(0, 4.4, 2.8); g.add(pole);
  const ant = cyl(0.03, 0.03, 3, M.steel, 4); ant.position.set(2.2, 3.5, 3); g.add(ant);
  return { group: g, body };
}

export function makeRuins(scale = 1) {
  const g = new THREE.Group();
  for (let i = 0; i < 9; i++) {
    const b = box(0.6 + Math.random() * 2.2, 0.3 + Math.random() * 1.2, 0.6 + Math.random() * 2.2, Math.random() < 0.7 ? M.charred : M.oliveDark,
      (Math.random() - 0.5) * 6 * scale, 0.5, (Math.random() - 0.5) * 6 * scale);
    b.rotation.set(Math.random() * 0.8, Math.random() * 3, Math.random() * 0.8);
    g.add(b);
  }
  const crater = new THREE.Mesh(new THREE.CircleGeometry(4.5 * scale, 16), new THREE.MeshBasicMaterial({ color: 0x140f0c, transparent: true, opacity: 0.75, depthWrite: false }));
  crater.rotation.x = -Math.PI / 2; crater.position.y = 0.75;
  g.add(crater);
  return g;
}

export function makeScaffold() {
  const g = new THREE.Group();
  const inner = new THREE.Group();
  for (const x of [-3, 0, 3]) for (const z of [-3, 0, 3]) {
    if (x === 0 && z === 0) continue;
    const p = box(0.18, 5, 0.18, M.scaffold, x, 2.5, z);
    inner.add(p);
  }
  for (const y of [1.6, 3.4, 5]) {
    inner.add(box(6.2, 0.14, 0.14, M.scaffold, 0, y, -3));
    inner.add(box(6.2, 0.14, 0.14, M.scaffold, 0, y, 3));
    inner.add(box(0.14, 0.14, 6.2, M.scaffold, -3, y, 0));
    inner.add(box(0.14, 0.14, 6.2, M.scaffold, 3, y, 0));
  }
  const crate = box(2.2, 1.2, 2.2, M.sandCamo, 0, 1.1, 0); g.add(crate);
  g.add(inner);
  const lamp = light(0xffb020, 0.3); lamp.position.set(3, 5.3, 3); g.add(lamp);
  return { group: g, inner, lamp };
}

export function makeMissile(team) {
  const g = new THREE.Group();
  const body = cyl(0.55, 0.55, 5.2, M.white, 12); body.rotation.x = Math.PI / 2; g.add(body);
  const nose = cyl(0.02, 0.55, 1.6, M.white, 12); nose.rotation.x = -Math.PI / 2; nose.position.z = -3.4; g.add(nose);
  const band = cyl(0.57, 0.57, 0.5, new THREE.MeshStandardMaterial({ color: team, emissive: team, emissiveIntensity: 0.25 }), 12); band.rotation.x = Math.PI / 2; band.position.z = -1.5; g.add(band);
  for (let i = 0; i < 4; i++) {
    const f = box(0.06, 1.2, 1.0, M.steel, 0, 0, 2.2);
    f.rotation.z = (i * Math.PI) / 2; f.position.x = Math.cos(i * Math.PI / 2) * 0.6; f.position.y = Math.sin(i * Math.PI / 2) * 0.6;
    g.add(f);
  }
  const glow = new THREE.Mesh(new THREE.SphereGeometry(0.4, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff9a40, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
  glow.position.z = 2.9; glow.scale.set(1, 1, 1.6); g.add(glow);
  g.userData.glow = glow;
  return g;
}

export function makeInterceptor() {
  const g = new THREE.Group();
  const body = cyl(0.22, 0.22, 2.6, M.white, 8); body.rotation.x = Math.PI / 2; g.add(body);
  const nose = cyl(0.01, 0.22, 0.6, M.white, 8); nose.rotation.x = -Math.PI / 2; nose.position.z = -1.6; g.add(nose);
  const glow = new THREE.Mesh(new THREE.SphereGeometry(0.3, 6, 6), new THREE.MeshBasicMaterial({ color: 0xffe2a0 }));
  glow.position.z = 1.4; g.add(glow);
  return g;
}

// خط علامة الإسقاط تحت الهدف
export function makeMarker(color) {
  const m = new THREE.Mesh(new THREE.RingGeometry(3.4, 4.2, 32), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide }));
  m.rotation.x = -Math.PI / 2;
  return m;
}
