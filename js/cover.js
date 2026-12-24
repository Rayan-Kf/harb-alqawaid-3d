// صور القوائم: اللعبة ترسمها بنفسها من مجسماتها وعلمك، مرة وحدة وبدقة شاشتك.
import * as THREE from 'three';
import { GEN, makePlatform, makeTent, makeAirfield, makeJet, makeMissile, makeDroneMesh } from './models.js';
import { materials } from './textures.js';
import { Builder } from './models.js';

const BLUE = 0x3d8bff, V = (x, y, z) => new THREE.Vector3(x, y, z);
const put = (root, m, x, z, ry = 0, y = 0.68, s = 1) => { const g = m.group || m; g.position.set(x, y, z); g.rotation.y = ry; g.scale.setScalar(s); root.add(g); return m; };

const PAD = V(17, 2, 62), TIP = V(27, 33, 62);
// وقت الغروب: الشمس نازلة ورا الوادي والعتاد قدامها
const DUSK = { sun: V(0.34, 0.1, -1).normalize(), light: V(0.72, 0.5, -0.5).normalize(), color: 0xffa860, power: 5.2, fog: 0xb98257, exposure: 0.95 };

function stage(root) {
  const rd = put(root, makePlatform('RADAR', BLUE), -15.5, 139, 2.5, 0.68, 1.12); rd.parts.head.rotation.y = 0.35;
  const ad = put(root, makePlatform('AIR_DEFENSE', BLUE), -3, 141, -0.75); ad.parts.elev.rotation.x = 0.66;
  put(root, makePlatform('MISSILE_LAUNCHER', BLUE), 7.5, 129, -0.6);
  put(root, makePlatform('AIR_DEFENSE', BLUE), 19, 114, -0.6);
  put(root, makeTent(), -29, 118, 0.3); put(root, makeTent(), -7, 112, 0.1);
  const jet = makeJet(BLUE); put(root, jet, -15, 92, 0, 31, 1.15); jet.rotation.set(0.16, 1.05, 0.5, 'YXZ'); if (jet.userData.gear) jet.userData.gear.visible = false;
  put(root, makeDroneMesh(BLUE, 1.5), 3, 108, -0.9, 21);
  const m = makeMissile(BLUE); put(root, m, TIP.x, TIP.z, 0, TIP.y, 1.5); m.lookAt(PAD);
}

