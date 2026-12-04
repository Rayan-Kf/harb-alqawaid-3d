// الدخان والنار والانفجارات. نظام جزيئات خفيف يعيد استخدام نفس الذاكرة.
import * as THREE from 'three';

const VERT = `
attribute float aSize; attribute float aAlpha; attribute vec3 aColor;
varying float vAlpha; varying vec3 vColor;
uniform float uScale;
void main(){
  vAlpha = aAlpha; vColor = aColor;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = aSize * uScale / max(1.0, -mv.z);
  gl_Position = projectionMatrix * mv;
}`;
const FRAG = `
varying float vAlpha; varying vec3 vColor; uniform float uSoft;
void main(){
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c);
  if (d > 0.5) discard;
  float a = smoothstep(0.5, uSoft, d) * vAlpha;
  gl_FragColor = vec4(vColor, a);
}`;

class Particles {
  constructor(scene, max, blending, soft) {
    this.max = max; this.n = 0;
    this.p = new Float32Array(max * 3); this.v = new Float32Array(max * 3);
    this.life = new Float32Array(max); this.maxLife = new Float32Array(max);
    this.s0 = new Float32Array(max); this.s1 = new Float32Array(max);
    this.c0 = new Float32Array(max * 3); this.c1 = new Float32Array(max * 3);
    this.a0 = new Float32Array(max); this.grav = new Float32Array(max); this.drag = new Float32Array(max);
    this.geo = new THREE.BufferGeometry();
    this.posAttr = new THREE.BufferAttribute(new Float32Array(max * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.sizeAttr = new THREE.BufferAttribute(new Float32Array(max), 1).setUsage(THREE.DynamicDrawUsage);
    this.alphaAttr = new THREE.BufferAttribute(new Float32Array(max), 1).setUsage(THREE.DynamicDrawUsage);
    this.colAttr = new THREE.BufferAttribute(new Float32Array(max * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.geo.setAttribute('position', this.posAttr);
    this.geo.setAttribute('aSize', this.sizeAttr);
    this.geo.setAttribute('aAlpha', this.alphaAttr);
    this.geo.setAttribute('aColor', this.colAttr);
    this.geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 5000);
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, blending,
      uniforms: { uScale: { value: 600 }, uSoft: { value: soft } },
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
    this.a0[i] = o.alpha ?? 1; this.grav[i] = o.grav || 0; this.drag[i] = o.drag ?? 0.6;
  }
  update(dt) {
    let w = 0;
    const P = this.posAttr.array, S = this.sizeAttr.array, A = this.alphaAttr.array, C = this.colAttr.array;
    for (let i = 0; i < this.n; i++) {
      this.life[i] -= dt;
      if (this.life[i] <= 0) continue;
      const k = 1 - this.life[i] / this.maxLife[i];
      const dr = Math.max(0, 1 - this.drag[i] * dt);
      this.v[i * 3] *= dr; this.v[i * 3 + 1] = this.v[i * 3 + 1] * dr - this.grav[i] * dt; this.v[i * 3 + 2] *= dr;
      this.p[i * 3] += this.v[i * 3] * dt; this.p[i * 3 + 1] += this.v[i * 3 + 1] * dt; this.p[i * 3 + 2] += this.v[i * 3 + 2] * dt;
      if (w !== i) {
        for (const arr of [this.p, this.v, this.c0, this.c1]) { arr[w * 3] = arr[i * 3]; arr[w * 3 + 1] = arr[i * 3 + 1]; arr[w * 3 + 2] = arr[i * 3 + 2]; }
        this.life[w] = this.life[i]; this.maxLife[w] = this.maxLife[i]; this.s0[w] = this.s0[i]; this.s1[w] = this.s1[i];
        this.a0[w] = this.a0[i]; this.grav[w] = this.grav[i]; this.drag[w] = this.drag[i];
      }
      P[w * 3] = this.p[w * 3]; P[w * 3 + 1] = this.p[w * 3 + 1]; P[w * 3 + 2] = this.p[w * 3 + 2];
      S[w] = this.s0[w] + (this.s1[w] - this.s0[w]) * k;
      A[w] = this.a0[w] * (k < 0.1 ? k / 0.1 : 1) * (1 - k);
      C[w * 3] = this.c0[w * 3] + (this.c1[w * 3] - this.c0[w * 3]) * k;
      C[w * 3 + 1] = this.c0[w * 3 + 1] + (this.c1[w * 3 + 1] - this.c0[w * 3 + 1]) * k;
      C[w * 3 + 2] = this.c0[w * 3 + 2] + (this.c1[w * 3 + 2] - this.c0[w * 3 + 2]) * k;
      w++;
    }
    this.n = w;
    this.geo.setDrawRange(0, w);
    this.posAttr.needsUpdate = this.sizeAttr.needsUpdate = this.alphaAttr.needsUpdate = this.colAttr.needsUpdate = true;
  }
}

const rnd = (a = 1) => (Math.random() - 0.5) * 2 * a;
const FIRE = [1.0, 0.75, 0.35], FIRE_END = [0.9, 0.25, 0.05];
const SMOKE_GREY = [0.55, 0.52, 0.5], SMOKE_DARK = [0.14, 0.13, 0.12], SMOKE_WHITE = [0.92, 0.9, 0.88];

export class Effects {
  constructor(scene, quality) {
    this.scene = scene;
    this.q = quality === 'low' ? 0.5 : quality === 'medium' ? 0.75 : 1;
    this.smoke = new Particles(scene, Math.floor(7000 * this.q), THREE.NormalBlending, 0.05);
    this.fire = new Particles(scene, Math.floor(4000 * this.q), THREE.AdditiveBlending, 0.0);
    this.lights = [];
    for (let i = 0; i < 4; i++) {
      const l = new THREE.PointLight(0xffa050, 0, 90, 1.6);
      scene.add(l); this.lights.push({ l, life: 0, max: 1, power: 0 });
    }
    this.rings = [];
    this.ringGeo = new THREE.RingGeometry(0.8, 1, 40);
    this.emitters = new Map();
  }
  setScale(h) { this.smoke.mat.uniforms.uScale.value = this.fire.mat.uniforms.uScale.value = h * 0.9; }

  flash(pos, power = 40, life = 0.35) {
    const slot = this.lights.reduce((a, b) => (a.life < b.life ? a : b));
    slot.l.position.set(pos.x, pos.y + 2, pos.z);
    slot.life = slot.max = life; slot.power = power;
  }
  ring(pos, size, color = 0xffd6a0, life = 0.7) {
    const m = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.7, depthWrite: false, side: THREE.DoubleSide }));
    m.rotation.x = -Math.PI / 2; m.position.set(pos.x, Math.max(0.8, pos.y), pos.z);
    this.scene.add(m);
    this.rings.push({ m, life, max: life, size });
  }

