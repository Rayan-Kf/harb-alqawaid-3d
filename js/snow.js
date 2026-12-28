// خريطة الثلج: وادي أبيض بين جبال، ونهر متجمد يقطع النص وعليه جسر خشب، وغابات صنوبر وأكواخ، وثلج ينزل.
// العالي كله من |x| 88 وطالع، والنص واطي عشان ما يغطي على المسيّرات والطيارات.
import * as THREE from 'three';
import { E, pull } from './layout.js';
import { materials } from './textures.js';
import { Builder } from './models.js';

const rngOf = (a) => () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
// بعد النقطة عن وسط النهر. نفس الحساب في لون الأرض تحت
const river = (x, z) => Math.abs(z - Math.sin(x * 0.028) * 9 - Math.sin(x * 0.07) * 3);
export const snowHeight = ({ fbm, ridge, smooth }) => (x, z) => {
  const ax = Math.abs(pull(x)), az = Math.abs(z), rd = river(x, z);
  const drift = (fbm(x * 0.028, z * 0.028) - 0.5) * 4.2 + (fbm(x * 0.11 + 7, z * 0.11) - 0.5) * 0.9;
  const m = smooth(84, 185, ax + (fbm(x * 0.012 + 60, z * 0.012 + 8) - 0.5) * 42), gap = 0.12 + 0.88 * smooth(10, 95, rd);
  const peaks = m > 0 ? m * gap * (12 + ridge(x * 0.0085 + 31, z * 0.0085 + 12) * 150 + ridge(x * 0.036 + 3, z * 0.036) * 20) * (0.6 + fbm(x * 0.006 + 9, z * 0.006) * 0.8) : 0;
  const back = smooth(225, 330, az) * (10 + ridge(x * 0.01 + 77, z * 0.01) * 95) * (1 - smooth(60, 150, ax) * 0.6);
  const flat = Math.min(smooth(0.85, 1.25, Math.max(ax / 60, Math.abs(az - 130) / 40)), smooth(1, 1.35, Math.max(ax / 70, Math.abs(az - 190) / 27)));
  const land = drift * flat + (peaks + back) * flat * (1 - smooth(430, 580, ax)) * (1 - smooth(430, 590, az));
  const bed = smooth(7.5, 15, rd); return land * bed - 1.6 * (1 - bed);
};

export const SNOW_GROUND = `
  float slope=1.-wn.y;
  float rv=abs(vWP.z-sin(vWP.x*.028)*9.-sin(vWP.x*.07)*3.);
  float ice=(1.-smoothstep(7.7,8.9,rv+(s2.b-.5)*1.6))*step(vWP.y,-.6);
  gR=smoothstep(.24,.46,slope+(r1.r-.5)*.34+(s3.b-.5)*.10);
  float wind=s1.g*.6+s2.g*.4;
  vec3 snow=vec3(.80,.845,.90)*(.86+wind*.17+s2.r*.05)*mix(.93,1.05,s3.b);
  vec3 rk=mix(vec3(.105,.11,.125),vec3(.29,.285,.29),r1.g)*(.4+r1.r*.75+r2.r*.4);
  rk=mix(rk,snow*.95,smoothstep(.60,.80,wn.y+(r2.g-.5)*.4)*.75);
  float px=vWP.x+sin(vWP.z*.05)*2.5*smoothstep(16.,30.,abs(vWP.z)), ru=0.;
  if(abs(vWP.z)<112.){ float d=abs(abs(px)-1.25); ru=(1.-smoothstep(.22,.6,d))*(.7+s2.r*.4)*(1.-ice); float lane=1.-smoothstep(2.6,4.4,abs(px)); snow=mix(snow,vec3(.60,.60,.61)*(.75+r2.r*.4),lane*.55); snow=mix(snow,vec3(.30,.27,.245)*(.6+r2.r*.6),ru*.8); }
  float cr=smoothstep(.052,.0,abs(r2.b-.5))*.8+smoothstep(.03,.0,abs(texture2D(tRock,vWP.xz/23.).g-.5));
  vec3 ic=mix(vec3(.10,.23,.31),vec3(.30,.47,.56),s3.b*.7+r1.g*.4); ic=mix(ic,vec3(.80,.89,.95),clamp(cr,0.,1.)*.55);
  float dust=smoothstep(.46,.66,s1.b+(s2.b-.5)*.5+(rv-5.)*.05); ic=mix(ic,snow,dust);
  vec3 sand=mix(snow,ic,ice);
  gRough=mix(mix(.90,.86,gR),mix(.13,.85,dust),ice);
  diffuseColor.rgb*=mix(sand,rk,gR*(1.-ice));
  float fade=1.-smoothstep(50.,280.,length(vViewPosition));
  gH=mix((s1.g*.075+s2.g*.022-ru*.14)*fade*(1.-ice*.95),(r1.r*2.6+r2.r*.6*fade),gR*(1.-ice));`;

