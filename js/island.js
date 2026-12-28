// خريطة الجزيرة: كل قاعدة على جزيرتها، وبينهم بحر. شواطئ ونخيل وغابات، وسفينة حربية جانحة، ورصيف قدام كل قاعدة.
// الجزيرة فيها مكان القاعدة والمطار مستوي، والتلال من |x| 88 وطالع أو ورا المطار.
import * as THREE from 'three';
import { E, pull } from './layout.js';
import { materials, dataTex, normalTex, tileNoise } from './textures.js';
import { Builder } from './models.js';

const rngOf = (a) => () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const SEA = -1.25;
// جزر صغيرة: مكانها ونصف قطرها وارتفاعها
const ISLETS = [[-134, 40, 20, 13], [98, -30, 20, 12], [-78, -14, 9, 2.2], [76, 20, 10, 2.4], [148, 60, 26, 26], [-160, -52, 30, 32], [-250, 40, 60, 60], [270, -90, 70, 70], [210, 30, 20, 30], [-330, -180, 80, 80], [390, 160, 90, 95], [-420, 190, 90, 85]];
export const islandHeight = ({ fbm, ridge, smooth }) => (x, z) => {
  const ax = Math.abs(pull(x)), az = Math.abs(z), n = (fbm(x * 0.022 + 5, z * 0.022 + 9) - 0.48);
  const e = (1 - ((ax / 130) ** 4 + (Math.abs(az - 168) / 93) ** 4) ** 0.25) * 90 + n * 22 * smooth(60, 100, Math.max(ax, 170 - az));
  let h = e < 0 ? Math.max(-14, SEA + e * 0.17) : SEA + (0 - SEA) * smooth(0, 12, e);
  if (e > 6) { const hill = Math.max(smooth(80, 112, ax), smooth(226, 246, az)) * smooth(4, 34, e); h += hill * (5 + ridge(x * 0.021 + 3, z * 0.021) * 42 + fbm(x * 0.09, z * 0.09) * 6) + smooth(74, 84, ax) * fbm(x * 0.08, z * 0.08) * 1.4; }
  for (const [cx, cz, r, t] of ISLETS) { const d = Math.hypot(x - cx, z - cz); if (d > r * 2.2) continue; const k = 1 - d / r + n * 0.9; const y = k < 0 ? Math.max(-14, SEA + k * r * 0.22) : SEA + smooth(0, 0.22, k) * 1.6 + smooth(0.12, 0.85, k) * t * (0.55 + ridge(x * 0.03 + cx, z * 0.03) * 0.9); h = Math.max(h, y); }
  return h;
};

export const ISLAND_GROUND = `
  float slope=1.-wn.y, y=vWP.y, ax=max(abs(vWP.x)-${E.toFixed(1)},0.), az=abs(vWP.z);
  gR=smoothstep(.27,.48,slope+(r1.r-.5)*.34)*smoothstep(-.6,1.5,y);
  vec3 beach=vec3(.80,.68,.49)*(.74+s1.r*.26+s2.r*.20)*mix(.92,1.06,s3.b);
  float wet=1.-smoothstep(-1.15,-.62,y+(s2.b-.5)*.25); beach*=1.-wet*.42; if(y<-1.3) beach=mix(beach,vec3(.42,.44,.36),.35);
  vec3 grass=mix(vec3(.105,.165,.045),vec3(.23,.27,.085),s2.r*.6+r2.r*.5)*(.6+r2.g*.7)*mix(.85,1.2,s3.b);
  float px=vWP.x+sin(vWP.z*.05)*1.5, path=az<112.?1.-smoothstep(3.2,6.5,abs(px)):0.;
  float g=smoothstep(-.22,.02,y+(s1.b-.5)*.4)*smoothstep(.40,.56,s3.b*.62+s1.b*.35+(y>.6?.35:0.)+smoothstep(52.,64.,ax)*.12)*(1.-path);
  vec3 sand=mix(beach,grass,clamp(g,0.,1.));
  float d=abs(abs(px)-1.25), ru=az<112.&&y>-.9?(1.-smoothstep(.22,.6,d))*(.6+s2.r*.5):0.; sand*=1.-ru*.3;
  vec3 rk=mix(vec3(.13,.115,.10),vec3(.36,.32,.27),r1.g)*(.35+r1.r*.8+r2.r*.45); rk=mix(rk,grass,smoothstep(.62,.8,wn.y+(r2.b-.5)*.4)*.8);
  gRough=mix(.95,.35,wet*(1.-gR));
  diffuseColor.rgb*=mix(sand,rk,gR);
  float fade=1.-smoothstep(50.,280.,length(vViewPosition));
  gH=mix((s1.g*.07+s2.g*.03+g*r2.r*.35-ru*.12)*fade*(1.-wet*.7),(r1.r*2.4+r2.r*.6*fade),gR);`;

