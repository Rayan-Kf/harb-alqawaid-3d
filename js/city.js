// المدينة المدمّرة ليلاً: عمارات مهدمة من الجهتين، شوارع وسيارات محروقة، كشافات وحرايق بعيدة.
// النص بين القاعدتين فاضي أو واطي، عشان ما يغطي على المسيّرات والطيارات.
import * as THREE from 'three';
import { materials } from './textures.js';
import { Builder } from './models.js';

const rngOf = (a) => () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const BAY = 4.4, FLOOR = 3.5;

// المسافة عن أقرب شارع: سالب يعني داخله. نفس الحساب في لون الأرض تحت
function road(x, z) {
  const ax = Math.abs(x), az = Math.abs(z), cz = Math.abs((((z + 24) % 48) + 48) % 48 - 24), camp = ax < 67 && az > 92 && az < 232;
  return Math.min(Math.max(ax - 8, az - 94), Math.abs(ax - 74) - 6, Math.abs(ax - 126) - 5, Math.abs(ax - 178) - 5, camp ? 9 : cz - 5);
}
export const cityHeight = (fbm) => (x, z) => {
  const ax = Math.abs(x), az = Math.abs(z); if ((ax < 78 && az > 88 && az < 236) || ax > 330 || az > 330) return 0;
  const k = Math.min(1, Math.max(0, (road(x, z) - 3) / 4)); return k * Math.max(0, fbm(x * 0.09, z * 0.09) - 0.42) * 5;
};

export const CITY_GROUND = `
  float ax=abs(vWP.x), az=abs(vWP.z), cz=abs(mod(vWP.z+24.,48.)-24.);
  bool camp=ax<67.&&az>92.&&az<232.;
  float dB=max(ax-8.,az-94.), dA=min(min(abs(ax-74.)-6.,abs(ax-126.)-5.),abs(ax-178.)-5.), dC=camp?9.:cz-5.;
  float d=min(min(dB,dA),dC)+(s2.b-.5)*.25, isRoad=1.-smoothstep(-.12,.12,d), walk=(1.-smoothstep(2.7,2.9,d))*(1.-isRoad)*(camp?0.:1.);
  float pit=texture2D(tRock,vWP.xz/2.3).b, grit=.62+pit*.42+s2.r*.22, crack=smoothstep(.70,.76,r2.b)*smoothstep(.35,.6,s3.b);
  vec3 asphalt=vec3(.062,.060,.060)*grit*mix(.7,1.25,s3.b)*(1.-crack*.55);
  float wear=smoothstep(.42,.62,pit*.5+s2.b*.6);
  float line=0.; if(dB<0.) line=(1.-smoothstep(.10,.16,abs(ax)))*step(.42,fract(vWP.z/7.))+(1.-smoothstep(.10,.16,abs(ax-7.1)));
  else if(abs(ax-74.)<6.) line=(1.-smoothstep(.10,.16,abs(ax-74.)))*step(.42,fract(vWP.z/7.));
  asphalt=mix(asphalt,vec3(.46,.44,.38),clamp(line,0.,1.)*wear*.8);
  vec2 tl=abs(fract(vWP.xz/1.5)-.5); vec3 tiles=vec3(.165,.158,.148)*grit*(1.-smoothstep(.465,.485,max(tl.x,tl.y))*.5);
  vec3 lot=mix(vec3(.105,.082,.060),vec3(.175,.158,.14),smoothstep(.35,.7,s3.b+r2.r*.25-.1))*(.35+pit*.5+r2.r*.9);
  vec3 sand=mix(lot,tiles,walk); sand=mix(sand,asphalt,isRoad);
  float wet=isRoad*smoothstep(.60,.68,s3.b+(s2.b-.5)*.12); sand*=1.-wet*.55;
  gRough=mix(mix(.95,.72,isRoad),.10,wet); gR=0.;
  diffuseColor.rgb*=sand;
  float fade=1.-smoothstep(50.,240.,length(vViewPosition));
  gH=((1.-isRoad)*(r2.r*.35+pit*.05)+isRoad*(1.-wet)*(pit*.012-crack*.05)+walk*.12)*fade;`;

