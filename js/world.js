// العالم: سماء الغروب، الصحراء، الجبال، الصخور، والغبار. وuse() تبدّل الخريطة كاملة.
import * as THREE from 'three';
import { BASE_Z, E, pull } from './layout.js';
import { materials, groundTextures, shrubTex, slotPadTex } from './textures.js';
import { Builder } from './models.js';
import { buildCity, cityHeight, CITY_GROUND, NIGHT_SKY, NIGHT } from './city.js';
import { buildSnow, snowHeight, SNOW_GROUND, SNOW_SKY, WINTER } from './snow.js';
import { buildFleet, fleetHeight, DUSK, DUSK_SKY } from './fleet.js';
import { buildIsland, islandHeight, ISLAND_GROUND, SEA, SEA_SKY, TROPIC } from './island.js';

const DAY = { sun: new THREE.Vector3(-0.62, 0.5, 0.42).normalize(), color: 0xffc48c, power: 4.4, exposure: 0.98, sat: 0.98, fog: 0xc7a684, near: 160, far: 1500, smoke: { amb: [0.34, 0.36, 0.42], lit: [1.35, 1.02, 0.72] }, dust: [[0.62, 0.47, 0.32], [0.70, 0.56, 0.41]] };
export const SUN_DIR = DAY.sun.clone(); // يتغيّر مع الخريطة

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

function ridge(x, z) {
  let f = 0, amp = 0.55, fr = 1, prev = 1;
  for (let i = 0; i < 5; i++) { let n = 1 - Math.abs(noise(x * fr, z * fr) * 2 - 1); n *= n; f += n * amp * prev; prev = n; fr *= 2.1; amp *= 0.5; }
  return f;
}

function desertHeight(x, z) {
  const ax = Math.abs(pull(x));
  const dunes = (fbm(x * 0.03, z * 0.03) - 0.5) * 4 + Math.sin(x * 0.05 + z * 0.02) * 0.6;
  // جبال بحواف حادة وأودية، مثل تعرية حقيقية
  const wob = (fbm(x * 0.012 + 20, z * 0.012) - 0.5) * 50;
  const m = smooth(82, 175, ax + wob);
  const mountain = m > 0 ? m * (16 + ridge(x * 0.011 + 5, z * 0.011) * 105 + ridge(x * 0.045, z * 0.045 + 9) * 16) * (0.65 + fbm(x * 0.006, z * 0.006 + 3) * 0.7) : 0;
  const farRidge = smooth(200, 300, Math.abs(z)) * (8 + ridge(x * 0.012, z * 0.012 + 40) * 55) * (1 - smooth(60, 130, ax)) * 0.7;
  let flat = 1;
  for (const bz of [BASE_Z.player, BASE_Z.enemy]) flat = Math.min(flat, smooth(0.85, 1.25, Math.max(ax / 60, Math.abs(z - bz) / 40)));
  const air = smooth(1, 1.35, Math.max(ax / 70, Math.abs(Math.abs(z) - 190) / 27)); // أرض المطار خلف القاعدة
  const edge = air * (1 - smooth(400, 560, ax)) * (1 - smooth(400, 560, Math.abs(z)));
  return (dunes * flat + mountain + farRidge) * edge;
}

let heightNow = desertHeight;
export const terrainHeight = (x, z) => heightNow(x, z);

const SKY_TOOLS = `
  uniform vec3 sunDir; uniform float uTime; uniform float uDisc;
  float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
  float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
  float fb(vec2 p){ float a=.5,s=0.; for(int i=0;i<6;i++){ s+=a*vn(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return s; }
`;
const DAY_SKY = `
  vec3 sky(vec3 d){
    float h=max(d.y,0.0), mu=max(dot(d,sunDir),0.0);
    vec3 zen=vec3(.13,.22,.40), mid=vec3(.40,.45,.52), hor=vec3(.80,.60,.42);
    vec3 c=mix(hor,mid,1.-exp(-h*7.)); c=mix(c,zen,1.-exp(-h*2.2));
    c+=vec3(1.,.52,.22)*pow(mu,5.)*.32*exp(-h*2.)+vec3(1.,.7,.4)*pow(mu,48.)*.7;
    if(d.y>.015){
      vec2 p=d.xz/(d.y+.16);
      float n=fb(p*1.15+uTime*.004), thin=fb(p*vec2(.7,2.6)+7.+uTime*.002);
      float cov=smoothstep(.50,.78,n), l=fb((p+sunDir.xz*.14)*1.15+uTime*.004);
      vec3 lit=mix(vec3(1.35,.98,.72),vec3(.40,.37,.42),clamp((l-.40)*2.6,0.,1.));
      lit+=vec3(1.4,.8,.4)*pow(mu,10.)*.8*(1.-cov*.6);
      float f=smoothstep(.015,.2,d.y);
      c=mix(c,vec3(1.1,.9,.76),smoothstep(.45,.85,thin)*.3*f); c=mix(c,lit,cov*.85*f);
    }
    c+=vec3(60.,42.,26.)*smoothstep(.99975,.99990,dot(d,sunDir))*uDisc;
    c=mix(c,vec3(.36,.25,.16),smoothstep(0.,-.09,d.y));
    return c; }`;