// صباح شتوي بارد: شمس واطية خلف غيم خفيف
export const SNOW_SKY = `
  vec3 sky(vec3 d){
    float h=max(d.y,0.), mu=max(dot(d,sunDir),0.);
    vec3 c=mix(vec3(.73,.78,.84),vec3(.47,.60,.76),1.-exp(-h*5.)); c=mix(c,vec3(.20,.34,.56),1.-exp(-h*1.7));
    c+=vec3(.95,.72,.50)*pow(mu,6.)*.26*exp(-h*1.5)+vec3(1.,.86,.66)*pow(mu,60.)*.7;
    if(d.y>.015){
      vec2 p=d.xz/(d.y+.18); float n=fb(p*.85+uTime*.004+11.), cov=smoothstep(.42,.74,n), l=fb((p+sunDir.xz*.15)*.85+uTime*.004+11.), thin=fb(p*vec2(2.2,.6)+3.);
      vec3 lit=mix(vec3(1.08,1.04,1.0),vec3(.50,.56,.65),clamp((l-.38)*2.4,0.,1.)); lit+=vec3(1.1,.85,.6)*pow(mu,10.)*.55*(1.-cov*.5);
      float f=smoothstep(.015,.22,d.y); c=mix(c,vec3(.94,.96,1.),smoothstep(.45,.85,thin)*.3*f); c=mix(c,lit,cov*.8*f);
    }
    c+=vec3(48.,41.,32.)*smoothstep(.99972,.99992,dot(d,sunDir))*uDisc;
    c=mix(c,vec3(.66,.71,.78),smoothstep(0.,-.09,d.y));
    return c; }`;

export const WINTER = {
  sun: new THREE.Vector3(-0.62, 0.40, 0.40).normalize(), color: 0xffedd8, power: 3.1, exposure: 0.80, sat: 0.72,
  fog: 0xb9c6d4, near: 120, far: 1150,
  smoke: { amb: [0.13, 0.14, 0.17], lit: [0.56, 0.50, 0.45] }, dust: [[0.80, 0.84, 0.90], [0.88, 0.91, 0.95]],
};

