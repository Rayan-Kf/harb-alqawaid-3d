// نهايات الجولة غير الفوز: ضربة المقر، وانهيار المعنويات، والتعادل.
import * as THREE from 'three';
import { tentDeath, DEATH_SECONDS, CALM_SECONDS } from './tent.js';
import { lang, tr } from './i18n.js';
import { hqFeeds, quiet } from './hq.js';
import { tentPos } from './layout.js';
import { drawFlag, flagPicture } from './flag.js';
import { materials } from './textures.js';
import { terrainHeight } from './world.js';
import { deckMat } from './fleet.js';
import { Officer, POSES, CREW, stride, mixPose } from './crew.js';

const DRAW_SECONDS = 9.2, smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x) e.textContent = x; return e; };
const mine = (U) => (c) => drawFlag(c, U.flag, U.savedColor()), theirs = (U) => (c) => drawFlag(c, U.foe()?.flag, U.foeColor());

// ترجع مدة المشهد بالثواني، أو صفر إذا ما له مشهد (استسلام أو انقطاع)
export function ending(game, e) {
  if (e.reason === 'surrender' || e.reason === 'disconnect') { game.director.playEnding({ x: 0, y: 5, z: 130 }); return 0; }
  document.getElementById('hud').classList.add('hidden'); game.effects.clear(); game.lastScene?.();
  if (!e.winner) { game.lastScene = truce(game); return DRAW_SECONDS; }
  const hit = e.reason === 'general', i = hit ? e.tent : game.state.sides.player.general; inTent(game, tentPos('player', i), i, hit ? e.kind : e.reason === 'wiped' ? 'RUINS' : 'MORALE'); return hit ? DEATH_SECONDS : CALM_SECONDS;
}

// أنت القائد داخل المقر، والساحة برا هي نفسها الساحة الحقيقية
export function inTent(game, tp, i, kind) {
  const calm = quiet(kind), ekey = `player-tent-${i}`, vis = game.tentVis.player[i], U = game.setupScreen, out = (on) => { vis.tent.group.visible = calm && on; if (vis.ruins) vis.ruins.visible = on && !calm; };
  if (!calm) game.state.sides.player.tents[i].destroyed = true; game.effects.clear(); document.getElementById('hud').classList.add('hidden'); game.lastScene?.();
  game.lastScene = tentDeath({ feeds: hqFeeds(game, tp, kind), scene: game.scene, director: game.director, effects: game.effects, audio: game.audio, view: game.renderer.domElement, blur: game.quality !== 'low', pos: tp, look: game.looks[0], flag: mine(U), foeFlag: theirs(U),
    frame: () => { out(false); game.effects.emitters.delete(ekey); },
    done: () => { out(true); if (!calm) game.effects.setEmitter(ekey, { ...tp, y: 1 }, 0.8); game.director.playEnding({ x: tp.x, y: 2, z: tp.z }); } });
}

