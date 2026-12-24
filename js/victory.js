// مشهد الفوز: خيمة القائد تنفجر ببطء، ثم علمك ينرفع وسط قاعدة العدو، ثم سرب طياراتك يمر فوقه ويطلع «انتصار».
import * as THREE from 'three';
import { GEN, makeJet } from './models.js';
import { materials } from './textures.js';
import { flagHex, flagBg, flagPicture } from './flag.js';
import { terrainHeight } from './world.js';

const RAISE = 3.3, FLY = 7.2, TITLE = FLY + 1.7, END = 12.6; // بداية كل لقطة بالثواني
const FW = 12, FH = 7.1, TOP = 21, POLE = { x: 0, z: -104 };
const CALM = window.matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (v) => Math.max(0, Math.min(1, v)), ease = (a, b, t) => { const k = clamp((t - a) / (b - a)); return k * k * (3 - 2 * k); }, mix = (a, b, k) => a + (b - a) * k;
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };

// tent: مكان خيمة القائد إذا فزت بضربها، وإلا null (استسلم أو خلص الوقت)
export function victory(game, tent) {
  const { scene, effects: fx, audio, director, renderer } = game, U = game.setupScreen, ground = game.grounds[1], color = flagHex(flagBg(U.flag, U.color)), root = new THREE.Group();
  const rgb = new THREE.Color(color).toArray().map((v) => 0.12 + v * 0.95);
  game.looks[1].hideMark(true);
  let t = 0, stopped = false, finish, cut = -1, jetsAt = -1, titled = false; const over = new Promise((r) => { finish = r; }), cues = new Set();
  const once = (at, id, fn) => { if (t >= at && !cues.has(id)) { cues.add(id); fn(); } };

  // العلم والسارية
  const M = materials(), cloth = document.createElement('canvas'); cloth.width = 900; cloth.height = 534;
  const draw = () => { const p = flagPicture(U.flag, U.color, '', 10); cloth.getContext('2d').drawImage(p, 0, 0, cloth.width, cloth.height); }; draw();
  const face = new THREE.CanvasTexture(cloth), back = new THREE.CanvasTexture(cloth);
  for (const x of [face, back]) { x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 8; }
  back.wrapS = THREE.RepeatWrapping; back.repeat.x = -1; back.offset.x = 1;
  const geo = new THREE.PlaneGeometry(FW, FH, 36, 12), front = new THREE.MeshStandardMaterial({ map: face, roughness: 0.85 }), rear = new THREE.MeshStandardMaterial({ map: back, roughness: 0.85, side: THREE.BackSide });
  const flag = new THREE.Mesh(geo, front); flag.add(new THREE.Mesh(geo, rear)); flag.castShadow = true;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, TOP + 4.6, 14), M.steel), knob = new THREE.Mesh(new THREE.SphereGeometry(0.42, 18, 12), new THREE.MeshStandardMaterial({ color: 0xe0b04a, metalness: 0.9, roughness: 0.28 })), foot = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.9, 0.7, 24), M.concrete);
  pole.position.y = (TOP + 4.6) / 2; knob.position.y = TOP + 4.9; foot.position.y = 0.6; pole.castShadow = foot.castShadow = true;
  root.position.set(POLE.x, 0.3, POLE.z); root.add(pole, knob, foot, flag); root.visible = false; scene.add(root);
  const old = ground.flags.map((f) => ({ f, y: f.position.y }));

  // السرب: ثلاث طيارات ودخان بلون علمك
  const jets = [[0, 0, 0], [-1, -2.5, 13], [1, -2.5, 13]].map(([s, y, z]) => { const x = s * (GEN.player.JET === 5 ? 27 : 15), mesh = makeJet(0x3d8bff); mesh.userData.gear.visible = mesh.userData.bomb.visible = false; mesh.visible = false; scene.add(mesh); return { mesh, x, y, z, side: Math.sign(x), pos: new THREE.Vector3(), prev: null }; });

  // الشاشة: شريطين سود وعنوان وزر تخطي
  const box = el('div'), title = el('div', 'v-title'), flash = el('i', 'v-flash'), skip = el('button', 'btn small v-skip', 'تخطَّ'); box.id = 'victory';
  const who = el('div', 'v-who'), name = U.myTitle(); who.append(flagPicture(U.flag, U.color, 'flag-pic', 2), el('b', '', name || 'قاعدتك')); title.append(el('h2', '', 'انتصار'), who); if (U.win) title.append(el('q', '', U.win));
  box.append(flash, el('i', 'v-bar top'), el('i', 'v-bar low'), title, skip); document.body.append(box); document.body.classList.add('film'); requestAnimationFrame(() => box.classList.add('on'));
  const blink = () => { if (CALM.matches) return; flash.classList.remove('go'); void flash.offsetWidth; flash.classList.add('go'); };
  const showTitle = () => { if (titled) return; titled = true; title.classList.add('on'); };
  const key = (e) => { if (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); end(); } };
  const end = () => { if (t < END) t = END; showTitle(); cues.add('raise').add('fan').add('jet'); finish(); };
  const limit = setTimeout(() => { if (!stopped) end(); }, 18000); // جهاز بطيء؟ النتيجة ما تتأخر
  skip.onclick = end; addEventListener('keydown', key, true);

  const wave = (time) => {
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i) + FW / 2, y = p.getY(i), k = Math.min(1, x / 4); p.setZ(i, (Math.sin(time * 3.4 - x * 0.75) * 0.62 + Math.sin(time * 6.1 - x * 1.5 + y * 0.45) * 0.17) * k * (0.45 + x * 0.075)); }
    p.needsUpdate = true; geo.computeVertexNormals();
  };
  const drum = (n, gap, gain) => { for (let i = 0; i < n; i++) setTimeout(() => { if (!stopped && t < END) audio.noiseBurst({ dur: 0.07, freq: 2600, freqEnd: 900, gain: gain * (0.45 + 0.55 * i / n) }); }, i * gap); };
  const fanfare = () => {
    audio.noiseBurst({ dur: 1.6, freq: 190, freqEnd: 45, gain: 0.7 });
    [[392, 0, 0.16], [392, 0.18, 0.16], [523, 0.36, 0.5], [659, 0.36, 0.5], [784, 0.36, 0.5], [698, 0.95, 0.22], [880, 0.95, 0.22], [784, 1.25, 1.5], [523, 1.25, 1.5], [659, 1.25, 1.5], [1046, 1.25, 1.5]].forEach(([freq, delay, dur]) => { audio.tone({ freq, dur, type: 'sawtooth', gain: 0.045, attack: 0.03, hold: dur * 0.5, delay }); audio.tone({ freq: freq / 2, dur, type: 'triangle', gain: 0.07, attack: 0.03, hold: dur * 0.5, delay }); });
  };
  // ألعاب نارية: شرار ذهبي وبلون العلم
  const burst = (x, y, z) => {
    const gold = Math.random() < 0.5, n = 70 * fx.q; fx.fire.emit({ x, y, z, life: 0.16, size: 6, sizeEnd: 11, color: [1.6, 1.2, 0.7] });
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, b = Math.acos(Math.random() * 2 - 1), v = 13 + Math.random() * 5, c = gold ? [2.6, 1.35, 0.2] : rgb.map((k) => k * 2.6); fx.fire.emit({ x, y, z, vx: Math.sin(b) * Math.cos(a) * v, vy: Math.cos(b) * v + 2, vz: Math.sin(b) * Math.sin(a) * v, life: 1.2 + Math.random() * 0.9, size: 1.3, sizeEnd: 0.4, color: c, colorEnd: c.map((k) => k * 0.3), grav: 7, drag: 1.1 }); }
    audio.airBurst(0.75);
  };

  const flagAt = new THREE.Vector3(), look = new THREE.Vector3(), V = (x, y, z) => look.set(x, y, z);
  const play = (cam, _, step) => {
    if (stopped) return false;
    const real = step / (game.slow || 1); t += real; const now = game.t, tall = renderer.domElement.clientWidth < renderer.domElement.clientHeight ? 1.75 : 1;
    const shot = t < RAISE ? 0 : t < FLY ? 1 : 2; if (shot !== cut) { if (cut >= 0 && t < END) blink(); cut = shot; root.visible = shot > 0; }
    game.slow = shot === 0 && tent && t > 0.55 ? mix(0.32, 0.8, ease(1.3, RAISE, t)) : 1;

    // علم العدو يطيح
    for (const { f, y } of old) { const k = ease(tent ? 1.8 : 0.6, RAISE - 0.1, t); f.position.y = y - 11 * k * k; f.visible = k < 0.98; }

    if (shot === 0) {
      if (tent) {
        once(0, 'boom', () => { blink(); fx.explosion({ x: tent.x, y: 1, z: tent.z }, 1.25); fx.cookOff(tent, 5); director.shake('DOOM'); audio.explosion(0.12, 1.5); });
        once(1.5, 'boom2', () => { fx.explosion({ x: tent.x + 4, y: 1.5, z: tent.z + 3 }, 0.45, { ground: false }); audio.explosion(0.3, 0.9); });
        const a = -1.95 + t * 0.14, r = (20 + t * 3) * (tall > 1 ? 1.15 : 1); cam.position.set(tent.x + Math.cos(a) * r, 5 + t * 2.6, tent.z + Math.sin(a) * r); cam.lookAt(V(tent.x, 4.5 + t * 0.6, tent.z));
      } else { const k = ease(0, RAISE + 0.6, t); cam.position.set(mix(52, 22, k), mix(46, 19, k), mix(-38, -66, k)); cam.lookAt(V(0, 4, -118)); }
    } else {
      game.world.aim(flagAt.set(POLE.x + 5, flag.position.y, POLE.z));
      const up = shot === 2 ? 1 : ease(RAISE + 0.25, FLY - 0.5, t), y = mix(3.9, TOP, up); flag.position.set(FW / 2 + 0.15, y, 0); wave(now);
      once(RAISE, 'raise', () => { drum(44, 78, 0.16); });
      if (shot === 1) {
        const k = (t - RAISE) / (FLY - RAISE); cam.position.set(POLE.x + mix(-9, -3, k) * tall, mix(2.6, 9, ease(0, 1, k)), POLE.z + mix(17, 25, k) * tall); cam.lookAt(V(POLE.x + FW * 0.42, y - 0.4 + mix(1.4, 0, k), POLE.z));
      } else {
        const s = t - FLY, k = ease(0, 4.6, s), a = 1.75 + Math.max(0, t - END) * 0.05, r = mix(44, 50, k) * (tall > 1 ? 1.35 : 1), cx = POLE.x + Math.cos(a) * r, cz = POLE.z + Math.sin(a) * r;
        cam.position.set(cx, Math.max(3.4, terrainHeight(cx, cz) + 3), cz); cam.lookAt(V(POLE.x + 3, mix(15, 13.5, k), POLE.z));
        // السرب يجي من وراك فوق راسك، وبعد العلم يتفرّق
        once(FLY + 0.1, 'jet', () => { audio.jetPass(0.08); jetsAt = t; });
        if (jetsAt >= 0) for (const j of jets) {
          const q = t - jetsAt; if (q > 4.6) { j.mesh.visible = false; continue; }
          const split = Math.max(0, q - 1.55), z = 62 - q * 118 + j.z, x = 3 + j.x + j.side * split * split * 26, h = 40 + j.y + (j.side ? 9 : 34) * split * split;
          j.pos.set(x, h, z); if (j.prev) { const d = j.pos.clone().sub(j.prev), L = d.length(); if (L > 0.01) { j.mesh.position.copy(j.pos); j.mesh.lookAt(j.pos.clone().sub(d)); j.mesh.rotateZ(-j.side * Math.min(1.1, split * 1.3)); j.mesh.visible = true;
            for (let i = 0, n = Math.min(14, Math.ceil(L / 1.5 * fx.q)); i < n; i++) { const m = i / n; fx.smoke.emit({ x: j.pos.x - d.x * m, y: j.pos.y - d.y * m, z: j.pos.z - d.z * m + 6, vx: 0.8, vy: 0.2, vz: 0, life: 5 + Math.random() * 2, size: 1.7, sizeEnd: 6.5, color: rgb, colorEnd: rgb.map((c) => mix(c, 0.8, 0.25)), alpha: 0.85, drag: 0.5 }); } } }
          (j.prev ||= new THREE.Vector3()).copy(j.pos);
        }
        once(TITLE, 'fan', () => { showTitle(); fanfare(); game.world.salute(fx, audio); });
        for (let i = 0; i < 8; i++) once(TITLE + 0.25 + i * 0.42, `f${i}`, () => { if (t < END + 1) burst(POLE.x + [-22, 24, -9, 15, -28, 30, 2, -16][i], 27 + (i * 7) % 12, POLE.z - 14 - (i % 3) * 9); });
        if (t >= END) finish();
      }
    }
    return true;
  };
  director.playScene(play);

  const hide = () => { box.remove(); document.body.classList.remove('film'); removeEventListener('keydown', key, true); };
  const stop = () => {
    if (stopped) return; stopped = true; clearTimeout(limit); hide(); game.slow = 1; game.world.aim(null); game.looks[1].hideMark(false);
    for (const { f, y } of old) { f.position.y = y; f.visible = true; } for (const j of jets) scene.remove(j.mesh);
    scene.remove(root); for (const x of [geo, front, rear, face, back, pole.geometry, knob.geometry, knob.material, foot.geometry]) x.dispose();
  };
  stop.fade = hide; stop.over = over;
  return stop;
}