  explosion(pos, scale = 1, opts = {}) {
    const n = Math.floor(40 * scale * this.q) + 8;
    for (let i = 0; i < n; i++) {
      const sp = 14 * scale;
      this.fire.emit({ x: pos.x + rnd(scale), y: pos.y + Math.random() * scale, z: pos.z + rnd(scale), vx: rnd(sp), vy: Math.random() * sp * 1.1, vz: rnd(sp),
        life: 0.4 + Math.random() * 0.5, size: 9 * scale, sizeEnd: 22 * scale, color: [1, 0.85, 0.5], colorEnd: FIRE_END, drag: 2.5 });
    }
    for (let i = 0; i < n * 0.8; i++) {
      const sp = 7 * scale;
      this.smoke.emit({ x: pos.x + rnd(scale * 2), y: pos.y + Math.random() * scale * 2, z: pos.z + rnd(scale * 2), vx: rnd(sp), vy: 3 + Math.random() * sp, vz: rnd(sp),
        life: 2 + Math.random() * 2.5, size: 14 * scale, sizeEnd: 55 * scale, color: [0.3, 0.25, 0.22], colorEnd: SMOKE_GREY, alpha: 0.75, drag: 1.2 });
    }
    for (let i = 0; i < n * 0.6; i++) {
      this.fire.emit({ x: pos.x, y: pos.y + 0.5, z: pos.z, vx: rnd(22 * scale), vy: 8 + Math.random() * 20 * scale, vz: rnd(22 * scale),
        life: 0.8 + Math.random() * 0.8, size: 2.2, sizeEnd: 1, color: [1, 0.8, 0.4], colorEnd: [1, 0.3, 0.05], grav: 30, drag: 0.3 });
    }
    if (opts.ground !== false && pos.y < 3) this.ring(pos, 18 * scale);
    this.flash(pos, 60 * scale, 0.45);
  }

  airBurst(pos, scale = 0.6) {
    for (let i = 0; i < 18 * this.q + 6; i++) {
      this.fire.emit({ x: pos.x, y: pos.y, z: pos.z, vx: rnd(10), vy: rnd(10), vz: rnd(10), life: 0.3 + Math.random() * 0.3, size: 7 * scale, sizeEnd: 16 * scale, color: [1, 0.9, 0.6], colorEnd: FIRE_END, drag: 3 });
      this.smoke.emit({ x: pos.x + rnd(1), y: pos.y + rnd(1), z: pos.z + rnd(1), vx: rnd(3), vy: rnd(2) + 1, vz: rnd(3), life: 1.6 + Math.random(), size: 9 * scale, sizeEnd: 30 * scale, color: [0.35, 0.32, 0.3], colorEnd: SMOKE_GREY, alpha: 0.6, drag: 1.5 });
    }
    this.flash(pos, 30, 0.25);
  }

  launchBurst(pos, dir) {
    for (let i = 0; i < 30 * this.q + 8; i++) {
      this.smoke.emit({ x: pos.x + rnd(1.5), y: pos.y + Math.random(), z: pos.z + rnd(1.5), vx: rnd(8) - dir.x * 6, vy: Math.random() * 3, vz: rnd(8) - dir.z * 6,
        life: 1.8 + Math.random() * 1.5, size: 8, sizeEnd: 28, color: SMOKE_WHITE, colorEnd: SMOKE_GREY, alpha: 0.55, drag: 1.8 });
    }
    for (let i = 0; i < 12; i++) this.fire.emit({ x: pos.x, y: pos.y, z: pos.z, vx: rnd(4), vy: rnd(3), vz: rnd(4), life: 0.25, size: 9, sizeEnd: 3, color: FIRE, colorEnd: FIRE_END, drag: 4 });
    this.flash(pos, 25, 0.3);
  }