// صنوبرة: طبقات أغصان نازلة، وفوق كل طبقة ثلج. اللون في رؤوس المثلثات
function pine(layers, seg, seed) {
  const rnd = rngOf(seed), P = [], C = [], tri = (a, b, c, ca, cb, cc) => { for (const v of [a, b, c]) P.push(v[0], v[1], v[2]); C.push(...ca, ...cb, ...cc); };
  const G1 = [0.035, 0.075, 0.05], G2 = [0.07, 0.13, 0.08], W = [0.86, 0.90, 0.96], mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  for (let l = 0; l < layers; l++) {
    const t = l / layers, y0 = 0.16 + t * 0.72, top = y0 + 0.34 * (1 - t * 0.45), R = (1 - t) ** 0.85 * 0.30 + 0.035, off = rnd() * 6.3, ring = [];
    for (let i = 0; i < seg * 2; i++) { const a = off + (i / (seg * 2)) * 6.2832, tip = i % 2 === 0, r = R * (tip ? 1 + (rnd() - 0.5) * 0.28 : 0.62), y = y0 - (tip ? 0.035 + rnd() * 0.03 : -0.02); ring.push([Math.cos(a) * r, y, Math.sin(a) * r, tip]); }
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length], s = 0.30 + rnd() * 0.5, f = 0.52, m = (p) => [p[0] * f, top + (p[1] - top) * f + 0.012, p[2] * f], ma = m(a), mb = m(b), ap = [0, top, 0], ca = mix(G2, W, a[3] ? s * 0.5 : 0.05), cb = mix(G2, W, b[3] ? s * 0.5 : 0.05);
      tri(ap, mb, ma, W, mix(G2, W, s), mix(G2, W, s)); tri(ma, mb, b, mix(G2, W, s), mix(G2, W, s), cb); tri(ma, b, a, mix(G2, W, s), cb, ca); tri([0, y0 + 0.05, 0], a, b, G1, G1, G1);
    }
  }
  for (let i = 0; i < 6; i++) { const a = i * 1.0472, b = a + 1.0472, r = 0.026, B = [0.09, 0.06, 0.045]; const q = [[Math.cos(a) * r, 0, Math.sin(a) * r], [Math.cos(b) * r, 0, Math.sin(b) * r], [Math.cos(b) * r, 0.3, Math.sin(b) * r], [Math.cos(a) * r, 0.3, Math.sin(a) * r]]; tri(q[0], q[2], q[1], B, B, B); tri(q[0], q[3], q[2], B, B, B); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); return g;
}

// ندف الثلج: صندوق يلحق الكاميرا، وكل الحركة في كرت الشاشة
function flakes(count) {
  const g = new THREE.BufferGeometry(), a = new Float32Array(count * 3), s = new Float32Array(count); for (let i = 0; i < count; i++) { a.set([Math.random(), Math.random(), Math.random()], i * 3); s[i] = Math.random(); }
  g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('s', new THREE.BufferAttribute(s, 1));
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime: { value: 0 }, uH: { value: 900 } },
    vertexShader: `attribute float s; uniform float uTime, uH; varying float vA; void main(){ vec3 B=vec3(76.,46.,76.);
      vec3 p=position*B; p.y-=uTime*(2.6+s*2.4); p.x+=uTime*1.5+sin(uTime*(.7+s)+s*40.)*.9; p.z+=cos(uTime*(.6+s)+s*70.)*.9;
      p=mod(p-cameraPosition,B)-B*.5+cameraPosition; vec4 v=viewMatrix*vec4(p,1.); float z=-v.z; vA=smoothstep(.6,3.,z)*(1.-smoothstep(24.,38.,z)); gl_PointSize=clamp((.055+s*.075)*uH/max(z,.1),1.2,16.); gl_Position=projectionMatrix*v; if(cameraPosition.y>125.||projectionMatrix[3][3]>.5) gl_Position=vec4(2.,2.,2.,1.); }`,
    fragmentShader: `varying float vA; void main(){ float r=length(gl_PointCoord-.5); gl_FragColor=vec4(vec3(.93,.96,1.),(1.-smoothstep(.12,.5,r))*.85*vA); if(gl_FragColor.a<.01) discard;
      #include <colorspace_fragment>
    }` });
  const p = new THREE.Points(g, mat); p.frustumCulled = false; p.renderOrder = 5; return p;
}

