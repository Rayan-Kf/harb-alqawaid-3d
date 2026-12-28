// الكاميرا: حرة، وستة أوضاع، ولقطة البداية والنهاية، واهتزاز خفيف.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { BASE_Z, DUO } from './layout.js';
import { ICONS } from './rules.js';

export const CAMERA_MODES = [
  { id: 1, key: 'free', name: 'حرة', icon: ICONS.free },
  { id: 2, key: 'mybase', name: 'قاعدتي', icon: ICONS.home },
  { id: 3, key: 'enemy', name: 'قاعدة العدو', icon: ICONS.target },
  { id: 4, key: 'field', name: 'ساحة المعركة', icon: ICONS.map },
  { id: 5, key: 'follow', name: 'تتبّع سلاحي', icon: ICONS.missile },
  { id: 6, key: 'cine', name: 'سينمائي', icon: ICONS.cine },
];

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const CALM = window.matchMedia('(prefers-reduced-motion: reduce)');
// القوة بالدرجات والمدة بالثواني
const SHOCKS = { launch: [0.14, 0.35], DRONE: [0.3, 0.4], MISSILE: [0.85, 0.75], BOMB: [1.35, 1.1], DOOM: [2.6, 1.7] };
const PRESETS = {
  free: { pos: V(70, 70, 230), target: V(0, 0, 95) },
  mybase: { pos: V(0, 62, 205), target: V(0, 0, 128) },
  // بعد بناء المطار تبعد اللقطة شوي عشان يبان
  mybaseAir: { pos: V(0, 96, 258), target: V(0, 0, 148) },
  enemy: { pos: V(30, 70, -40), target: V(0, 0, -128) },
  field: { pos: V(300, 210, 40), target: V(0, 0, 0) },
};

if (DUO) { PRESETS.free = { pos: V(84, 84, 250), target: V(0, 0, 92) }; PRESETS.mybase = { pos: V(0, 78, 226), target: V(0, 0, 126) }; PRESETS.mybaseAir = { pos: V(0, 112, 272), target: V(0, 0, 148) }; PRESETS.enemy = { pos: V(36, 86, -22), target: V(0, 0, -128) }; }

export class CameraDirector {
  constructor(camera, dom) {
    this.camera = camera;
    this.controls = new OrbitControls(camera, dom);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.maxPolarAngle = Math.PI * 0.47;
    this.controls.minDistance = 15;
    this.controls.maxDistance = 520;
    this.controls.target.copy(PRESETS.free.target);
    camera.position.copy(PRESETS.free.pos);
    this.mode = 'free';
    this.prevMode = 'free';
    this.trans = null;
    this.follow = null;          // { getPos }
    this.followList = [];
    this.followIndex = 0;
    this.script = null;          // لقطة تلقائية (بداية أو نهاية أو سينمائي)
    this.shock = null; this.shakeOn = true;
    this.cineQueue = [];
    this.cinematicEnabled = true;
    this.onModeChange = null;
    this._look = new THREE.Vector3();
    this._shakeOff = new THREE.Quaternion(); this._tilt = new THREE.Euler();
  }

  transitionTo(pos, target, dur = 1) {
    this.trans = { from: this.camera.position.clone(), fromT: this.controls.target.clone(), to: pos.clone(), toT: target.clone(), t: 0, dur };
  }

  setMode(key, opts = {}) {
    if (key === 'follow' && !opts.keep) {
      if (this.mode !== 'follow') this.prevMode = this.mode;
      if (!this.followList.length) return false;
    }
    if (key !== 'follow' && key !== 'cine') this.prevMode = key;
    this.mode = key;
    this.script = null;
    if (PRESETS[key]) {
      const v = PRESETS[key === 'mybase' && this.airfield ? 'mybaseAir' : key];
      this.controls.enabled = true;
      this.transitionTo(v.pos, v.target, 1);
    } else if (key === 'cine') {
      this.controls.enabled = false;
      this.cineIdle = 0;
    } else if (key === 'follow') {
      this.controls.enabled = false;
    }
    if (this.onModeChange) this.onModeChange(key);
    return true;
  }

  // قائمة أسلحتي اللي بالجو، عشان زر 5 ينتقل بينها
  setFollowList(list) { this.followList = list; }
  cycleFollow() {
    if (!this.followList.length) return false;
    if (this.mode === 'follow') this.followIndex = (this.followIndex + 1) % this.followList.length;
    else this.followIndex = this.followList.length - 1;
    return this.setMode('follow', { keep: this.mode === 'follow' });
  }

  // ضربتين ورا بعض ما تتراكم: الأقوى تكمل، والخفيفة ما تقطع هزة أقوى منها
  shake(kind) {
    if (!this.shakeOn) return;
    const [deg, dur] = SHOCKS[kind] || SHOCKS.DRONE, s = this.shock, now = s ? s.deg * (1 - s.t / s.dur) ** 2 : 0;
    if (deg > now) this.shock = { deg, dur, t: 0, seed: Math.random() * 6 };
  }

  // لقطة البداية: تبدأ فوق قاعدة العدو وترجع لورا بهدوء لين قاعدتك. النظر قدام طول الوقت، ما تلف
  playIntro(dur = 4) {
    const c = this.controls;
    c.enabled = false; this.trans = null; this.shock = null;
    // لو كان يحرّك الكاميرا بإصبعه آخر الجيم الماضي، نوقف باقي الحركة
    c.enableDamping = false; c.update(); c.enableDamping = true;
    const path = [V(44, 78, -36), V(62, 128, 100), PRESETS.free.pos.clone()];
    this.script = { kind: 'intro', t: 0, dur, path: new THREE.QuadraticBezierCurve3(...path), look: new THREE.LineCurve3(V(0, 0, -128), PRESETS.free.target.clone()) };
  }

