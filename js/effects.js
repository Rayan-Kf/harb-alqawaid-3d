// الدخان والنار والانفجارات. نظام جزيئات خفيف يعيد استخدام نفس الذاكرة.
import * as THREE from 'three';
import { SUN_DIR, terrainHeight } from './world.js';
import { E } from './layout.js';
import { onCarrier } from './fleet.js';
import { smokeAtlas, scorchTex, materials } from './textures.js';

const VERT = `
attribute float aSize; attribute float aAlpha; attribute vec3 aColor; attribute vec3 aExtra;
varying float vAlpha; varying vec3 vColor; varying vec3 vEx; varying float vFog;
uniform float uScale; uniform vec2 uRange;
void main(){
  vAlpha = aAlpha; vColor = aColor; vEx = aExtra;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vFog = smoothstep(uRange.x, uRange.y, -mv.z);
  gl_PointSize = min(900.0, aSize * uScale / max(1.0, -mv.z));
  gl_Position = projectionMatrix * mv;
  // تختفي بالتدريج إذا صارت لاصقة بالكاميرا
  vAlpha *= smoothstep(2.0, 14.0, -mv.z);
}`;
const FRAG = `
varying float vAlpha; varying vec3 vColor; varying vec3 vEx; varying float vFog;
uniform sampler2D uMap; uniform vec3 uSun; uniform float uFire; uniform vec3 uFog; uniform vec3 uAmb; uniform vec3 uLit;
void main(){
  float s = sin(vEx.x), c = cos(vEx.x); mat2 R = mat2(c, -s, s, c);
  vec2 p = R * (gl_PointCoord - 0.5);
  if (dot(p, p) > 0.25) discard;
  vec2 tile = vec2(mod(vEx.y, 2.0), floor(vEx.y / 2.0));
  vec3 t = texture2D(uMap, (clamp(p + 0.5, 0.01, 0.99) + tile) * 0.5).rgb;
  // الدخان يتآكل ويتفكك مع الوقت بدل ما يبهت بس
  float a = smoothstep(vEx.z * 0.42, vEx.z * 0.42 + 0.42, t.r) * vAlpha;
  if (a < 0.004) discard;
  vec3 col;
  if (uFire > 0.5) { float h = t.r * (1.3 - vEx.z); col = vColor * (0.35 + h * h * 5.0); col.g *= 0.55 + h * 0.6; col.b *= 0.3 + h * h; }
  else {
    vec2 n2 = (t.gb * 2.0 - 1.0) * R; n2.y = -n2.y;
    vec3 n = normalize(vec3(n2 * vec2(1.0, -1.0), 0.55));
    float l = clamp(dot(n, uSun) * 0.6 + 0.4, 0.0, 1.0);
    col = vColor * (uAmb + uLit * l * l);
    col = mix(col, uFog, vFog);
  }
  gl_FragColor = vec4(col, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

class Particles {
  constructor(scene, max, blending, map) {
    this.max = max; this.n = 0;
    this.p = new Float32Array(max * 3); this.v = new Float32Array(max * 3);
    this.life = new Float32Array(max); this.maxLife = new Float32Array(max);
    this.s0 = new Float32Array(max); this.s1 = new Float32Array(max);
    this.c0 = new Float32Array(max * 3); this.c1 = new Float32Array(max * 3);
    this.ex = new Float32Array(max * 3); this.spin = new Float32Array(max); this.a0 = new Float32Array(max); this.grav = new Float32Array(max); this.drag = new Float32Array(max);
    this.geo = new THREE.BufferGeometry();
    this.posAttr = new THREE.BufferAttribute(new Float32Array(max * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.sizeAttr = new THREE.BufferAttribute(new Float32Array(max), 1).setUsage(THREE.DynamicDrawUsage);
    this.alphaAttr = new THREE.BufferAttribute(new Float32Array(max), 1).setUsage(THREE.DynamicDrawUsage);
    this.colAttr = new THREE.BufferAttribute(new Float32Array(max * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.exAttr = new THREE.BufferAttribute(new Float32Array(max * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.geo.setAttribute('aExtra', this.exAttr);
    this.geo.setAttribute('position', this.posAttr);
    this.geo.setAttribute('aSize', this.sizeAttr);
    this.geo.setAttribute('aAlpha', this.alphaAttr);
    this.geo.setAttribute('aColor', this.colAttr);
    this.geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 5000);
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, blending,
      uniforms: { uScale: { value: 600 }, uMap: { value: map }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uFire: { value: blending === THREE.AdditiveBlending ? 1 : 0 }, uFog: { value: new THREE.Color(0xc7a684) }, uRange: { value: new THREE.Vector2(160, 1500) }, uAmb: { value: new THREE.Vector3(0.34, 0.36, 0.42) }, uLit: { value: new THREE.Vector3(1.35, 1.02, 0.72) } },
    });
    this.points = new THREE.Points(this.geo, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = blending === THREE.AdditiveBlending ? 3 : 2;
    scene.add(this.points);
  }
  emit(o) {
    let i;
    if (this.n < this.max) i = this.n++;
    else i = Math.floor(Math.random() * this.max);
    this.p[i * 3] = o.x; this.p[i * 3 + 1] = o.y; this.p[i * 3 + 2] = o.z;
    this.v[i * 3] = o.vx || 0; this.v[i * 3 + 1] = o.vy || 0; this.v[i * 3 + 2] = o.vz || 0;
    this.life[i] = this.maxLife[i] = o.life;
    this.s0[i] = o.size; this.s1[i] = o.sizeEnd ?? o.size;
    const c = o.color, ce = o.colorEnd || o.color;
    this.c0[i * 3] = c[0]; this.c0[i * 3 + 1] = c[1]; this.c0[i * 3 + 2] = c[2];
    this.c1[i * 3] = ce[0]; this.c1[i * 3 + 1] = ce[1]; this.c1[i * 3 + 2] = ce[2];
    this.ex[i * 3] = Math.random() * 6.28; this.ex[i * 3 + 1] = Math.floor(Math.random() * 4); this.spin[i] = (Math.random() - 0.5) * (o.spin ?? 0.7);
    this.a0[i] = o.alpha ?? 1; this.grav[i] = o.grav || 0; this.drag[i] = o.drag ?? 0.6;
  }
  update(dt) {
    let w = 0;
    const P = this.posAttr.array, S = this.sizeAttr.array, A = this.alphaAttr.array, C = this.colAttr.array, X = this.exAttr.array;
    for (let i = 0; i < this.n; i++) {
      this.life[i] -= dt;
      if (this.life[i] <= 0) continue;
      const k = 1 - this.life[i] / this.maxLife[i];
      const dr = Math.max(0, 1 - this.drag[i] * dt);
      this.v[i * 3] *= dr; this.v[i * 3 + 1] = this.v[i * 3 + 1] * dr - this.grav[i] * dt; this.v[i * 3 + 2] *= dr;
      this.p[i * 3] += this.v[i * 3] * dt; this.p[i * 3 + 1] += this.v[i * 3 + 1] * dt; this.p[i * 3 + 2] += this.v[i * 3 + 2] * dt;
      if (w !== i) {
        this.spin[w] = this.spin[i];
        for (const arr of [this.p, this.v, this.c0, this.c1, this.ex]) { arr[w * 3] = arr[i * 3]; arr[w * 3 + 1] = arr[i * 3 + 1]; arr[w * 3 + 2] = arr[i * 3 + 2]; }
        this.life[w] = this.life[i]; this.maxLife[w] = this.maxLife[i]; this.s0[w] = this.s0[i]; this.s1[w] = this.s1[i];
        this.a0[w] = this.a0[i]; this.grav[w] = this.grav[i]; this.drag[w] = this.drag[i];
      }
      P[w * 3] = this.p[w * 3]; P[w * 3 + 1] = this.p[w * 3 + 1]; P[w * 3 + 2] = this.p[w * 3 + 2];
      this.ex[w * 3] += this.spin[w] * dt; X[w * 3] = this.ex[w * 3]; X[w * 3 + 1] = this.ex[w * 3 + 1]; X[w * 3 + 2] = k;
      // يتوسع بسرعة أول، وبعدين يبطي
      S[w] = this.s0[w] + (this.s1[w] - this.s0[w]) * (1 - (1 - k) * (1 - k));
      A[w] = this.a0[w] * (k < 0.06 ? k / 0.06 : 1) * Math.min(1, (1 - k) * 1.8);
      C[w * 3] = this.c0[w * 3] + (this.c1[w * 3] - this.c0[w * 3]) * k;
      C[w * 3 + 1] = this.c0[w * 3 + 1] + (this.c1[w * 3 + 1] - this.c0[w * 3 + 1]) * k;
      C[w * 3 + 2] = this.c0[w * 3 + 2] + (this.c1[w * 3 + 2] - this.c0[w * 3 + 2]) * k;
      w++;
    }
    this.n = w;
    this.geo.setDrawRange(0, w);
    this.exAttr.needsUpdate = this.posAttr.needsUpdate = this.sizeAttr.needsUpdate = this.alphaAttr.needsUpdate = this.colAttr.needsUpdate = true;
  }
}

const rnd = (a = 1) => (Math.random() - 0.5) * 2 * a;
const FIRE = [1.0, 0.75, 0.35], FIRE_END = [0.9, 0.25, 0.05];
const SMOKE_GREY = [0.55, 0.52, 0.5], SMOKE_DARK = [0.14, 0.13, 0.12], SMOKE_WHITE = [0.92, 0.9, 0.88];

const SAND = [0.62, 0.47, 0.32], SAND_END = [0.70, 0.56, 0.41];
const V3 = new THREE.Vector3();

export class Effects {
  constructor(scene, quality) {
    this.scene = scene;
    this.q = quality === 'low' ? 0.5 : quality === 'medium' ? 0.75 : 1;
    const map = smokeAtlas();
    this.smoke = new Particles(scene, Math.floor(9000 * this.q), THREE.NormalBlending, map);
    this.fire = new Particles(scene, Math.floor(4000 * this.q), THREE.AdditiveBlending, map);
    this.lights = [];
    for (let i = 0; i < 4; i++) { const l = new THREE.PointLight(0xff9a48, 0, 110, 1.5); scene.add(l); this.lights.push({ l, life: 0, max: 1, power: 0 }); }
    this.emitters = new Map(); this.later = [];
    // شظايا تطير وتطيح
    this.debN = 160; this.deb = [];
    this.debMesh = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(1, 0), materials().charred, this.debN);
    this.debMesh.frustumCulled = false; this.debMesh.castShadow = true; this.debMesh.count = 0; scene.add(this.debMesh);
    // آثار حرق على الأرض
    this.scorch = []; this.scI = 0;
    const sm = new THREE.MeshStandardMaterial({ map: scorchTex(), transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    const sg = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    for (let i = 0; i < 36; i++) { const m = new THREE.Mesh(sg, sm); m.visible = false; m.receiveShadow = true; m.renderOrder = 1; scene.add(m); this.scorch.push(m); }
  }
  // جو الخريطة: إضاءة الدخان، ولون الضباب والغبار
  setMood(m) {
    for (const u of [this.smoke.mat.uniforms, this.fire.mat.uniforms]) { u.uFog.value.setHex(m.fog); u.uRange.value.set(m.near, m.far); u.uAmb.value.set(...m.smoke.amb); u.uLit.value.set(...m.smoke.lit); }
    for (let i = 0; i < 3; i++) { SAND[i] = m.dust[0][i]; SAND_END[i] = m.dust[1][i]; }
  }
  setScale(h) { this.smoke.mat.uniforms.uScale.value = this.fire.mat.uniforms.uScale.value = h * 1.07; }
  setCamera(cam) { this.smoke.mat.uniforms.uSun.value.copy(SUN_DIR).transformDirection(cam.matrixWorldInverse); }
  reset() { this.emitters.clear(); this.clear(); for (const s of this.lights) s.life = 0; for (const s of this.scorch) s.visible = false; }
  clear() { this.smoke.n = this.fire.n = 0; this.later = []; this.deb = []; }
  after(sec, fn) { this.later.push({ t: sec, fn }); }

  flash(pos, power = 40, life = 0.35) {
    const slot = this.lights.reduce((a, b) => (a.life < b.life ? a : b));
    slot.l.position.set(pos.x, pos.y + 3, pos.z);
    slot.life = slot.max = life; slot.power = power;
  }
  weld(pos) {
    this.fire.emit({ x: pos.x, y: pos.y, z: pos.z, life: 0.07, size: 1.1, color: [5, 7, 10], alpha: 0.9 });
    if (Math.random() < this.q) for (let i = 0; i < 2; i++) this.fire.emit({ x: pos.x, y: pos.y, z: pos.z, vx: (Math.random() - 0.5) * 6, vy: Math.random() * 4, vz: (Math.random() - 0.5) * 6, life: 0.35 + Math.random() * 0.4, size: 0.16, color: [6, 3.4, 1.1], colorEnd: [2, 0.4, 0.1], grav: 11, drag: 0.4 });
  }
  mark(pos, size) {
    if (onCarrier(pos.x, pos.z)) return;
    const m = this.scorch[this.scI++ % this.scorch.length];
    const inBase = Math.abs(pos.x) < 49 + E && Math.abs(Math.abs(pos.z) - 130) < 33;
    m.position.set(pos.x, inBase ? 0.73 : Math.max(0, terrainHeight(pos.x, pos.z)) + 0.25, pos.z);
    m.rotation.y = Math.random() * 6.28; m.scale.set(size, 1, size); m.visible = true;
  }
  debris(pos, n, sp) {
    for (let i = 0; i < n * this.q; i++) {
      const a = Math.random() * 6.28, v = sp * (0.3 + Math.random());
      this.deb.push({ p: [pos.x, pos.y + 1, pos.z], v: [Math.cos(a) * v, sp * (0.5 + Math.random() * 1.1), Math.sin(a) * v], r: [Math.random() * 6, Math.random() * 6], w: 4 + Math.random() * 12, s: 0.12 + Math.random() ** 3 * 0.6, life: 5 + Math.random() * 3, hot: Math.random() < 0.35 });
    }
    if (this.deb.length > this.debN) this.deb.splice(0, this.deb.length - this.debN);
  }

  explosion(pos, scale = 1, opts = {}) {
    const q = this.q, S = this.smoke, F = this.fire, deep = terrainHeight(pos.x, pos.z), wet = opts.ground !== false && pos.y < 3 && deep < -0.6, ground = !wet && opts.ground !== false && pos.y < 3;
    if (wet) { pos = { x: pos.x, y: deep, z: pos.z }; this.splash(pos, scale); }
    // وميض أبيض ثم كورة نار تصعد
    F.emit({ x: pos.x, y: pos.y + 1, z: pos.z, life: 0.12, size: 26 * scale, sizeEnd: 34 * scale, color: [2.6, 2.1, 1.4] });
    for (let i = 0; i < 18 * scale * q + 6; i++) {
      const a = Math.random() * 6.28, sp = 11 * scale * Math.random();
      F.emit({ x: pos.x + rnd(scale), y: pos.y + Math.random() * 2 * scale, z: pos.z + rnd(scale), vx: Math.cos(a) * sp, vy: 4 + Math.random() * 15 * scale, vz: Math.sin(a) * sp, life: 0.45 + Math.random() * 0.75, size: 4 * scale, sizeEnd: 12 * scale, color: [0.6, 0.29, 0.11], colorEnd: [0.6, 0.12, 0.02], drag: 2.4 });
    }
    // عمود دخان أسود يبرد ويصير رمادي
    for (let i = 0; i < 34 * scale * q + 6; i++) {
      const a = Math.random() * 6.28, sp = 7 * scale * Math.random(), up = Math.random();
      S.emit({ x: pos.x + rnd(scale * 1.5), y: pos.y + up * 4 * scale, z: pos.z + rnd(scale * 1.5), vx: Math.cos(a) * sp * (1.2 - up * 0.6) + 0.8, vy: 3 + up * 17 * scale, vz: Math.sin(a) * sp * (1.2 - up * 0.6), life: 3.5 + Math.random() * 4.5, size: 4.5 * scale, sizeEnd: (13 + up * 9) * scale, color: [0.10, 0.085, 0.075], colorEnd: [0.33, 0.30, 0.28], alpha: 0.85, drag: 1.25, grav: -0.5 });
    }
    if (ground) {
      // حلقة غبار تركض على الأرض، وتراب ينقذف فوق
      const n = Math.floor(38 * scale * q) + 8;
      for (let i = 0; i < n; i++) { const a = (i / n) * 6.28 + rnd(0.1), sp = (26 + Math.random() * 12) * scale; S.emit({ x: pos.x + Math.cos(a) * 2, y: 0.9 + Math.random(), z: pos.z + Math.sin(a) * 2, vx: Math.cos(a) * sp, vy: 0.6 + Math.random() * 1.5, vz: Math.sin(a) * sp, life: 2 + Math.random() * 2.4, size: 3 * scale, sizeEnd: 12 * scale, color: SAND, colorEnd: SAND_END, alpha: 0.5, drag: 2.7 }); }
      for (let i = 0; i < 26 * scale * q; i++) { const a = Math.random() * 6.28, sp = Math.random() * 6 * scale; S.emit({ x: pos.x, y: 1, z: pos.z, vx: Math.cos(a) * sp, vy: (12 + Math.random() * 24) * scale, vz: Math.sin(a) * sp, life: 1.4 + Math.random() * 1.2, size: 1.6 * scale, sizeEnd: 6.5 * scale, color: [0.42, 0.31, 0.21], colorEnd: SAND, alpha: 0.85, grav: 17, drag: 0.5 }); }
      this.mark(pos, 7.5 * scale); this.debris(pos, 24 * scale, 17 * Math.sqrt(scale));
    }
    for (let i = 0; i < 26 * scale * q; i++) F.emit({ x: pos.x, y: pos.y + 0.5, z: pos.z, vx: rnd(24 * scale), vy: 6 + Math.random() * 24 * scale, vz: rnd(24 * scale), life: 0.7 + Math.random(), size: 0.75, sizeEnd: 0.3, color: [7, 4, 1.6], colorEnd: [3, 0.7, 0.1], grav: 26, drag: 0.35 });
    this.flash(pos, 45 * scale, 0.55);
  }

  // عمود موية يطلع وينزل
  splash(pos, k) {
    for (let i = 0; i < 60 * k * this.q + 12; i++) { const a = Math.random() * 6.28, up = Math.random(), sp = (2 + Math.random() * 6) * k * (1.3 - up); this.smoke.emit({ x: pos.x + rnd(1.5 * k), y: pos.y + 0.4, z: pos.z + rnd(1.5 * k), vx: Math.cos(a) * sp, vy: (10 + up * 26) * Math.sqrt(k), vz: Math.sin(a) * sp, life: 1.3 + Math.random() * 1.5, size: 1.6 * k, sizeEnd: 6.5 * k, color: [0.86, 0.90, 0.95], colorEnd: [0.78, 0.84, 0.90], alpha: 0.8, grav: 21, drag: 0.35 }); }
    for (let i = 0; i < 30 * k * this.q + 8; i++) { const a = i / 30 * 6.28 + rnd(0.2), sp = (12 + Math.random() * 7) * k; this.smoke.emit({ x: pos.x, y: pos.y + 0.5, z: pos.z, vx: Math.cos(a) * sp, vy: 0.8, vz: Math.sin(a) * sp, life: 1.6 + Math.random(), size: 1.5 * k, sizeEnd: 5 * k, color: [0.9, 0.94, 0.97], colorEnd: [0.8, 0.86, 0.9], alpha: 0.6, drag: 2 }); }
  }

  // ذخيرة تنفجر بعد الإصابة المباشرة
  cookOff(pos, n = 4) {
    for (let i = 0; i < n; i++) this.after(0.5 + i * 0.55 + Math.random() * 0.7, () => { const p = { x: pos.x + rnd(3), y: 1.4, z: pos.z + rnd(3) }; this.explosion(p, 0.28 + Math.random() * 0.25, { ground: false }); this.debris(p, 8, 13); if (this.onCook) this.onCook(p); });
  }

  airBurst(pos, scale = 0.6) {
    this.fire.emit({ x: pos.x, y: pos.y, z: pos.z, life: 0.1, size: 15 * scale, sizeEnd: 22 * scale, color: [5, 4.4, 3.4] });
    for (let i = 0; i < 14 * this.q + 5; i++) {
      this.fire.emit({ x: pos.x, y: pos.y, z: pos.z, vx: rnd(13), vy: rnd(13), vz: rnd(13), life: 0.25 + Math.random() * 0.3, size: 3 * scale, sizeEnd: 8 * scale, color: [2.6, 1.5, 0.7], colorEnd: FIRE_END, drag: 3 });
      this.smoke.emit({ x: pos.x + rnd(1), y: pos.y + rnd(1), z: pos.z + rnd(1), vx: rnd(6) + 1, vy: rnd(5) + 0.6, vz: rnd(6), life: 3 + Math.random() * 3, size: 3.5 * scale, sizeEnd: 13 * scale, color: [0.20, 0.18, 0.17], colorEnd: [0.45, 0.42, 0.4], alpha: 0.75, drag: 1.7 });
    }
    for (let i = 0; i < 22 * this.q; i++) this.fire.emit({ x: pos.x, y: pos.y, z: pos.z, vx: rnd(34), vy: rnd(34), vz: rnd(34), life: 0.35 + Math.random() * 0.7, size: 0.6, sizeEnd: 0.25, color: [7, 4.6, 2], colorEnd: [3, 0.8, 0.1], grav: 14, drag: 0.9 });
    this.flash(pos, 34, 0.25);
  }

  launchBurst(pos, dir, big = 1) {
    // عصف الإطلاق يرفع الرمل من حول المنصة
    for (let i = 0; i < 46 * this.q * big + 6; i++) {
      const a = Math.random() * 6.28, sp = (7 + Math.random() * 13) * big, d = i % 3 === 0;
      this.smoke.emit({ x: pos.x - dir.x * 3 + rnd(1.5), y: 0.9 + Math.random() * 1.5, z: pos.z - dir.z * 3 + rnd(1.5), vx: Math.cos(a) * sp - dir.x * 9, vy: 0.8 + Math.random() * 3, vz: Math.sin(a) * sp - dir.z * 9,
        life: 3 + Math.random() * 3.5, size: 2.4, sizeEnd: 9.5 * Math.sqrt(big), color: d ? SAND : SMOKE_WHITE, colorEnd: d ? SAND_END : [0.62, 0.58, 0.54], alpha: 0.6, drag: 2 });
    }
    for (let i = 0; i < 12; i++) this.fire.emit({ x: pos.x - dir.x * 2, y: pos.y, z: pos.z - dir.z * 2, vx: rnd(4) - dir.x * 16, vy: rnd(3), vz: rnd(4) - dir.z * 16, life: 0.25 + Math.random() * 0.2, size: 4 * big, sizeEnd: 1.5, color: [4, 2.3, 1], colorEnd: FIRE_END, drag: 4 });
    this.flash(pos, 40 * big, 0.5);
  }

  trail(kind, pos, prev, intensity = 1) {
    const dx = pos.x - prev.x, dy = pos.y - prev.y, dz = pos.z - prev.z, L = Math.hypot(dx, dy, dz);
    const steps = Math.min(8, Math.max(1, Math.round(L / 0.7)));
    const ux = dx / (L || 1), uy = dy / (L || 1), uz = dz / (L || 1);
    for (let s = 0; s < steps; s++) {
      const t = (s + Math.random()) / steps, back = kind === 'MISSILE' ? 4.2 : kind === 'ITC' ? 2.2 : 1.6;
      const x = pos.x - dx * t - ux * back, y = pos.y - dy * t - uy * back, z = pos.z - dz * t - uz * back;
      if (kind === 'MISSILE') {
        this.fire.emit({ x, y, z, vx: -ux * 8, vy: -uy * 8, vz: -uz * 8, life: 0.14, size: 2.6, sizeEnd: 0.8, color: [5, 3, 1.4], colorEnd: [2, 0.5, 0.1] });
        if (Math.random() < 0.8 * this.q) this.smoke.emit({ x: x + rnd(0.2), y, z: z + rnd(0.2), vx: rnd(0.7) + 0.7, vy: rnd(0.4), vz: rnd(0.7), life: 4.5 + Math.random() * 3.5, size: 2, sizeEnd: 7, color: SMOKE_WHITE, colorEnd: [0.74, 0.69, 0.64], alpha: 0.62 * intensity, drag: 0.4 });
      } else if (kind === 'JET') {
        if (Math.random() < 0.5 * this.q) this.smoke.emit({ x: x - ux * 5, y, z: z - uz * 5, vx: 0.4, vy: 0.1, vz: 0, life: 1.6, size: 0.6, sizeEnd: 2.6, color: [0.5, 0.48, 0.46], colorEnd: SMOKE_GREY, alpha: 0.2, drag: 0.6 });
      } else if (kind === 'DRONE') {
        if (Math.random() < 0.3 * this.q) this.smoke.emit({ x, y, z, vx: 0.4, vy: 0.2, vz: 0, life: 1.1, size: 0.4, sizeEnd: 1.8, color: [0.3, 0.29, 0.28], colorEnd: SMOKE_GREY, alpha: 0.22, drag: 0.8 });
      } else if (kind === 'ITC') {
        this.fire.emit({ x, y, z, life: 0.1, size: 1.8, sizeEnd: 0.5, color: [7, 5.4, 3], colorEnd: [3, 1, 0.2] });
        if (Math.random() < 0.95 * this.q) this.smoke.emit({ x, y, z, vx: rnd(0.4) + 0.5, vy: rnd(0.2), vz: rnd(0.4), life: 3 + Math.random() * 2, size: 0.7, sizeEnd: 3.6, color: [1, 0.98, 0.95], colorEnd: [0.84, 0.8, 0.76], alpha: 0.7, drag: 0.5 });
      } else if (kind === 'BURNING') {
        this.fire.emit({ x: x + rnd(0.4), y, z: z + rnd(0.4), vx: rnd(1), vy: 1, vz: rnd(1), life: 0.4, size: 2.8, sizeEnd: 1, color: [3, 1.5, 0.5], colorEnd: FIRE_END });
        this.smoke.emit({ x, y, z, vx: rnd(0.8) + 0.7, vy: 0.9, vz: rnd(0.8), life: 4 + Math.random() * 2.5, size: 1.6, sizeEnd: 8, color: [0.07, 0.06, 0.055], colorEnd: [0.24, 0.22, 0.21], alpha: 0.85, drag: 0.5 });
      }
    }
  }

  // حريق ودخان مستمر فوق منصة أو خيمة مضروبة
  setEmitter(key, pos, strength = 1) {
    if (!pos) { this.emitters.delete(key); return; }
    this.emitters.set(key, { pos, strength, acc: 0, age: 0 });
  }

  update(dt) {
    for (let i = this.later.length - 1; i >= 0; i--) { const l = this.later[i]; l.t -= dt; if (l.t <= 0) { this.later.splice(i, 1); l.fn(); } }
    for (const e of this.emitters.values()) {
      e.age += dt;
      const k = e.strength * Math.max(0.35, 1 - e.age / 90); // النار تخف مع الوقت
      e.acc += dt * (5 + 6 * k) * this.q;
      while (e.acc >= 1) {
        e.acc -= 1;
        this.smoke.emit({ x: e.pos.x + rnd(1.3), y: e.pos.y + 1, z: e.pos.z + rnd(1.3), vx: rnd(0.5) + 1.7, vy: 4 + Math.random() * 2.4, vz: rnd(0.5) + 0.4, life: 7 + Math.random() * 5, size: 1.8 * k + 0.5, sizeEnd: 15 * k + 2, color: [0.055, 0.05, 0.045], colorEnd: [0.27, 0.25, 0.24], alpha: 0.75, drag: 0.12 });
        if (Math.random() < 1.1 * k) for (let j = 0; j < 2; j++) this.fire.emit({ x: e.pos.x + rnd(1.6 * k), y: e.pos.y + 0.4, z: e.pos.z + rnd(1.6 * k), vx: rnd(0.4) + 0.4, vy: 2.5 + Math.random() * 3, vz: rnd(0.4), life: 0.5 + Math.random() * 0.5, size: 2.6 * k + 0.4, sizeEnd: 0.8, color: [2.4, 1.2, 0.4], colorEnd: [1.2, 0.25, 0.04] });
        if (Math.random() < 0.3) this.fire.emit({ x: e.pos.x + rnd(1), y: e.pos.y + 1, z: e.pos.z + rnd(1), vx: 1.5 + rnd(1.5), vy: 5 + Math.random() * 4, vz: rnd(1.5), life: 1.2 + Math.random(), size: 0.35, sizeEnd: 0.15, color: [6, 3, 1], colorEnd: [3, 0.5, 0.05] });
      }
    }
    const m = new THREE.Matrix4(), qt = new THREE.Quaternion(), eu = new THREE.Euler(), sc = new THREE.Vector3();
    this.deb = this.deb.filter((d) => (d.life -= dt) > 0);
    this.deb.forEach((d, i) => {
      if (d.v) {
        d.v[1] -= 24 * dt; for (let k = 0; k < 3; k++) d.p[k] += d.v[k] * dt; d.r[0] += d.w * dt; d.r[1] += d.w * 0.7 * dt;
        if (d.hot && Math.random() < 0.35 * this.q) this.smoke.emit({ x: d.p[0], y: d.p[1], z: d.p[2], vy: 0.5, life: 1 + Math.random(), size: 0.5, sizeEnd: 2.4, color: [0.12, 0.11, 0.1], colorEnd: SMOKE_GREY, alpha: 0.5 });
        if (d.p[1] < 0.8) { d.p[1] = 0.8; if (d.v[1] < -5) { d.v[1] *= -0.3; d.v[0] *= 0.5; d.v[2] *= 0.5; } else d.v = null; }
      }
      const s = d.s * Math.min(1, d.life);
      this.debMesh.setMatrixAt(i, m.compose(V3.set(...d.p), qt.setFromEuler(eu.set(d.r[0], d.r[1], 0)), sc.set(s, s * 0.45, s * 1.5)));
    });
    this.debMesh.count = this.deb.length; this.debMesh.instanceMatrix.needsUpdate = true;
    this.smoke.update(dt);
    this.fire.update(dt);
    for (const s of this.lights) {
      if (s.life > 0) { s.life -= dt; s.l.intensity = Math.max(0, s.life / s.max) ** 1.5 * s.power * 45; } else s.l.intensity = 0;
    }
    // ضوء يمسكه مشهد خاص (الفانوس داخل الخيمة)
    if (this.hold) { const l = this.lights[3].l; l.position.copy(this.hold.pos); l.intensity = this.hold.power; }
  }
}