function shoot(game, { w, h, cam, at, fov, lift = 0, build, trail, mood, grade, bg }) {
  const { renderer: r, scene, world, effects } = game, sun = world.sun, sky = world.sky.material.uniforms.sunDir.value, root = new THREE.Group(), only = bg !== undefined;
  const old = { exposure: r.toneMappingExposure, sky: sky.clone(), color: sun.color.getHex(), power: sun.intensity, pos: sun.position.clone(), fog: scene.fog.color.getHex(), bias: sun.shadow.normalBias, cast: sun.castShadow, map: r.shadowMap.enabled };
  const hidden = [];
  if (only) for (const o of scene.children) { if (o.visible && !o.isLight) { o.visible = false; hidden.push(o); } }
  else for (const v of [...game.slotVis.player, ...game.tentVis.player]) if (v.root.visible) { v.root.visible = false; hidden.push(v.root); }
  build(root); root.traverse((m) => { if (m.isMesh && !m.material.transparent) m.castShadow = m.receiveShadow = true; }); scene.add(root);
  r.toneMappingExposure = mood.exposure; sky.copy(mood.sun); sun.color.setHex(mood.color); sun.intensity = mood.power; sun.position.copy(mood.light).multiplyScalar(400); scene.fog.color.setHex(mood.fog); sun.shadow.normalBias = 0.9;
  r.shadowMap.enabled = sun.castShadow = true; // حتى في الجودة المنخفضة: لقطة وحدة وبعدها يتقفل
  const S = Math.min(old.map ? 1 : 1.6, 2600 / w), c = new THREE.PerspectiveCamera(fov, w / h, 0.5, 3000); c.position.set(...cam); c.lookAt(...at); if (lift) c.setViewOffset(w, h, 0, h * lift, w, h); c.updateMatrixWorld();
  effects.clear(); if (trail) trail(effects); else { effects.smoke.update(0); effects.fire.update(0); }
  r.setRenderTarget(null); r.setPixelRatio(1); r.setSize(Math.round(w * S), Math.round(h * S), false); effects.setScale(h * S); effects.setCamera(c);
  r.render(scene, c);
  const out = document.createElement('canvas'), g = out.getContext('2d'); out.width = w; out.height = h; g.imageSmoothingQuality = 'high'; g.drawImage(r.domElement, 0, 0, w, h);
  effects.clear(); effects.smoke.update(0); effects.fire.update(0);
  scene.remove(root); for (const o of hidden) o.visible = true;
  r.toneMappingExposure = old.exposure; sky.copy(old.sky); sun.color.setHex(old.color); sun.intensity = old.power; sun.position.copy(old.pos); scene.fog.color.setHex(old.fog); sun.shadow.normalBias = old.bias;
  r.shadowMap.enabled = old.map; sun.castShadow = old.cast; if (!old.map && sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
  game.resize(); grade?.(g, w, h);
  return out;
}

// لمسة المصور: دفا عند الأفق، وتغميق من فوق وتحت
function dusk(g, w, h, amount = 0.86) {
  g.globalAlpha = amount;
  const layer = (mode, stops, y0 = 0, y1 = h) => { const f = g.createLinearGradient(0, y0, 0, y1); for (const [t, c] of stops) f.addColorStop(t, c); g.globalCompositeOperation = mode; g.fillStyle = f; g.fillRect(0, 0, w, h); };
  layer('multiply', [[0, '#4d5a5a'], [0.3, '#a89a80'], [0.58, '#ffd9a6'], [0.8, '#c9a681'], [1, '#5d5142']]);
  g.globalCompositeOperation = 'screen'; const s = g.createRadialGradient(w * 0.8, h * 0.55, 0, w * 0.8, h * 0.55, w * 0.42); s.addColorStop(0, 'rgba(255,150,60,.55)'); s.addColorStop(0.4, 'rgba(255,120,40,.2)'); s.addColorStop(1, 'rgba(255,110,30,0)'); g.fillStyle = s; g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = 'overlay'; g.fillStyle = 'rgba(108,112,66,.26)'; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
}

const HERO = {
  cam: [3, 3.4, 171], at: [2, 11.2, 110], fov: 36, build: stage, mood: DUSK, grade: dusk,
  trail(e) {
    // صاروخ يصعد ويترك عمود دخان، ووهج من محركه
    const d = TIP.clone().sub(PAD), q = V(0, 0, 0);
    for (let i = 0; i < 420; i++) { const t = i / 420, k = 1 - t, n = (a) => (Math.random() - 0.5) * a; q.copy(PAD).addScaledVector(d, t * 0.965); e.smoke.emit({ x: q.x + n(0.4 + k * 4), y: q.y + n(1), z: q.z + n(0.4 + k * 4), life: 9, size: 0.9 + k * 4.6, color: [0.95, 0.7, 0.5], alpha: 0.4 + t * 0.35 }); }
    for (let i = 0; i < 26; i++) { q.copy(TIP).addScaledVector(d, -0.03 - i * 0.004); e.fire.emit({ x: q.x, y: q.y, z: q.z, life: 1, size: 2.3 - i * 0.05, color: [3, 1.9, 0.9] }); }
    e.smoke.update(0.6); e.fire.update(0.1);
  },
};

// قاعدتك من فوق
function base(root, look) {
  for (const [t, x, z, ry] of [['MISSILE_LAUNCHER', -30, 122, 0], ['DRONE_PAD', -10, 122, 0], ['RADAR', 10, 122, 0.4], ['AIR_DEFENSE', 30, 122, 0], ['AIR_DEFENSE', -20, 135, 0.2], ['MISSILE_LAUNCHER', 20, 135, 0]]) put(root, makePlatform(t, BLUE), x, z, ry);
  for (const x of [-26, 0, 26]) put(root, look?.house?.clone() || makeTent(), x, 152, 0, 0.4);
}
const BASE = { cam: [-40, 21, 176], at: [-1, 0, 131], fov: 33, build: base, mood: { ...DUSK, light: V(-0.62, 0.5, 0.42).normalize(), color: 0xffb474, exposure: 0.92 }, grade: (g, w, h) => dusk(g, w, h, 0.55) };

// صناديق مؤونة وعليها فانوس
function crates(root) {
  const M = materials(), b = new Builder(), box = (x, y, z, ry, s = 1) => { b.box(2.1 * s, 1.35 * s, 1.5 * s, M.crate, x, y + 0.68 * s, z, { ry }); for (const k of [-0.72, 0.72]) b.box(0.16 * s, 1.41 * s, 1.56 * s, M.paintDark, x + Math.cos(ry) * k * s, y + 0.68 * s, z - Math.sin(ry) * k * s, { ry }); };
  box(-1.3, 0, 0, 0.12); box(1.15, 0, -0.15, -0.16); box(-0.15, 1.37, -0.1, 0.3); box(2.9, 0, 1.5, 0.5, 0.72);
  for (const [x, z] of [[-3.3, -0.7], [-3.1, 0.75]]) { b.cyl(0.5, 0.5, 1.4, M.paint.player, x, 0.7, z, { seg: 24 }); for (const y of [0.35, 0.95]) b.cyl(0.53, 0.53, 0.06, M.paintDark, x, y, z, { seg: 24 }); }
  const g = b.build(); g.position.set(-22, 0.68, 141); root.add(g);
  const l = new THREE.PointLight(0xffb45c, 60, 16, 1.6); l.position.set(-20.2, 2.6, 144); root.add(l);
}
const STORE = { cam: [-20.6, 2.9, 149.5], at: [-22.1, 1.75, 141], fov: 34, build: crates, mood: { ...DUSK, exposure: 1.1 }, grade: dusk };

// مخطط أخضر مثل شاشة الرادار
function plan(w, h) {
  const out = document.createElement('canvas'), g = out.getContext('2d'); out.width = w; out.height = h; g.fillStyle = '#0a130c'; g.fillRect(0, 0, w, h);
  const u = h / 12; g.lineWidth = Math.max(1, h / 420); for (let k = 0; k * u < w; k++) { g.strokeStyle = `rgba(143,209,106,${k % 4 ? 0.09 : 0.2})`; g.beginPath(); g.moveTo(k * u, 0); g.lineTo(k * u, h); g.stroke(); if (k * u < h) { g.beginPath(); g.moveTo(0, k * u); g.lineTo(w, k * u); g.stroke(); } }
  const p = makePlatform('AIR_DEFENSE', BLUE), c = new THREE.PerspectiveCamera(30, w / h, 0.1, 200); p.parts.elev.rotation.x = 0.6; p.group.rotation.y = 0.75; p.group.updateMatrixWorld(true);
  c.position.set(-3, 9, 28); c.lookAt(0, 3.2, 0); c.updateMatrixWorld(); const a = V(0, 0, 0), b = V(0, 0, 0); g.lineCap = 'round';
  p.group.traverse((m) => {
    if (!m.isMesh || m.material.transparent) return; const e = new THREE.EdgesGeometry(m.geometry, 28), P = e.attributes.position;
    g.strokeStyle = 'rgba(160,232,120,.5)'; g.lineWidth = Math.max(0.6, h / 520); g.beginPath();
    for (let i = 0; i < P.count; i += 2) { a.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld).project(c); b.fromBufferAttribute(P, i + 1).applyMatrix4(m.matrixWorld).project(c); g.moveTo((a.x + 1) / 2 * w, (1 - a.y) / 2 * h); g.lineTo((b.x + 1) / 2 * w, (1 - b.y) / 2 * h); }
    g.stroke(); e.dispose();
  });
  g.strokeStyle = 'rgba(242,193,78,.8)'; g.lineWidth = Math.max(1, h / 260); g.beginPath(); g.arc(w * 0.5, h * 0.5, h * 0.43, -0.5, 0.5); g.stroke(); g.beginPath(); g.arc(w * 0.5, h * 0.5, h * 0.43, Math.PI - 0.5, Math.PI + 0.5); g.stroke();
  return out;
}