  // لقطة النهاية: تلف ببطء حول خيمة القائد
  playEnding(center) {
    this.controls.enabled = false;
    this.script = { kind: 'ending', t: 0, dur: 6, center: V(center.x, center.y, center.z) };
  }

  // لقطة يديرها غيرنا: play(الكاميرا، الوقت، الخطوة) ولما يخلص يرجع false
  playScene(play) { this.controls.enabled = false; this.script = { kind: 'scene', t: 0, dur: 1e9, play }; }

  // اللقطات السينمائية في الوضع 6
  cineEvent(kind, getPos, dur = 2.2) {
    if (this.mode !== 'cine' || !this.cinematicEnabled) return;
    if (this.cineShot && this.cineShot.priority > 1 && this.cineShot.t < this.cineShot.dur) return;
    this.cineShot = { kind, getPos, t: 0, dur, priority: kind === 'impact' ? 2 : 1, angle: Math.random() * Math.PI * 2 };
  }

  update(dt) {
    const cam = this.camera;
    cam.quaternion.multiply(this._shakeOff.invert());
    this._shakeOff.identity();
    if (this.script) {
      const s = this.script;
      s.t += dt;
      const k = Math.min(1, s.t / s.dur);
      if (s.kind === 'intro') {
        const e = k * k * (3 - 2 * k);
        cam.position.copy(s.path.getPoint(e));
        this._look.copy(s.look.getPoint(e));
        cam.lookAt(this._look);
        if (k >= 1) { this.script = null; this.trans = null; this.controls.enabled = this.mode !== 'follow' && this.mode !== 'cine'; this.controls.target.copy(PRESETS.free.target); }
      } else if (s.kind === 'scene') {
        if (!s.play(cam, s.t, dt) && this.script === s) this.script = null;
      } else if (s.kind === 'ending') {
        const a = 0.6 + s.t * 0.35;
        cam.position.set(s.center.x + Math.cos(a) * 34, s.center.y + 16 + Math.sin(s.t * 0.4) * 3, s.center.z + Math.sin(a) * 34);
        cam.lookAt(s.center.x, s.center.y + 3, s.center.z);
        if (k >= 1) { this.script = null; this.controls.enabled = true; this.controls.target.copy(s.center); }
      }
      this.applyShake(dt);
      return;
    }

    if (this.mode === 'follow') {
      const f = this.followList[this.followIndex] || this.followList[this.followList.length - 1];
      if (!f) { this.setMode(this.prevMode || 'free'); return; }
      const p = f.pos, d = f.dir;
      // خلف السلاح وفوقه شوي وعلى جنبه، عشان تشوف السلاح والطريق قدامه
      const sx = -d.z, sz = d.x, sl = Math.hypot(sx, sz) || 1;
      const want = V(p.x - d.x * 26 + (sx / sl) * 9, p.y - d.y * 26 + 8, p.z - d.z * 26 + (sz / sl) * 9);
      cam.position.lerp(want, 1 - Math.exp(-dt * 6));
      this._look.set(p.x + d.x * 20, p.y + d.y * 20, p.z + d.z * 20);
      cam.lookAt(this._look);
      this.controls.target.copy(this._look);
    } else if (this.mode === 'cine') {
      const shot = this.cineShot;
      if (shot && shot.t < shot.dur) {
        shot.t += dt;
        const p = shot.getPos();
        if (p) {
          const a = shot.angle + shot.t * 0.4;
          const r = shot.kind === 'launch' ? 22 : 30;
          const want = V(p.x + Math.cos(a) * r, p.y + 9, p.z + Math.sin(a) * r);
          cam.position.lerp(want, 1 - Math.exp(-dt * 4));
          cam.lookAt(p.x, p.y, p.z);
        }
      } else {
        this.cineIdle = (this.cineIdle || 0) + dt;
        const a = this.cineIdle * 0.05;
        const want = V(Math.cos(a) * 240, 120, Math.sin(a) * 120);
        cam.position.lerp(want, 1 - Math.exp(-dt * 0.8));
        cam.lookAt(0, 0, 0);
      }
    } else {
      if (this.trans) {
        const tr = this.trans;
        tr.t += dt;
        const k = Math.min(1, tr.t / tr.dur);
        const e = k * k * (3 - 2 * k);
        cam.position.lerpVectors(tr.from, tr.to, e);
        this.controls.target.lerpVectors(tr.fromT, tr.toT, e);
        if (k >= 1) this.trans = null;
      }
      this.controls.update();
    }
    this.applyShake(dt);
  }

  // ميلان بسيط ناعم للكاميرا، يبدأ بقوته ويهدى لين يختفي. الأزرار ما تتحرك لأنها فوق المشهد
  applyShake(dt) {
    const s = this.shock;
    if (!s) return;
    s.t += dt;
    if (s.t >= s.dur) { this.shock = null; return; }
    const left = 1 - s.t / s.dur, a = s.deg * left * left * Math.PI / 180 * (CALM.matches ? 0.3 : 1), t = s.t * Math.PI * 2;
    this._tilt.set(a * (Math.cos(t * 8) * 0.8 + Math.sin(t * 13 + s.seed) * 0.35), a * (Math.sin(t * 7 + s.seed) * 0.6 + Math.sin(t * 12) * 0.25), a * Math.sin(t * 6 + s.seed * 2) * 0.5);
    this._shakeOff.setFromEuler(this._tilt);
    this.camera.quaternion.multiply(this._shakeOff);
  }
}

export { BASE_Z };
