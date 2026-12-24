// البناء: المجسّم نفسه يتركب قطعة قطعة. كل قطعة تنزلها الرافعة من فوق وتثبت مكانها بالترتيب، من الأساس للسقف.
import * as THREE from 'three';
import { materials } from './textures.js';
import { Builder } from './models.js';
import { floatCrane } from './fleet.js';

const SETTLE = 0.05; // كم تاخذ نزلة القطعة من وقت البناء كله
const cache = new Map();

const HEAD = 'attribute vec4 aPart; uniform float uBuilt;\n';
const MOVE = `
  float set = clamp((uBuilt - aPart.w) / ${SETTLE.toFixed(3)}, 0.0, 1.0);
  transformed = set <= 0.0 ? vec3(0.0) : transformed + aPart.xyz * (1.0 - set) * (1.0 - set);`;
function falling(mat, built) {
  const m = mat.clone();
  m.onBeforeCompile = (s) => {
    s.uniforms.uBuilt = built;
    s.vertexShader = HEAD + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>' + MOVE);
  };
  m.customProgramCacheKey = () => 'build';
  return m;
}

// stages: [{ root, from, to, order(part) }] أي مجموعة تنبني متى. drop: من أي ارتفاع تنزل القطعة
export function assemble(kind, group, stages, drop) {
  const built = { value: 0 }, mats = new Map(), depth = falling(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), built);
  const meshes = [], hidden = [];
  group.updateMatrixWorld(true);
  group.traverse((m) => { if (!m.isMesh) return; if (m.geometry.userData.parts) meshes.push(m); else hidden.push(m); });
  for (const m of hidden) m.visible = false;
  if (!cache.has(kind)) {
    const all = [], home = group.matrixWorld.clone().invert(); // مراكز القطع من وسط المجموعة نفسها، مو من وسط العالم
    meshes.forEach((mesh, n) => {
      let st = null;
      for (let o = mesh; o && !st; o = o.parent) st = stages.find((s) => s.root === o);
      for (const p of mesh.geometry.userData.parts) all.push({ n, st, start: p.start, count: p.count, mat: mesh.material, c: new THREE.Vector3(p.c[0], p.c[1], p.c[2]).applyMatrix4(mesh.matrixWorld).applyMatrix4(home) });
    });
    const data = meshes.map((m) => new Float32Array(m.geometry.attributes.position.count * 4));
    const up = meshes.map((m) => new THREE.Vector3(0, drop, 0).applyMatrix3(new THREE.Matrix3().setFromMatrix4(m.matrixWorld).invert()));
    const tracks = stages.map((st) => {
      const list = all.filter((p) => p.st === st).sort((a, b) => st.order(a) - st.order(b));
      list.forEach((p, i) => {
        p.at = (st.from + (st.to - st.from) * (i / Math.max(1, list.length - 1))) * (1 - SETTLE);
        for (let v = p.start; v < p.start + p.count; v++) data[p.n].set([up[p.n].x, up[p.n].y, up[p.n].z, p.at], v * 4);
      });
      return list.map((p) => ({ at: p.at, c: p.c }));
    });
    const geos = meshes.map((m, i) => {
      const g = new THREE.BufferGeometry();
      for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, m.geometry.attributes[k]);
      g.setAttribute('aPart', new THREE.BufferAttribute(data[i], 4));
      g.boundingSphere = m.geometry.boundingSphere || (m.geometry.computeBoundingSphere(), m.geometry.boundingSphere.clone());
      g.boundingSphere.radius += drop;
      return g;
    });
    cache.set(kind, { geos, tracks });
  }
  const { geos, tracks } = cache.get(kind);
  meshes.forEach((m, i) => {
    m.geometry = geos[i];
    if (!mats.has(m.material)) mats.set(m.material, falling(m.material, built));
    m.material = mats.get(m.material); m.customDepthMaterial = depth;
  });
  return {
    set(k) { built.value = k; },
    // القطعة اللي توها تنزل في هالمرحلة، ومتوسط اللي حولها عشان الرافعة ما تتنطط
    current(stage, out) {
      const list = tracks[stage], k = built.value; let n = 0; out.set(0, 0, 0);
      for (const p of list) if (p.at > k - SETTLE * 1.4 && p.at < k + SETTLE) { out.add(p.c); n++; }
      if (!n) return false;
      out.divideScalar(n); return true;
    },
    dispose() { for (const m of mats.values()) m.dispose(); depth.dispose(); },
  };
}

