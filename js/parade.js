// عرض الشي الجديد في المتجر: الشاحنة توصل وتوقف وترمي، والطائرة تقلع وتلف وتهبط.
// ينرسم على صورة المتجر نفسها، ويوقف إذا ضغطت عليه أو طلعت من الصفحة.
import * as THREE from 'three';
import { open, base, NOON, HIGH } from './cover.js';
import { makePlatform, makeAirfield, makeJet, makeInterceptor, GEN } from './models.js';

const BLUE = 0x3d8bff, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TYPE = { ml: ['MISSILE_LAUNCHER', -30], dp: ['DRONE_PAD', -10], rd: ['RADAR', 10], ad: ['AIR_DEFENSE', 30] };
export const canParade = (kind) => kind === 'jet' || kind in TYPE;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), soft = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a, b, k) => a + (b - a) * k;

// مسار ناعم يمر بنقاط [الوقت، x، y، z]
function track(P) {
  const slope = (i, k) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)]; return (b[k] - a[k]) / (b[0] - a[0]); };
  return (t, out = V()) => {
    let i = 0; while (i < P.length - 2 && t > P[i + 1][0]) i++; const a = P[i], b = P[i + 1], d = b[0] - a[0], u = clamp((t - a[0]) / d), u2 = u * u, u3 = u2 * u;
    const f = (k) => (2 * u3 - 3 * u2 + 1) * a[k] + (u3 - 2 * u2 + u) * d * slope(i, k) + (3 * u2 - 2 * u3) * b[k] + (u3 - u2) * d * slope(i + 1, k); return out.set(f(1), f(2), f(3));
  };
}

function jetShow(root, L, id, sound) {
  const air = GEN.player.AIR; GEN.player.AIR = 0; const a = makeAirfield(BLUE); GEN.player.AIR = air; a.group.position.set(0, 0, 182); a.parts.jet.visible = false; base(root, L); root.add(a.group);
  const m = makeJet(BLUE), u = m.userData, big = id === 'jet5', G = 1.94, Z = 182; u.bomb.visible = false; root.add(m); if (big) m.scale.setScalar(0.86);
  const legs = [
    [0, track([[0, -46, G, Z], [0.9, -44, G, Z], [1.8, -30, G, Z], [2.6, -4, G, Z], [3.2, 24, G + 0.7, Z], [3.9, 60, 13, Z], [4.7, 104, 40, Z - 4], [5.6, 152, 82, Z - 16]])],
    [5.6, track([[5.6, 170, 74, 150], [6.4, 92, 36, 176], [7, 14, 23, 186], [7.6, -70, 36, 180], [8.4, -165, 78, 160]])],
    [8.4, track([[8.4, -140, 44, Z], [9.4, -92, 17, Z], [10.2, -59, 3.4, Z], [10.45, -46, G, Z], [10.7, -34, G, Z]])],
    [10.45, (t, o = V()) => o.set(-46 + 51 * (1 - (1 - clamp((t - 10.45) / 2.45)) ** 2), G, Z)], // الفرملة: تبطى لين توقف وما ترجع لورا
  ];
  const at = (t) => { let f = legs[0][1]; for (const [s, g] of legs) if (t >= s) f = g; return f; }, look = V(-46, 3, Z), p = V(), q = V(), eye = V(-2, 5.2, 158); let bank = 0, yaw0 = Math.PI / 2, hit = false, leg = null;
  sound(id, { delay: 0.1 }); sound(`${id}-pass`, { delay: 5.85 }); sound(`${id}-pass`, { delay: 8.75, rate: 0.72, gain: 0.55 }); sound('touch', { delay: 10.4, gain: 0.8 });
  return { end: 13.2, step(t, dt, fx, cam, tall) {
    const f = at(t), rolling = t > 10.45; f(t, p); f(t + 0.06, q); const dx = q.x - p.x, dy = q.y - p.y, dz = q.z - p.z, go = Math.hypot(dx, dz), yaw = rolling ? Math.PI / 2 : go > 0.02 ? Math.atan2(dx, dz) : yaw0, cut = f !== leg && !rolling; leg = f;
    const turn = dt > 0 && !cut ? Math.atan2(Math.sin(yaw - yaw0), Math.cos(yaw - yaw0)) / dt : 0; yaw0 = yaw; bank = mix(bank, clamp(turn * 1.1, -0.9, 0.9), clamp(dt * 4)); const air2 = soft(G + 0.2, G + 3, p.y);
    const flare = t > 9.6 && t < 11 ? 0.11 * soft(9.6, 10.3, t) * (1 - soft(10.5, 11, t)) : 0, nose = t > 2.5 && t < 3.6 ? 0.16 * soft(2.5, 3, t) * (1 - soft(3.2, 3.6, t)) : 0;
    m.position.copy(p); m.rotation.set(Math.atan2(dy, go + 0.001) * air2 + flare + nose, yaw + Math.PI, bank * air2, 'YXZ');
    u.gear.visible = p.y < 12; u.glow.visible = t < 8.4; u.glow.scale.z = (t < 5.6 ? clamp(t / 1.2) * (big ? 0.35 : 1.3) : big ? 0.3 : 0.7) + Math.random() * 0.25;
    if (t > 0.5 && t < 3 && Math.random() < 0.7) fx.smoke.emit({ x: p.x - 8, y: 0.8, z: p.z + (Math.random() - 0.5) * 3, vx: -9, vy: 1, vz: (Math.random() - 0.5) * 6, life: 1.6, size: 1.2, sizeEnd: 6, color: [0.8, 0.7, 0.58], alpha: 0.22, drag: 1.4 });
    if (t > 10.45 && !hit) { hit = true; for (let i = 0; i < 26; i++) fx.smoke.emit({ x: p.x + 1, y: 0.7, z: p.z + (i % 2 ? 1.6 : -1.6), vx: 6 + Math.random() * 6, vy: 0.8 + Math.random(), vz: (Math.random() - 0.5) * 3, life: 1.3, size: 0.8, sizeEnd: 4.5, color: [0.86, 0.84, 0.8], alpha: 0.5, drag: 1.6 }); }
    look.lerp(p, cut ? 1 : clamp(dt * 9)); const d = eye.distanceTo(look); cam.position.copy(eye); cam.fov = clamp(2 * Math.atan((big ? 12.5 : 9) / d) * 57.3, 9, 46) * tall; cam.lookAt(look.x, look.y + 1, look.z);
  } };
}

