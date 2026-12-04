// العالم: سماء الغروب، الصحراء، الجبال، الصخور، والغبار.
import * as THREE from 'three';
import { BASE_Z } from './layout.js';

export const SUN_DIR = new THREE.Vector3(-0.62, 0.22, -0.75).normalize();

function hash(x, z) {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function noise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z);
  const xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, z) {
  let f = 0, amp = 0.5, fr = 1;
  for (let i = 0; i < 4; i++) { f += amp * noise(x * fr, z * fr); fr *= 2.03; amp *= 0.5; }
  return f;
}
const smooth = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };

export function terrainHeight(x, z) {
  const ax = Math.abs(x);
  const dunes = (fbm(x * 0.03, z * 0.03) - 0.5) * 3.2 + Math.sin(x * 0.05 + z * 0.02) * 0.5;
  const mountain = smooth(85, 150, ax) * (38 + fbm(x * 0.02 + 7, z * 0.02) * 55) + smooth(140, 210, ax) * 40;
  const farRidge = smooth(190, 260, Math.abs(z)) * (20 + fbm(x * 0.03, z * 0.01) * 30);
  let flat = 1;
  for (const bz of [BASE_Z.player, BASE_Z.enemy]) {
    const d = Math.max(Math.abs(x) / 60, Math.abs(z - bz) / 40);
    flat = Math.min(flat, smooth(0.85, 1.25, d));
  }
  return (dunes * flat) + mountain + farRidge * (1 - smooth(60, 120, ax)) * 0.6;
}

export function buildWorld(scene, quality) {
  // ----- السماء -----
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { sunDir: { value: SUN_DIR.clone() } },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      varying vec3 vDir; uniform vec3 sunDir;
      void main(){
        float h = vDir.y;
        vec3 top = vec3(0.09,0.11,0.24);
        vec3 mid = vec3(0.55,0.32,0.38);
        vec3 hor = vec3(1.0,0.58,0.30);
        vec3 col = mix(hor, mid, smoothstep(0.0,0.22,h));
        col = mix(col, top, smoothstep(0.18,0.75,h));
        col = mix(col, vec3(0.42,0.26,0.2), smoothstep(0.0,-0.15,h));
        float s = max(dot(vDir, sunDir), 0.0);
        col += vec3(1.0,0.55,0.25) * pow(s, 8.0) * 0.55;
        col += vec3(1.0,0.85,0.6) * pow(s, 400.0) * 3.0;
        float stars = step(0.9985, fract(sin(dot(floor(vDir.xz*420.0+vDir.y*300.0), vec2(12.9898,78.233)))*43758.5453));
        col += stars * smoothstep(0.35,0.8,h) * 0.6;
        gl_FragColor = vec4(col,1.0);
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1400, 32, 16), skyMat);
  sky.renderOrder = -10;
  scene.add(sky);
  scene.fog = new THREE.Fog(0xc98a62, 260, 1150);

  // ----- الإضاءة -----
  const hemi = new THREE.HemisphereLight(0xffd6b0, 0x6a4a36, 1.0);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffb27a, 2.6);
  sun.position.copy(SUN_DIR).multiplyScalar(400);
  sun.target.position.set(0, 0, 0);
  scene.add(sun, sun.target);
  if (quality !== 'low') {
    sun.castShadow = true;
    const size = quality === 'high' ? 4096 : 2048;
    sun.shadow.mapSize.set(size, size);
    const c = sun.shadow.camera;
    c.left = -190; c.right = 190; c.top = 200; c.bottom = -200; c.near = 50; c.far = 900;
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.6;
  }
  const fill = new THREE.DirectionalLight(0x6f86c9, 0.35);
  fill.position.set(200, 120, 200);
  scene.add(fill);

  // ----- الأرض -----
  const W = 620, D = 720;
  const seg = quality === 'low' ? [120, 140] : [200, 230];
  const geo = new THREE.PlaneGeometry(W, D, seg[0], seg[1]);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const sandA = new THREE.Color(0xd2a06c), sandB = new THREE.Color(0xe6c08f), sandC = new THREE.Color(0xb98352);
  const rock = new THREE.Color(0x7a4b33), rockDark = new THREE.Color(0x4e3122), road = new THREE.Color(0x8c6440);
  const tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const h = terrainHeight(x, z);
    pos.setY(i, h);
    const n = fbm(x * 0.08, z * 0.08);
    tmp.copy(sandA).lerp(sandB, n);
    tmp.lerp(sandC, smooth(0.62, 0.9, fbm(x * 0.02 + 3, z * 0.02)) * 0.6);
    const m = smooth(4, 30, h);
    tmp.lerp(rock, m);
    tmp.lerp(rockDark, smooth(30, 80, h) * (0.5 + n * 0.5));
    const r = 1 - smooth(2.2, 4.5, Math.abs(x + Math.sin(z * 0.04) * 3));
    if (Math.abs(z) < 118) tmp.lerp(road, r * 0.55);
    colors[i * 3] = tmp.r; colors[i * 3 + 1] = tmp.g; colors[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const ground = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, metalness: 0, flatShading: true }));
  ground.receiveShadow = true;
  ground.name = 'ground';
  scene.add(ground);

  // ----- الصخور -----
  const rockGeo = new THREE.DodecahedronGeometry(1, 0);
  const rockMat = new THREE.MeshStandardMaterial({ color: 0xa8784f, roughness: 1, flatShading: true });
  const count = quality === 'low' ? 90 : 170;
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, count);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), p = new THREE.Vector3();
  let k = 0, guard = 0;
  while (k < count && guard++ < 5000) {
    const x = (hash(guard, 1) - 0.5) * 300, z = (hash(guard, 2) - 0.5) * 520;
    if (Math.abs(x) < 70 && (Math.abs(z - 130) < 45 || Math.abs(z + 130) < 45)) continue;
    if (Math.abs(x) < 6 && Math.abs(z) < 120) continue;
    const s = 0.4 + hash(guard, 3) ** 4 * 3.2;
    p.set(x, terrainHeight(x, z) - s * 0.25, z);
    q.setFromEuler(new THREE.Euler(hash(guard, 4) * 3, hash(guard, 5) * 3, 0));
    sc.set(s, s * (0.5 + hash(guard, 6) * 0.6), s * (0.8 + hash(guard, 7) * 0.5));
    m4.compose(p, q, sc);
    rocks.setMatrixAt(k++, m4);
  }
  rocks.count = k;
  rocks.castShadow = quality === 'high';
  rocks.receiveShadow = true;
  scene.add(rocks);

  // ----- غبار في الجو -----
  const dustN = quality === 'low' ? 250 : 600;
  const dGeo = new THREE.BufferGeometry();
  const dPos = new Float32Array(dustN * 3);
  for (let i = 0; i < dustN; i++) {
    dPos[i * 3] = (Math.random() - 0.5) * 300;
    dPos[i * 3 + 1] = Math.random() * 30 + 1;
    dPos[i * 3 + 2] = (Math.random() - 0.5) * 420;
  }
  dGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3));
  const dust = new THREE.Points(dGeo, new THREE.PointsMaterial({ color: 0xffd2a0, size: 0.55, transparent: true, opacity: 0.35, depthWrite: false }));
  scene.add(dust);

  return {
    sun, sky, ground,
    update(dt, t) {
      const a = dGeo.attributes.position;
      for (let i = 0; i < dustN; i++) {
        let x = a.array[i * 3] + dt * (2.5 + Math.sin(i) * 0.8);
        if (x > 150) x = -150;
        a.array[i * 3] = x;
        a.array[i * 3 + 1] += Math.sin(t * 0.7 + i) * dt * 0.3;
      }
      a.needsUpdate = true;
    },
  };
}