// التعادل: قائدك وقائد الخصم يمشون لبعض في النص، ويدقون التحية، والعلمين يرفرفون جنب بعض
function truce(game) {
  const { scene, effects: fx, audio, director } = game, U = game.setupScreen, M = materials(), root = new THREE.Group(), OZ = game.world.map === 'snow' ? 46 : 0, Y = Math.max(...[[0, 0], [0, 4], [0, -4], [-5, 0], [4, 0]].map(([x, z]) => terrainHeight(x, OZ + z))), trash = [], own = (x) => { trash.push(x); return x; };
  root.position.set(0, Y + 0.02, OZ); const men = new THREE.Group(); men.position.y = 0.12; root.add(men); scene.add(root);
  const add = (g, m, x, y, z) => { const o = new THREE.Mesh(own(g), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; root.add(o); return o; };
  // منصة بسيطة وساريتين
  add(new THREE.CylinderGeometry(6.4, 6.6, 0.24, 48), game.world.map === 'sea' ? deckMat() : M.concrete, -1.2, 0.0, 0); add(new THREE.TorusGeometry(6.3, 0.07, 6, 60).rotateX(Math.PI / 2), M.steel, -1.2, 0.13, 0);
  const cloth = [mine(U), theirs(U)].map((draw, i) => { const z = i ? -2.5 : 2.5; add(new THREE.CylinderGeometry(0.05, 0.085, 8.4, 12), M.steel, -4.6, 4.2, z); add(new THREE.SphereGeometry(0.13, 14, 10), own(new THREE.MeshStandardMaterial({ color: 0xe0b04a, metalness: 0.9, roughness: 0.28 })), -4.6, 8.5, z); add(new THREE.CylinderGeometry(0.5, 0.62, 0.4, 20), M.concrete, -4.6, 0.3, z); const c = document.createElement('canvas'); c.width = 600; c.height = 356; draw(c); const t = own(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = add(new THREE.PlaneGeometry(3.5, 2.08, 22, 8).rotateY(Math.PI / 2), own(new THREE.MeshStandardMaterial({ map: t, roughness: 0.88, side: THREE.DoubleSide })), -4.6, 7.2, z); m.userData.z = z; return m; });
  const chiefs = [{ ...CREW[0], pen: false }, { ...CREW[1], foe: true }].map((l, i) => { const o = own(new Officer({ ...l, seed: i })); men.add(o.root); return { o, s: i ? -1 : 1 }; });
  const guard = [{ ...CREW[2] }, { ...CREW[3], headset: false, hat: 'red', foe: true }].map((l, i) => { const o = own(new Officer({ ...l, seed: i + 2 })); men.add(o.root); return { o, s: i ? -1 : 1 }; });
  const box = el('div'), title = el('div', 'v-title calm'), who = el('div', 'v-who'); box.id = 'victory'; who.append(flagPicture(U.flag, U.savedColor(), 'flag-pic', 2), `${tr(U.myTitle() || 'أنت')} ${lang === 'en' ? '& ' : 'و'}${tr(U.foeTitle())}`, flagPicture(U.foe()?.flag, U.foeColor(), 'flag-pic', 2)); title.append(el('h2', '', 'تعادل'), who); box.append(el('i', 'v-bar top'), el('i', 'v-bar low'), title); document.body.append(box); document.body.classList.add('film'); requestAnimationFrame(() => box.classList.add('on'));
  audio.truce(); const t0 = performance.now(); let last = 0, gone = false;
  const wave = (t) => cloth.forEach((m, n) => { const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const col = i % 23, x = col / 22 * 3.5, row = (i / 23) | 0; p.setXYZ(i, (Math.sin(t * 3.2 - x * 1.7 + n) * 0.2 + Math.sin(t * 5.7 - x * 3.1) * 0.06) * Math.min(1, x), 1.04 - row * 0.26 - x * 0.03, -x); } p.needsUpdate = true; m.geometry.computeVertexNormals(); });
  director.playScene((cam) => {
    if (gone) return false; const t = (performance.now() - t0) / 1000, dt = Math.min(0.05, t - last); last = t; wave(t);
    for (const { o, s } of chiefs) {
      const k = Math.min(1, t / 3.1), far = 5.4, near = 0.82, z = near + (far - near) * (1 - k) ** 1.35, slow = 1 - smooth(2.6, 3.1, t); let p = { ...POSES.stand, x: 0, z: s * z, ry: s > 0 ? Math.PI : 0, lf: [-0.09, 0.09, 0], rf: [0.09, 0.09, 0] };
      if (t < 3.1) p = stride(p, (far - z) * 4.1 + (s > 0 ? 0 : 1), slow); p.gy = 0.02; p.lid = o.blink(t); if (t > 3.45 && t < 6.6) { p = { ...POSES.salute, x: 0, z: p.z, ry: p.ry, lid: p.lid }; } p.sp += Math.sin(t * 1.8 + s) * 0.008; o.drive(p, dt, t < 3.2 ? 1.6 : 1);
    }
    for (const { o, s } of guard) { const p = { ...POSES[t > 3.7 && t < 6.8 ? 'salute' : 'stand'], x: -1.7, z: s * 3.6, ry: s > 0 ? Math.PI * 0.86 : 0.44, lid: o.blink(t) }; o.drive(p, dt); }
    if (Math.random() < 0.25) fx.smoke.emit({ x: -26 + Math.random() * 14, y: Y + 1 + Math.random() * 3, z: OZ + (Math.random() - 0.5) * 70, vx: 0.5, vy: 0.35, vz: 0.2, life: 5, size: 3, sizeEnd: 9, color: [0.5, 0.45, 0.4], alpha: 0.1 });
    const a = smooth(0, 9, t), up = smooth(5.4, 8.6, t); const tall = Math.max(1, 1.25 / cam.aspect); cam.position.set((5.4 - a * 2.1 + up * 8.6) * (1 + (tall - 1) * 0.42), Y + 1.72 + up * 1.7, OZ + 1.9 - a * 2.6 + up * 1.0); cam.up.set(0, 1, 0); cam.lookAt(-0.6 - up * 2.4, Y + 1.38 + up * 2.0, OZ); if (t > 6.2) title.classList.add('on'); return true;
  });
  const stop = () => { if (gone) return; gone = true; scene.remove(root); for (const x of trash) x.dispose(); box.remove(); document.body.classList.remove('film'); };
  stop.fade = () => { title.classList.remove('on'); box.classList.remove('on'); document.body.classList.remove('film'); }; return stop;
}