// يفصل القطع اللي تتحرك وقت المشي عن جسم الشاحنة: الكفرات تلف، والجنزير يمشي، وأرجل التثبيت مرفوعة لين توقف
function undercarriage(g) {
  const moves = g.userData.moves || [], made = [], cut = (geo, ranges) => {
    const out = new THREE.BufferGeometry(), n = ranges.reduce((s, r) => s + r[1], 0);
    for (const k of ['position', 'normal', 'uv']) { const src = geo.attributes[k], z = src.itemSize, a = new Float32Array(n * z); let o = 0; for (const [s, c] of ranges) { a.set(src.array.subarray(s * z, (s + c) * z), o); o += c * z; } out.setAttribute(k, new THREE.BufferAttribute(a, z)); } made.push(out); return out;
  };
  const spin = [], legs = [], belts = [], body = [...g.children].filter((m) => m.isMesh && m.geometry.userData.parts), taken = new Map(body.map((m) => [m.material, new Set()]));
  for (const mv of moves) {
    const o = new THREE.Group(); if (mv.kind === 'wheel') o.position.set(mv.x, mv.y, mv.z);
    for (const [mat, a, z] of mv.list) { const m = body.find((e) => e.material === mat); if (!m) continue; const ps = m.geometry.userData.parts.slice(a, z); for (let i = a; i < z; i++) taken.get(mat).add(i); if (mv.kind === 'track') continue; const geo = cut(m.geometry, ps.map((p) => [p.start, p.count])); if (mv.kind === 'wheel') geo.translate(-mv.x, -mv.y, -mv.z); o.add(new THREE.Mesh(geo, mat)); }
    if (mv.kind === 'track') { // حلقات الجنزير تمشي على مسار حوله
const f = mv.f, r = mv.r, T = mv.top, P = [[f + 0.8, 0.02], [r - 0.85, 0.02], [r - 0.2, 0.3], [r, 0.8], [r - 0.12, T - 0.15], [r - 0.45, T], [f + 0.45, T], [f + 0.12, T - 0.15], [f, 0.85]], way = P.map((p, i) => { const q = P[(i + 1) % P.length]; return { p, dz: q[0] - p[0], dy: q[1] - p[1], len: Math.hypot(q[0] - p[0], q[1] - p[1]) }; }), L = way.reduce((s, e) => s + e.len, 0), n = Math.round(L / 0.26), geo = new THREE.BoxGeometry(mv.w, 0.06, 0.13), mat = new THREE.MeshStandardMaterial({ color: 0x23211d, roughness: 0.8, metalness: 0.4 }), links = new THREE.InstancedMesh(geo, mat, n); made.push(geo, mat); links.position.x = mv.x; g.add(links); belts.push({ links, n, L, way });
    } else { g.add(o); if (mv.kind === 'wheel') spin.push([o, mv.r]); else legs.push(o); }
  }
  for (const m of body) { const gone = taken.get(m.material); if (gone.size) m.geometry = cut(m.geometry, m.geometry.userData.parts.filter((_, i) => !gone.has(i)).map((p) => [p.start, p.count])); }
  const d = new THREE.Object3D();
  return { roll(dist, down) {
    for (const [o, r] of spin) o.rotation.x = -dist / r; for (const o of legs) o.position.y = 0.5 * (1 - down);
    for (const b of belts) { for (let i = 0; i < b.n; i++) { let s = (i / b.n * b.L + dist) % b.L, k = 0; while (k < b.way.length - 1 && s > b.way[k].len) s -= b.way[k++].len; const e = b.way[k], u = s / e.len; d.position.set(0, e.p[1] + e.dy * u, e.p[0] + e.dz * u); d.rotation.x = -Math.atan2(e.dy, e.dz); d.updateMatrix(); b.links.setMatrixAt(i, d.matrix); } b.links.instanceMatrix.needsUpdate = true; }
  }, dispose() { for (const x of made) x.dispose(); } };
}