// رافعة برجية: الذراع يلف، والعربة تمشي عليه، والحبل ينزل للقطعة
export function makeCrane(height, reach) {
  const M = materials(), key = `crane-${height}-${reach}`, g = new THREE.Group();
  if (!cache.has(key)) {
    const mast = new Builder(), jib = new Builder(), Y = M.scaffold, w = 0.45;
    mast.box(2.6, 0.5, 2.6, M.concrete, 0, 0.25, 0);
    for (const x of [-w, w]) for (const z of [-w, w]) mast.box(0.13, height, 0.13, Y, x, height / 2, z, { r: 0 });
    for (let y = 0.6, i = 0; y < height - 0.8; y += 1.15, i++) for (const s of [-1, 1]) {
      mast.box(0.08, 1.4, 0.08, Y, s * w, y + 0.55, 0, { rx: (i % 2 ? 1 : -1) * 0.67, r: 0 });
      mast.box(0.08, 1.4, 0.08, Y, 0, y + 0.55, s * w, { rz: (i % 2 ? 1 : -1) * 0.67, r: 0 });
    }
    // الذراع باتجاه -z، والثقل ورا
    const back = reach * 0.32, len = reach + back, mid = (back - reach) / 2;
    for (const x of [-0.4, 0.4]) jib.box(0.12, 0.12, len, Y, x, 0, mid, { r: 0 });
    jib.box(0.12, 0.12, len, Y, 0, 0.75, mid, { r: 0 });
    for (let z = back - 0.5, i = 0; z > -reach; z -= 1.1, i++) for (const s of [-1, 1]) jib.box(0.07, 0.95, 0.07, Y, s * 0.2, 0.37, z, { rx: i % 2 ? 0.55 : -0.55, rz: s * 0.45, r: 0 });
    jib.box(1.2, 1.5, 1.4, M.concrete, 0, -0.5, back - 0.7);
    jib.box(1.0, 1.3, 1.2, M.paintDark, 0.95, -0.55, -0.2); jib.box(0.9, 0.7, 0.06, M.glass, 0.95, -0.35, -0.82);
    jib.box(0.16, 2.2, 0.16, Y, 0, 1.6, 0, { r: 0 });
    for (const [z, l] of [[-reach * 0.42, reach * 0.84], [back * 0.42, back * 0.84]]) jib.cyl(0.035, 0.035, Math.hypot(l, 1.9), M.dark, 0, 1.7, z, { rx: Math.sign(z) * -Math.atan2(l, 1.9), seg: 5 });
    cache.set(key, { mast, jib });
  }
  const { mast, jib } = cache.get(key), top = new THREE.Group(), trolley = new THREE.Group();
  g.add(mast.build()); top.position.y = height; top.add(jib.build()); g.add(top);
  const cable = new THREE.Mesh(cache.cable || (cache.cable = new THREE.CylinderGeometry(0.04, 0.04, 1, 5).translate(0, -0.5, 0)), M.dark);
  const hook = new THREE.Mesh(cache.hook || (cache.hook = new THREE.BoxGeometry(0.45, 0.6, 0.45)), M.red);
  const cart = new THREE.Mesh(cache.cart || (cache.cart = new THREE.BoxGeometry(1, 0.25, 0.8)), M.dark);
  trolley.add(cart, cable, hook); top.add(trolley);
  for (const m of [cable, hook, cart]) m.castShadow = true;
  let yaw = null, out = reach * 0.6, down = 3;
  return {
    group: g,
    // target: مكان القطعة، بنفس محاور المجموعة اللي فيها الرافعة. above: ارتفاع الخطاف عنها
    update(target, dt, above) {
      const dx = target.x - g.position.x, dz = target.z - g.position.z;
      const wantYaw = Math.atan2(-dx, -dz), wantOut = Math.min(reach - 0.6, Math.max(1.6, Math.hypot(dx, dz)));
      const wantDown = Math.max(1, height - (target.y - g.position.y) - above);
      if (yaw === null) { yaw = wantYaw; out = wantOut; down = wantDown; }
      const k = Math.min(1, dt * 2.2); let d = wantYaw - yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
      yaw += d * k; out += (wantOut - out) * k; down += (wantDown - down) * k;
      top.rotation.y = yaw; trolley.position.z = -out; cable.scale.y = down; hook.position.y = -down;
    },
  };
}

