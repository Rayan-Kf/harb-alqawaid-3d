// الكاميرا: حرة، وستة أوضاع، ولقطة البداية والنهاية، واهتزاز خفيف.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { BASE_Z } from './layout.js';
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
const PRESETS = {
  free: { pos: V(70, 70, 230), target: V(0, 0, 95) },
  mybase: { pos: V(0, 62, 205), target: V(0, 0, 128) },
  // بعد بناء المطار تبعد اللقطة شوي عشان يبان
  mybaseAir: { pos: V(0, 96, 258), target: V(0, 0, 148) },
  enemy: { pos: V(30, 70, -40), target: V(0, 0, -128) },
  field: { pos: V(300, 210, 40), target: V(0, 0, 0) },
};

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
    this.shakeAmp = 0;
    this.cineQueue = [];
    this.shakeEnabled = true;
    this.cinematicEnabled = true;
    this.onModeChange = null;
    this._look = new THREE.Vector3();
    this._shakeOff = new THREE.Vector3();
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

  shake(amount) { if (this.shakeEnabled) this.shakeAmp = Math.min(3, this.shakeAmp + amount); }

  // لقطة البداية: تطير من قاعدتك فوق الساحة لقاعدة العدو وترجع
  playIntro(dur = 4) {
    this.menu = false;
    this.controls.enabled = false;
    const path = [V(0, 40, 215), V(70, 95, 60), V(40, 85, -95), V(-60, 110, 40), PRESETS.free.pos.clone()];
    const look = [V(0, 0, 120), V(0, 0, -40), V(0, 0, -130), V(0, 0, 20), PRESETS.free.target.clone()];
    this.script = { kind: 'intro', t: 0, dur, path: new THREE.CatmullRomCurve3(path), look: new THREE.CatmullRomCurve3(look) };
  }

  // لقطة النهاية: تلف ببطء حول خيمة القائد
  playEnding(center) {
    this.controls.enabled = false;
    this.script = { kind: 'ending', t: 0, dur: 6, center: V(center.x, center.y, center.z) };
  }

  // اللقطات السينمائية في الوضع 6
  cineEvent(kind, getPos, dur = 2.2) {
    if (this.mode !== 'cine' || !this.cinematicEnabled) return;
    if (this.cineShot && this.cineShot.priority > 1 && this.cineShot.t < this.cineShot.dur) return;
    this.cineShot = { kind, getPos, t: 0, dur, priority: kind === 'impact' ? 2 : 1, angle: Math.random() * Math.PI * 2 };
  }

  update(dt) {
    const cam = this.camera;
    cam.position.sub(this._shakeOff);
    this._shakeOff.set(0, 0, 0);
    if (this.menu) { this.menuShot(dt); return; }
    if (this.script) {
      const s = this.script;
      s.t += dt;
      const k = Math.min(1, s.t / s.dur);
      if (s.kind === 'intro') {
        const e = k * k * (3 - 2 * k);
        cam.position.copy(s.path.getPoint(e));
        this._look.copy(s.look.getPoint(e));
        cam.lookAt(this._look);
        if (k >= 1) { this.script = null; this.controls.enabled = this.mode !== 'follow' && this.mode !== 'cine'; this.controls.target.copy(PRESETS.free.target); }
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

  // خلفية القوائم: قاعدتك من قريب، والكاميرا تمر عليها ببطء
  menuShot(dt) {
    this.controls.enabled = false;
    if (!CALM.matches) this.menuT = (this.menuT || 0) + dt;
    const a = 1.05 + Math.sin((this.menuT || 0) * 0.05) * 0.5, wide = this.camera.aspect > 1;
    const r = wide ? 78 : 100;
    this.camera.position.set(Math.cos(a) * r, 24, 128 + Math.sin(a) * r);
    this.camera.lookAt(0, wide ? 8 : -4, 118);
  }

  applyShake(dt) {
    if (this.shakeAmp > 0.01) {
      const a = this.shakeAmp;
      this._shakeOff.set((Math.random() - 0.5) * a, (Math.random() - 0.5) * a * 0.6, (Math.random() - 0.5) * a * 0.4);
      this.camera.position.add(this._shakeOff);
      this.shakeAmp *= Math.exp(-dt * 5);
    }
  }
}

export { BASE_Z };