// ---------- صفحة القاعدة: قاعدتك بالشكل اللي تجرّبه ----------
const NOON = { sun: V(-0.62, 0.5, 0.42).normalize(), light: V(0.5, 0.62, -0.6).normalize(), color: 0xffcf9c, power: 4.0, fog: 0xc7a684, exposure: 0.8 }, NIGHT = { ...NOON, sun: V(-0.2, 0.04, 0.9).normalize(), light: V(0.4, 0.7, -0.5).normalize(), color: 0x8fa6d8, power: 1.1, fog: 0x3a3338, exposure: 0.5 };
const field = (root) => { const a = makeAirfield(BLUE); a.group.position.set(0, 0, 182); a.parts.jet.userData.bomb.visible = false; root.add(a.group); };
const SHOTS = {
  all: { cam: [56, 32, 70], at: [1, -3, 127], fov: 37, mood: NOON, build(root, L) { base(root, L); field(root); } }, front: { cam: [-3, 17, 52], at: [0, 1.5, 118], fov: 42, mood: NOON }, night: { cam: [56, 32, 70], at: [1, -3, 127], fov: 37, mood: NIGHT },
  floor: { cam: [-2, 24, 76], at: [0, 0, 116], fov: 56, mood: NOON }, wall: { cam: [4, 10, 73], at: [23, 1.5, 98], fov: 60, mood: NOON }, paint: { cam: [-19, 5.6, 107], at: [-30.5, 2.4, 121.5], fov: 40, mood: NOON },
ad: { cam: [40.5, 6.4, 105.5], at: [29.7, 4, 122.8], fov: 44, mood: NOON }, rd: { cam: [20.5, 6.4, 105.5], at: [9.7, 4.6, 122.8], fov: 44, mood: NOON }, dp: { cam: [0.5, 6.4, 105.5], at: [-10.3, 3.2, 122.8], fov: 44, mood: NOON }, ml: { cam: [-19.5, 6.4, 105.5], at: [-30.3, 3.6, 122.8], fov: 44, mood: NOON },
  jet: { cam: [-9.5, 7.6, 168.5], at: [0.3, 1.5, 181.4], fov: 40, mood: { ...NOON, light: V(-0.55, 0.62, -0.56).normalize(), color: 0xffe2c4, power: 5.4, exposure: 1.02 }, build(root) { const now = GEN.player.AIR; GEN.player.AIR = 0; const a = makeAirfield(BLUE), j = makeJet(BLUE); a.group.position.set(48, 0, 182); a.parts.jet.visible = false; j.userData.glow.visible = j.userData.bomb.visible = false; j.position.set(0, 1.85, 182); j.rotation.y = -0.75; root.add(a.group, j); GEN.player.AIR = now; } },
  air: { cam: [-8, 40, 143], at: [3, -2, 197], fov: 57, mood: NOON, build: field },
  tent: { cam: [-13, 7.5, 128], at: [-0.5, 4.6, 152], fov: 40, mood: NOON },
  light: { cam: [6, 22, 74], at: [-2, 0, 122], fov: 56, mood: NIGHT }, mark: { cam: [0, 38, 62], at: [0, 0, 118], fov: 62, mood: NOON },
};
// وين يطلع هالشي في صورة القاعدة كاملة، بالنسبة المئوية: الزوم يروح له
export function spotOf(kind, w, h) {
  const s = SHOTS.all, c = new THREE.PerspectiveCamera(s.fov * (w / h < 1.5 ? 1.16 : 1), w / h, 0.5, 3000); c.position.set(...s.cam); c.lookAt(...s.at); c.updateMatrixWorld();
  const p = V(...SHOTS[kind].at).project(c), pct = (v) => Math.min(100, Math.max(0, v * 50 + 50)); return [pct(p.x), pct(-p.y)];
}
export function snapBase(game, look, kind, w, h, lift) {
  game.useMap('desert'); const L = game.looks[0], hex = game.myHex(); L.apply(look, hex);
  const s = SHOTS[kind], tall = w / h < 1.5 ? 1.16 : 1; try { return shoot(game, { ...s, fov: s.fov * tall, w, h, lift, build: (root) => (s.build || base)(root, L) }); } finally { L.apply(game.myLook(), hex); }
}