// موقع بناء منصة: المجسّم يتركب ومعه رافعة ومواد
export function platformSite(type, model) {
  const g = new THREE.Group(), M = materials();
  // العجلات والشاصي أول، ثم الكابينة، وآخر شي القاذف أو الرادار
  const top = model.parts.pivot || model.parts.head || model.parts.turret, stages = [{ root: model.group, from: 0, to: 0.62, order: (p) => p.c.y + p.c.z * 0.05 }, { root: top, from: 0.55, to: 1, order: (p) => p.c.y - p.c.z * 0.05 }];
  if (model.parts.rack) stages.push({ root: model.parts.rack, from: 0.4, to: 0.7, order: (p) => p.c.y });
  const asm = assemble(`${type}-${model.team}`, model.group, stages, 3.2);
  g.add(model.group);
  const crane = makeCrane(14, 13); crane.group.position.set(-6.1, 0, 6.1); g.add(crane.group);
  if (!cache.has('pile')) {
    const b = new Builder();
    b.box(1.6, 1.1, 1.6, M.crate, 5.9, 0.55, -5); b.box(1.2, 0.8, 1.2, M.crate, 5.7, 0.4, -3.2, { ry: 0.4 }); b.box(1.1, 0.8, 1.1, M.crate, 5.9, 1.5, -5, { ry: 0.2 });
    for (let i = 0; i < 4; i++) b.cyl(0.1, 0.1, 4, M.steel, -5.9 + i * 0.24, 0.1, -3, { axis: 'z', seg: 6 });
    cache.set('pile', b);
  }
  g.add(cache.get('pile').build());
  return site(g, asm, [{ crane, stages: [1, 0] }], 1.6);
}

// موقع بناء المطار: المدرج ينفرش بلاطة بلاطة، وبعده الحظيرة والبرج، وكل وحدة لها رافعة
export function airfieldSite(model, team, out) {
  const g = model.group, M = materials(), { hangar, tower, runway, tiles, base } = model.parts, ribs = M.paintDark;
  runway.visible = false; tiles.visible = true; model.parts.jet.visible = false;
  const asm = assemble(`airfield-${team}-${model.tag}`, g, [
    { root: tiles, from: 0, to: 0.4, order: (p) => p.c.x },
    { root: base, from: 0.12, to: 0.7, order: (p) => p.c.y * 6 + p.c.x * 0.2 },
    { root: hangar, from: 0.25, to: 1, order: (p) => p.c.y + (p.mat === ribs ? 0 : 9) },
    { root: tower, from: 0.2, to: 0.95, order: (p) => p.c.y },
  ], 5);
  if (model.tag.startsWith('sea-')) { // على الحاملة: كل رافعة على عوامة في البحر
    const F = [floatCrane(g, -42, out, makeCrane(25, 34)), floatCrane(g, 38, out, makeCrane(25, 26))], s = site(g, asm, [{ crane: F[0].crane, stages: [2] }, { crane: F[1].crane, stages: [3] }], 2.2), { update, dispose } = s; let t = 0;
    s.update = (want, dt) => { t += dt; for (const f of F) f.drift(t); update.call(s, want, dt); }; s.dispose = () => { for (const f of F) f.leave(); dispose(); }; return s;
  }
  const c1 = makeCrane(17, 22), c2 = makeCrane(20, 15);
  c1.group.position.set(-33, 0.1, out * 17); c2.group.position.set(-21, 0.1, out * 15.5); g.add(c1.group, c2.group);
  return site(g, asm, [{ crane: c1, stages: [2] }, { crane: c2, stages: [3] }], 2.2);
}

function site(group, asm, cranes, above) {
  const v = new THREE.Vector3(); let k = -1;
  return {
    group, spot: new THREE.Vector3(), busy: false,
    // الضيف يوصله الوقت على دفعات، فنمشي له بنعومة
    update(want, dt) {
      k = k < 0 ? want : k + (want - k) * Math.min(1, dt * 6);
      asm.set(k); this.busy = false;
      for (const { crane, stages } of cranes) {
        if (!stages.some((s) => asm.current(s, v))) continue;
        crane.update(v, dt, above); this.spot.copy(v); this.busy = true;
      }
    },
    dispose() { asm.dispose(); },
  };
}