function gunShow(root, L, id, sound) {
  const kind = id.slice(0, 2), n = +id.slice(2), [type, X] = TYPE[kind], Z = 122; base(root, L, type); const a = makeAirfield(BLUE); a.group.position.set(0, 0, 182); a.parts.jet.userData.bomb.visible = false; root.add(a.group);
  const p = makePlatform(type, BLUE), g = p.group, P = p.parts, under = undercarriage(g); root.add(g); const ARRIVE = 2.3, late = P.doors ? 2 : P.up ? 1 : kind === 'rd' ? (P.deploy ? 1.9 : 0) : P.deploy ? 1.5 : kind === 'ad' && n !== 3 ? 0.7 : 0, FIRE = (kind === 'rd' ? 2.7 : 3.9) + late, // كلها توصل مطوية، ثم تنفتح وترتفع
    unfold = (t) => soft(ARRIVE + 0.2, FIRE - (kind === 'rd' ? 0.1 : 0.4), t), LOW = { 0: 0.1, 4: 0.1, 5: 0.2, 6: -0.3 }[n] ?? 0.1,
     shell = P.missile || P.drone, rest = P.pivot?.rotation.x, yaw = P.head?.rotation.y || 0, home = shell?.position.clone();
  const aim = P.elev?.parent ? P.elev.rotation.x : null, tubes = (P.tubes || []).filter((t) => t.parent), side = kind === 'ml' || kind === 'dp' ? -1 : 1, look = V(X, 3.6, Z), w = V(), was = V(), dir = V(), shots = [];
  // مجنزرة صوتها غير الشاحنة، وسلاح مجنزر يرمي اثنين
  sound(n === 3 ? 'track' : 'truck', { gain: 0.9 }); sound(id, { delay: FIRE - (kind === 'dp' || id === 'ml3' ? 0.12 : 0), gain: kind === 'rd' ? 0.9 : 1.3 });
  if (late) sound('hyd', { delay: ARRIVE + 0.15, gain: 0.55 }); if (P.lid) P.lid.home = P.lid.position.clone();
  if (kind === 'ad') for (const at of id === 'ad3' ? [FIRE + 0.08, FIRE + 0.5] : [FIRE]) shots.push({ at, tube: tubes[shots.length * 2 % Math.max(1, tubes.length)] });
  const fly = (s) => (id === 'ad2' ? (s < 1.05 ? 11 * s - 1.5 * s * s : 9.9 + 5 * (s - 1.05) + 75 * (s - 1.05) ** 2) : 10 * s + 42 * s * s);
  return { end: (kind === 'rd' ? 7.6 : 8) + late, dispose: under.dispose, step(t, dt, fx, cam, tall) {
    const k = clamp(t / ARRIVE), go = 1 - (1 - k) ** 2.2, rock = t > ARRIVE ? Math.sin((t - ARRIVE) * 13) * Math.exp(-(t - ARRIVE) * 4) * 0.02 : -0.012 * (1 - k); g.position.set(X, 0.68, mix(Z + 24, Z, go)); g.rotation.x = rock; under.roll(24 * go, soft(ARRIVE, ARRIVE + 0.5, t)); if (P.rack) P.rack.visible = t > ARRIVE + 0.2;
    if (k < 0.92) for (const s of [-1.5, 1.5]) if (Math.random() < 0.6) fx.smoke.emit({ x: X + s, y: 0.9, z: g.position.z + 5, vx: s, vy: 0.8, vz: 2.5, life: 1.8, size: 1, sizeEnd: 5, color: [0.78, 0.66, 0.5], alpha: 0.28, drag: 1 });
    if (P.deploy) P.deploy(unfold(t)); P.doors?.(soft(ARRIVE + 0.15, ARRIVE + 1.15, t)); if (P.yaw) P.yaw.rotation.y = 0.5 * soft(ARRIVE + 0.1, FIRE - 0.4, t);
    let follow = null; const s = t - FIRE, back = soft(6.2 + late, 7.6 + late, t);
    if (P.pivot) { // صاروخ أو مسيّرة: الذراع ترتفع، يطلع، ثم تنزل وتتعبّى
      const up = kind === 'ml' ? P.up || 0.95 : 0.34, push = { 0: 20, 2: 24, 4: 15, 5: 46, 6: 26 }[n] || 32; P.pivot.rotation.x = P.up ? mix(0, up, soft(ARRIVE + (P.doors ? 1.2 : 0.1), FIRE - 0.15, t)) : mix(rest, up, soft(ARRIVE + 0.2, FIRE - 0.15, t) * (1 - back)); const cold = id === 'ml7', fast = cold ? (s < 1 ? 14 * s - 2 * s * s : 12 + 8 * (s - 1) + 30 * (s - 1) ** 2) : kind === 'ml' ? 6 * s + push * s * s : 9 * s + 13 * s * s; // محرك ثقيل يطلع أبطى
      shell.visible = s < 2.6 || t > 6.8 + late; if (P.drone && shell.userData.disc) { shell.userData.disc.visible = t > FIRE - 0.7 && s < 2.7; shell.userData.prop.rotation.z += dt * 40; }
      if (P.lid) { const e = s + 0.12, L = P.lid, gone = e > 0 && t < 6.8 + late; L.position.copy(L.home); L.rotation.set(0, 0, 0); if (gone) { L.position.z -= 9 * e; L.position.x += 5 * e; L.position.y -= 1.5 * e * e; L.rotation.set(e * 3, e * 4, 0); L.visible = e < 1.6; } else L.visible = true; }
      shell.position.copy(home); if (s > 0 && s < 2.6) { shell.position.z -= fast; g.updateMatrixWorld(true); shell.getWorldPosition(w); if (was.lengthSq() === 0) was.copy(w); if (!cold || s > 1) fx.trail(kind === 'ml' ? 'MISSILE' : n === 3 ? 'JET' : 'DRONE', w, was); was.copy(w); follow = w; if (kind === 'ml' && s < 0.5 || s < 0.15) fx.launchBurst(V(X, 2.2, Z), V(0, 0, -1), kind === 'ml' ? 0.35 : 0.2); }
    } else if (P.head) P.head.rotation.y = yaw + Math.PI * (P.rate < 0.6 ? 2 : P.rate ? 4 : 6) * soft(FIRE, 7.2 + late, t);
    else {
      const turn = 0.8 * Math.sin(clamp((t - ARRIVE - 0.2) / (FIRE - ARRIVE - 0.3)) * Math.PI) ; if (P.turret?.parent) P.turret.rotation.y = turn; if (aim !== null) P.elev.rotation.x = mix(n === 3 ? aim : LOW, mix(aim, 0.85, soft(FIRE - 1.3, FIRE - 0.1, t) * (1 - back)), soft(ARRIVE + 0.1, ARRIVE + 1, t));
      for (const q of shots) { const e = t - q.at; if (e < 0) continue;
        if (!q.m) { g.updateMatrixWorld(true); q.from = (q.tube || g).getWorldPosition(V()); q.dir = aim === null ? V(0, 1, 0) : V(0, Math.sin(0.85), -Math.cos(0.85)); q.m = makeInterceptor(); q.m.scale.setScalar(id === 'ad3' || id === 'ad0' ? 1.3 : 1.9); q.was = q.from.clone(); root.add(q.m); if (q.tube?.userData.off) q.tube.material = q.tube.userData.off; fx.launchBurst(q.from, V(0, 0, 0), 0.8); }
        if (e > 2.4) { q.m.visible = false; if (t > 7 + late && q.tube?.userData.on) q.tube.material = q.tube.userData.on; continue; }
        const at = q.from.clone().addScaledVector(q.dir, fly(e)); q.m.position.copy(at); q.m.lookAt(at.clone().sub(q.dir)); if (id !== 'ad2' || e > 1.05) fx.trail('ITC', at, q.was); q.m.children.at(-1).visible = id !== 'ad2' || e > 1.05; q.was.copy(at); follow = at; }
    }
    // الكاميرا جنب المنصة، ترفع راسها ورا اللي يطير، ثم ترجع
    dir.set(X, HIGH.has(id) ? 5.4 : 3.8, g.position.z); if (follow) dir.lerp(follow, 0.72 * soft(0.05, 0.9, s) * (1 - soft(1.6, 2.3, s))); look.lerp(dir, clamp(dt * 5)); cam.position.set(X + side * ((kind === 'ad' ? 9.5 : 12.5) - 2 * soft(0, 8, t)), 5.4, Z - (kind === 'ad' ? 15 : 17.5)); cam.fov = (HIGH.has(id) ? 56 : 45) * tall; cam.lookAt(look);
  } };
}