function skyMaterial(disc, fn = DAY_SKY, sun = DAY.sun) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { sunDir: { value: sun.clone() }, uTime: { value: 0 }, uDisc: { value: disc } },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `varying vec3 vDir; ${SKY_TOOLS}${fn} void main(){ gl_FragColor = vec4(sky(normalize(vDir)),1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  });
}

// تفاصيل الأرض حسب المكان الحقيقي: تموّج رمل، وطبقات صخر، وأثر سيارات
const DESERT_GROUND = `
        float slope=1.-wn.y;
        gR=smoothstep(.13,.34,slope+(r1.r-.5)*.35+(s3.b-.5)*.12);
        vec3 sand=vec3(.60,.415,.255)*(.62+s1.r*.45+s2.r*.32)*mix(.80,1.16,s3.b);
        sand=mix(sand,vec3(.50,.29,.165),smoothstep(.55,.8,s3.b)*.35);
        vec3 rk=mix(vec3(.23,.145,.095),vec3(.50,.335,.215),r1.g)*(.35+r1.r*.8+r2.r*.45);
        rk=mix(rk,sand*.9,smoothstep(.75,.95,wn.y)*.5);
        float px=vWP.x+sin(vWP.z*.04)*3., ru=0.;
        if(abs(vWP.z)<112.){ float d=abs(abs(px)-1.25); ru=(1.-smoothstep(.22,.6,d))*(.6+s2.r*.5); sand*=mix(1.,.86,(1.-smoothstep(2.4,4.6,abs(px)))); }
        sand*=1.-ru*.42;
        diffuseColor.rgb*=mix(sand,rk,gR);
        float fade=1.-smoothstep(60.,330.,length(vViewPosition));
        gH=mix((s1.g*.10+s2.g*.035-ru*.16)*fade, (r1.r*2.6+r2.r*.6*fade), gR);