// ليل: أزرق غامق فوق، ووهج حرايق عند الأفق، ونجوم وغيوم يضويها القمر
export const NIGHT_SKY = `
  vec3 sky(vec3 d){
    float h=max(d.y,0.0); vec3 moonDir=normalize(vec3(-.30,.30,-.90)); float mu=max(dot(d,moonDir),0.);
    float side=.55+.45*smoothstep(.2,-1.,d.z)+.3*sin(atan(d.x,d.z)*3.+1.);
    vec3 c=mix(vec3(.085,.085,.115),vec3(.030,.046,.088),1.-exp(-h*7.)); c=mix(c,vec3(.010,.017,.040),1.-exp(-h*2.6));
    c+=vec3(.30,.125,.045)*exp(-h*9.)*side;
    vec2 g=vec2(atan(d.x,d.z)*70.,asin(clamp(d.y,-1.,1.))*70.); vec2 id=floor(g), f=fract(g)-.5; float s=h21(id);
    c+=vec3(.75,.85,1.1)*step(.93,s)*smoothstep(.16,.0,length(f-(vec2(h21(id+3.),h21(id+7.))-.5)*.6))*(s-.92)*14.*smoothstep(.05,.3,h)*uDisc;
    c+=vec3(.16,.21,.32)*pow(mu,24.)*.7+vec3(.5,.6,.8)*pow(mu,420.)*.8;
    float r=length(cross(d,moonDir)); if(mu>.5){ float m=1.-smoothstep(.0225,.0240,r); vec2 q=d.xy*90.; c=mix(c,vec3(2.1,2.25,2.5)*(.72+.4*fb(q*.6)),m*uDisc); }
    if(d.y>.015){
      vec2 p=d.xz/(d.y+.16); float n=fb(p*1.05+uTime*.005+3.), cov=smoothstep(.50,.80,n), l=fb((p+moonDir.xz*.16)*1.05+uTime*.005+3.);
      vec3 lit=mix(vec3(.17,.205,.29),vec3(.022,.026,.040),clamp((l-.38)*2.6,0.,1.))+vec3(.30,.38,.52)*pow(mu,14.)*(1.-cov*.5)+vec3(.20,.085,.03)*exp(-h*5.)*side;
      c=mix(c,lit,cov*.9*smoothstep(.015,.2,d.y));
    }
    c=mix(c,vec3(.03,.026,.026),smoothstep(0.,-.09,d.y));
    return c*mix(3.4,1.,uDisc); }`;

export const NIGHT = {
  sun: new THREE.Vector3(-0.56, 0.62, -0.30).normalize(), color: 0xb9c9f2, power: 1.9, exposure: 1.2, sat: 0.95,
  fog: 0x1d2130, near: 90, far: 900, night: true,
  smoke: { amb: [0.13, 0.15, 0.21], lit: [0.42, 0.47, 0.62] }, dust: [[0.42, 0.39, 0.36], [0.5, 0.47, 0.44]],
};

function facadeTexture() {
  const c = document.createElement('canvas'), e = document.createElement('canvas'); c.width = e.width = 256; c.height = e.height = 512; const g = c.getContext('2d'), k = e.getContext('2d'), rnd = rngOf(77);
  g.fillStyle = '#6d6a66'; g.fillRect(0, 0, 256, 512); k.fillStyle = '#000'; k.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 2600; i++) { const v = rnd() < 0.5 ? 0 : 255; g.fillStyle = `rgba(${v},${v},${v},${rnd() * 0.08})`; g.fillRect(rnd() * 256, rnd() * 512, 2 + rnd() * 14, 2 + rnd() * 20); }
  for (let y = 0; y < 16; y++) for (let x = 0; x < 8; x++) {
    const px = x * 32 + 8, py = y * 32 + 8, r = rnd();
    g.fillStyle = r < 0.12 ? '#2a2725' : '#0b0c10'; g.fillRect(px, py, 16, 17); g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(px - 1, py + 17, 18, 2);
    if (r > 0.972) { k.fillStyle = r > 0.99 ? '#ffcf86' : '#c97a34'; k.fillRect(px, py, 16, 17); }
    if (rnd() < 0.1) { const s = g.createRadialGradient(px + 8, py, 1, px + 8, py, 34); s.addColorStop(0, 'rgba(8,7,6,.85)'); s.addColorStop(1, 'rgba(8,7,6,0)'); g.fillStyle = s; g.fillRect(px - 30, py - 34, 76, 50); }
  }
  const T = (x) => { const t = new THREE.CanvasTexture(x); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; };
  return [T(c), T(e)];
}
const glowTexture = () => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,.42)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); };