const urls = {};
function publish(name, canvas) {
  return new Promise((ok) => canvas.toBlob((b) => { if (b) { if (urls[name]) URL.revokeObjectURL(urls[name]); urls[name] = URL.createObjectURL(b); document.documentElement.style.setProperty(`--art-${name}`, `url(${urls[name]})`); } ok(); }, 'image/webp', 0.93));
}
const rest = () => new Promise((ok) => setTimeout(ok, 60));

// يرسم صورة وحدة في كل مرة عشان ما تعلّق الصفحة
export async function paintCovers(game, onlyHero = false) {
  const dpr = Math.min(2.5, Math.max(1.25, window.devicePixelRatio || 1)), W = innerWidth, H = innerHeight, narrow = W <= 700, busy = () => document.getElementById('home').classList.contains('hidden');
  const hw = narrow ? W : W * 0.78, hh = narrow ? 360 : Math.max(400, H - 370), k = Math.min(dpr, 2200 / hw);
  if (busy()) return false;
  const view = narrow ? { cam: [1, 3.4, 171], at: [-6.5, 10.2, 110], fov: 43 } : {};
  await publish('hero', shoot(game, { ...HERO, ...view, w: Math.round(hw * k), h: Math.round(hh * k) }));
  document.documentElement.classList.add('covers');
  if (!onlyHero) await publish('plans', plan(Math.round(420 * dpr), Math.round(230 * dpr))); await rest();
  for (const [name, spec, w, h] of [['base', BASE, 900, 300], ['store', STORE, 420, 230]].slice(0, onlyHero ? 1 : 2)) { if (busy()) return false; await publish(name, shoot(game, { ...spec, w: Math.round(w * Math.min(dpr, 2)), h: Math.round(h * Math.min(dpr, 2)) })); await rest(); }
  return true;
}