`;
function groundMaterial(tex, paint = DESERT_GROUND) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, metalness: 0, envMapIntensity: 0.75 });
  mat.onBeforeCompile = (s) => {
    s.uniforms.tSand = { value: tex.sand }; s.uniforms.tRock = { value: tex.rock };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP=(modelMatrix*instMat()*vec4(position,1.)).xyz; vWN=normalize(mat3(modelMatrix)*mat3(instMat())*normal);')
      .replace('void main() {', `mat4 instMat(){
        #ifdef USE_INSTANCING
          return instanceMatrix;
        #else
          return mat4(1.);
        #endif
      }
      void main() {`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWP; varying vec3 vWN; uniform sampler2D tSand; uniform sampler2D tRock; float gH; float gR; float gRough;
      vec3 bumpN(vec3 p, vec3 N, float h){ vec3 sx=dFdx(p), sy=dFdy(p); vec2 dh=vec2(dFdx(h),dFdy(h)); vec3 a=cross(sy,N), b=cross(N,sx); float det=dot(sx,a); return normalize(abs(det)*N-sign(det)*(dh.x*a+dh.y*b)); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      {
        vec3 wn=normalize(vWN); vec3 w=pow(abs(wn),vec3(5.)); w/=(w.x+w.y+w.z);
        vec4 s1=texture2D(tSand,vWP.xz/12.), s2=texture2D(tSand,vWP.zx/5.3+.37), s3=texture2D(tSand,vWP.xz/140.);
        vec3 q=vWP+(texture2D(tRock,vWP.xz/90.).rgb-.5)*26.;
        vec3 r1=texture2D(tRock,q.zy/vec2(52.,64.)).rgb*w.x+texture2D(tRock,q.xz/50.).rgb*w.y+texture2D(tRock,q.xy/vec2(52.,64.)).rgb*w.z;
        vec3 r2=texture2D(tRock,vWP.zy/7.).rgb*w.x+texture2D(tRock,vWP.xz/7.).rgb*w.y+texture2D(tRock,vWP.xy/7.).rgb*w.z;
        gRough=.96;
${paint}
      }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gRough;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=bumpN(-vViewPosition,normal,gH);');
  };
  mat.customProgramCacheKey = () => paint; // كل خريطة لها لون أرضها، وبدون هذا المحرك يستعمل أول وحدة للكل
  return mat;
}

export function buildWorld(scene, quality, renderer) {
  const low = quality === 'low';
  const desert = new THREE.Group(); scene.add(desert);
  const skyMat = skyMaterial(1);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1900, 48, 24), skyMat);
  sky.renderOrder = -10; sky.frustumCulled = false;
  scene.add(sky);
  scene.fog = new THREE.Fog(DAY.fog, DAY.near, DAY.far);
  // السماء نفسها تضيء المعادن والظلال
  const envOf = (fn, dir) => { const envScene = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer); envScene.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), skyMaterial(0, fn, dir))); const t = pm.fromScene(envScene, 0.02).texture; pm.dispose(); return t; };
  scene.environment = envOf(DAY_SKY);

  const sun = new THREE.DirectionalLight(DAY.color, DAY.power);
  sun.position.copy(SUN_DIR).multiplyScalar(400);
  scene.add(sun, sun.target);
  sun.castShadow = !low;
  sun.shadow.mapSize.setScalar(quality === 'high' ? 4096 : 2048);
  const c = sun.shadow.camera;
  c.left = -200; c.right = 200; c.top = 190; c.bottom = -190; c.near = 20; c.far = 900;
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.25;

  // ----- الأرض: مربعات أصغر في النص وأكبر عند الأطراف -----
  const nx = low ? 150 : 270, nz = low ? 170 : 310;
  const geo = new THREE.PlaneGeometry(2, 2, nx, nz); geo.rotateX(-Math.PI / 2);
  const blank = geo.clone(), pos = geo.attributes.position, colors = new Float32Array(pos.count * 3);
  const warp = (t, half) => Math.sign(t) * half * (0.42 * Math.abs(t) + 0.58 * Math.abs(t) ** 2.4);
  for (let i = 0; i < pos.count; i++) {
    const x = warp(pos.getX(i), 600), z = warp(pos.getZ(i), 620), v = 0.86 + fbm(x * 0.05, z * 0.05) * 0.28;
    pos.setXYZ(i, x, desertHeight(x, z), z);
    colors[i * 3] = v; colors[i * 3 + 1] = v; colors[i * 3 + 2] = v;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const gTex = groundTextures(), gMat = groundMaterial(gTex);
  const ground = new THREE.Mesh(geo, gMat);
  ground.receiveShadow = true; ground.castShadow = !low; ground.name = 'ground';
  desert.add(ground);
  const far = new THREE.Mesh(new THREE.CircleGeometry(1850, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xb78c60, roughness: 1 }));
  far.position.y = -2.5; desert.add(far);

  // ----- صخور بأشكال مختلفة -----
  const free = (x, z, m = 0) => (x = pull(x), true) && !(Math.abs(x) < 72 + m && (Math.abs(z - 130) < 48 || Math.abs(z + 130) < 48)) && !(Math.abs(x) < 72 + m && Math.abs(Math.abs(z) - 190) < 30) && !(Math.abs(x) < 7 && Math.abs(z) < 125);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), p = new THREE.Vector3();
  const scatter = (geoS, matS, count, seed, size, spread, sink, up) => {
    const im = new THREE.InstancedMesh(geoS, matS, count); let k = 0, g = 0;
    while (k < count && g++ < count * 6) {
      const x = (hash(g, seed) - 0.5) * spread, z = (hash(g, seed + 1) - 0.5) * 560;
      if (!free(x, z)) continue;
      const s = size(hash(g, seed + 2));
      p.set(x, desertHeight(x, z) - s * sink, z);
      q.setFromEuler(up ? new THREE.Euler(0, hash(g, seed + 3) * 6.3, 0) : new THREE.Euler(hash(g, seed + 3) * 0.7, hash(g, seed + 4) * 6.3, hash(g, seed + 5) * 0.7));
      sc.set(s * (0.8 + hash(g, seed + 6) * 0.6), s * (0.6 + hash(g, seed + 7) * 0.5), s);
      im.setMatrixAt(k++, m4.compose(p, q, sc));
    }
    im.count = k; im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); desert.add(im); return im;
  };
  const rocks = [];
  for (let v = 0; v < 3; v++) {
    const rg = new THREE.IcosahedronGeometry(1, low ? 2 : 4), rp = rg.attributes.position;
    for (let i = 0; i < rp.count; i++) {
      const x = rp.getX(i), y = rp.getY(i), z = rp.getZ(i);
      let d = 0.62 + ridge(x * 1.1 + v * 9 + y * 0.7 + 4, z * 1.1 + y * 0.9 + 4) * 0.6;
      // وجوه مكسورة بدل كورة ناعمة
      for (let f = 0; f < 5; f++) { const a = hash(f, v + 40) * 6.28, e = hash(f, v + 50) * 1.6 - 0.5, nxv = Math.cos(a) * Math.cos(e), nyv = Math.sin(e), nzv = Math.sin(a) * Math.cos(e), dt = (x * nxv + y * nyv + z * nzv); if (dt * d > 0.62) d = 0.62 / dt; }
      rp.setXYZ(i, x * d, y * d, z * d);
    }
    rg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(rp.count * 3).fill(1), 3)); rg.computeVertexNormals(); rocks.push(rg);
    scatter(rg, gMat, low ? 50 : 130, 10 + v * 10, (h) => 0.35 + h ** 5 * 6.5, 330, 0.22);
  }
  // ----- شجيرات جافة -----
  const cross = new THREE.BufferGeometry(); { const P = [], U = [], N = []; for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI, cx = Math.cos(a), cz = Math.sin(a); for (const [x, y] of [[-1, 0], [1, 0], [1, 2], [-1, 0], [1, 2], [-1, 2]]) { P.push(x * cx, y, x * cz); U.push((x + 1) / 2, y / 2); N.push(0, 1, 0); } } cross.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); cross.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); cross.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); }
  scatter(cross, new THREE.MeshStandardMaterial({ map: shrubTex(), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 1 }), low ? 110 : 380, 60, (h) => 0.35 + h * 0.65, 230, 0.05, true);

  // ----- غبار في الجو -----
  const dustN = low ? 200 : 500, dGeo = new THREE.BufferGeometry(), dPos = new Float32Array(dustN * 3);
  for (let i = 0; i < dustN; i++) { dPos[i * 3] = (Math.random() - 0.5) * 300; dPos[i * 3 + 1] = Math.random() * 26 + 1; dPos[i * 3 + 2] = (Math.random() - 0.5) * 420; }
  dGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3));
  desert.add(new THREE.Points(dGeo, new THREE.PointsMaterial({ color: 0xffdcb4, size: 0.13, transparent: true, opacity: 0.25, depthWrite: false })));

  // ----- الخرايط: كل وحدة تنبني أول مرة تنختار، وبعدها تنفتح وتتقفل بس -----
  const kits = { desert: { mood: DAY, height: desertHeight, root: desert, sky: skyMat, env: scene.environment, fires: [], update(dt, t) {
    const a = dGeo.attributes.position;
    for (let i = 0; i < dustN; i++) {
      let x = a.array[i * 3] + dt * (2.5 + Math.sin(i) * 0.8);
      if (x > 150) x = -150;
      a.array[i * 3] = x;
      a.array[i * 3 + 1] += Math.sin(t * 0.7 + i) * dt * 0.3;
    }
    a.needsUpdate = true;
  } } };
  // أرض خريطة جديدة بنفس تقسيم المربعات
  const land = (height, mat, shadow) => {
    const g = blank.clone(), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const x = warp(a.getX(i), 600), z = warp(a.getZ(i), 620); a.setXYZ(i, x, height(x, z), z); }
    g.setAttribute('color', geo.attributes.color); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.castShadow = shadow && !low; return m;
  };
  const under = (color, y = -2.5) => { const m = new THREE.Mesh(far.geometry, new THREE.MeshStandardMaterial({ color, roughness: 1 })); m.position.y = y; return m; };
  const T = { fbm, ridge, smooth, noise };
  const make = { snow() {
    const height = snowHeight(T), mat = groundMaterial(gTex, SNOW_GROUND), kit = buildSnow({ quality, height, rocks, ground: mat });
    kit.root.add(land(height, mat, true), under(0xc3ced9)); scene.add(kit.root); return { ...kit, mood: WINTER, height, sky: skyMaterial(1, SNOW_SKY, WINTER.sun), env: envOf(SNOW_SKY, WINTER.sun) };
  }, island() {
    const height = islandHeight(T), mat = groundMaterial(gTex, ISLAND_GROUND), kit = buildIsland({ quality, height, noise, rocks, ground: mat, tools: SKY_TOOLS });
    kit.root.add(land(height, mat, true), under(0x0d3a48, -16)); scene.add(kit.root); return { ...kit, mood: TROPIC, height: (x, z) => Math.max(SEA, height(x, z)), sky: skyMaterial(1, SEA_SKY, TROPIC.sun), env: envOf(SEA_SKY, TROPIC.sun) };
  }, sea() {
    const kit = buildFleet({ quality, tools: SKY_TOOLS }); kit.root.add(under(0x061420, -16)); scene.add(kit.root); return { ...kit, mood: DUSK, height: fleetHeight, sky: skyMaterial(1, DUSK_SKY, DUSK.sun), env: envOf(DUSK_SKY, DUSK.sun) };
  }, city() {
    const height = cityHeight(fbm), small = new THREE.IcosahedronGeometry(1, 1); { const a = small.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i), d = 0.75 + hash(Math.round(x * 9), Math.round(y * 9 + z * 31)) * 0.45; a.setXYZ(i, x * d, y * d, z * d); } small.computeVertexNormals(); }
    const kit = buildCity({ quality, height, rubble: small }), g = land(height, groundMaterial(gTex, CITY_GROUND)); kit.root.add(g, under(0x15130f));
    // كشافات القواعد
    const flood = []; for (const z of [130, -130]) for (const s of [-1, 1]) { const l = new THREE.SpotLight(0xffdcae, 175, 190, 0.98, 0.85, 1); l.position.set(s * 47, 21, z + Math.sign(z) * -12); l.target.position.set(s * -4, 0, z); kit.root.add(l, l.target); flood.push(l); }
    kit.flood = flood; kit.aim = (p) => { for (const [i, l] of flood.slice(2).entries()) { if (p) l.target.position.set(p.x, p.y, p.z); else l.target.position.set(i ? -4 : 4, 0, -130); } };
    scene.add(kit.root); return { ...kit, mood: NIGHT, height, sky: skyMaterial(1, NIGHT_SKY), env: envOf(NIGHT_SKY) };
  } };
  let now = 'desert';
  return {
    sun, sky, ground, get map() { return now; }, get mood() { return kits[now].mood; }, get fires() { return kits[now].fires; },
    // يرجع true إذا تغيّرت الخريطة
    use(id) {
      if (id === now) return false;
      const kit = kits[id] ||= make[id](), m = kit.mood; now = id;
      for (const k in kits) kits[k].root.visible = k === id;
      heightNow = kit.height; sky.material = kit.sky; scene.environment = kit.env; SUN_DIR.copy(m.sun);
      sun.color.setHex(m.color); sun.intensity = m.power; sun.position.copy(m.sun).multiplyScalar(400);
      scene.fog.color.setHex(m.fog); scene.fog.near = m.near; scene.fog.far = m.far; renderer.toneMappingExposure = m.exposure;
      return true;
    },
    // في الليل كشافات قاعدة العدو تلحق علم الفوز
    aim(p) { kits[now].aim?.(p); },
    // المدمرات تطلق تحية بعد الفوز، في خريطة البحر بس
    salute(fx, audio) { kits[now].salute?.(fx, audio); },
    update(dt, t, game) { kits[now].sky.uniforms.uTime.value = t; kits[now].update(dt, t, game); },
  };
}

// أرض القاعدة: خرسانة، سواتر رمل، أبراج حراسة، كشافات، حاويات، وبراميل
export function buildBaseGround(scene, side, color, slotPositions, tentPositions) {
  const M = materials(), P = M.paint[side], z0 = BASE_Z[side], root = new THREE.Group(), g = new THREE.Group();
  g.position.set(0, 0, z0); g.rotation.y = side === 'enemy' ? Math.PI : 0;
  root.add(g); scene.add(root);
  const b = new Builder(), cb = new Builder();
  const fb = new Builder(); fb.box(98 + 2 * E, 0.5, 66, M.concrete, 0, 0.2, 0, { r: 0, uv: 1 / 12 }); const floor = fb.build().children[0]; g.add(floor);
  for (const s of [-1, 1]) {
    // كشاف
    b.cyl(0.12, 0.2, 11, M.steel, s * (46 + E), 5.9, 12, { seg: 8 }); b.box(0.2, 0.2, 2.6, M.steel, s * (46 + E), 11.2, 12); for (const o of [-0.9, 0, 0.9]) { b.box(0.35, 0.55, 0.7, M.dark, s * (45.8 + E), 11.5, 12 + o); b.box(0.05, 0.42, 0.56, M.lens, s * (45.6 + E), 11.45, 12 + o); }
    // حاوية وصناديق وبراميل
    cb.box(2.6, 2.7, 6.2, M.container, s * (42 + E), 1.85, 2); for (let i = 0; i < 15; i++) cb.box(2.68, 2.3, 0.1, M.container, s * (42 + E), 1.85, -0.8 + i * 0.4);
    for (let i = 0; i < 7; i++) cb.cyl(0.36, 0.36, 1.05, i % 3 ? P : M.red, s * (E + 40.6 + (i % 3) * 0.8), 1.0, 8 + Math.floor(i / 3) * 0.85, { seg: 14 });
    for (let i = 0; i < 6; i++) cb.box(1.5, 0.75, 0.9, M.crate, s * (E + 41 + (i % 2) * 1.8), 0.85 + Math.floor(i / 2) * 0.76, 17 + (i % 3) * 0.12, { ry: (i % 3) * 0.08 });
  }
  g.add(b.build()); const clutter = cb.build(); g.add(clutter);
  const tb = new Builder();
  for (const s of [-1, 1]) {
    // برج حراسة
    const tx = s * (45 + E), tz = -29;
    for (const x of [-1.6, 1.6]) for (const z of [-1.6, 1.6]) tb.cyl(0.13, 0.16, 8, M.steel, tx + x, 4.4, tz + z, { seg: 8 });
    for (const y of [2.4, 5]) for (const o of [-1.6, 1.6]) { tb.cyl(0.05, 0.05, 4.0, M.steel, tx, y, tz + o, { rz: 0.95, seg: 5 }); tb.cyl(0.05, 0.05, 4.0, M.steel, tx + o, y, tz, { rx: 0.95, seg: 5 }); }
    tb.box(4.4, 0.2, 4.4, M.crate, tx, 8.4, tz); for (const o of [-1, 1]) { tb.box(4.4, 1.1, 0.14, P, tx, 9.0, tz + o * 2.1); tb.box(0.14, 1.1, 4.4, P, tx + o * 2.1, 9.0, tz); }
    for (const x of [-2, 2]) for (const z of [-2, 2]) tb.box(0.14, 1.6, 0.14, M.crate, tx + x, 10.2, tz + z);
    tb.box(5.2, 0.14, 5.2, P, tx, 11.1, tz, { rx: 0.05 }); for (let i = 0; i < 14; i++) tb.box(0.6, 0.06, 0.06, M.steel, tx, 0.9 + i * 0.54, tz + 1.8);
  }
  const towers = tb.build(); g.add(towers);
  const eb = new Builder();
  // حواجز خرسانية عند المدخل
  for (let i = -3; i <= 3; i++) if (i) { eb.box(3.2, 0.5, 1.0, M.concrete, i * 4.2, 0.7, -37); eb.box(3.2, 1.0, 0.42, M.concrete, i * 4.2, 1.2, -37); }
  const blocks = eb.build(); g.add(blocks);

  const pads = [];
  slotPositions.forEach((sp, i) => {
    const pg = new THREE.BoxGeometry(13, 0.3, 13); if (E) { pg.clearGroups(); pg.addGroup(0, 12, 0); pg.addGroup(12, 6, 2); pg.addGroup(18, 18, 0); } // خانات أكثر، فنقلل أوامر الرسم
    const pad = new THREE.Mesh(pg, [M.concrete, M.concrete, new THREE.MeshStandardMaterial({ map: slotPadTex(i + 1, side === 'player' ? '#9fc4ff' : '#ffa294'), roughness: 0.92 }), M.concrete, M.concrete, M.concrete]);
    pad.position.set(sp.x, 0.55, sp.z); pad.receiveShadow = true; root.add(pad); pads.push(pad.material[2]);
  });

  // أكياس رمل مرصوصة
  const bagG = new THREE.CapsuleGeometry(0.34, 0.75, 3, 8); bagG.rotateZ(Math.PI / 2); bagG.scale(1.15, 0.62, 1.05);
  const list = [], wall = (x1, z1, x2, z2) => { const L = Math.hypot(x2 - x1, z2 - z1), n = Math.floor(L / 1.5), an = Math.atan2(z2 - z1, x2 - x1); for (let r = 0; r < 4; r++) for (let i = 0; i < n; i++) { const t = (i + 0.5 + (r % 2) * 0.5) / n; if (t < 1) list.push([x1 + (x2 - x1) * t, 0.2 + r * 0.36, z1 + (z2 - z1) * t, -an + (hash(i, r) - 0.5) * 0.16]); } };
  { const w = 51 + E; wall(-w, -35, -9, -35); wall(9, -35, w, -35); wall(-w, 35, w, 35); wall(-w, -35, -w, 35); wall(w, -35, w, 35); }
  const bags = new THREE.InstancedMesh(bagG, M.bag, list.length), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3();
  list.forEach(([x, y, z, a], i) => bags.setMatrixAt(i, m4.compose(v.set(x, y, z), q.setFromEuler(new THREE.Euler(0, a, 0)), one)));
  bags.castShadow = bags.receiveShadow = true; bags.computeBoundingSphere(); g.add(bags);

  // العلم: وجهه وظهره بنفس الرسمة، والظهر معكوس عشان الكتابة تنقرا من الجهتين
  // في 2 ضد 2 كل سارية لها علم قائد
  const FW = 7.6, FH = 4.5, flags = [], sheets = [];
  const sheet = () => {
  const cloth = document.createElement('canvas'); cloth.width = 600; cloth.height = 356;
  const face = new THREE.CanvasTexture(cloth), back = new THREE.CanvasTexture(cloth);
  for (const x of [face, back]) { x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 4; }
  back.wrapS = THREE.RepeatWrapping; back.repeat.x = -1; back.offset.x = 1;
  const faceMat = new THREE.MeshStandardMaterial({ map: face, roughness: 0.9 }), backMat = new THREE.MeshStandardMaterial({ map: back, roughness: 0.9, side: THREE.BackSide });
  const s = { faceMat, backMat, set(draw) { draw(cloth); face.needsUpdate = back.needsUpdate = true; } }; sheets.push(s); return s;
  };
  sheet(); if (E) sheet();
  // برا البوابة والسور والنخل، عشان القماش يرفرف بدون ما يدخل في شي
  for (const [n, x] of [-21.5, 21.5].entries()) {
    const { faceMat, backMat } = sheets[E ? n : 0];
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, 14.6, 8), M.steel); pole.position.set(x, 7.3, -27); pole.castShadow = true; g.add(pole);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(FW, FH, 20, 5), faceMat); flag.position.set(x + FW / 2, 12.1, -27); flag.castShadow = true; flag.add(new THREE.Mesh(flag.geometry, backMat)); g.add(flag); flags.push(flag);
  }
  return {
    group: root, inner: g, clutter, towers, blocks, flagMat: sheets[0].faceMat, pads, floor, bags, flags,
    setFlag(draw) { sheets[0].set(draw); }, setFlag2(draw) { sheets[1]?.set(draw); },
    update(t) {
      for (const f of flags) {
        const p = f.geometry.attributes.position;
        for (let i = 0; i < p.count; i++) { const x = p.getX(i) + FW / 2; p.setZ(i, (Math.sin(t * 4 - x * 1.0) * 0.32 + Math.sin(t * 7 - x * 1.8 + p.getY(i) * 0.6) * 0.1) * x * 0.3); }
        p.needsUpdate = true; f.geometry.computeVertexNormals();
      }
    },
  };
}