// أرضية القاعدة: خرسانة، أكياس رمل، أعلام، وأرقام الخانات
export function buildBaseGround(scene, side, color, slotPositions, tentPositions) {
  const g = new THREE.Group();
  const z0 = BASE_Z[side];
  const conc = new THREE.MeshStandardMaterial({ color: 0x9a8a76, roughness: 0.9 });
  const pad = new THREE.Mesh(new THREE.BoxGeometry(96, 0.5, 64), conc);
  pad.position.set(0, 0.2, z0);
  pad.receiveShadow = true;
  g.add(pad);
  const padMat = new THREE.MeshStandardMaterial({ color: 0x7d7062, roughness: 0.85 });
  for (const sp of slotPositions) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(12, 0.3, 12), padMat);
    s.position.set(sp.x, 0.55, sp.z);
    s.receiveShadow = true;
    g.add(s);
    const ring = new THREE.Mesh(new THREE.RingGeometry(5.6, 6.0, 4, 1), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.35 }));
    ring.rotation.x = -Math.PI / 2; ring.rotation.z = Math.PI / 4;
    ring.position.set(sp.x, 0.72, sp.z);
    g.add(ring);
  }
  const bagMat = new THREE.MeshStandardMaterial({ color: 0xb89a6e, roughness: 1, flatShading: true });
  const bag = new THREE.BoxGeometry(3.2, 1.6, 1.4);
  const wall = (x1, z1, x2, z2) => {
    const len = Math.hypot(x2 - x1, z2 - z1), n = Math.floor(len / 3.4);
    const ang = Math.atan2(z2 - z1, x2 - x1);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      const b = new THREE.Mesh(bag, bagMat);
      b.position.set(x1 + (x2 - x1) * t, 0.9, z1 + (z2 - z1) * t);
      b.rotation.y = -ang;
      b.castShadow = true; b.receiveShadow = true;
      g.add(b);
    }
  };
  wall(-50, z0 - 34, 50, z0 - 34); wall(-50, z0 + 34, 50, z0 + 34);
  wall(-50, z0 - 34, -50, z0 + 34); wall(50, z0 - 34, 50, z0 + 34);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x555555, metalness: 0.6, roughness: 0.4 });
  const flagMat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.25, side: THREE.DoubleSide });
  const flags = [];
  for (const x of [-48, 48]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 12), poleMat);
    pole.position.set(x, 6, z0 + (side === 'player' ? 32 : -32));
    g.add(pole);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(4, 2.4, 8, 1), flagMat);
    flag.position.set(x + 2, 11, pole.position.z);
    g.add(flag);
    flags.push(flag);
  }
  // أضواء محيط القاعدة
  const lampMat = new THREE.MeshStandardMaterial({ color: 0x222222, emissive: 0xffc070, emissiveIntensity: 2 });
  for (const [x, z] of [[-50, -34], [50, -34], [-50, 34], [50, 34]]) {
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 6), lampMat);
    l.position.set(x, 3.2, z0 + z);
    g.add(l);
  }
  scene.add(g);
  return {
    group: g,
    update(t) {
      for (const f of flags) {
        const p = f.geometry.attributes.position;
        for (let i = 0; i < p.count; i++) {
          const x = p.getX(i) + 2;
          p.setZ(i, Math.sin(t * 4 + x * 1.3) * 0.25 * x * 0.4);
        }
        p.needsUpdate = true;
      }
    },
  };
}