export const SEA_SKY = `
  vec3 sky(vec3 d){
    float h=max(d.y,0.), mu=max(dot(d,sunDir),0.);
    vec3 c=mix(vec3(.66,.80,.88),vec3(.27,.52,.80),1.-exp(-h*5.)); c=mix(c,vec3(.085,.24,.55),1.-exp(-h*1.9));
    c+=vec3(1.,.82,.58)*pow(mu,7.)*.22+vec3(1.,.9,.7)*pow(mu,70.)*.6;
    if(d.y>.012){
      vec2 p=d.xz/(d.y+.13); float n=fb(p*1.25+uTime*.005+21.), cov=smoothstep(.54,.72,n), l=fb((p+sunDir.xz*.13)*1.25+uTime*.005+21.), thin=fb(p*vec2(.5,2.)+5.);
      vec3 lit=mix(vec3(1.3,1.26,1.2),vec3(.55,.62,.72),clamp((l-.46)*3.2,0.,1.)); lit+=vec3(1.,.8,.5)*pow(mu,12.)*.5;
      float f=smoothstep(.012,.14,d.y); c=mix(c,vec3(1.,1.02,1.04),smoothstep(.5,.9,thin)*.25*f); c=mix(c,lit,cov*.9*f);
    }
    c+=vec3(60.,52.,40.)*smoothstep(.99975,.99990,dot(d,sunDir))*uDisc;
    c=mix(c,vec3(.10,.27,.36),smoothstep(0.,-.09,d.y));
    return c; }`;

export const TROPIC = {
  sun: new THREE.Vector3(-0.58, 0.60, 0.38).normalize(), color: 0xffecd2, power: 4.1, exposure: 0.86, sat: 0.86,
  fog: 0xa9c8d8, near: 220, far: 1700,
  smoke: { amb: [0.30, 0.35, 0.42], lit: [1.15, 1.02, 0.88] }, dust: [[0.74, 0.65, 0.49], [0.82, 0.74, 0.58]],
};