export function buildCity({ quality, height, rubble }) {
  const low = quality === 'low', M = materials(), root = new THREE.Group(), rnd = rngOf(2024), glow = glowTexture();
  const wallMat = new THREE.MeshStandardMaterial({ map: M.concrete.map, normalMap: M.concrete.normalMap, roughness: 0.95, side: THREE.DoubleSide }), litMat = new THREE.MeshBasicMaterial({ color: 0xc98a48, side: THREE.DoubleSide });
  const one = (fn) => { const b = new Builder(); fn(b); return b.geometries()[0][1]; }, color = new THREE.Color(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), eu = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3();
  const hole = (w, h, ww, wh, wy) => { const s = new THREE.Shape([[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]].map(([x, y]) => new THREE.Vector2(x, y))); s.holes.push(new THREE.Path([[-ww / 2, wy], [-ww / 2, wy + wh], [ww / 2, wy + wh], [ww / 2, wy]].map(([x, y]) => new THREE.Vector2(x, y)))); return new THREE.ExtrudeGeometry(s, { depth: 0.24, bevelEnabled: false }); };
  const GEO = {
    slab: one((b) => b.box(BAY + 0.1, 0.32, BAY + 0.1, wallMat, 0, 0, 0, { r: 0, uv: 0.1 })), col: one((b) => b.box(0.42, FLOOR, 0.42, wallMat, 0, FLOOR / 2, 0, { r: 0, uv: 0.1 })),
    win: one((b) => b.add(hole(BAY, FLOOR - 0.3, 2.1, 1.65, 0.95), wallMat, { z: -0.12, uv: 0.1 })), wide: one((b) => b.add(hole(BAY, FLOOR - 0.3, 3.3, 2.3, 0.35), wallMat, { z: -0.12, uv: 0.1 })),
    half: one((b) => { const s = new THREE.Shape([[-2.2, 0], [2.2, 0], [2.2, 0.9], [1.3, 1.1], [0.7, 2.1], [-0.4, 1.7], [-1.2, 2.6], [-2.2, 2.9]].map(([x, y]) => new THREE.Vector2(x, y))); b.add(new THREE.ExtrudeGeometry(s, { depth: 0.24, bevelEnabled: false }), wallMat, { z: -0.12, uv: 0.1 }); }),
    lit: new THREE.PlaneGeometry(2.1, 1.65).translate(0, 1.78, -0.3),
  };
  // نجمّع كل القطع في أربع مجموعات حسب المكان، فاللي برا الكاميرا ما ينرسم
  const bags = new Map(), put = (kind, x, y, z, ry, tint, rx = 0, rz = 0) => { const k = `${kind}|${x > 0 ? 1 : 0}${z > 0 ? 1 : 0}`; if (!bags.has(k)) bags.set(k, []); bags.get(k).push([m4.compose(p.set(x, y, z), q.setFromEuler(eu.set(rx, ry, rz, 'YXZ')), sc.set(1, 1, 1)).clone(), tint]); };
  const fires = [];

  function ruin(bx, bz, nx, nz, floors, hurt) {
    const base = height(bx, bz) - 0.2, tone = 0.8 + rnd() * 0.5, warm = rnd() * 0.12, tint = [tone, tone * (1 - warm * 0.5), tone * (1 - warm)];
    const cx = rnd() < 0.5 ? 0 : nx - 1, cz = rnd() < 0.5 ? 0 : nz - 1, top = [];
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const far = Math.hypot(i - cx, j - cz) / Math.hypot(nx, nz); top[i * nz + j] = Math.max(1, Math.round(floors * (1 - hurt * Math.max(0, 1 - far * 1.7)) - rnd() * 1.6)); }
    const has = (i, j, f) => i >= 0 && j >= 0 && i < nx && j < nz && f < top[i * nz + j], X = (i) => bx + (i - (nx - 1) / 2) * BAY, Z = (j) => bz + (j - (nz - 1) / 2) * BAY;
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) for (let f = 0; f < top[i * nz + j]; f++) {
      const y = base + f * FLOOR, last = f === top[i * nz + j] - 1, burn = rnd() < 0.07 ? 0.35 : 1, t = tint.map((v) => v * burn * (0.9 + rnd() * 0.2));
      const sag = last && f > 0 && rnd() < 0.3; if (!last || rnd() < 0.72) put('slab', X(i), y + FLOOR - (sag ? 0.7 : 0), Z(j), 0, t, sag ? (rnd() - 0.5) * 0.7 : 0, sag ? (rnd() - 0.5) * 0.7 : 0);
      for (const [dx, dz, ry] of [[0, 1, 0], [0, -1, Math.PI], [1, 0, Math.PI / 2], [-1, 0, -Math.PI / 2]]) {
        if (has(i + dx, j + dz, f)) continue;
        const outer = i + dx < 0 || i + dx >= nx || j + dz < 0 || j + dz >= nz, wx = X(i) + dx * BAY / 2, wz = Z(j) + dz * BAY / 2, r = rnd();
        if (dx) put('col', wx, y, wz + BAY / 2 * (rnd() < 0.5 ? 1 : -1), 0, t); else if (rnd() < 0.6) put('col', wx + BAY / 2, y, wz, 0, t);
        if (!outer ? r > 0.12 : r > (last ? 0.7 : 0.88)) { if (rnd() < 0.35) put('half', wx, y, wz, ry, t); continue; }
        put(f === 0 && r < 0.45 ? 'wide' : 'win', wx, y + 0.15, wz, ry, t);
        if (f > 0 && rnd() < 0.022) put('lit', wx, y + 0.15, wz, ry, [1, 1, 1]);
      }
    }
    return { x: bx, y: base + (Math.min(...top) - 0.4) * FLOOR, z: bz };
  }

  // العمارات القريبة: صفّين من كل جهة، وتطول كل ما بعدت عن الساحة
  for (const s of [-1, 1]) for (let row = -9; row < 9; row++) for (let c = 0; c < (low ? 1 : 2); c++) {
    const z = Math.floor(row / 2) * 48 + (row & 1 ? 36 : 12), x = s * (88.5 + c * 23.5 + rnd() * 1.5); if (rnd() < 0.08) continue;
    const n = ruin(x, z, 3, 3 + (rnd() < 0.4 ? 1 : 0), Math.round((low ? 4 : 3.5) + c * 3 + rnd() * (3 + c * 2)), 0.35 + rnd() * 0.6);
    if (c === 0 && Math.abs(z) < 190 && rnd() < 0.16 && fires.length < 4) fires.push({ ...n, k: 0.55 });
  }
  // بقايا مباني واطية على أطراف الساحة
  for (const [x, z, nx, nz] of [[-47, -68, 3, 2], [44, -28, 2, 3], [-42, 24, 2, 2], [50, 68, 3, 2], [-52, 70, 2, 2], [52, -70, 2, 2], [-50, -26, 2, 2], [47, 24, 2, 2]]) ruin(x, z, nx, nz, 1, 0);

  for (const [k, list] of bags) {
    const kind = k.split('|')[0], im = new THREE.InstancedMesh(GEO[kind], kind === 'lit' ? litMat : wallMat, list.length);
    list.forEach(([m, t], i) => { im.setMatrixAt(i, m); if (kind !== 'lit') im.setColorAt(i, color.setRGB(...t)); });
    im.castShadow = kind !== 'lit'; im.receiveShadow = true; im.computeBoundingSphere(); root.add(im);
  }

  // أفق المدينة البعيد
  const [fMap, fLit] = facadeTexture(), farMat = new THREE.MeshStandardMaterial({ map: fMap, emissiveMap: fLit, emissive: 0xffffff, emissiveIntensity: 1.5, roughness: 0.95 }), kinds = [[15, 30, 15], [19, 46, 16], [14, 60, 14], [26, 36, 18]];
  kinds.forEach(([w, h, d], n) => {
    const g = new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0), uv = g.attributes.uv, N = g.attributes.normal; for (let i = 0; i < uv.count; i++) { const side = Math.abs(N.getX(i)) > 0.5 ? d : w; if (Math.abs(N.getY(i)) > 0.5) uv.setXY(i, 0.01, 0.01); else uv.setXY(i, uv.getX(i) * side / 32, uv.getY(i) * h / 62); }
    const spots = [];
    for (const s of [-1, 1]) for (let col = 0; col < 6; col++) for (let row = -9; row < 9; row++) { if ((row + col * 3 + 40) % 4 !== n) continue; const x = [low ? 112 : 140, 140, 164, 192, 216, 244][col]; if (col === 0 && !low) continue; if (rnd() < 0.86) spots.push([s * (x + rnd() * 4), Math.floor(row / 2) * 48 + (row & 1 ? 36 : 12)]); }
    for (let i = 0; i < 34; i++) { const s = i % 2 ? 1 : -1, x = (rnd() - 0.5) * 620; spots.push([x, s * ((Math.abs(x) < 130 ? 300 : 260) + rnd() * 190)]); } for (let i = 0; i < 16; i++) spots.push([(i % 2 ? 1 : -1) * (290 + rnd() * 170), (rnd() - 0.5) * 620]);
    const im = new THREE.InstancedMesh(g, farMat, spots.length * 2); let k = 0;
    for (const [x, z] of spots) { const f = 0.6 + rnd() * 0.75, ry = rnd() < 0.5 ? 0 : Math.PI / 2, v = 0.5 + rnd() * 0.5, tilt = rnd() < 0.06 ? 0.12 : 0; color.setRGB(v, v * 0.98, v * 0.95); im.setColorAt(k, color); im.setMatrixAt(k++, m4.compose(p.set(x, -1, z), q.setFromEuler(eu.set(tilt, ry, tilt)), sc.set(1, f, 1))); im.setColorAt(k, color); im.setMatrixAt(k++, m4.compose(p.set(x + (rnd() - 0.5) * 5, -1, z + (rnd() - 0.5) * 5), q, sc.set(0.55, f * (1.08 + rnd() * 0.22), 0.6))); }
    im.count = k; im.receiveShadow = true; im.computeBoundingSphere(); root.add(im);
  });

  // ركام وألواح مكسورة على أطراف الشوارع
  const many = (geo, mat, count, place, shadow = true) => { const im = new THREE.InstancedMesh(geo, mat, count); let k = 0, g = 0; while (k < count && g++ < count * 8) { const o = place(); if (!o) continue; im.setMatrixAt(k, m4.compose(p.set(o.x, o.y, o.z), q.setFromEuler(eu.set(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ')), sc.set(...(o.s || [1, 1, 1])))); const v = o.v || 1; im.setColorAt(k++, color.setRGB(v, v * 0.97, v * 0.93)); } im.count = k; im.castShadow = shadow && !low; im.receiveShadow = true; im.computeBoundingSphere(); root.add(im); return im; };
  const spot = (w) => { const x = (rnd() - 0.5) * w, z = (rnd() - 0.5) * 420, ax = Math.abs(x), az = Math.abs(z); return (ax < 66 && az > 90) || (ax < 80 && az > 158 && az < 225) || (ax < 7 && az < 100) ? null : { x, z }; };
  many(rubble, wallMat, low ? 260 : 900, () => { const o = spot(250); if (!o || (road(o.x, o.z) < 0.5 && rnd() < 0.8)) return null; const s = 0.18 + rnd() ** 5 * 1.7; return { ...o, y: height(o.x, o.z), ry: rnd() * 6.3, rx: rnd(), s: [s * (1 + rnd()), s * (0.5 + rnd() * 0.5), s], v: 0.45 + rnd() * 0.5 }; });
  many(GEO.slab, wallMat, low ? 24 : 80, () => { const o = spot(220); if (!o || road(o.x, o.z) < 1) return null; return { ...o, y: height(o.x, o.z) + 0.2, ry: rnd() * 6.3, rx: (rnd() - 0.5) * 0.6, rz: (rnd() - 0.5) * 0.5, s: [0.4 + rnd() * 0.5, 0.8, 0.3 + rnd() * 0.5], v: 0.5 + rnd() * 0.4 }; });

  // سيارات محروقة ومتروكة
  const car = new Builder(), body = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55, metalness: 0.35 });
  car.box(1.8, 0.62, 4.3, body, 0, 0.72, 0, { r: 0.16 }); car.box(1.6, 0.6, 2.1, body, 0, 1.28, 0.25, { r: 0.2 }); car.box(1.63, 0.4, 1.7, M.dark, 0, 1.3, 0.25, { r: 0.08 }); car.box(1.4, 0.42, 2.16, M.dark, 0, 1.28, 0.25, { r: 0.08 });
  for (const x of [-0.82, 0.82]) for (const z of [-1.35, 1.35]) car.cyl(0.34, 0.34, 0.24, M.tire, x, 0.34, z, { axis: 'x', seg: 14 });
  const cars = []; while (cars.length < (low ? 14 : 34)) { const s = rnd() < 0.5 ? -1 : 1, kind = rnd(); let x, z, ry; if (kind < 0.35) { x = s * (4 + rnd() * 3); z = (rnd() - 0.5) * 150; ry = rnd() * 0.5; } else if (kind < 0.8) { x = s * (69.5 + rnd() * 9); z = (rnd() - 0.5) * 300; ry = (rnd() - 0.5) * 0.7; } else { x = s * (16 + rnd() * 45); z = Math.round((rnd() - 0.5) * 2) * 48 + (rnd() - 0.5) * 7; ry = Math.PI / 2 + (rnd() - 0.5) * 0.6; } if (Math.abs(x) < 80 && Math.abs(z) > 156) continue; cars.push([x, z, ry + (rnd() < 0.5 ? Math.PI : 0), rnd()]); }
  const COLORS = [0x5a1f18, 0x2b3a4a, 0x6a675f, 0x1a1a1a, 0x3c4434, 0x7a6a48];
  for (const [mat, geo] of car.geometries()) { const im = new THREE.InstancedMesh(geo, mat, cars.length); cars.forEach(([x, z, ry, r], i) => { im.setMatrixAt(i, m4.compose(p.set(x, height(x, z) + 0.02, z), q.setFromEuler(eu.set(0, ry, r > 0.93 ? Math.PI * 0.5 : 0, 'YXZ')), sc.set(1, 1, 1))); if (mat === body) im.setColorAt(i, color.setHex(COLORS[Math.floor(r * 97) % COLORS.length])); }); im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); root.add(im); }
  fires.push({ x: cars[1][0], y: 0.4, z: cars[1][1], k: 0.3 });

  // أعمدة إنارة: أغلبها طافي، وكم واحد شغال وتحته دايرة ضوء
  const pole = new Builder(); pole.cyl(0.08, 0.14, 7.6, M.steel, 0, 3.8, 0, { seg: 8 }); pole.box(1.9, 0.09, 0.09, M.steel, 0.9, 7.6, 0); pole.box(0.75, 0.13, 0.3, M.dark, 1.75, 7.54, 0);
  const lamps = []; for (const s of [-1, 1]) { for (let z = -40; z <= 40; z += 27) lamps.push([s * 10, z + s * 6, s > 0 ? Math.PI : 0, rnd() < 0.4]); for (let z = -140; z <= 140; z += 28) lamps.push([s * 81.5, z, s > 0 ? Math.PI : 0, rnd() < 0.4]); }
  for (const [mat, geo] of pole.geometries()) { const im = new THREE.InstancedMesh(geo, mat, lamps.length); lamps.forEach(([x, z, ry, on], i) => im.setMatrixAt(i, m4.compose(p.set(x, 0, z), q.setFromEuler(eu.set(on ? 0 : (rnd() - 0.5) * 0.25, ry, on ? 0 : (rnd() - 0.5) * 0.3, 'YXZ')), sc.set(1, 1, 1)))); im.castShadow = !low; im.computeBoundingSphere(); root.add(im); }
  const halo = new THREE.SpriteMaterial({ map: glow, color: 0xffc27a, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.85, fog: false }), pool = new THREE.MeshBasicMaterial({ map: glow, color: 0xb06a2a, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), disc = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.06, 0.24), new THREE.MeshBasicMaterial({ color: 0xffe2b0 }));
  const shine = (x, y, z, size, ground) => { if (y !== null) { const k = bulb.clone(); k.position.set(x, 7.45, z); root.add(k); const s = new THREE.Sprite(halo); s.position.set(x, y, z); s.scale.setScalar(size); root.add(s); } const d = new THREE.Mesh(disc, pool); d.position.set(x, 0.12 + height(x, z), z); d.scale.setScalar(ground); d.renderOrder = 1; root.add(d); };
  for (const [x, z, ry, on] of lamps) if (on) shine(x + Math.cos(ry) * 1.75, 7.42, z, 2.5, 19);
  for (const f of fires) if (f.y < 3) shine(f.x, null, f.z, 0, 22);

  // كشافات تدوّر في السما
  const beams = [], cone = new THREE.CylinderGeometry(15, 0.8, 330, 20, 1, true).translate(0, 165, 0), cc = new Float32Array(cone.attributes.position.count * 3); for (let i = 0; i < cc.length / 3; i++) { const k = Math.max(0, 1 - cone.attributes.position.getY(i) / 330) ** 1.6; cc.fill(k, i * 3, i * 3 + 3); } cone.setAttribute('color', new THREE.BufferAttribute(cc, 3));
  const beamMat = new THREE.MeshBasicMaterial({ color: 0x5c78a8, vertexColors: true, transparent: true, opacity: low ? 0.17 : 0.34, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  for (const [x, z, ph] of [[-150, -330, 0], [95, -350, 2.1], [210, -250, 4], [-190, 280, 1]]) { const b = new THREE.Mesh(cone, beamMat); b.position.set(x, 0, z); b.userData.ph = ph; b.renderOrder = 1; root.add(b); beams.push(b); }

  // شرار ورماد في الجو
  const N = low ? 90 : 240, eg = new THREE.BufferGeometry(), ep = new Float32Array(N * 3); for (let i = 0; i < N; i++) { ep[i * 3] = (rnd() - 0.5) * 260; ep[i * 3 + 1] = rnd() * 40; ep[i * 3 + 2] = (rnd() - 0.5) * 380; } eg.setAttribute('position', new THREE.BufferAttribute(ep, 3));
  root.add(new THREE.Points(eg, new THREE.PointsMaterial({ color: 0xff8a3a, size: 0.2, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending })));

  return { root, fires, update(dt, t) {
    beams.forEach((b) => { b.rotation.set(Math.sin(t * 0.17 + b.userData.ph) * 0.42 + 0.1, 0, Math.cos(t * 0.13 + b.userData.ph * 1.7) * 0.45); });
    halo.opacity = 0.8 + Math.sin(t * 31) * Math.sin(t * 7.3) * 0.08;
    for (let i = 0; i < N; i++) { ep[i * 3] += dt * (1.6 + Math.sin(i + t) * 0.8); ep[i * 3 + 1] += dt * (0.7 + (i % 5) * 0.22); if (ep[i * 3 + 1] > 42) { ep[i * 3 + 1] = 0; ep[i * 3] = (Math.random() - 0.5) * 260; } } eg.attributes.position.needsUpdate = true;
  } };
}
