// دم واقعي في المكان نفسه: يطرطش على القماش والأرض والأغراض ويتحرك معها، ومو على الشاشة.
// نرسم «سماكة» السائل على صورة لكل سطح، والشيدر يحولها: الرقيق أحمر، والسميك غامق وله لمعة.
import * as THREE from 'three';
const rnd = (n) => (Math.random() - 0.5) * 2 * n;
export const DRY = 1.1, WET = 0.34; // حد السماكة اللي ينشاف: من ولا شي إلى كامل

// قطرة بيضاوية: r نص عرضها، long طولها بالنسبة للعرض، a اتجاهها، top سماكتها
function stamp(g, x, y, r, top, long = 1, a = 0) {
  g.save(); g.translate(x, y); g.rotate(a); g.scale(long, 1);
  const R = r * 1.55, f = g.createRadialGradient(0, 0, 0, 0, 0, R);
  for (let k = 0; k <= 8; k++) { const t = k / 8, v = Math.round(255 * top * (1 - t * t) ** 1.35); f.addColorStop(t, `rgb(${v},${v},${v})`); }
  g.fillStyle = f; g.beginPath(); g.arc(0, 0, R, 0, 7); g.fill(); g.restore();
}


// دفقة من (x, y) باتجاه a: خطوط متفرقة، قليل كبير وكثير صغير، والبعيد أطول. كل القياسات بالمتر، وS بكسل لكل متر
function spray(g, S, x, y, a, spread, n, reach, big = 1) {
  const jets = Array.from({ length: 5 }, () => [a + rnd(spread), 0.55 + Math.random() * 0.45]);
  for (let i = 0; i < 5 * big; i++) { const b = a + rnd(spread * 1.3), d = Math.random() * 0.16 * reach; stamp(g, (x + Math.cos(b) * d) * S, (y + Math.sin(b) * d) * S, (0.03 + Math.random() ** 2 * 0.085) * S * big, 0.72 + Math.random() * 0.25, 1 + Math.random() * 0.9, b); }
  for (let i = 0; i < n; i++) {
    const [j, l] = jets[i % 5], b = j + rnd(0.04 + Math.random() * spread * 0.4), f = Math.random() ** 0.8, d = f * reach * l, long = 1.05 + f * Math.random() * 2.6;
    const r = Math.max(1.1, (0.005 + 0.05 * Math.random() ** 5 * (1.2 - f) + 0.011 * Math.random() ** 2) * S * (0.6 + big * 0.4)), px = (x + Math.cos(b) * d) * S, py = (y + Math.sin(b) * d) * S;
    stamp(g, px, py, r, Math.min(0.95, 0.6 + r / S * 9), long, b);
    if (long > 1.9 && r > 2.5) stamp(g, px + Math.cos(b) * r * long * 1.9, py + Math.sin(b) * r * long * 1.9, r * 0.4, 0.62, 1.7, b);
  }
}

// صورة سماكة لسطح w×h متر. sprays: [x, y, الاتجاه, الانتشار, العدد, المدى, الحجم]
export function splatMap(w, h, sprays, S = 150) {
  const c = document.createElement('canvas'); c.width = Math.round(w * S); c.height = Math.round(h * S);
  const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = 'lighter';
  for (const p of sprays) spray(g, S, ...p);
  return new THREE.CanvasTexture(c);
}

// بركة على الأرض: سميك في الوسط يخف للأطراف، فكل ما نزل الحد توسعت
export function poolMap() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 512, 512); g.globalCompositeOperation = 'lighten';
  stamp(g, 256, 256, 128, 1);
  for (let i = 0; i < 13; i++) { const a = i * 0.966, d = 50 + Math.random() * 75; stamp(g, 256 + Math.cos(a) * d, 256 + Math.sin(a) * d, 50 + Math.random() * 45, 0.9 - d / 330, 1.25, a); }
  return new THREE.CanvasTexture(c);
}

// cut: { value } مشترك بين كل الأسطح اللي تنرش مع بعض
export function bloodMaterial(map, cut, rough = 0.42) {
  const m = new THREE.MeshStandardMaterial({ alphaMap: map, bumpMap: map, bumpScale: 1.6, roughness: rough, envMapIntensity: 0.09, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uCut = cut;
    s.fragmentShader = 'uniform float uCut;\n' + s.fragmentShader.replace('#include <alphamap_fragment>', `
      vec2 bw = vAlphaMapUv * 41.0; float bh = texture2D(alphaMap, vAlphaMapUv + 0.0022 * vec2(sin(bw.y * 1.7 + sin(bw.x * 2.3)), sin(bw.x * 1.9 + sin(bw.y * 2.1)))).g;
      float bw2 = max(fwidth(bh), 0.004) * 1.3, ba = smoothstep(uCut - bw2, uCut + bw2, bh); if (ba < 0.02) discard;
      float bt = clamp((bh - uCut) / 0.6, 0.0, 1.0);
      diffuseColor.rgb = mix(vec3(0.20, 0.006, 0.004), vec3(0.055, 0.0015, 0.001), 1.0 - exp(-bt * 6.0)); diffuseColor.a = ba * mix(0.88, 0.985, bt);`);
  };
  return m;
}

// قطرات تطير في الهوا وتلصق على الأرض مكان ما تطيح
export class Drops {
  constructor(parent, count, floor) {
    this.floor = floor; this.list = []; this.geo = new THREE.IcosahedronGeometry(1, 1); this.mat = new THREE.MeshStandardMaterial({ color: 0x4a0403, roughness: 0.3, envMapIntensity: 0.25 });
    this.mesh = new THREE.InstancedMesh(this.geo, this.mat, count); this.mesh.frustumCulled = false; this.mesh.count = 0; parent.add(this.mesh); this.max = count; this.o = new THREE.Object3D();
  }
  burst(at, aim, n, speed) {
    for (let i = 0; i < n && this.list.length < this.max; i++) {
      const v = new THREE.Vector3(rnd(1), rnd(0.8) + 0.25, rnd(1)).normalize().addScaledVector(aim, 0.7).multiplyScalar(speed * (0.35 + Math.random()));
      this.list.push({ p: at.clone().add(new THREE.Vector3(rnd(0.12), rnd(0.12), rnd(0.12))), v, r: 0.003 + Math.random() ** 4 * 0.014, down: false });
    }
  }
  step(dt) {
    this.list.forEach((d, i) => {
      const o = this.o;
      if (!d.down) {
        d.v.y -= 9.8 * dt; d.v.multiplyScalar(1 - dt * 0.5); d.p.addScaledVector(d.v, dt); o.position.copy(d.p);
        if (d.p.y <= this.floor) { d.down = true; d.p.y = this.floor; o.position.copy(d.p); o.rotation.set(0, Math.atan2(-d.v.z, d.v.x), 0); const k = Math.min(2.4, 1 + Math.hypot(d.v.x, d.v.z) * 0.3); o.scale.set(d.r * 2 * k, d.r * 0.18, d.r * 2); }
        else { const s = d.v.length(); o.lookAt(d.p.x + d.v.x, d.p.y + d.v.y, d.p.z + d.v.z); o.scale.set(d.r, d.r, d.r * Math.min(3.2, 1 + s * 0.3)); }
        o.updateMatrix(); this.mesh.setMatrixAt(i, o.matrix);
      }
    });
    this.mesh.count = this.list.length; this.mesh.instanceMatrix.needsUpdate = true;
  }
  dispose() { this.geo.dispose(); this.mat.dispose(); this.mesh.dispose(); }
}