export function buildSnow({ quality, height, rocks, ground }) {
  const low = quality === 'low', M = materials(), root = new THREE.Group(), rnd = rngOf(909), color = new THREE.Color(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), eu = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3();
  const many = (geo, mat, list, shadow = true) => { const im = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((o, i) => { im.setMatrixAt(i, m4.compose(p.set(o.x, o.y, o.z), q.setFromEuler(eu.set(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ')), sc.set(...o.s))); if (o.v) im.setColorAt(i, color.setRGB(...o.v)); }); im.castShadow = shadow && !low; im.receiveShadow = true; im.computeBoundingSphere(); root.add(im); return im; };
  const slope = (x, z) => Math.hypot(height(x + 2, z) - height(x - 2, z), height(x, z + 2) - height(x, z - 2)) / 4;
  // نجمّع الشجر حسب الربع عشان اللي ورا الكاميرا ما ينرسم
  const wood = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, side: THREE.DoubleSide }), near = [pine(8, 9, 5), pine(7, 8, 6)], far = pine(4, 5, 7), bags = {};
  const grow = (k, o) => { const key = `${k}|${o.x > 0 ? 1 : 0}${o.z > 0 ? 1 : 0}`; (bags[key] ||= []).push(o); };
  const plant = (count, lo, hi, zr, k, size) => { let n = 0, g = 0; while (n < count && g++ < count * 14) { const s = rnd() < 0.5 ? -1 : 1, x = s * (lo + rnd() ** 1.3 * (hi - lo)), z = (rnd() - 0.5) * 2 * zr, ax = Math.abs(pull(x)), az = Math.abs(z); if (river(x, z) < 15 || (ax < 82 && az > 84 && az < 226) || Math.sin(x * 0.045 + 3) + Math.sin(z * 0.038 + x * 0.02) + rnd() * 1.6 < 0.35 || slope(x, z) > 0.95) continue; const h = size * (0.65 + rnd() * 0.75), v = 0.85 + rnd() * 0.3; grow(typeof k === 'number' ? k : Math.floor(rnd() * 2), { x, z, y: height(x, z) - 0.25, ry: rnd() * 6.3, s: [h * (0.95 + rnd() * 0.3), h, h * (0.95 + rnd() * 0.3)], v: [v, v, v] }); n++; } };
  plant(low ? 90 : 230, 70, 112, 215, null, 10.5); plant(low ? 380 : quality === 'high' ? 1300 : 950, 100, 300, 330, 2, 12.5);
  // خلف القواعد
  for (let i = 0, g = 0; i < (low ? 90 : 300) && g < 4000; g++) { const x = (rnd() - 0.5) * 420, z = (rnd() < 0.5 ? -1 : 1) * (238 + rnd() * 120); if (Math.abs(x) < 78 + E && Math.abs(z) < 252) continue; if (slope(x, z) > 0.95) continue; const h = 9 + rnd() * 7; grow(2, { x, z, y: height(x, z) - 0.25, ry: rnd() * 6.3, s: [h, h, h], v: [1, 1, 1] }); i++; }
  for (const k in bags) { const t = Number(k[0]); many(t < 2 ? near[t] : far, wood, bags[k], t < 2 || quality === 'high'); }

  // صخور، والثلج يتجمع فوقها لحاله من لون الأرض
  rocks.forEach((geo, v) => { const list = []; let g = 0; while (list.length < (low ? 34 : 90) && g++ < 900) { const x = (rnd() - 0.5) * 320, z = (rnd() - 0.5) * 540, ax = Math.abs(pull(x)), az = Math.abs(z); if ((ax < 76 && az > 86 && az < 226) || ax < 8 || (ax < 60 && river(x, z) < 6)) continue; const s = (0.4 + rnd() ** 4 * (ax > 80 ? 7 : 2.4)); list.push({ x, z, y: height(x, z) - s * 0.2, rx: rnd() * 0.7, ry: rnd() * 6.3, rz: rnd() * 0.7, s: [s * (0.8 + rnd() * 0.6), s * (0.6 + rnd() * 0.5), s] }); } many(geo, ground, list); });

  const white = new THREE.MeshStandardMaterial({ color: 0xdde6f0, roughness: 0.9 }), log = new THREE.MeshStandardMaterial({ map: M.crate.map, normalMap: M.crate.normalMap, color: 0x9a7a5c, roughness: 0.95 }), lit = new THREE.MeshStandardMaterial({ color: 0x3a2410, emissive: 0xffb050, emissiveIntensity: 2.0 });
  // الجسر
  const b = new Builder(); for (let i = 0; i < 26; i++) b.box(6.2, 0.18, 0.92, log, 0, 0.34, -12.5 + i, { ry: (rnd() - 0.5) * 0.03, r: 0 });
  for (const s of [-1, 1]) { b.box(0.35, 0.45, 26.4, log, s * 2.7, 0.05, 0, { r: 0 }); b.box(0.16, 0.16, 26.4, log, s * 3.0, 1.5, 0, { r: 0 }); b.box(0.2, 0.07, 26.4, white, s * 3.0, 1.6, 0, { r: 0 }); for (let i = 0; i < 7; i++) { b.box(0.22, 1.5, 0.22, log, s * 3.0, 0.95, -12.6 + i * 4.2, { r: 0 }); b.cyl(0.2, 0.24, 3, log, s * 2.3, -1.2, -12.6 + i * 4.2, { seg: 8 }); } }
  const bridge = b.build(); bridge.position.z = 0; root.add(bridge);

  // أكواخ خشب ساكنة ونورها شغال
  const fires = [], hut = new Builder(); {
    for (let k = 0; k < 9; k++) { const y = 0.3 + k * 0.36; for (const s of [-1, 1]) { hut.cyl(0.2, 0.2, 7.4, log, 0, y, s * 2.5, { axis: 'x', seg: 7 }); hut.cyl(0.2, 0.2, 5.8, log, s * 3.3, y + 0.18, 0, { axis: 'z', seg: 7 }); } }
    const gable = new THREE.Shape(); gable.moveTo(-2.7, 0); gable.lineTo(2.7, 0); gable.lineTo(0, 2.3); gable.closePath(); for (const s of [-1, 1]) { hut.add(new THREE.ExtrudeGeometry(gable, { depth: 0.2, bevelEnabled: false }).rotateY(Math.PI / 2), log, { x: s * 3.2 - 0.1, y: 3.3 }); hut.box(8.6, 0.16, 3.9, log, 0, 4.35, s * 1.6, { rx: s * 0.705, r: 0 }); hut.box(8.8, 0.42, 4.0, white, 0, 4.63, s * 1.63, { rx: s * 0.705, r: 0.18 }); hut.box(1.0, 0.9, 0.1, lit, s * 1.9, 1.9, -2.72, { r: 0 }); hut.box(0.1, 0.9, 1.0, lit, s * 3.52, 1.9, 0.4, { r: 0 }); hut.box(1.25, 0.12, 0.2, log, s * 1.9, 2.42, -2.74, { r: 0 }); hut.box(1.25, 0.14, 0.26, white, s * 1.9, 1.4, -2.76, { r: 0 }); }
    hut.box(1.1, 2.1, 0.12, M.dark, 0, 1.2, -2.72, { r: 0 }); hut.box(0.95, 2.6, 0.95, M.concrete, 2.0, 5.4, 1.0); hut.box(1.1, 0.2, 1.1, white, 2.0, 6.75, 1.0); for (let i = 0; i < 12; i++) hut.cyl(0.17, 0.17, 1.3, log, -4.4, 0.25 + Math.floor(i / 4) * 0.32, -1.2 + (i % 4) * 0.36, { axis: 'x', seg: 6 });
  }
  const huts = [[-64, 52, 1.2], [-70, 36, 0.5], [66, -50, -1.9], [71, 40, -1.4], [-68, -44, 1.9], [64, 62, 2.5]]; for (const [mat, geo] of hut.geometries()) many(geo, mat, huts.map(([x, z, ry]) => ({ x, z, y: height(x, z) - 0.25, ry, s: [1, 1, 1] })));
  // أكوام ثلج مكنوسة حول سور القواعد
  const heap = rocks[0], heaps = []; for (const s of [-1, 1]) for (let i = 0; i < (low ? 40 : 90); i++) { const side = rnd(), z0 = s * 130; let x, z; if (side < 0.5) { x = (rnd() < 0.5 ? -1 : 1) * (E + 54.5 + rnd() * 1.6); z = z0 + (rnd() - 0.5) * 72; } else { x = (rnd() < 0.5 ? -1 : 1) * (13 + rnd() * (42 + E)); z = s * (90.5 - rnd() * 1.4); } const k = 0.9 + rnd() * 1.5; heaps.push({ x, z, y: -0.15, ry: rnd() * 6.3, s: [k * 1.5, k * 0.6, k * 1.3] }); } many(heap, white, heaps, false);

  const snow = flakes(low ? 1100 : 3200); root.add(snow);
  return { root, fires, update(dt, t) { snow.material.uniforms.uTime.value = t; snow.material.uniforms.uH.value = innerHeight * 1.1; } };
}
