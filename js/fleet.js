// خريطة البحر: أسطولين وقت الغروب. لكل طرف حاملة طيارات عليها المدرج، ولاصقة فيها سفينة القاعدة، وحولهم مدمرات.
// السطح على ارتفاع الأرض العادي عشان المسافات والقوانين نفسها، والبحر تحته.
import * as THREE from 'three';
import { E, other } from './layout.js';
import { materials } from './textures.js';
import { GEN, Builder, makeJet, lamp } from './models.js';
import { drawJet } from './jets.js';
import { KIT } from './mil.js';

const rngOf = (a) => () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const once = {}, get = (k, f) => (once[k] ||= f()), std = (o) => new THREE.MeshStandardMaterial(o);
export const WATER = -7.5;
const TOP = 0.14; // سطح السفن
// حدود السطح من فوق: x على طول السفينة ومقدمتها يمين، وz لبرا بعيد عن العدو، من وسط الطرف
const CARRIER = [[-86, 172], [-86, 196], [-76, 206], [38, 206], [58, 198], [82, 194], [88, 188], [88, 177], [80, 171.6], [-80, 171.6]];
const BASE = [[-72, 92], [-72, 162], [-66, 170], [52, 170], [68, 160], [82, 143], [86, 131], [82, 118], [68, 101], [54, 88], [40, 85], [-64, 85]].map(([x, z]) => [x + Math.sign(x) * E, z]);
const inside = (P, x, z) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [a, b] = P[i], [d, e] = P[j]; if ((b > z) !== (e > z) && x < (d - a) * (z - b) / (e - b) + a) c = !c; } return c; };
const SHIPS = {}; // حاملة كل طرف: وين وصلت، وهل هي واقفة جنب القاعدة
// آثار الانفجار ما تنرسم على الحاملة، لأنها ممكن تغرق وتبقى الآثار بالهوا
export const onCarrier = (x, z) => !!GEN.sea && Math.abs(z) > 170;
const PAD = 11; // المنصة اللي في نص البحر
export const fleetHeight = (x, z) => (inside(BASE, x, Math.abs(z)) || (SHIPS[z > 0 ? 'player' : 'enemy']?.docked && inside(CARRIER, x, Math.abs(z))) || Math.hypot(x, z) < PAD ? 0 : WATER);

export const DUSK_SKY = `
  vec3 sky(vec3 d){
    float h=max(d.y,0.), mu=max(dot(d,sunDir),0.), side=clamp(dot(normalize(d.xz+1e-4),normalize(sunDir.xz))*.5+.5,.0001,1.);
    vec3 hor=mix(vec3(.40,.36,.46),vec3(1.10,.44,.15),pow(side,1.3)), mid=mix(vec3(.24,.27,.40),vec3(.66,.36,.32),side*side), zen=vec3(.075,.125,.25);
    vec3 c=mix(hor,mid,1.-exp(-h*8.)); c=mix(c,zen,1.-exp(-h*2.6));
    c+=vec3(1.,.46,.16)*pow(mu,6.)*.42*exp(-h*1.6)+vec3(1.,.72,.40)*pow(mu,60.)*.9;
    if(d.y>.012){
      vec2 p=d.xz/(d.y+.12); float t=uTime*.005, n=fb(p*vec2(.75,1.15)+t+31.), cov=smoothstep(.50,.74,n), l=fb((p+sunDir.xz*.18)*vec2(.75,1.15)+t+31.), thin=fb(p*vec2(.35,2.4)+9.+t*.5);
      vec3 lit=mix(vec3(1.35,.70,.40),vec3(.23,.22,.31),clamp((l-.38)*3.,0.,1.)); lit=mix(vec3(.36,.36,.48),lit,.35+.65*side); lit+=vec3(1.5,.7,.25)*pow(mu,9.)*.9*(1.-cov*.5);
      float f=smoothstep(.012,.13,d.y); c=mix(c,mix(vec3(.62,.50,.56),vec3(1.25,.66,.40),side),smoothstep(.46,.86,thin)*.42*f); c=mix(c,lit,cov*.88*f);
    }
    c+=vec3(60.,36.,17.)*smoothstep(.99965,.99985,dot(d,sunDir))*uDisc;
    c=mix(c,vec3(.05,.09,.14),smoothstep(0.,-.09,d.y));
    return c; }`;
export const DUSK = {
  sun: new THREE.Vector3(-0.80, 0.33, -0.50).normalize(), color: 0xffaa6c, power: 4.3, exposure: 1.0, sat: 0.95,
  fog: 0x956f68, near: 260, far: 1750,
  smoke: { amb: [0.27, 0.28, 0.35], lit: [1.2, 0.84, 0.58] }, dust: [[0.60, 0.60, 0.63], [0.70, 0.68, 0.68]],
};