  // دخان يطلع ورا الأسلحة وهي تطير
  trail(kind, pos, prev, intensity = 1) {
    const dx = pos.x - prev.x, dy = pos.y - prev.y, dz = pos.z - prev.z;
    const steps = Math.min(4, Math.max(1, Math.round(Math.hypot(dx, dy, dz) / 1.8)));
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const x = pos.x - dx * t, y = pos.y - dy * t, z = pos.z - dz * t;
      if (kind === 'MISSILE') {
        this.fire.emit({ x, y, z, vx: rnd(0.5), vy: rnd(0.5), vz: rnd(0.5), life: 0.18, size: 6, sizeEnd: 2, color: [1, 0.85, 0.5], colorEnd: FIRE_END });
        if (Math.random() < 0.85 * this.q) this.smoke.emit({ x: x + rnd(0.3), y, z: z + rnd(0.3), vx: rnd(0.6), vy: 0.6, vz: rnd(0.6), life: 3.5 + Math.random() * 2, size: 4, sizeEnd: 20, color: SMOKE_WHITE, colorEnd: [0.7, 0.66, 0.62], alpha: 0.5 * intensity, drag: 0.6 });
      } else if (kind === 'DRONE') {
        if (Math.random() < 0.5 * this.q) this.smoke.emit({ x, y, z, vx: 0, vy: 0.3, vz: 0, life: 1.4, size: 1.5, sizeEnd: 6, color: [0.75, 0.72, 0.68], colorEnd: SMOKE_GREY, alpha: 0.35, drag: 0.8 });
      } else if (kind === 'ITC') {
        this.fire.emit({ x, y, z, life: 0.12, size: 3.5, sizeEnd: 1, color: [1, 0.95, 0.7], colorEnd: [1, 0.5, 0.1] });
        if (Math.random() < 0.9 * this.q) this.smoke.emit({ x, y, z, vx: rnd(0.3), vy: 0.2, vz: rnd(0.3), life: 2.2 + Math.random(), size: 2, sizeEnd: 9, color: SMOKE_WHITE, colorEnd: [0.85, 0.83, 0.8], alpha: 0.55, drag: 0.6 });
      } else if (kind === 'BURNING') {
        this.fire.emit({ x: x + rnd(0.6), y, z: z + rnd(0.6), vx: rnd(1), vy: 1, vz: rnd(1), life: 0.35, size: 7, sizeEnd: 3, color: FIRE, colorEnd: FIRE_END });
        this.smoke.emit({ x, y, z, vx: rnd(0.8), vy: 1.2, vz: rnd(0.8), life: 3 + Math.random() * 1.5, size: 5, sizeEnd: 24, color: SMOKE_DARK, colorEnd: [0.25, 0.23, 0.22], alpha: 0.75, drag: 0.5 });
      }
    }
  }

  // عمود دخان مستمر فوق منصة أو خيمة مدمرة
  setEmitter(key, pos, strength = 1) {
    if (!pos) { this.emitters.delete(key); return; }
    this.emitters.set(key, { pos, strength, acc: 0 });
  }

  update(dt) {
    for (const e of this.emitters.values()) {
      e.acc += dt * (6 + 8 * e.strength) * this.q;
      while (e.acc >= 1) {
        e.acc -= 1;
        this.smoke.emit({ x: e.pos.x + rnd(1.5), y: e.pos.y + 1, z: e.pos.z + rnd(1.5), vx: rnd(0.5) + 1.2, vy: 3 + Math.random() * 2, vz: rnd(0.5),
          life: 5 + Math.random() * 3, size: 6 * e.strength, sizeEnd: 34 * e.strength, color: SMOKE_DARK, colorEnd: [0.32, 0.3, 0.29], alpha: 0.6, drag: 0.15 });
        if (Math.random() < 0.5 * e.strength) this.fire.emit({ x: e.pos.x + rnd(1.5), y: e.pos.y + 0.6, z: e.pos.z + rnd(1.5), vx: rnd(0.4), vy: 2 + Math.random() * 2, vz: rnd(0.4), life: 0.5 + Math.random() * 0.4, size: 5, sizeEnd: 2, color: FIRE, colorEnd: FIRE_END });
      }
    }
    this.smoke.update(dt);
    this.fire.update(dt);
    for (const s of this.lights) {
      if (s.life > 0) { s.life -= dt; s.l.intensity = Math.max(0, s.life / s.max) * s.power * 40; } else s.l.intensity = 0;
    }
    this.rings = this.rings.filter((r) => {
      r.life -= dt;
      const k = 1 - r.life / r.max;
      r.m.scale.setScalar(1 + k * r.size);
      r.m.material.opacity = 0.7 * (1 - k);
      if (r.life <= 0) { this.scene.remove(r.m); r.m.material.dispose(); return false; }
      return true;
    });
  }
}