// البحر: لونه من عمق القاع، ويعكس السما، ورغوة عند الشاطئ
function ocean(height, tools, low) {
  const N = 256, S = 440, data = new Uint8Array(N * N * 4); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const h = height((i / (N - 1) - 0.5) * S, (j / (N - 1) - 0.5) * S * 1.4), v = Math.max(0, Math.min(255, ((SEA - h) / 12 + 0.1) * 230)), o = (j * N + i) * 4; data[o] = v; data[o + 3] = 255; }
  const bed = new THREE.DataTexture(data, N, N); bed.magFilter = bed.minFilter = THREE.LinearFilter; bed.needsUpdate = true;
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: true, uniforms: { sunDir: { value: TROPIC.sun.clone() }, uTime: { value: 0 }, uDisc: { value: 0 }, tBed: { value: bed }, uFog: { value: new THREE.Color(TROPIC.fog) }, uRange: { value: new THREE.Vector2(TROPIC.near, TROPIC.far) } },
    vertexShader: 'varying vec3 vP; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `varying vec3 vP; uniform sampler2D tBed; uniform vec3 uFog; uniform vec2 uRange; ${tools}${SEA_SKY}
      float wave(vec2 p){ float t=uTime; return fb3(p*.055+vec2(t*.10,t*.05))*1.5+fb3(p*.19+vec2(-t*.16,t*.13))*.55+vn(p*.75+vec2(t*.5,-t*.35))*.10${low ? '' : '+vn(p*2.1+vec2(-t*.9,t*.7))*.035'}; }
      void main(){
        vec3 V=cameraPosition-vP; float dist=length(V); V/=dist; vec2 p=vP.xz; float e=.35+dist*.004;
        float h0=wave(p), hx=wave(p+vec2(e,0.)), hz=wave(p+vec2(0.,e)); float amp=1./(1.+dist*.006);
        vec3 N=normalize(vec3(-(hx-h0)/e*amp,1.,-(hz-h0)/e*amp));
        vec2 uv=p/vec2(${S.toFixed(1)},${(S * 1.4).toFixed(1)})+.5; float deep=12.; if(uv.x>0.&&uv.x<1.&&uv.y>0.&&uv.y<1.) deep=mix((texture2D(tBed,uv).r*255./230.-.1)*12.,12.,smoothstep(.44,.5,max(abs(uv.x-.5),abs(uv.y-.5))));
        float dz=max(deep,0.);
        vec3 body=mix(vec3(.12,.50,.47),vec3(.018,.20,.28),smoothstep(.3,5.5,dz)); body=mix(body,vec3(.008,.075,.14),smoothstep(4.,12.,dz)); body*=.75+.35*smoothstep(.7,1.6,h0); body*=mix(.8,1.2,fb3(p*.012));
        float F=.02+.98*pow(clamp(1.-dot(N,V),0.,1.),5.); vec3 R=reflect(-V,N); R.y=abs(R.y);
        vec3 col=mix(body,min(sky(R),vec3(1.6))*.9,F*.85); vec3 H=normalize(V+sunDir); float sp=pow(max(dot(N,H),0.),420.); col+=vec3(1.,.9,.7)*sp*9.;
        float fr=vn(p*.9+uTime*.25)*.6+vn(p*2.6-uTime*.3)*.4, sw=sin(uTime*.7+vn(p*.05)*9.)*.5+.5;
        float foam=(1.-smoothstep(.05,.42+sw*.35,dz+(fr-.5)*.55))+smoothstep(.10,.0,abs(dz-(1.0+sw*.8))-.02)*smoothstep(.45,.7,fr)*.7; foam+=smoothstep(1.62,1.95,h0+fr*.12)*smoothstep(2.,8.,dz)*.35*amp; foam=clamp(foam,0.,1.);
        col=mix(col,vec3(.93,.97,1.),foam*(.45+fr*.55));
        float a=clamp(.16+dz*.36,0.,1.); a=max(max(a,F),foam*.9)*smoothstep(-.25,.02,deep);
        col=mix(col,uFog,smoothstep(uRange.x,uRange.y,dist)); gl_FragColor=vec4(col,a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`.replace('float wave(', 'float fb3(vec2 p){ float a=.5,s=0.; for(int i=0;i<3;i++){ s+=a*vn(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return s; }\n float wave(') });
  const m = new THREE.Mesh(new THREE.CircleGeometry(1850, 64).rotateX(-Math.PI / 2), mat); m.position.y = SEA; m.renderOrder = 1; return m;
}

function palmGeo(seed, fronds) {
  const rnd = rngOf(seed), P = [], C = [], quad = (a, b, c, d, ca, cb) => { P.push(...a, ...c, ...b, ...a, ...d, ...c); C.push(...ca, ...cb, ...ca, ...ca, ...cb, ...cb); };
  const lean = 0.10 + rnd() * 0.10, at = (t) => [lean * t * t, t * 0.92, lean * 0.3 * t], S = 6;
  for (let k = 0; k < 7; k++) for (let i = 0; i < S; i++) { const t1 = k / 7, t2 = (k + 1) / 7, r = (t) => 0.026 * (1 - t * 0.45) + (t < 0.05 ? 0.012 : 0), q = (t, j) => { const c = at(t), a = (j / S) * 6.2832; return [c[0] + Math.cos(a) * r(t), c[1], c[2] + Math.sin(a) * r(t)]; }, v = k % 2 ? 0.8 : 1.1; quad(q(t1, i), q(t1, i + 1), q(t2, i + 1), q(t2, i), [0.24 * v, 0.17 * v, 0.11 * v], [0.30 * v, 0.22 * v, 0.14 * v]); }
  const T = at(1); for (let f = 0; f < fronds; f++) {
    const a = (f / fronds) * 6.2832 * 2.0 + rnd() * 0.4, up = f < fronds / 2 ? 0.16 : 0.03, L = 0.40 + rnd() * 0.10, dx = Math.cos(a), dz = Math.sin(a), n = 6, at2 = (t) => [T[0] + dx * L * t * (1 - t * 0.12), T[1] + up * t * 2.1 - 0.40 * t * t, T[2] + dz * L * t * (1 - t * 0.12)];
    for (let k = 0; k < n; k++) { const t1 = k / n, t2 = (k + 1) / n, w = (t) => 0.075 * Math.sin(Math.min(1, t * 1.05 + 0.10) * Math.PI) ** 0.7 + 0.004, p1 = at2(t1), p2 = at2(t2), g = 0.75 + rnd() * 0.5, c1 = [0.075 * g, 0.16 * g, 0.03 * g], c2 = [0.16 * g, 0.24 * g, 0.05 * g];
      for (const s of [-1, 1]) { const o = (p, t) => [p[0] - dz * s * w(t), p[1] - w(t) * 0.55, p[2] + dx * s * w(t)]; if (s > 0) quad(p1, p2, o(p2, t2), o(p1, t1), c1, c2); else quad(o(p1, t1), o(p2, t2), p2, p1, c2, c1); } }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); return g;
}
// شجرة غابة: كتلة أوراق مكسّرة
function bushGeo(detail, noise, seed) { const g = new THREE.IcosahedronGeometry(1, detail), a = g.attributes.position, C = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i), d = 0.62 + noise(x * 2.3 + seed + 9, z * 2.3 + y * 2.1 + 9) * 0.62; a.setXYZ(i, x * d, y * d * 0.85, z * d); const v = 0.45 + (y * 0.5 + 0.5) * 0.7 + d * 0.15 - 0.1; C.set([0.10 * v, 0.17 * v, 0.045 * v], i * 3); } const N = g.attributes.normal; for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i) + 0.25, z = a.getZ(i), l = Math.hypot(x, y, z) || 1; N.setXYZ(i, x / l, y / l, z / l); } g.setAttribute('color', new THREE.BufferAttribute(C, 3)); return g; }
// ورق كثيف: بقع فاتحة وغامقة وبروز
function leaves() { const n = 256, f = tileNoise(n, 26, 881, 3), k = tileNoise(n, 9, 882, 4), h = new Float32Array(n * n); const map = dataTex(n, (i, p) => { const v = Math.max(0, f[i] * 0.75 + k[i] * 0.55 - 0.32), l = 0.35 + v * 1.35; p[0] = Math.min(255, 215 * l); p[1] = Math.min(255, 225 * l); p[2] = Math.min(255, 190 * l); h[i] = v * 1.6; }, true); const nm = normalTex(n, h, 4); for (const t of [map, nm]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(5, 3); } return { map, normalMap: nm }; }

export function buildIsland({ quality, height, noise, rocks, ground, tools }) {
  const low = quality === 'low', M = materials(), root = new THREE.Group(), rnd = rngOf(4040), color = new THREE.Color(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), eu = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3();
  const many = (geo, mat, list, shadow = true) => { if (!list.length) return null; const im = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((o, i) => { im.setMatrixAt(i, m4.compose(p.set(o.x, o.y, o.z), q.setFromEuler(eu.set(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ')), sc.set(...o.s))); if (o.v) im.setColorAt(i, color.setRGB(...o.v)); }); im.castShadow = shadow && !low; im.receiveShadow = true; im.computeBoundingSphere(); root.add(im); return im; };
  const sea = ocean(height, tools, low); root.add(sea);
  const leaf = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, side: THREE.DoubleSide }), jungle = new THREE.MeshStandardMaterial({ ...leaves(), vertexColors: true, roughness: 0.9 });
  const split = (geo, mat, list, sh) => { const B = {}; for (const o of list) (B[`${o.x > 0}${o.z > 0}`] ||= []).push(o); for (const k in B) many(geo, mat, B[k], sh); };
  const camp = (x, z) => Math.abs(x) < 77 + E && Math.abs(z) > 90 && Math.abs(z) < 224;

  // نخيل على الشواطئ وحول القواعد
  const palms = [palmGeo(3, 13), palmGeo(8, 12)], L = [[], []]; let n = 0, g = 0; while (n < (low ? 110 : 300) && g++ < 9000) { const x = (rnd() - 0.5) * 290, z = (rnd() - 0.5) * 540, y = height(x, z); if (y < -0.75 || y > 9 || camp(x, z) || (Math.abs(x) < 12 && Math.abs(z) < 100) || (Math.abs(z) < 92 && Math.abs(x) < 60 && rnd() < 0.55)) continue; const h = (Math.abs(x) < 64 && Math.abs(z) < 95 ? 6.2 : 8.5) * (0.8 + rnd() * 0.5), v = 0.8 + rnd() * 0.45; L[n % 2].push({ x, z, y: y - 0.15, ry: rnd() * 6.3, s: [h * 1.05, h, h * 1.05], v: [v, v, v * 0.9] }); n++; }
  L.forEach((l, i) => split(palms[i], leaf, l, true));
  // غابة على التلال
  const T = [[], []]; n = g = 0; while (n < (low ? 420 : 1500) && g++ < 24000) { const far = n > (low ? 300 : 1050), x = (rnd() - 0.5) * (far ? 900 : 290), z = (rnd() - 0.5) * (far ? 640 : 540), y = height(x, z); if (y < 1.1 || camp(x, z) || (far && Math.abs(x) < 165) || Math.hypot(height(x + 2, z) - y, height(x, z + 2) - y) > 2.6) continue; const s = far ? 4 + rnd() * 5 : 1.6 + rnd() ** 2 * 3.2, v = 0.7 + rnd() * 0.75; T[n % 2].push({ x, z, y: y + s * 0.25, ry: rnd() * 6.3, s: [s * 1.15, s * (0.8 + rnd() * 0.5), s * 1.15], v: [v * (0.85 + rnd() * 0.5), v, v * 0.8] }); n++; }
  T.forEach((l, i) => split(bushGeo(quality === 'high' ? 3 : low ? 1 : 2, noise, i * 7), jungle, l, quality === 'high'));
  // شجيرات واطية على طرف الرمل
  const S = []; n = g = 0; while (n < (low ? 70 : 260) && g++ < 6000) { const x = (rnd() - 0.5) * 230, z = (rnd() - 0.5) * 500, y = height(x, z); if (y < -0.35 || y > 4 || (Math.abs(x) < 58 + E && Math.abs(z) > 90 && Math.abs(z) < 172) || (Math.abs(x) < 74 && Math.abs(z) > 160 && Math.abs(z) < 222) || Math.abs(x) < 8) continue; const s = 0.35 + rnd() * 0.75, v = 0.9 + rnd() * 0.7; S.push({ x, z, y: y + s * 0.2, ry: rnd() * 6.3, s: [s * 1.3, s * 0.8, s * 1.3], v: [v, v, v * 0.7] }); n++; } many(bushGeo(2, noise, 30), jungle, S);
  // صخور على الشاطئ وفي البحر، وأعمدة صخر بعيدة
  rocks.forEach((geo, v) => { const l = []; let k = 0; while (l.length < (low ? 26 : 70) && k++ < 2500) { const x = (rnd() - 0.5) * 300, z = (rnd() - 0.5) * 520, y = height(x, z); if (y < -3.2 || y > 1.2 || camp(x, z) || Math.abs(x) < 14) continue; const s = 0.4 + rnd() ** 4 * (Math.abs(x) > 70 ? 6 : 2.2); l.push({ x, z, y: y - s * 0.15, rx: rnd() * 0.7, ry: rnd() * 6.3, rz: rnd() * 0.7, s: [s * (0.8 + rnd() * 0.6), s * (0.6 + rnd() * 0.6), s] }); } if (v === 0) for (const [x, z, s] of [[-124, -6, 7], [-131, 4, 11], [118, 44, 9], [124, 36, 13], [-140, 62, 12], [150, -66, 14]]) l.push({ x, z, y: SEA + s * 0.3, ry: x * 0.37, s: [s * 0.7, s * 2.0, s * 0.8] }); many(geo, ground, l); });

  // رصيف خشب قدام كل قاعدة، وزورقين مربوطين
  const wood = M.crate, b = new Builder(), LEN = 30; for (let i = 0; i < LEN; i++) b.box(4.4, 0.14, 0.92, wood, 0, 0.12, -i, { ry: (rnd() - 0.5) * 0.03, r: 0 }); for (const s of [-1, 1]) { b.box(0.22, 0.26, LEN, wood, s * 1.9, -0.06, -LEN / 2 + 0.5, { r: 0 }); for (let i = 0; i < 8; i++) { b.cyl(0.17, 0.2, 5.4, wood, s * 2.2, -1.8, -i * 4.1, { seg: 8 }); if (i > 3) b.cyl(0.2, 0.2, 0.08, M.bag, s * 2.2, 0.62, -i * 4.1, { seg: 8 }); } }
  const pier = b.build(); pier.position.set(0, 0, 87); root.add(pier); const p2 = pier.clone(); p2.rotation.y = Math.PI; p2.position.z = -87; root.add(p2);
  const hull = (len, w, h, sharp) => { const s = new THREE.Shape(); s.moveTo(-w / 2, len / 2); s.lineTo(w / 2, len / 2); s.lineTo(w / 2, -len * sharp); s.quadraticCurveTo(w / 2 * 0.9, -len * 0.42, 0, -len / 2); s.quadraticCurveTo(-w / 2 * 0.9, -len * 0.42, -w / 2, -len * sharp); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 8 }).rotateX(Math.PI / 2).translate(0, h, 0), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const k = 0.62 + 0.38 * (a.getY(i) / h); a.setX(i, a.getX(i) * k); if (a.getZ(i) < 0) a.setZ(i, a.getZ(i) * (0.88 + 0.12 * (a.getY(i) / h))); } g.computeVertexNormals(); return g; };
  const boat = new Builder(); boat.add(hull(6.4, 2.2, 1.1, 0.12), M.paint.player, { y: -0.35 }); boat.box(1.7, 0.1, 4.4, M.crate, 0, 0.76, 0.6, { r: 0 }); boat.box(1.4, 0.95, 1.3, M.steel, 0, 1.25, 0.2); boat.box(1.3, 0.4, 0.06, M.glass, 0, 1.5, -0.48, { r: 0 }); boat.box(0.5, 0.9, 0.5, M.dark, 0, 0.9, 3.2); boat.cyl(0.03, 0.03, 1.7, M.steel, 0.5, 2.3, 0.4, { seg: 5 });
  const boats = [[3.7, 66, 0.08], [-3.8, 71, -0.05], [-3.8, -68, 3.1], [3.7, -63, 3.2]].map(([x, z, ry], i) => { const m = boat.build(); m.position.set(x, SEA + 0.1, z); m.rotation.y = ry; m.userData.ph = i * 1.7; root.add(m); return m; });
  // سفينة حربية جانحة: مدفع قدام، وبرج قيادة ورادار، وصواريخ، ومهبط ورا
  const navy = new THREE.MeshStandardMaterial({ normalMap: M.concrete.normalMap, normalScale: new THREE.Vector2(0.25, 0.25), color: 0x76828c, roughness: 0.7, metalness: 0.25, side: THREE.DoubleSide }), keel = navy.clone(), deckM = navy.clone(); keel.color.set(0x7a2f26); keel.roughness = 0.9; deckM.color.set(0x59636b);
  const ship = new Builder(), LS = 66, NS = 22, sec = (i) => { const t = i / NS, k = Math.min(1, (1 - t) / 0.46), f = k ** 0.62, st = 0.86 + 0.14 * Math.min(1, t / 0.12), rise = Math.max(0, (t - 0.55) / 0.45) ** 1.8 * 3.0; return { z: LS / 2 - t * LS, wd: 4.9 * f * st + 0.05, ww: 4.3 * k ** 0.95 * st + 0.03, hd: 4.3 + rise, rake: Math.max(0, t - 0.86) / 0.14 * 4.2 }; };
  const ring = (i) => { const c = sec(i); return [[0, -3.2, c.z + c.rake], [c.ww * 0.78, -2.5, c.z + c.rake * 0.9], [c.ww, 0.7, c.z + c.rake * 0.55], [c.wd, c.hd, c.z]]; }, skin = (lo, hi) => { const P = []; for (let i = 0; i < NS; i++) { const A = ring(i), Q = ring(i + 1); for (let j = lo; j < hi; j++) for (const s of [-1, 1]) { const v = (p) => [p[0] * s, p[1], p[2]], a1 = v(A[j]), a2 = v(A[j + 1]), b1 = v(Q[j]), b2 = v(Q[j + 1]); s > 0 ? P.push(...a1, ...b1, ...b2, ...a1, ...b2, ...a2) : P.push(...a1, ...b2, ...b1, ...a1, ...a2, ...b2); } } const e = ring(0); for (let j = lo; j < hi; j++) { const [p1, p2] = [e[j], e[j + 1]], m = (p) => [-p[0], p[1], p[2]]; P.push(...p1, ...p2, ...m(p2), ...p1, ...m(p2), ...m(p1)); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return g; };
  ship.add(skin(0, 2), keel, { uv: 0.06 }); ship.add(skin(2, 3), navy, { uv: 0.06 }); { const P = []; for (let i = 0; i < NS; i++) { const A = sec(i), Q = sec(i + 1), y1 = A.hd - 0.25, y2 = Q.hd - 0.25; P.push(-A.wd, y1, A.z, A.wd, y1, A.z, Q.wd, y2, Q.z, -A.wd, y1, A.z, Q.wd, y2, Q.z, -Q.wd, y2, Q.z); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); ship.add(g, deckM, { uv: 0.08 }); }
  // كتلة بجوانب مايلة: عرضها وارتفاعها وطولها، وكم تضيق فوق
  const block = (w, h, d, x, y, z, t = 0.82, mat = navy) => { const g = new THREE.BoxGeometry(w, h, d), a = g.attributes.position; for (let i = 0; i < a.count; i++) if (a.getY(i) > 0) { a.setX(i, a.getX(i) * t); a.setZ(i, a.getZ(i) * (0.5 + t / 2)); } g.computeVertexNormals(); ship.add(g, mat, { x, y: y + h / 2, z, uv: 0.08 }); };
  block(8.2, 3.4, 15, 0, 4.0, -3.5, 0.86); block(6.6, 2.8, 8.5, 0, 7.3, -5.6, 0.84); block(5.8, 0.75, 7.6, 0, 8.5, -5.9, 0.97, M.glass); block(5.4, 0.4, 7.6, 0, 9.95, -5.4, 0.95); block(3.2, 4.2, 3.2, 0, 10.2, -3.6, 0.55); block(5.8, 4.4, 5.4, 0, 4.0, 9.4, 0.72); block(4.0, 1.0, 3.4, 0, 8.3, 9.4, 0.9, M.dark); block(7.6, 3.6, 9, 0, 4.0, 17.5, 0.9);
  ship.cyl(0.14, 0.24, 8, navy, 0, 17.6, -3.6, { seg: 8 }); for (const [y, w] of [[16.4, 4.4], [18.6, 3.0]]) ship.box(w, 0.13, 0.13, navy, 0, y, -3.6, { r: 0 }); ship.box(3.6, 1.5, 0.2, M.dark, 0, 15.2, -4.9, { ry: 0.5, rx: -0.12 }); ship.add(new THREE.SphereGeometry(1.0, 18, 12), M.white, { x: 0, y: 9.0, z: 14.6 }); for (const s of [-1, 1]) ship.add(new THREE.SphereGeometry(0.62, 14, 10), M.white, { x: s * 2.2, y: 10.9, z: -3.0 });
  // المدفع والصواريخ والزوارق والمهبط
  ship.cyl(1.7, 1.9, 0.5, navy, 0, 5.3, -18.5, { seg: 20 }); block(2.8, 1.9, 3.6, 0, 5.5, -18.3, 0.66); ship.cyl(0.15, 0.2, 6.2, M.dark, 0, 6.9, -22.6, { axis: 'z', rx: 0.14, seg: 10 }); ship.box(3.6, 0.35, 4.2, M.dark, 0, 4.75, -13.2, { r: 0 }); for (let i = 0; i < 8; i++) ship.box(0.72, 0.1, 0.9, navy, -1.2 + (i % 4) * 0.8, 4.97, -14.0 + Math.floor(i / 4) * 1.5, { r: 0 });
  for (const s of [-1, 1]) { for (let i = 0; i < 2; i++) ship.cyl(0.42, 0.42, 5.2, navy, s * (0.6 + i * 0.95), 5.6, 5.0, { axis: 'x', rz: s * 0.35, seg: 12 }); ship.box(0.9, 0.7, 4.4, M.red, s * 4.1, 6.0, 1.6, { r: 0.2 }); for (let i = 0; i < 24; i++) { const c = sec(Math.min(NS, i * 0.9)); ship.cyl(0.03, 0.03, 0.9, M.steel, s * (c.wd - 0.12), c.hd + 0.15, c.z, { seg: 4 }); } }
  ship.box(8.0, 0.08, 9.6, M.dark, 0, 4.12, 27.6, { r: 0 }); ship.add(new THREE.RingGeometry(2.7, 3.0, 32).rotateX(-Math.PI / 2), M.white, { y: 4.18, z: 27.6 }); for (const [w, d, x] of [[0.35, 2.6, -0.8], [0.35, 2.6, 0.8], [1.6, 0.35, 0]]) ship.box(w, 0.03, d, M.white, x, 4.17, 27.6, { r: 0 });
  // آثار الضربة: فتحة محروقة في جنبها، وبرج محترق، وألواح ملوية
  for (const s of [-1, 1]) { const c = sec(12.5); for (let i = 0; i < 9; i++) { const a = i * 0.7, k = i ? 1.5 : 0; ship.box(0.5, 1.5 + (i % 3) * 0.5, 2.2 + (i % 2), M.charred, s * (c.wd - 0.1), 2.7 + Math.sin(a) * k * 0.8, c.z + Math.cos(a) * k * 1.6, { rx: a, r: 0 }); } }
  block(6.3, 2.2, 6.2, 0, 7.4, 8.6, 0.7, M.charred); for (let i = 0; i < 16; i++) ship.box(0.9 + rnd() * 1.6, 0.1, 0.8 + rnd() * 1.4, i % 3 ? M.charred : navy, (rnd() - 0.5) * 7.4, 4.5 + rnd() * 1.2, 1 + rnd() * 12, { rx: rnd() * 1.6, ry: rnd() * 3, rz: rnd(), r: 0 });
  const wreck = ship.build(); wreck.position.set(-94, SEA - 0.9, 16); wreck.rotation.set(0.105, 0.95, 0.27, 'YXZ'); root.add(wreck); wreck.updateMatrixWorld(); const hot = wreck.localToWorld(new THREE.Vector3(0, 9.6, 8.6));
  // رقم السفينة على مقدمتها
  { const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d'); x.font = '900 118px Arial, sans-serif'; x.textAlign = 'center'; x.fillStyle = '#20262b'; x.fillText('707', 132, 108); x.fillStyle = '#f2f4f5'; x.fillText('707', 128, 104); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -4 });
    for (const s of [-1, 1]) { const A = ring(15.2), Q = ring(18.2), v = (r, k) => { const [p1, p2] = [r[2], r[3]]; return [(p1[0] + (p2[0] - p1[0]) * k + 0.05) * s, p1[1] + (p2[1] - p1[1]) * k, p1[2] + (p2[2] - p1[2]) * k]; }, [l, r] = s > 0 ? [A, Q] : [Q, A], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...v(l, 0.38), ...v(r, 0.38), ...v(r, 0.86), ...v(l, 0.38), ...v(r, 0.86), ...v(l, 0.86)], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], 2)); g.computeVertexNormals(); wreck.add(new THREE.Mesh(g, m)); } }

  // نوارس تدور فوق البحر
  const gull = new THREE.BufferGeometry(); gull.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.35, -1.1, 0.25, 0.1, 0, 0, 0.35, 0, 0, -0.35, 0, 0, 0.35, 1.1, 0.25, 0.1], 3)); gull.computeVertexNormals(); const birds = new THREE.InstancedMesh(gull, new THREE.MeshBasicMaterial({ color: 0xeef2f4, side: THREE.DoubleSide }), 14); birds.frustumCulled = false; root.add(birds); const B = Array.from({ length: 14 }, () => [(rnd() - 0.5) * 90, 14 + rnd() * 16, (rnd() - 0.5) * 60, 14 + rnd() * 26, 0.12 + rnd() * 0.12, rnd() * 6.3]);
  return { root, fires: [{ x: hot.x, y: hot.y, z: hot.z, k: 0.6 }], update(dt, t) {
    sea.material.uniforms.uTime.value = t; for (const o of boats) { const k = o.userData.ph; o.position.y = SEA + 0.1 + Math.sin(t * 0.9 + k) * 0.13; o.rotation.z = Math.sin(t * 0.8 + k) * 0.05; o.rotation.x = Math.cos(t * 0.65 + k) * 0.03; }
    B.forEach(([x, y, z, r, w, k], i) => { const a = t * w + k, f = 0.75 + Math.sin(t * 5 + k * 3) * 0.6 * (Math.sin(t * 0.4 + k) > 0 ? 1 : 0.15); birds.setMatrixAt(i, m4.compose(p.set(x + Math.cos(a) * r, y + Math.sin(a * 2) * 1.5, z + Math.sin(a) * r), q.setFromEuler(eu.set(0, -a - Math.PI, 0.3, 'YXZ')), sc.set(0.9, 1.5 * f, 0.9))); }); birds.instanceMatrix.needsUpdate = true;
  } };
}