// ---------- البحر ----------
// foam: خريطة الرغوة حول السفن ووراها. الموج يمشي للخلف كأن الأسطول يبحر
const ESCORTS = [[-128, 26, 1], [126, -30, 1], [-170, 292, 1], [152, -206, 1], [-250, -120, 1], [262, 118, 1], [-60, -322, 1], [150, 286, 1]], AREA = 760;
function foamMap(car) {
  const N = 1024, c = document.createElement('canvas'), k = N / AREA, g = c.getContext('2d'); c.width = c.height = N; g.fillStyle = '#000'; g.fillRect(0, 0, N, N); g.translate(N / 2, N / 2); g.scale(k, k); g.lineJoin = 'round'; g.globalCompositeOperation = 'lighter';
  const wake = (x, z, w, L, a) => { for (const [spread, al] of [[0.10, a], [0.03, a * 0.8]]) { const q = g.createLinearGradient(x, 0, x - L, 0); q.addColorStop(0, `rgba(255,255,255,${al})`); q.addColorStop(0.35, `rgba(255,255,255,${al * 0.45})`); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.beginPath(); g.moveTo(x, z - w); g.lineTo(x - L, z - w - L * spread); g.lineTo(x - L, z + w + L * spread); g.lineTo(x, z + w); g.fill(); } };
  const bow = (x, z, w, L, a) => { g.lineCap = 'round'; for (const s of [-1, 1]) for (let i = 0; i < 14; i++) { const t = i / 14; g.strokeStyle = `rgba(255,255,255,${a * (1 - t) * 0.5})`; g.lineWidth = 2 + t * 5; g.beginPath(); g.moveTo(x - t * L, z + s * (w * Math.min(1, t * 4) + t * L * 0.22)); g.lineTo(x - (t + 0.09) * L, z + s * (w * Math.min(1, (t + 0.09) * 4) + (t + 0.09) * L * 0.22)); g.stroke(); } };
  g.filter = `blur(${(2.2 * k).toFixed(1)}px)`;
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.anisotropy = 8;
  if (car) { for (const [w, a] of [[12, 0.25], [6, 0.45]]) { g.strokeStyle = `rgba(255,255,255,${a})`; g.lineWidth = w; g.beginPath(); CARRIER.forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo'](x * 0.97, (z - 189) * 0.75)); g.closePath(); g.stroke(); } wake(-82, 0, 10, 300, 0.40); bow(82, -1, 9, 150, 0.8); return t; }
  for (const s of [-1, 1]) {
    for (const P of [BASE]) for (const [w, a] of [[12, 0.25], [6, 0.45]]) { g.strokeStyle = `rgba(255,255,255,${a})`; g.lineWidth = w; g.beginPath(); P.forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo'](x * 0.97, s * (P === BASE ? 128 + (z - 128) * 0.93 : 189 + (z - 189) * 0.75))); g.closePath(); g.stroke(); }
    for (const o of [-26, 0, 26]) wake(-68, s * 128 + o, 6, 300, 0.36); bow(80, s * 130, 24, 150, 0.9);
  }
  for (const [x, z, S] of ESCORTS) { wake(x - 33 * S, z, 3.2 * S, 150, 0.48); bow(x + 31 * S, z, 4.2 * S, 80, 1); }
  g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 3; for (const x of [-6, 6]) for (const z of [-6, 6]) { g.beginPath(); g.arc(x, z, 1.6, 0, 7); g.stroke(); }
  return t;
}
function ocean(tools, low) {
  const mat = new THREE.ShaderMaterial({ uniforms: { sunDir: { value: DUSK.sun.clone() }, uTime: { value: 0 }, uDisc: { value: 0 }, tFoam: { value: foamMap() }, tCar: { value: foamMap(true) }, uCar: { value: [new THREE.Vector3(), new THREE.Vector3()] }, uFog: { value: new THREE.Color(DUSK.fog) }, uRange: { value: new THREE.Vector2(DUSK.near, DUSK.far) } },
    vertexShader: 'varying vec3 vP; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `varying vec3 vP; uniform sampler2D tFoam; uniform sampler2D tCar; uniform vec3 uCar[2]; uniform vec3 uFog; uniform vec2 uRange; ${tools}${DUSK_SKY}
      float fb3(vec2 p){ float a=.5,s=0.; for(int i=0;i<3;i++){ s+=a*vn(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return s; }
      float ridgy(vec2 p){ float n=1.-abs(vn(p)*2.-1.); return n*n; }
      float wave(vec2 p){ float t=uTime; p.x+=t*5.; vec2 w=p+vec2(fb3(p*.03)*14.,0.); return ridgy(w*vec2(.034,.021)+vec2(t*.05,0.))*2.6+ridgy(mat2(.8,.6,-.6,.8)*w*.075+vec2(0.,t*.12))*1.05+fb3(p*.21+vec2(-t*.2,t*.16))*.75${low ? '' : '+vn(p*.9+vec2(t*.7,-t*.5))*.13+vn(p*2.3-t*.8)*.04'}; }
      void main(){
        vec3 V=cameraPosition-vP; float dist=length(V); V/=dist; vec2 p=vP.xz; float e=.35+dist*.004, amp=1./(1.+dist*.004);
        float h0=wave(p), hx=wave(p+vec2(e,0.)), hz=wave(p+vec2(0.,e)); vec3 N=normalize(vec3(-(hx-h0)/e*amp,1.,-(hz-h0)/e*amp));
        vec3 body=mix(vec3(.006,.035,.062),vec3(.018,.115,.135),smoothstep(1.4,3.6,h0)); body*=mix(.75,1.25,fb3(p*.010+uTime*.01));
        float back=pow(max(dot(-V,sunDir),0.),3.); body+=vec3(.03,.17,.15)*back*smoothstep(2.2,3.8,h0);
        float F=.02+.98*pow(clamp(1.-dot(N,V),0.,1.),5.); vec3 R=reflect(-V,N); R.y=abs(R.y);
        vec3 col=mix(body,min(sky(R),vec3(1.9))*.92,clamp(F,0.,1.)*.9); vec3 H=normalize(V+sunDir); col+=vec3(1.,.66,.36)*(pow(max(dot(N,H),0.),300.)*9.+pow(max(dot(N,H),0.),40.)*.22);
        vec2 q=p+vec2(uTime*5.,0.), uv=p/${AREA.toFixed(1)}+.5; float near=(uv.x>0.&&uv.x<1.&&uv.y>0.&&uv.y<1.)?texture2D(tFoam,uv).r:0.;
        for(int i=0;i<2;i++) if(uCar[i].z>.01){ vec2 c=(p-uCar[i].xy)/${AREA.toFixed(1)}+.5; if(c.x>0.&&c.x<1.&&c.y>0.&&c.y<1.) near=max(near,texture2D(tCar,c).r*uCar[i].z); }
        float lace=vn(q*.55+uTime*.12)*.5+vn(q*1.7-uTime*.2)*.32+vn(q*4.6)*.18; float cap=smoothstep(3.05,3.7,h0+lace*.55)*smoothstep(.42,.7,fb3(q*.05))*.8*amp;
        float foam=clamp(smoothstep(1.-near*1.05,1.-near*1.05+.34,lace+near*.12)*step(.004,near)+cap*smoothstep(.35,.7,lace),0.,1.);
        col=mix(col,vec3(.86,.80,.80)*(.55+.5*max(dot(N,sunDir),0.)),foam*.9);
        col=mix(col,uFog,smoothstep(uRange.x,uRange.y,dist)); gl_FragColor=vec4(clamp(col,0.,60.),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const m = new THREE.Mesh(new THREE.CircleGeometry(1850, 64).rotateX(-Math.PI / 2), mat); m.position.y = WATER; return m;
}

// ---------- مواد السفن ----------
const steel = () => get('steel', () => std({ normalMap: materials().concrete.normalMap, normalScale: new THREE.Vector2(0.22, 0.22), color: 0x7b868f, roughness: 0.66, metalness: 0.25, side: THREE.DoubleSide }));
const light = () => get('light', () => { const m = steel().clone(); m.color.set(0x98a3aa); return m; });
const keel = () => get('keel', () => { const m = steel().clone(); m.color.set(0x74291f); m.roughness = 0.9; return m; });
const glow = (hex, p) => get(`g${hex}`, () => std({ color: 0x111111, emissive: hex, emissiveIntensity: p }));
// سطح السفينة: طلاء خشن غامق، ولحام صفايح، وآثار كفرات
export const deckMat = () => get('deck', () => { const n = 512, c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = n; grit(g, n, n, rngOf(5), 1); g.strokeStyle = 'rgba(12,13,14,.55)'; g.lineWidth = 2; for (let i = 0; i <= 2; i++) { g.beginPath(); g.moveTo(0, i * 256); g.lineTo(n, i * 256); g.moveTo(i * 256, 0); g.lineTo(i * 256, n); g.stroke(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return std({ map: t, roughness: 0.9, metalness: 0.1 }); });
function grit(g, w, h, rnd, k) { g.fillStyle = '#4a4e51'; g.fillRect(0, 0, w, h); for (let i = 0; i < 260 * k; i++) { const v = rnd() < 0.55 ? 0 : 200, r = 8 + rnd() * 60, x = rnd() * w, y = rnd() * h, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${v},${v},${v},.10)`); q.addColorStop(1, `rgba(${v},${v},${v},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); } for (let i = 0; i < 9000 * k; i++) { const v = rnd() < 0.5 ? 0 : 255; g.fillStyle = `rgba(${v},${v},${v},${rnd() * 0.10})`; g.fillRect(rnd() * w, rnd() * h, 2, 2); } }

// سطح مرسوم على شكل السفينة. draw يرسم بإحداثيات العالم، وflip للطرف الثاني عشان الأرقام تنقرا
function deckTop(P, draw, seed, flip) {
  const xs = P.map((p) => p[0]), zs = P.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), w = 2048, k = w / (x1 - x0), h = Math.round((z1 - z0) * k), c = document.createElement('canvas'), g = c.getContext('2d'), rnd = rngOf(seed); c.width = w; c.height = h;
  grit(g, w, h, rnd, 3.4); g.setTransform(k, 0, 0, k, -x0 * k, -z0 * k);
  g.strokeStyle = 'rgba(14,15,16,.4)'; g.lineWidth = 0.09; for (let x = Math.ceil(x0 / 6) * 6; x < x1; x += 6) { g.beginPath(); g.moveTo(x, z0); g.lineTo(x, z1); g.stroke(); } for (let z = Math.ceil(z0 / 6) * 6; z < z1; z += 6) { g.beginPath(); g.moveTo(x0, z); g.lineTo(x1, z); g.stroke(); }
  const text = (t, x, z, size, rot, col) => { g.save(); g.translate(x, z); g.rotate(rot); if (flip) g.scale(rot ? -1 : 1, rot ? 1 : -1); g.font = `900 ${size}px Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = col; g.fillText(t, 0, 0); g.restore(); };
  draw(g, { text, rnd, edge: (d, col, lw) => { g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); P.forEach(([x, z], i) => { const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; g[i ? 'lineTo' : 'moveTo'](cx + (x - cx) * (1 - d / (x1 - cx)), cz + (z - cz) * (1 - d / (z1 - cz))); }); g.closePath(); g.stroke(); } });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.flipY = false;
  const s = new THREE.Shape(P.map(([x, z]) => new THREE.Vector2(x, -z))), geo = new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2), a = geo.attributes.position, uv = geo.attributes.uv; for (let i = 0; i < a.count; i++) uv.setXY(i, (a.getX(i) - x0) / (x1 - x0), (a.getZ(i) - z0) / (z1 - z0));
  const m = new THREE.Mesh(geo, std({ map: t, roughness: 0.88, metalness: 0.1 })); m.position.y = TOP; m.receiveShadow = true; return m;
}
const WHITE = 'rgba(232,232,224,.86)', YELLOW = 'rgba(226,176,40,.9)';
const LINE = (g, col, w, pts, dash) => { g.strokeStyle = col; g.lineWidth = w; g.setLineDash(dash || []); g.beginPath(); pts.forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo'](x, z)); g.stroke(); g.setLineDash([]); };
function paintCarrier(num) { return (g, { text, rnd, edge }) => {
  edge(0.9, 'rgba(200,60,40,.75)', 0.5);
  // منطقة الهبوط والمدرج على خط الإقلاع
  LINE(g, WHITE, 0.5, [[-84, 175.6], [62, 175.6]]); LINE(g, WHITE, 0.5, [[-84, 188.4], [62, 188.4]]); LINE(g, WHITE, 0.45, [[-80, 182], [70, 182]], [5, 3]); LINE(g, YELLOW, 0.35, [[-84, 189.6], [56, 189.6], [80, 186]], [1.4, 1]);
  for (let i = 0; i < 9; i++) { g.fillStyle = WHITE; g.fillRect(-83, 176.6 + i * 1.25, 5, 0.6); }
  g.strokeStyle = 'rgba(20,20,20,.9)'; for (const x of [-66, -60, -54, -48]) { g.lineWidth = 0.18; g.beginPath(); g.moveTo(x, 174.6); g.lineTo(x, 189.2); g.stroke(); g.fillStyle = 'rgba(16,16,16,.8)'; g.fillRect(x - 0.7, 174, 1.4, 1.2); g.fillRect(x - 0.7, 188.6, 1.4, 1.2); }
  for (const z of [180, 184]) { g.fillStyle = 'rgba(150,152,150,.35)'; g.fillRect(14, z - 0.35, 68, 0.7); LINE(g, 'rgba(10,10,10,.95)', 0.16, [[14, z], [82, z]]); }
  g.fillStyle = 'rgba(28,28,28,.8)'; g.fillRect(7, 177.6, 4, 8.8); g.strokeStyle = YELLOW; g.lineWidth = 0.3; g.strokeRect(7, 177.6, 4, 8.8);
  // المصاعد
  for (const [x, z] of [[-40, 199.5], [-2, 199.5]]) { g.fillStyle = 'rgba(25,27,29,.45)'; g.fillRect(x - 7, z - 5, 14, 11); g.strokeStyle = YELLOW; g.lineWidth = 0.35; g.setLineDash([1.2, 0.8]); g.strokeRect(x - 7, z - 5, 14, 11); g.setLineDash([]); }
  for (let i = 0; i < 6; i++) LINE(g, 'rgba(230,230,220,.5)', 0.2, [[-74 + i * 5, 204], [-71 + i * 5, 192]]);
  for (let i = 0; i < 70; i++) { const x = -78 + rnd() * 34, z = 182 + (rnd() - 0.5) * 6; LINE(g, `rgba(8,8,8,${0.12 + rnd() * 0.2})`, 0.2 + rnd() * 0.3, [[x, z], [x + 6 + rnd() * 16, z + (rnd() - 0.5) * 0.5]]); }
  text(num, 72, 189.6, 8.5, Math.PI / 2, WHITE);
}; }
function paintBase(num) { return (g, { text, edge }) => {
  edge(1.1, YELLOW, 0.45); g.strokeStyle = WHITE; g.lineWidth = 0.35; g.strokeRect(-55 - E, 91.5, 110 + 2 * E, 77);
  // مهبط المروحية على المقدمة
  g.fillStyle = 'rgba(30,44,38,.55)'; g.beginPath(); g.arc(68.5 + E, 131, 9.2, 0, 7); g.fill(); g.strokeStyle = WHITE; g.lineWidth = 0.55; g.beginPath(); g.arc(68.5 + E, 131, 8.4, 0, 7); g.stroke();
  text(num, 60.5 + E, 111, 8, Math.PI / 2, WHITE); for (let i = 0; i < 26; i++) { g.fillStyle = i % 2 ? YELLOW : 'rgba(20,20,20,.8)'; g.fillRect(-13 + i, 86.6, 1, 1.4); }
  for (let i = 0; i < 8; i++) LINE(g, WHITE, 0.3, [[-68 - E, 100 + i * 7], [-58 - E, 100 + i * 7]]);
}; }

// بدن السفينة: طبقات من نفس عدد النقاط، من طرف السطح لين تحت الموية
function shell(b, layers) {
  layers.slice(1).forEach(([P2, y2, mat], n) => { const [P1, y1] = layers[n], V = []; for (let i = 0; i < P1.length; i++) { const j = (i + 1) % P1.length, a = [P1[i][0], y1, P1[i][1]], c = [P1[j][0], y1, P1[j][1]], d = [P2[i][0], y2, P2[i][1]], e = [P2[j][0], y2, P2[j][1]]; V.push(...a, ...d, ...c, ...c, ...d, ...e); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.computeVertexNormals(); b.add(g, mat, { uv: 0.07 }); });
}
const shrink = (P, kx, kz, cx, cz, bow = 0) => P.map(([x, z]) => { const t = Math.max(0, (x - 30) / 58); return [cx + (x - cx) * kx - bow * t, cz + (z - cz) * (kz * (1 - t * t * 0.55 * (bow ? 1 : 0)))]; });
// كتلة بجوانب مايلة
function block(b, w, h, d, x, y, z, t = 0.9, mat = steel()) { const g = new THREE.BoxGeometry(w, h, d), a = g.attributes.position; for (let i = 0; i < a.count; i++) if (a.getY(i) > 0) { a.setX(i, a.getX(i) * t); a.setZ(i, a.getZ(i) * t); } g.computeVertexNormals(); b.add(g, mat, { x, y: y + h / 2, z, uv: 0.09 }); }
function gun(b, x, y, z, ry) { const M = materials(), s = Math.sin(ry), c = Math.cos(ry); b.cyl(1.05, 1.25, 0.5, steel(), x, y + 0.25, z, { seg: 16 }); b.box(1.0, 1.5, 1.2, M.white, x, y + 1.2, z, { ry }); b.add(new THREE.SphereGeometry(0.62, 14, 10), M.white, { x, y: y + 2.3, z }); b.cyl(0.13, 0.13, 2.0, M.dark, x - s * 1.4, y + 1.2, z - c * 1.4, { axis: 'z', ry, seg: 8 }); }
// شبك السلامة على الحافة: ذراعين لبرا وسلك
function nets(b, P, skip) { const M = materials(); for (let i = 0; i < P.length; i++) { const [a, c] = [P[i], P[(i + 1) % P.length]], L = Math.hypot(c[0] - a[0], c[1] - a[1]), ux = (c[0] - a[0]) / L, uz = (c[1] - a[1]) / L, n = Math.floor(L / 3.2), an = Math.atan2(-uz, ux); if (skip?.(a, c)) continue; let ox = uz, oz = -ux; if (inside(P, (a[0] + c[0]) / 2 + ox, (a[1] + c[1]) / 2 + oz)) { ox = -ox; oz = -oz; } b.box(L, 0.08, 0.08, M.steel, (a[0] + c[0]) / 2 + ox * 1.5, TOP + 0.12, (a[1] + c[1]) / 2 + oz * 1.5, { ry: an, r: 0 }); b.box(L, 0.03, 1.4, M.dark, (a[0] + c[0]) / 2 + ox * 0.8, TOP - 0.12, (a[1] + c[1]) / 2 + oz * 0.8, { ry: an, r: 0 }); for (let k = 0; k <= n; k++) { const t = (k + 0.5) / (n + 1) * L; b.box(1.5, 0.1, 0.1, M.steel, a[0] + ux * t + ox * 0.75, TOP, a[1] + uz * t + oz * 0.75, { ry: Math.atan2(-oz, ox), r: 0 }); } } }

function numberPlate(t, w, h, col = '#e9ecee') { const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d'); g.font = '900 236px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#1c2227'; g.fillText(t, 264, 146); g.fillStyle = col; g.fillText(t, 256, 138); const x = new THREE.CanvasTexture(c); x.colorSpace = THREE.SRGBColorSpace; return new THREE.Mesh(new THREE.PlaneGeometry(w, h), std({ map: x, transparent: true, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -4 })); }

// سفينة القاعدة، مبنية للاعب. الطرف الثاني نفسها معكوسة على z
const flipped = (g, flip) => { if (flip) g.scale.z = -1; const all = new THREE.Group(); all.add(g); return all; };
// الأرقام برا المجموعة المعكوسة عشان تنقرا
const plateOn = (all, num, flip) => (w, h, x, y, z, front) => { const m = numberPlate(num, w, h); m.position.set(x, y, z * (flip ? -1 : 1)); m.rotation.y = (front ? Math.PI : 0) + (flip ? Math.PI : 0); all.add(m); };
function baseShip(side, num) {
  const M = materials(), g = new THREE.Group(), b = new Builder(), S = steel(), L = light(), flip = side === 'enemy', team = M.team[side], warm = glow(0xffb060, 2.2);
  g.add(deckTop(BASE, paintBase(num), 47, flip));
  const b1 = shrink(BASE, 0.99, 0.98, 0, 128), b2 = shrink(BASE, 0.97, 0.955, 0, 128, 4), b3 = shrink(BASE, 0.95, 0.93, 0, 128, 10); shell(b, [[BASE, TOP], [BASE, -1.3, S], [b1, -2.0, L], [b2, -4.6, S], [b3, WATER + 0.7, S], [b3, WATER - 2, keel()]]);
  nets(b, BASE, (a, c) => a[1] > 169 && c[1] > 169);
  // واجهة سفينة القاعدة: عنابر مضيئة، وشبابيك مدورة، وسلالم، وحزام لون الفريق
  for (const [x, w] of [[-42, 15], [-14, 15], [14, 15]]) { b.box(w + 1, 3.0, 0.7, S, x, -3.4, 87.0); b.box(w, 2.3, 0.5, M.dark, x, -3.4, 86.75, { r: 0 }); b.box(w - 1, 0.18, 0.12, warm, x, -2.45, 86.45, { r: 0 }); for (let i = 0; i < 5; i++) b.box(0.12, 2.3, 0.2, S, x - w / 2 + (i + 0.5) * w / 5, -3.4, 86.45, { r: 0 }); b.box(1.6, 1.0, 0.3, M.crate, x - 3, -4.0, 86.6); }
  for (let i = 0; i < 26; i++) b.box(0.34, 0.34, 0.12, i % 4 ? warm : M.dark, -62 + i * 4.1, -5.75, 89.2 - 0.1, { r: 0 });
  b.box(106, 0.45, 0.16, team, -10, -0.55, 84.95, { r: 0 });
  for (const [x, z] of [[-58, 84.2], [30, 84.2]]) { b.box(5.4, 0.3, 4, S, x, -0.7, z); b.box(4.4, 1.6, 2.4, S, x, -1.6, z + 0.9); gun(b, x, -0.5, z, 0); }
  // سفينة القاعدة: برج قيادة صغير ورا، وخلايا صواريخ، ورافعة، وأعمدة إضاءة
  block(b, 9, 3.6, 13, -63 - E, 0, 150, 0.95, S); block(b, 7, 2.8, 9, -63 - E, 3.5, 149, 0.95, L); b.box(6.9, 1.0, 9.0, M.glass, -63 - E, 5.1, 149, { r: 0 }); block(b, 4, 2.0, 4, -63 - E, 6.2, 149, 0.8, S); b.cyl(0.18, 0.3, 7, S, -63 - E, 11.4, 149, { seg: 8 }); b.box(3.6, 0.13, 0.13, S, -63 - E, 12.8, 149, { r: 0 }); b.add(new THREE.SphereGeometry(1.1, 18, 12), M.white, { x: -63 - E, y: 8.0, z: 153 });
  b.box(11, 0.7, 15, S, -62 - E, 0.4, 108); for (let i = 0; i < 24; i++) b.box(1.5, 0.14, 1.9, L, -66 - E + (i % 4) * 2.6, 0.8, 102.4 + Math.floor(i / 4) * 2.25, { r: 0 });
  for (const [x, z] of [[-55 - E, 88.5], [55 + E, 92], [-55 - E, 166], [50 + E, 166]]) { b.cyl(0.13, 0.2, 9, M.steel, x, 4.6, z, { seg: 8 }); b.box(1.8, 0.4, 0.5, M.dark, x, 9.2, z); b.box(1.6, 0.28, 0.1, M.lens, x, 9.1, z - 0.27, { r: 0 }); }
  const blink = lamp(0xff3020, -63 - E, 15.1, 149, 0.22); g.add(b.build(), blink); const all = flipped(g, flip); plateOn(all, num, flip)(10, 5, 42, -3.6, 85.6, true);
  KIT.coat(M.paint[side]); const hp = new THREE.Group(); KIT.heli(hp, 0, 0, 0.9); hp.position.set(68.5 + E, -0.28, flip ? -131 : 131); all.add(hp);
  return { group: all, blink };
}

// حاملة الطيارات: ما توصل إلا إذا استدعيتها. bridges: الجسور اللي تنفرد إذا وقفت جنب القاعدة
function carrierShip(side, num) {
  const M = materials(), g = new THREE.Group(), b = new Builder(), S = steel(), L = light(), flip = side === 'enemy', team = M.team[side], warm = glow(0xffb060, 2.2), W = 206;
  g.add(deckTop(CARRIER, paintCarrier(num), 31, flip));
  const c1 = shrink(CARRIER, 0.985, 0.9, 0, 188.5), c2 = shrink(CARRIER, 0.955, 0.66, 0, 188.5, 5), c3 = shrink(CARRIER, 0.93, 0.56, 0, 188.5, 14); shell(b, [[CARRIER, TOP], [CARRIER, -1.1, S], [c1, -2.1, S], [c2, -4.2, S], [c3, WATER + 0.7, S], [c3, WATER - 2, keel()]]);
  nets(b, CARRIER, (a, c) => a[1] < 176 && c[1] < 176); b.box(112, 0.45, 0.16, team, -18, -0.55, W + 0.05, { r: 0 });
  // عنابر الحاملة الجانبية ومدافعها
  for (const x of [-40, -2]) { b.box(15, 3.2, 1, S, x, -3.0, 203.6); b.box(13.4, 2.6, 1, M.dark, x, -3.0, 203.9, { r: 0 }); b.box(12.6, 0.2, 0.14, warm, x, -1.95, 204.45, { r: 0 }); }
  for (const [x, z, ry] of [[-81, 199, 2.2], [66, 199.2, 3.4]]) { b.cyl(2.2, 1.4, 1.5, S, x, -0.6, z, { seg: 16 }); gun(b, x, TOP, z, ry); }
  // برج الحاملة: طوابق ومركز قيادة وسارية ورادارات
  const ix = 20, iz = 200.5; block(b, 22, 4.2, 7.6, ix, 0, iz, 0.97, S); block(b, 18, 3.4, 7.0, ix - 0.5, 4.1, iz, 0.96, S); block(b, 13.5, 2.8, 8.4, ix + 1.5, 7.4, iz, 0.97, L); b.box(13.4, 1.05, 8.3, M.glass, ix + 1.5, 8.9, iz, { r: 0 }); block(b, 10, 2.5, 7.4, ix + 1.0, 10.1, iz, 0.95, S); b.box(9.9, 0.9, 7.35, M.glass, ix + 1, 11.6, iz, { r: 0 }); block(b, 6, 1.5, 5.2, ix, 12.5, iz, 0.85, L);
  for (let i = 0; i < 9; i++) for (const y of [2.2, 5.7]) b.box(0.5, 0.42, 0.1, (i + (y > 3)) % 3 ? warm : M.dark, ix - 8.4 + i * 2, y, iz - (y > 3 ? 3.55 : 3.86), { r: 0 });
  for (let i = 0; i < 4; i++) { const y = 4.2 + i * 3.1; b.box(21 - i * 3.6, 0.1, 9.6, S, ix, y, iz, { r: 0 }); for (const s of [-1, 1]) { b.box(21 - i * 3.6, 0.05, 0.05, M.steel, ix, y + 0.9, iz + s * 4.7, { r: 0 }); for (let k = 0; k < 9; k++) b.cyl(0.03, 0.03, 0.9, M.steel, ix - (21 - i * 3.6) / 2 * (1 - k / 4), y + 0.45, iz + s * 4.7, { seg: 4 }); } }
  block(b, 4.6, 6.2, 4.4, ix - 7.6, 7.2, iz + 0.3, 0.8, S); b.box(3.4, 0.5, 3.3, M.dark, ix - 7.6, 13.5, iz + 0.3);
  b.cyl(0.32, 0.55, 12, S, ix, 19.6, iz, { seg: 10 }); for (const [y, w] of [[17.4, 7], [20.6, 5], [23.4, 3.2]]) { b.box(w, 0.16, 0.16, S, ix, y, iz, { r: 0 }); b.box(0.16, 0.16, w * 0.7, S, ix, y, iz, { r: 0 }); for (const s of [-1, 1]) b.cyl(0.05, 0.05, 1.5, M.steel, ix + s * w / 2, y + 0.75, iz, { seg: 5 }); }
  b.add(new THREE.SphereGeometry(1.5, 20, 14), M.white, { x: ix + 5.6, y: 13.7, z: iz - 1.4 }); b.add(new THREE.SphereGeometry(1.0, 18, 12), M.white, { x: ix + 5.6, y: 13.3, z: iz + 2 }); b.box(3.2, 2.6, 0.3, M.dark, ix + 3.6, 14.6, iz - 3.2, { rx: 0.18 });
  b.box(6, 0.5, 0.12, team, ix + 1.5, 7.0, iz - 4.35, { r: 0 }); for (const s of [-1, 1]) KIT.mast(b, ix + s * 9.6, iz + 3, 9);
  g.add(b.build());
  const r = new Builder(); r.box(5.6, 1.9, 0.18, M.dark, 0, 0.6, 0); for (let i = 0; i < 6; i++) r.box(5.6, 0.05, 0.24, L, 0, -0.2 + i * 0.32, 0, { r: 0 }); r.cyl(0.2, 0.24, 1, S, 0, -0.5, 0.2); const spin = r.build(); spin.position.set(ix, 26.2, iz); g.add(spin);
  const blink = lamp(0xff3020, ix, 27.6, iz, 0.28), edge = []; g.add(blink);
  const bridges = new THREE.Group(); { const b = new Builder(); for (const x of [-58, -30, 0, 30]) { b.box(7, 0.18, 3.4, S, x, TOP + 0.02, 170.8, { r: 0 }); for (const s of [-1, 1]) b.box(0.18, 0.5, 3.4, M.scaffold, x + s * 3.5, 0.4, 170.8, { r: 0 }); } bridges.add(b.build()); g.add(bridges); }
  const all = flipped(g, flip), plate = plateOn(all, num, flip); plate(6.4, 3.2, ix - 6, 6, iz - 3.62, true); plate(11, 5.5, 30, -2.6, W - 0.6, false);
  return { group: all, spin, blink, bridges };
}

// ---------- مدمرة مرافقة ----------
function destroyer() {
  const M = materials(), b = new Builder(), S = steel(), L = light(), LS = 66, NS = 22, warm = glow(0xffb060, 2.2);
  const sec = (i) => { const t = i / NS, k = Math.min(1, (1 - t) / 0.46), f = k ** 0.62, st = 0.86 + 0.14 * Math.min(1, t / 0.12), rise = Math.max(0, (t - 0.55) / 0.45) ** 1.8 * 3; return { z: LS / 2 - t * LS, wd: 4.9 * f * st + 0.05, ww: 4.3 * k ** 0.95 * st + 0.03, hd: 4.3 + rise, rake: Math.max(0, t - 0.86) / 0.14 * 4.2 }; };
  const ring = (i) => { const c = sec(i); return [[0, -3.2, c.z + c.rake], [c.ww * 0.78, -2.5, c.z + c.rake * 0.9], [c.ww, 0.7, c.z + c.rake * 0.55], [c.wd, c.hd, c.z]]; }, geo = (P) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return g; };
  const skin = (lo, hi) => { const P = []; for (let i = 0; i < NS; i++) { const A = ring(i), Q = ring(i + 1); for (let j = lo; j < hi; j++) for (const s of [-1, 1]) { const v = (p) => [p[0] * s, p[1], p[2]], a1 = v(A[j]), a2 = v(A[j + 1]), b1 = v(Q[j]), b2 = v(Q[j + 1]); s > 0 ? P.push(...a1, ...b1, ...b2, ...a1, ...b2, ...a2) : P.push(...a1, ...b2, ...b1, ...a1, ...a2, ...b2); } } const e = ring(0); for (let j = lo; j < hi; j++) { const m = (p) => [-p[0], p[1], p[2]]; P.push(...e[j], ...e[j + 1], ...m(e[j + 1]), ...e[j], ...m(e[j + 1]), ...m(e[j])); } return geo(P); };
  b.add(skin(0, 2), keel(), { uv: 0.06 }); b.add(skin(2, 3), S, { uv: 0.06 }); { const P = []; for (let i = 0; i < NS; i++) { const A = sec(i), Q = sec(i + 1), y1 = A.hd - 0.25, y2 = Q.hd - 0.25; P.push(-A.wd, y1, A.z, A.wd, y1, A.z, Q.wd, y2, Q.z, -A.wd, y1, A.z, Q.wd, y2, Q.z, -Q.wd, y2, Q.z); } b.add(geo(P), deckMat(), { uv: 0.08 }); }
  block(b, 8.2, 3.4, 15, 0, 4.0, -3.5, 0.92); block(b, 6.8, 2.8, 8.5, 0, 7.3, -5.6, 0.92, L); b.box(6.1, 0.8, 7.9, M.glass, 0, 9.1, -5.7, { r: 0 }); block(b, 5.6, 0.6, 7.8, 0, 9.9, -5.4, 0.95); block(b, 3.4, 4.6, 3.4, 0, 10.4, -3.8, 0.55); block(b, 5.8, 4.4, 5.4, 0, 4.0, 9.4, 0.76); block(b, 4, 1, 3.4, 0, 8.3, 9.4, 0.9, M.dark); block(b, 7.6, 3.6, 9, 0, 4, 17.5, 0.93);
  b.cyl(0.14, 0.24, 8, S, 0, 18, -3.8, { seg: 8 }); for (const [y, w] of [[16.8, 4.4], [19, 3]]) b.box(w, 0.13, 0.13, S, 0, y, -3.8, { r: 0 }); b.add(new THREE.SphereGeometry(1, 18, 12), M.white, { y: 9, z: 14.6 }); for (const s of [-1, 1]) { b.add(new THREE.SphereGeometry(0.62, 14, 10), M.white, { x: s * 2.2, y: 11.2, z: -2.6 }); for (let i = 0; i < 7; i++) b.box(0.08, 0.36, 0.36, i % 3 ? warm : M.dark, s * 3.98, 5.9, -9.4 + i * 1.8, { r: 0 }); for (let i = 0; i < 2; i++) b.cyl(0.42, 0.42, 5.2, S, s * (0.6 + i * 0.95), 5.6, 5, { axis: 'x', rz: s * 0.35, seg: 12 }); }
  b.cyl(1.7, 1.9, 0.5, S, 0, 5.3, -18.5, { seg: 20 }); block(b, 2.8, 1.9, 3.6, 0, 5.5, -18.3, 0.7, L); b.cyl(0.15, 0.2, 6.2, M.dark, 0, 6.9, -22.6, { axis: 'z', rx: 0.14, seg: 10 }); b.box(3.6, 0.35, 4.2, M.dark, 0, 4.75, -13.2, { r: 0 }); for (let i = 0; i < 8; i++) b.box(0.72, 0.1, 0.9, L, -1.2 + (i % 4) * 0.8, 4.97, -14 + Math.floor(i / 4) * 1.5, { r: 0 });
  b.box(8, 0.08, 9.6, M.dark, 0, 4.12, 27.6, { r: 0 }); b.add(new THREE.RingGeometry(2.7, 3, 32).rotateX(-Math.PI / 2), M.white, { y: 4.18, z: 27.6 }); return b;
}

// منصة في نص البحر، وعليها يلتقون القادة إذا تعادلوا
function midPad() {
  const M = materials(), b = new Builder(), S = steel(), g = new THREE.Group(), c = document.createElement('canvas'), k = c.getContext('2d'); c.width = c.height = 1024; k.fillStyle = '#4a5053'; k.fillRect(0, 0, 1024, 1024); k.setTransform(46, 0, 0, 46, 512, 512); k.fillStyle = 'rgba(34,64,54,.8)'; k.beginPath(); k.arc(0, 0, 9.4, 0, 7); k.fill(); k.strokeStyle = WHITE; k.lineWidth = 0.4; k.beginPath(); k.arc(0, 0, 9.4, 0, 7); k.stroke(); k.strokeStyle = YELLOW; k.lineWidth = 0.5; k.beginPath(); k.arc(0, 0, 6.6, 0, 7); k.stroke(); k.fillStyle = WHITE; k.fillRect(-2.1, -2.6, 0.9, 5.2); k.fillRect(1.2, -2.6, 0.9, 5.2); k.fillRect(-1.4, -0.45, 2.8, 0.9);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const top = new THREE.Mesh(new THREE.CircleGeometry(PAD, 8, Math.PI / 8).rotateX(-Math.PI / 2), std({ map: t, roughness: 0.9 })); top.position.y = 0.0; top.receiveShadow = true; g.add(top);
  b.cyl(PAD, PAD - 0.6, 0.9, S, 0, -0.47, 0, { seg: 8, ry: Math.PI / 8 }); b.cyl(PAD - 1.4, PAD - 3.4, 1.3, S, 0, -1.5, 0, { seg: 8, ry: Math.PI / 8 });
  for (const x of [-6, 6]) for (const z of [-6, 6]) { b.cyl(0.85, 0.85, 10, M.scaffold, x, -6, z, { seg: 16 }); b.cyl(1.1, 1.1, 1.2, M.red, x, WATER + 0.6, z, { seg: 16 }); } for (const s of [-6, 6]) for (const q of [-1, 1]) { b.cyl(0.2, 0.2, 13.2, S, 0, -4.8, s, { rz: q * 1.12, seg: 8 }); b.cyl(0.2, 0.2, 13.2, S, s, -4.8, 0, { rx: q * 1.12, seg: 8 }); }
  for (let i = 0; i < 16; i++) { const a = i / 16 * 6.2832; b.cyl(0.07, 0.07, 0.24, M.lens, Math.cos(a) * 10, 0.1, Math.sin(a) * 10, { seg: 6 }); } b.box(0.8, 7, 0.1, M.scaffold, 0, -4, 10.4, { r: 0 }); g.add(b.build()); return g;
}

export function buildFleet({ quality, tools }) {
  const low = quality === 'low', root = new THREE.Group(), sea = ocean(tools, low), M = materials(); root.add(sea);
  const bases = [baseShip('player', '71'), baseShip('enemy', '68')], pad = midPad(); root.add(bases[0].group, bases[1].group, pad);
  for (const [side, num] of [['player', '71'], ['enemy', '68']]) { const c = carrierShip(side, num); root.add(c.group); Object.assign(SHIPS[side] ||= newShip(side), c); c.group.visible = false; c.group.matrixAutoUpdate = false; }
  // المرافقة تتأرجح مع الموج
  const kinds = destroyer().geometries(), ship = () => { const g = new THREE.Group(); for (const [mat, geo] of kinds) { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; g.add(m); } return g; };
  const escorts = kinds.map(([mat, geo]) => { const m = new THREE.InstancedMesh(geo, mat, ESCORTS.length); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; root.add(m); return m; }), guns = ESCORTS.map(() => new THREE.Vector3());
  // سفينة مضروبة تغرق وتحترق
  const wreck = ship(); wreck.traverse((m) => { if (m.isMesh && m.material !== M.glass) m.material = m.material === keel() ? keel() : get('burnt', () => { const x = steel().clone(); x.color.set(0x34322f); x.roughness = 0.95; return x; }); }); wreck.position.set(-84, WATER - 3.6, -34); wreck.rotation.set(0.20, 0.7, 0.30, 'YXZ'); root.add(wreck); wreck.updateMatrixWorld(true); const hot = wreck.localToWorld(new THREE.Vector3(0, 9, 2));
  // نوارس
  const gull = new THREE.BufferGeometry(); gull.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.35, -1.1, 0.25, 0.1, 0, 0, 0.35, 0, 0, -0.35, 0, 0, 0.35, 1.1, 0.25, 0.1], 3)); gull.computeVertexNormals(); const birds = new THREE.InstancedMesh(gull, new THREE.MeshBasicMaterial({ color: 0xcfc4c0, side: THREE.DoubleSide }), 10); birds.frustumCulled = false; root.add(birds); const rnd = rngOf(77), B = Array.from({ length: 10 }, () => [(rnd() - 0.5) * 120, 12 + rnd() * 14, (rnd() - 0.5) * 70, 14 + rnd() * 26, 0.12 + rnd() * 0.12, rnd() * 6.3]), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), eu = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3();
  return { root, fires: [{ x: hot.x, y: hot.y, z: hot.z, k: 0.9 }], salute(fx, audio) {
    // ثلاث طلقات من كل مدمرة، ورا بعض
    guns.forEach((g, i) => { for (let n = 0; n < 3; n++) fx.after(0.3 + n * 1.15 + i * 0.13, () => { const at = { x: g.x, y: g.y + 1, z: g.z }; fx.flash(at, 26, 0.25); for (let k = 0; k < 7; k++) fx.fire.emit({ ...at, vx: 14 + Math.random() * 10, vy: 9 + Math.random() * 7, vz: (Math.random() - 0.5) * 4, life: 0.22 + Math.random() * 0.2, size: 4, sizeEnd: 8, color: [4, 2.2, 0.9], colorEnd: [1.2, 0.3, 0.05] }); for (let k = 0; k < 14; k++) fx.smoke.emit({ x: at.x + k * 0.5, y: at.y + k * 0.35, z: at.z, vx: 5 + Math.random() * 9, vy: 3 + Math.random() * 5, vz: (Math.random() - 0.5) * 5, life: 3 + Math.random() * 2, size: 3, sizeEnd: 12, color: [0.85, 0.82, 0.80], colorEnd: [0.75, 0.72, 0.72], alpha: 0.7, drag: 1.4 }); if (i % 3 === 0) audio.airBurst(0.45 + (i % 4) * 0.1); }); });
  }, update(dt, t, game) {
    sea.material.uniforms.uTime.value = t; for (const b of bases) b.blink.visible = t % 1.4 < 0.7;
    ['player', 'enemy'].forEach((side, i) => sail(SHIPS[side], dt, t, game, sea.material.uniforms.uCar.value[i]));
    ESCORTS.forEach(([x, z, s], i) => { const k = i * 1.9; m4.compose(p.set(x, WATER + Math.sin(t * 0.55 + k) * 0.35, z), q.setFromEuler(eu.set(Math.sin(t * 0.5 + k) * 0.016, -Math.PI / 2, Math.sin(t * 0.42 + k * 2) * 0.03, 'YXZ')), sc.setScalar(s)); for (const m of escorts) m.setMatrixAt(i, m4); guns[i].set(0, 7.6, -25.8).applyMatrix4(m4); }); for (const m of escorts) m.instanceMatrix.needsUpdate = true;
    // المصاعد ترفع طيارة وتنزلها، وصحن طيارة الرادار يدور
    for (const l of LIFTS) if (l.root.parent?.parent && !l.root.userData.burnt) { const w = (t + l.ph) % 22, k = w < 5 ? 0 : w < 9 ? (w - 5) / 4 : w < 13 ? 1 : w < 17 ? 1 - (w - 13) / 4 : 0; l.o.position.y = -4.4 * k * k * (3 - 2 * k); if (l.dome) l.dome.rotation.y = t * 1.6; }
    B.forEach(([x, y, z, r, w, k], i) => { const a = t * w + k, f = 0.75 + Math.sin(t * 5 + k * 3) * 0.6 * (Math.sin(t * 0.4 + k) > 0 ? 1 : 0.15); birds.setMatrixAt(i, m4.compose(p.set(x + Math.cos(a) * r, y + Math.sin(a * 2) * 1.5, z + Math.sin(a) * r), q.setFromEuler(eu.set(0, -a - Math.PI, 0.3, 'YXZ')), sc.set(0.9, 1.5 * f, 0.9))); }); birds.instanceMatrix.needsUpdate = true;
  } };
}

// ---------- القاعدة فوق السفينة ----------
// غرفة قيادة بحرية بدل الخيمة: كبسولة حديد بأضلاع وباب محكم وشبابيك مدورة. الباب باتجاه -z مثل الخيمة
export function navalHouse(side) {
  const g = get(`house-${side}`, () => { const n = new Builder(); shelter(n, side); return n; });
  const out = new THREE.Group(); out.add(g.build()); return out;
}
function shelter(b, side) {
  const M = materials(), S = steel(), L = light(), T = M.team[side], warm = glow(0xffb060, 2.2), W = 6.6, H = 3.0, D = 8.8;
  b.box(W + 0.5, 0.3, D + 0.5, M.dark, 0, 0.15, 0, { r: 0 }); b.box(W, H, D, L, 0, 0.3 + H / 2, 0, { r: 0.14 }); b.box(W + 0.3, 0.16, D + 0.3, S, 0, H + 0.36, 0);
  for (const s of [-1, 1]) { for (let i = 0; i < 9; i++) b.box(0.12, H - 0.3, 0.16, S, s * (W / 2 + 0.03), 0.35 + H / 2, -3.9 + i * 0.975, { r: 0 }); b.box(0.06, 0.34, D, T, s * (W / 2 + 0.05), 2.95, 0, { r: 0 }); for (const z of [-2.4, 0.5, 3.4]) { b.cyl(0.36, 0.36, 0.14, S, s * (W / 2 + 0.05), 1.95, z, { axis: 'x', seg: 18 }); b.cyl(0.26, 0.26, 0.16, warm, s * (W / 2 + 0.06), 1.95, z, { axis: 'x', seg: 18 }); } }
  // الباب المحكم وممره، وسلم للسطح
  const f = -D / 2; b.box(1.5, 2.3, 0.14, S, 0, 1.45, f - 0.05, { r: 0.05 }); b.box(1.14, 1.95, 0.1, M.dark, 0, 1.4, f - 0.12, { r: 0.05 }); b.add(new THREE.TorusGeometry(0.2, 0.04, 6, 18), M.steel, { x: 0.05, y: 1.45, z: f - 0.22 }); b.box(2.4, 0.12, 1.3, S, 0, 2.85, f - 0.6); b.box(0.5, 0.14, 0.2, warm, 0, 2.74, f - 0.9, { r: 0 }); b.box(1.7, 0.16, 1.2, M.scaffold, 0, 0.12, f - 0.8);
  for (const x of [2.0, 2.5]) b.cyl(0.035, 0.035, 3.6, M.steel, x, 1.8, f - 0.12, { seg: 5 }); for (let i = 0; i < 9; i++) b.cyl(0.028, 0.028, 0.5, M.steel, 2.25, 0.4 + i * 0.38, f - 0.12, { axis: 'x', seg: 5 }); b.box(1.3, 1.0, 0.1, M.glass, -2.1, 1.95, f - 0.02, { r: 0.03 });
  // السطح: درابزين وهوائيات وقبة ومكيفات
  for (const s of [-1, 1]) { b.box(0.05, 0.05, D, M.steel, s * W / 2, 4.3, 0, { r: 0 }); b.box(W, 0.05, 0.05, M.steel, 0, 4.3, s * D / 2, { r: 0 }); for (let i = 0; i < 5; i++) b.cyl(0.03, 0.03, 0.9, M.steel, s * W / 2, 3.88, -D / 2 + i * D / 4, { seg: 4 }); }
  b.add(new THREE.SphereGeometry(0.85, 20, 14), M.white, { x: 1.5, y: 4.2, z: 2.3 }); b.cyl(0.5, 0.6, 0.4, S, 1.5, 3.6, 2.3); for (const z of [-1.6, 0.2]) { b.box(1.3, 0.7, 1.1, S, -1.7, 3.8, z); b.cyl(0.38, 0.38, 0.08, M.dark, -1.7, 4.18, z, { seg: 16 }); }
  b.cyl(0.04, 0.07, 2.2, M.steel, 0.2, 4.5, 3.6, { seg: 6 }); b.box(1.5, 0.05, 0.05, M.steel, 0.2, 5.2, 3.6, { r: 0 }); b.cyl(0.02, 0.03, 2.0, M.dark, -2.6, 4.4, 3.8, { seg: 5 });
}
// حواجز الحديد حول الساحة بدل أكياس الرمل، ومفتوحة عند المدخل
export function navalRail(side) {
  const M = materials(), S = steel(), b = new Builder(), run = (x1, z1, x2, z2) => { const L = Math.hypot(x2 - x1, z2 - z1), n = Math.round(L / 6), a = Math.atan2(-(z2 - z1), x2 - x1); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, x = x1 + (x2 - x1) * t, z = z1 + (z2 - z1) * t, w = L / n; b.box(w - 0.3, 1.15, 0.14, light(), x, 0.95, z, { ry: a, r: 0.03 }); b.box(w - 0.3, 0.13, 0.3, S, x, 1.56, z, { ry: a, r: 0 }); b.box(0.16, 1.5, 0.55, S, x1 + (x2 - x1) * i / n, 0.9, z1 + (z2 - z1) * i / n, { ry: a, r: 0 }); if (i % 3 === 1) b.box(1.2, 0.5, 0.18, M.red, x, 1.0, z, { ry: a, r: 0.04 }); } };
  { const w = 51 + E; run(-w, -35, -9, -35); run(9, -35, w, -35); run(w, 35, -w, 35); run(-w, 35, -w, -35); run(w, -35, w, 35); } for (const x of [-9, 9]) { b.box(0.7, 2.2, 0.7, S, x, 1.2, -35); b.box(0.74, 0.3, 0.74, M.team[side], x, 2.0, -35, { r: 0 }); b.box(0.3, 0.3, 0.3, M.lens, x, 2.45, -35); } return b.build();
}

// ---------- استدعاء الحاملة ----------
// تجي تبحر من ورا الضباب وتوقف جنب سفينة القاعدة، ومعها كل اللي على سطحها. وإذا تدمرت تميل وتحترق وتغرق
const LIFTS = [], SINK = 28, LANE = 34, START = -270, STOP = 0.66, EDGE = 189, ease = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const newShip = (side) => ({ side, Z: side === 'player' ? EDGE : -EDGE, mode: 'none', was: 'none', want: 0, k: 0, sunk: 0, docked: false, model: null, hits: 0, fire: [], T: new THREE.Matrix4() });
const shipOf = (side) => (SHIPS[side] ||= newShip(side)), A4 = new THREE.Matrix4(), B4 = new THREE.Matrix4(), E3 = new THREE.Euler(), P3 = new THREE.Vector3();
// بدل موقع البناء: الوقت نفسه، بس يصير مسافة تقطعها السفينة
export function summon(model, side) { const s = shipOf(side); s.mode = 'building'; s.want = 0; model.parts.jet.visible = false; return { group: model.group, spot: new THREE.Vector3(), busy: false, update(want) { s.want = want; }, dispose() {} }; }
// الحاملة وهي جاية: اللي رايح لها يميل لمكانها الحين. الحساب ما يتغير، بس اللي تشوفه
const LAST = new Map(), D3 = new THREE.Vector3();
const drift = (p) => { const s = GEN.sea && p?.target?.kind === 'air' && SHIPS[other(p.owner)]; if (!s || s.docked || !s.stay || s.was === 'none') return null; const x = p.to.x, z = p.to.z; D3.set(x, TOP, z).applyMatrix4(s.T); return { x: D3.x - x, z: D3.z - z }; };
const moved = (o, d, k, to) => { const pos = { x: o.pos.x + d.x * k, y: o.pos.y, z: o.pos.z + d.z * k }; return Object.assign(Object.create(o), { pos, prev: o.prev }, to && { to: { x: o.to.x + d.x, y: o.to.y, z: o.to.z + d.z } }); };
// الطائرة تروح لها وترجع لمسارها، وقنبلتها تنزل عليها
const pull = (p) => { if (p.kind === 'BOMB') return 1; if (p.kind !== 'JET') return ease(0.1, 1, p.t); const s = p.t * p.dur, L = p.leaveAt; return ease(2, 11.5, L ? Math.min(s, L) : s) * (L ? 1 - ease(L + 0.3, L + 5, s) : 1); };
export function shipView(list, S) {
  if (!GEN.sea) return list; if (LAST.size > 60) LAST.clear();
  return list.map((o) => { const p = o.target ? o : S.projectiles.find((q) => q.id === o.targetId), d = drift(p); if (!d) return o; const v = moved(o, d, pull(p) * (o === p ? 1 : Math.min(1, o.t)), o === p); v.prev = LAST.get(o.id) || v.pos; LAST.set(o.id, v.pos); return v; });
}
export function shipEvent(e) { const d = drift(e.proj); return d ? { ...e, proj: moved(e.proj, d, pull(e.proj), true), ...(e.itc?.targetId === e.proj.id && e.type !== 'intercept_launch' && { itc: moved(e.itc, d, pull(e.proj)) }) } : e; }
export function sinkCarrier(model) { const s = SHIPS[model.side]; if (s) s.mode = 'sink'; }

// قاطرتين تدفها للرصيف: تطلع معها وهي تقرب، وتبعد إذا وقفت
function tugs(side) {
  const M = materials(), S = steel(), out = side === 'player' ? 1 : -1, g = new THREE.Group(), b = get('tug', () => { const n = new Builder(); n.box(3.8, 2.2, 9.4, S, 0, 0.3, 0, { r: 0.7 }); n.box(4.0, 0.4, 9.6, M.red, 0, 1.45, 0, { r: 0.15 }); n.box(2.7, 2.1, 3.2, M.white, 0, 2.6, 0.6); n.box(2.76, 0.75, 3.26, M.glass, 0, 3.1, 0.6, { r: 0 }); n.box(2.9, 0.18, 3.4, M.red, 0, 3.75, 0.6); n.cyl(0.42, 0.48, 2.0, M.dark, 0, 2.7, 3.0, { seg: 12 }); n.cyl(0.05, 0.05, 2.4, M.steel, 0, 4.9, 0.4, { seg: 5 }); for (let i = 0; i < 4; i++) n.cyl(0.5, 0.5, 0.4, M.tire, -1.35 + i * 0.9, 1.1, -4.8, { axis: 'z', seg: 14 }); return n; });
  g.boats = [-46, 44].map((x) => { const o = b.build(); o.position.x = x; o.rotation.y = out > 0 ? 0 : Math.PI; g.add(o); return o; }); return g;
}
// أماكن الضربات على السطح: كل ضربة لها حرقها ونارها ودخانها. أول وحدة وين ينزل السلاح
const SPOTS = [[-34, 182, 1], [-10, 186, 0.8], [-54, 179, 0.8], [40, 183, 0.7], [-68, 192, 0.6], [16, 178, 0.6]];
function scars(s) {
  if (s.marks) return; const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), rnd = rngOf(91);
  for (let i = 0; i < 90; i++) { const a = rnd() * 6.28, d = rnd() ** 1.6 * 78, r = 10 + rnd() * 34, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(8,7,6,.34)'); q.addColorStop(1, 'rgba(8,7,6,0)'); g.fillStyle = q; g.fillRect(0, 0, 256, 256); }
  g.fillStyle = 'rgba(2,2,2,.96)'; g.beginPath(); for (let i = 0; i < 26; i++) { const a = i / 26 * 6.28, d = 20 + rnd() * 17; g[i ? 'lineTo' : 'moveTo'](128 + Math.cos(a) * d, 128 + Math.sin(a) * d); } g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = get('scar', () => std({ map: t, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }));
  s.marks = SPOTS.map(([x, z, k], i) => { const o = new THREE.Group(), d = new THREE.Mesh(new THREE.PlaneGeometry(17 * k, 15 * k).rotateX(-Math.PI / 2), m); d.position.y = TOP + 0.05; d.renderOrder = 1; const b = new Builder(), M = materials(); for (let n = 0; n < 7; n++) { const a = n * 0.9 + i; b.box(1.5 + rnd(), 0.12, 0.7 + rnd() * 0.8, M.charred, Math.cos(a) * 2.6 * k, TOP + 0.35, Math.sin(a) * 2.4 * k, { ry: -a, rz: 0.5 + rnd() * 0.7, r: 0 }); } o.add(d, b.build()); o.rotation.y = i * 1.3; o.position.set(x, 0, z * Math.sign(s.Z)); o.visible = false; s.group.add(o); return o; });
}

function sail(s, dt, t, game, wake) {
  const g = s.model, live = !!g?.parent?.parent, mode = live ? s.mode : 'none', out = Math.sign(s.Z), fx = game?.effects; let sinking = false; scars(s);
  if (!s.tug) { s.tug = tugs(s.side); s.group.parent?.add(s.tug); }
  if (mode !== s.was) {
    if (mode === 'sink') { s.sunk = s.was === 'none' ? 99 : 0; s.boom = 0; }
    if (mode === 'building') { s.next = s.was === 'sink' && s.sunk < SINK; if (!s.next) { s.k = 0; s.sunk = 0; } }
    if (mode === 'active' && s.was !== 'building') { s.k = 1; s.sunk = 0; s.next = false; }
    if (mode === 'none') { s.k = 0; s.sunk = 0; s.next = false; }
    s.was = mode;
  }
  if (mode === 'sink' || s.next) { s.sunk += dt * (s.next ? Math.max(1, (SINK - s.sunk) / 5) : 1); sinking = s.sunk < SINK; if (s.next && s.sunk > SINK - 0.2) { s.next = sinking = false; s.sunk = 0; s.k = 0; } }
  // الوقت يصير مسافة، وسرعتها لها حد: حتى لو سرّعتها ما تنط
  else if (mode === 'building') s.k += Math.max(0, Math.min(0.075, (s.want - s.k) * 1.6)) * dt; else if (mode === 'active') s.k = Math.min(1, s.k + Math.max(0.03, Math.min(0.09, (1 - s.k) * 1.2)) * dt);
  const show = mode !== 'none' && (sinking || (mode !== 'sink' && !s.next)), was = s.docked; s.docked = show && !sinking && s.k > 0.985;
  if (s.docked && !was) s.free = 0; if (s.docked && !was && s.side === 'player' && s.came) game?.audio.ship(0.05, false); s.came = show && !s.docked;
  // طيارة راجعة وما لقت حاملتها: تختفي قبل ما توصل الموية
  if (!s.docked && game) for (const p of game.state.projectiles) if (p.kind === 'JET' && p.owner === s.side && p.pos.y < 12) { const v = game.projVis.get(p.id); if (v) v.mesh.visible = false; }
  s.group.visible = show; if (g) g.visible = show && !s.next; wake.set(0, s.Z, 0); s.tug.visible = false; if (!show) { s.fire.length = 0; return; }

  // المشوار: تبحر في خط بعيد شوي عن القاعدة وتهدي لين توقف، ثم القاطرات تدفها على جنب لين تلصق
  const go = Math.min(1, s.k / STOP), side = ease(STOP - 0.04, 0.985, s.k), slow = 1 - go, q = s.sunk, move = s.docked ? 0 : 1;
  let x = START * slow ** 1.9, z = out * LANE * (1 - side), y = Math.sin(t * 0.8) * 0.12 * move, roll = out * Math.sin(Math.PI * side) * 0.012 + Math.sin(t * 0.6) * 0.004 * move, pitch = Math.sin(t * 0.7) * 0.0035 * move, yaw = out * 0.05 * Math.sin(Math.PI * side) * (1 - side);
  if (sinking) { x = s.stay[0] - 0.16 * Math.max(0, q - 6) ** 1.75; z = s.stay[1]; roll = out * (0.05 * ease(5, 11, q) + 0.36 * ease(10, 25, q)); pitch = 0.03 * ease(6, 12, q) + 0.25 * ease(12, 25, q); y = -1.6 * ease(6, 14, q) - 66 * ease(13, SINK, q) ** 1.7; yaw = 0; } else s.stay = [x, z];
  s.T.makeTranslation(x, y + WATER, s.Z + z).multiply(A4.makeRotationFromEuler(E3.set(roll, yaw, pitch, 'YXZ'))).multiply(B4.makeTranslation(0, -WATER, -s.Z));
  s.group.matrix.copy(s.T); s.group.matrixWorldNeedsUpdate = true; wake.set(x, s.Z + z, sinking ? (1 + 0.3 * ease(7, 15, q)) * (1 - ease(20, SINK - 0.3, q)) : 1);
  if (g && !s.next) { const p = g.parent.position; g.matrixAutoUpdate = false; g.matrix.copy(A4.makeTranslation(-p.x, -p.y, -p.z)).multiply(s.T).multiply(B4.makeTranslation(p.x, p.y, p.z)); g.matrixWorldNeedsUpdate = true; }
  const alive = !sinking || q < 9; if (alive) s.spin.rotation.y = t * 1.1; s.blink.visible = alive && t % 1.4 < 0.7;
  s.free = s.docked ? (s.free || 0) + dt : 0; const plank = ease(0.4, 3, s.free); s.bridges.visible = plank > 0.01 && !sinking; s.bridges.scale.z = Math.max(0.01, plank); s.bridges.position.z = 172.5 * (1 - Math.max(0.01, plank));

  // القاطرات
  const back = ease(1, 11, s.free), join = ease(STOP - 0.2, STOP - 0.02, s.k); if (!sinking && join > 0.01 && back < 0.99) { s.tug.visible = true; s.tug.boats.forEach((o, i) => { const gap = 5.2 + (1 - join) * 50 + back * 90; o.position.set(x + (i ? 44 : -46) - (1 - join) * 30 - back * 60, WATER - 0.6 + Math.sin(t * 1.1 + i * 2) * 0.2, s.Z + z + out * (17.5 + gap)); o.rotation.z = Math.sin(t * 0.9 + i) * 0.03;
    if (fx && dt > 0 && side > 0.02 && side < 0.99 && Math.random() < dt * 22 * fx.q) fx.smoke.emit({ x: o.position.x + (Math.random() - 0.5) * 3, y: WATER + 0.4, z: o.position.z + out * 5.5, vx: 0, vy: 0.8, vz: out * 5, life: 1.6, size: 2, sizeEnd: 6, color: [0.86, 0.9, 0.94], colorEnd: [0.75, 0.82, 0.88], alpha: 0.22, drag: 1.2 }); }); }
  // تطلع من ضباب، ما تطلع من ولا شي
  if (fx && dt > 0 && !sinking && s.k < 0.12) { s.mist = (s.mist || 0) + dt * 26 * fx.q; while (s.mist > 1) { s.mist--; fx.smoke.emit({ x: x + (Math.random() - 0.35) * 210, y: WATER + 3 + Math.random() * 24, z: s.Z + z + (Math.random() - 0.5) * 60, vx: 3, vy: 0.4, vz: 0, life: 3.5 + Math.random() * 2.5, size: 34, sizeEnd: 62, color: [0.62, 0.56, 0.56], colorEnd: [0.60, 0.52, 0.50], alpha: 0.32, drag: 0.4 }); } }
  damage(s, fx, sinking, q, dt, game);
}

// كل ضربة تفتح مكانها بس: لهب صغير ودخان خفيف يثقل مع الوقت. وإذا انتهت، النار تنتشر على السطح وبعدها تميل وتغرق
function damage(s, fx, sinking, q, dt, game) {
  const air = game?.state.sides[s.side].air, lost = sinking ? 3 : air && (s.was === 'active' || s.was === 'building') ? Math.max(0, 3 - air.hp) : 0, n = sinking ? 3 + Math.floor(Math.min(3, Math.max(0, q - 2.5) / 2.2)) : lost;
  s.marks.forEach((m, i) => { m.visible = i < n; if (i < n) s.fire[i] = (s.fire[i] || 0) + dt; }); s.fire.length = Math.min(s.fire.length, n); if (!fx || !(dt > 0)) return;
  for (let i = 0; i < n; i++) {
    const [sx, sz, k] = SPOTS[i], grow = ease(0, 7, s.fire[i]), p = P3.set(sx, TOP + 0.4, sz * Math.sign(s.Z)).applyMatrix4(s.T); if (p.y < WATER + 0.3) continue;
    const heavy = (sinking ? 1 : 0.42 + lost * 0.12) * k, X = p.x, Y = p.y, Z = p.z;
    s.acc ||= []; s.acc[i] = (s.acc[i] || 0) + dt * (5 + 13 * heavy * grow) * Math.max(0.5, fx.q); while (s.acc[i] > 1) { s.acc[i]--; const w = 1 + 2.2 * heavy * grow; fx.smoke.emit({ x: X + (Math.random() - 0.5) * w * 2, y: Y + 1, z: Z + (Math.random() - 0.5) * w * 2, vx: -2.6 + Math.random(), vy: 4.5 + Math.random() * 4 + heavy * 3, vz: (Math.random() - 0.5) * 1.6, life: 4.5 + Math.random() * 3.5, size: 1.6 + 2.2 * heavy * grow, sizeEnd: 9 + 13 * heavy * grow, color: heavy > 0.7 ? [0.075, 0.07, 0.068] : [0.17, 0.16, 0.155], colorEnd: [0.34, 0.32, 0.31], alpha: 0.42 + 0.28 * heavy, drag: 0.55 }); }
    if (Math.random() < dt * 26 * Math.max(0.5, fx.q) * (0.5 + heavy * grow)) fx.fire.emit({ x: X + (Math.random() - 0.5) * 3 * k, y: Y + 0.3, z: Z + (Math.random() - 0.5) * 3 * k, vx: -1, vy: 3 + Math.random() * 4, vz: 0, life: 0.45 + Math.random() * 0.5, size: 1.1 + 1.5 * heavy * grow, sizeEnd: 0.6, color: [2.8, 1.35, 0.42], colorEnd: [0.9, 0.16, 0.03], drag: 1 });
  }
  if (!sinking) return;
  // انفجارات متباعدة من داخلها
  for (const [i, at] of [3.4, 7.2, 11.5, 15.5].entries()) if (q >= at && s.boom <= i) { s.boom = i + 1; const [sx, sz] = SPOTS[[1, 3, 4, 5][i]], p = P3.set(sx, 1.5, sz * Math.sign(s.Z)).applyMatrix4(s.T); if (p.y > WATER) { fx.explosion({ x: p.x, y: p.y, z: p.z }, 0.42 + i * 0.1, { ground: false }); game.audio.explosion(s.side === 'player' ? 0.35 : 0.75, 0.75); } }
}

// طيارة رادار: مروحتين وصحن كبير فوقها، وأجنحتها مطوية
function radarPlane(side) {
  const M = materials(), b = new Builder(), P = light(), T = M.team[side]; b.lathe([[0.001, 6.2], [0.35, 5.9], [0.8, 5], [1.0, 3.6], [1.0, -1], [0.7, -4], [0.3, -6.2], [0.001, -6.3]], P, 0, 2.0, 0, 20, { uv: 0.16 }); b.box(1.3, 0.55, 1.2, M.glass, 0, 2.75, -4.5 + 0.1, { rx: -0.3 });
  b.box(7.4, 0.3, 2.3, P, 0, 2.75, -1, { r: 0.1 }); for (const s of [-1, 1]) { b.cyl(0.55, 0.42, 3.8, P, s * 2.7, 2.6, -1.6, { axis: 'z', seg: 16 }); b.lathe([[0.001, 0.5], [0.24, 0], [0.24, -0.1]], M.dark, s * 2.7, 2.6, -3.6, 12); for (let k = 0; k < 6; k++) b.box(0.22, 1.7, 0.05, M.dark, s * 2.7 + Math.sin(k * 1.047) * 0.85, 2.6 + Math.cos(k * 1.047) * 0.85, -3.6, { rz: -k * 1.047, ry: 0.3, r: 0 }); b.box(0.28, 1.7, 5.4, P, s * 3.75, 2.9, 1.9, { r: 0.1 }); b.box(0.3, 0.6, 0.9, T, s * 3.76, 2.9, 3, { r: 0 }); b.cyl(0.32, 0.32, 0.25, M.tire, s * 2.7, 0.35, -0.6, { axis: 'x' }); b.cyl(0.08, 0.08, 1.8, M.steel, s * 2.7, 1.3, -0.6); }
  b.box(6, 0.18, 1.5, P, 0, 2.5, 5.4); for (const x of [-3, -1.1, 1.1, 3]) b.box(0.14, 2.0, 1.4, P, x, 2.9, 5.6); b.cyl(0.28, 0.28, 0.2, M.tire, 0, 0.3, -4.4, { axis: 'x' }); b.cyl(0.07, 0.07, 1.2, M.steel, 0, 0.9, -4.4); b.box(0.5, 1.2, 1.4, P, 0, 3.5, 0.4);
  const g = b.build(), d = new Builder(); d.lathe([[0.001, 0.4], [2.2, 0.28], [3.4, 0], [2.2, -0.28], [0.001, -0.4]], P, 0, 0, 0, 36, { rx: Math.PI / 2 }); d.box(6.2, 0.06, 0.7, M.dark, 0, 0.36, 0, { r: 0 }); const dome = d.build(); dome.position.set(0, 4.45, 0.4); g.add(dome); return { g, dome };
}

// ---------- المطار على الحاملة ----------
// اللي على سطح الحاملة: مقاتلات واقفة ومعدات وبرج توجيه، وتمشي معها. نفس أجزاء المطار العادي عشان باقي اللعبة
export function seaAirfield(side, team, tag, level) {
  const M = materials(), P = M.paint[side], out = side === 'player' ? 1 : -1, g = new THREE.Group(), part = (key, f) => { const b = get(`sea-${key}-${side}`, () => { const n = new Builder(); f(n); return n; }); return b.build(); };
  const base = part('base', (b) => {
    const cart = (x, z, m) => { b.box(2.6, 0.5, 1.3, m, x, 0.65, z); b.box(0.9, 0.5, 1.2, m, x + 0.7, 1.1, z); for (const s of [-1, 1]) for (const e of [-0.8, 0.8]) b.cyl(0.26, 0.26, 0.22, M.tire, x + e, 0.4, z + s * 0.6, { axis: 'z', seg: 12 }); };
    if (!E) { cart(-34, out * 9.4, M.scaffold); cart(-20, out * 10, M.white); } cart(2, out * 9.6, M.scaffold); cart(44, out * 9.8, M.red);
    if (!E) for (const x of [-27, -24]) { b.box(2.4, 0.3, 1.4, M.paintDark, x, 0.6, out * 9.6); for (const e of [-0.4, 0.4]) b.cyl(0.2, 0.2, 2.2, M.white, x, 0.95, out * 9.6 + e, { axis: 'x', seg: 10 }); }
    // عاكس عادم الإقلاع
    for (let i = 0; i < 3; i++) b.box(0.25, 2.3, 2.6, M.steel, -57.5, 1.1, -2.9 + i * 2.9, { rz: 0.5 });
  });
  const hangar = new THREE.Group(); hangar.add(part('hangar', (b) => { for (let i = 0; i < 6; i++) b.box(1.5, 0.8, 1, M.crate, -10 + (i % 3) * 1.7, 0.55 + Math.floor(i / 3) * 0.82, 1.4); b.box(5, 2.3, 2.4, P, -16, 1.3, 1.6); b.box(5.1, 0.2, 2.5, M.paintDark, -16, 2.5, 1.6); for (let i = 0; i < 4; i++) b.cyl(0.36, 0.36, 1.05, i % 2 ? M.red : P, 8 + i * 0.8, 0.7, 2.4, { seg: 14 }); }));
  hangar.position.set(-48, 0, out * 18);
  const spots = level === 2 ? [[-70, 15.6], [-58, 16.4], [-13, 16.4]] : level ? [[-70, 15.6], [-58, 16.4], [-26, 16.4], [-15, 16.4]] : [[-70, 15.6], [-58, 16.4]]; for (const [i, [x, z]] of spots.entries()) { const j = drawJet(i % 2 ? 'jet3' : 'jet1', side); j.position.set(x, 1.62, out * z); j.rotation.y = out > 0 ? 0.35 : Math.PI - 0.35; j.userData.glow && (j.userData.glow.visible = false); if (j.userData.bomb) j.userData.bomb.visible = false; j.position.x += 48; j.position.z -= out * 18; hangar.add(j); }
  // مستوى قاعدة جوية: مصعد على الحافة يرفع طيارة من تحت السطح. ومطار حربي: مروحيتين وطيارة رادار وإضاءة على طول المدرج
  let lift = null, dome = null;
  if (level) {
    lift = new THREE.Group(); lift.add(part('lift', (b) => { b.box(15, 0.5, 9, deckMat(), -4, TOP - 0.26, out * 28.8, { r: 0 }); for (const s of [-1, 1]) { b.box(15, 0.04, 0.4, M.scaffold, -4, TOP + 0.02, out * 28.8 + s * 4.2, { r: 0 }); b.box(0.5, 1.4, 8.6, steel(), -4 + s * 6.4, -0.9, out * 28.8); } })); const j = drawJet('jet4', side); j.position.set(-4, 1.62, out * 28.6); j.rotation.y = out > 0 ? 0 : Math.PI; for (const k of ['glow', 'bomb']) if (j.userData[k]) j.userData[k].visible = false; lift.add(j); g.add(lift);
  }
  if (level === 2) {
    KIT.coat(P); KIT.heli(hangar, 96, out * -3.4, out > 0 ? 0.4 : Math.PI - 0.4); const e = radarPlane(side); e.g.position.set(48 - 30, TOP, out * -3); e.g.rotation.y = out > 0 ? 0.3 : Math.PI - 0.3; hangar.add(e.g); dome = e.dome;
    base.add(part('lights', (b) => { for (let i = 0; i < 14; i++) for (const s of [-1, 1]) { b.box(0.9, 0.12, 0.3, M.scaffold, -78 + i * 11, TOP + 0.08, s * 6.2, { r: 0 }); b.box(0.7, 0.1, 0.2, glow(0x50ff90, 3.2), -78 + i * 11, TOP + 0.18, s * 6.2, { r: 0 }); } for (const x of [-79, -33, 2, 56]) { b.cyl(0.14, 0.22, 11, M.steel, x, 5.6, out * 21.6, { seg: 8 }); b.box(3, 0.8, 0.5, M.dark, x, 11.2, out * 21.4); b.box(2.8, 0.6, 0.1, M.lens, x, 11.1, out * 21.1, { r: 0 }); } }));
  }
  const tower = new THREE.Group(); tower.position.set(36, 0, out * 19); tower.add(part('tower', (b) => { for (let i = 0; i < 3; i++) b.box(3.2, 1.5, 3.2, light(), 0, 0.85 + i * 1.5, 0, { r: 0 }); b.box(4.2, 0.3, 4.2, steel(), 0, 4.8, 0); b.box(3.7, 1.7, 3.7, M.glass, 0, 5.8, 0, { r: 0.05 }); b.box(4.4, 0.3, 4.4, P, 0, 6.8, 0); b.cyl(0.05, 0.07, 3.4, M.dark, 1.2, 8.6, 1.2, { seg: 5 }); b.box(0.14, 2.6, 1.6, M.dark, -2.4, 3.2, 0); for (let i = 0; i < 4; i++) b.box(0.06, 0.3, 0.3, i ? M.lens : M.red, -2.5, 2.3 + i * 0.55, 0, { r: 0 }); }));
  const l = lamp(0xff3030, 0, 7.2, 0, 0.26); tower.add(l);
  const tiles = new THREE.Object3D(); const jet = makeJet(team); jet.position.set(-48, 1.62, 0); jet.userData.glow.visible = false;
  g.add(base, hangar, tower, tiles, jet); for (let i = LIFTS.length - 1; i >= 0; i--) if (!LIFTS[i].root.parent) LIFTS.splice(i, 1); if (lift) LIFTS.push({ root: g, o: lift, dome, ph: out > 0 ? 0 : 9 });
  const model = shipOf(side); model.model = g; model.mode = 'active';
  return { group: g, side, tag: `sea-${tag}`, parts: { hangar, tower, lamp: l, jet, runway: new THREE.Object3D(), tiles, base } };
}