// يبدأ العرض على اللوحة. sound(id, opts) يشغّل صوت، وalive تقول هل الصفحة لسا مفتوحة. يرجع وعد يكتمل إذا خلص: true إذا وصل لآخره
export function parade(game, look, kind, id, canvas, sound, alive) {
  return new Promise((done) => {
    game.useMap('desert'); // السور العالي والمرافق والمقر الكبير يوقفون قدام الكاميرا، فنخفيها وقت العرض
    const L = game.looks[0], hex = game.myHex(); L.apply({ ...look, mark: 'mark0', ...(kind === 'jet' ? { wall: 'wall0', tent: 'tent0' } : {}) }, hex);
    const w = Math.min(1280, canvas.width), h = Math.round(w * canvas.height / canvas.width), tall = w / h < 1.5 ? 1.16 : 1, g = canvas.getContext('2d'), fx = game.effects; let show, st, t = 0, last = 0, over = false;
    const stop = () => { if (over) return; over = true; game.parade = null; st?.close(); show?.dispose?.(); L.apply(game.myLook(), hex); done(show && t >= show.end); };
    try { st = open(game, { w, h, cam: [0, 5, 100], at: [0, 3, 122], fov: 45, mood: NOON, live: true, build: (root) => { show = (kind === 'jet' ? jetShow : gunShow)(root, L, id, sound); } }); st.root.traverse((o) => { o.frustumCulled = false; }); } catch (e) { console.warn(e); stop(); return; }
    game.parade = stop;
    const tick = (now) => {
      if (over) return; if (!alive() || t >= show.end) { stop(); return; }
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0; last = now; t += dt;
      try { show.step(t, dt, fx, st.cam, tall); st.cam.updateProjectionMatrix(); st.cam.updateMatrixWorld(); fx.setCamera(st.cam); fx.smoke.update(dt); fx.fire.update(dt); g.drawImage(st.draw(), 0, 0, canvas.width, canvas.height); } catch (e) { console.warn(e); stop(); return; }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}
