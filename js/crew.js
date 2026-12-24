// طاقم القيادة: ضباط بوجوه منحوتة وأصابع ومفاصل. نعطي اليد والقدم والنظرة مكان، والجسم يلحقها بثقل مثل الناس.
import * as THREE from 'three';
import { Builder } from './models.js';
import { tileNoise, normalTex } from './textures.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), DOWN = V(0, -1, 0), once = {}, get = (k, f) => (once[k] ||= f());
const std = (o) => new THREE.MeshStandardMaterial(o), g2 = (x, y, a, b) => Math.exp(-(x * x) / (a * a) - (y * y) / (b * b)), hash = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
const UP = 0.29, FORE = 0.265, THIGH = 0.43, SHIN = 0.42;

// جسم من مقاطع بيضاوية فوق بعض: [الارتفاع، نص العرض، نص العمق، إزاحة العمق]. fold: ثنيات قماش [قوتها، كثرتها، مكانها، وسعها]
function loft(rows, seg = 14, sq = 2, fold) {
  if (fold) { const fine = [], n = rows.length - 1, N = Math.max(12, Math.round((rows[n][0] - rows[0][0]) / 0.014)); for (let i = 0; i <= N; i++) { const y = rows[0][0] + (rows[n][0] - rows[0][0]) * i / N; let k = 0; while (k < n - 1 && y > rows[k + 1][0]) k++; const a = rows[k], b = rows[k + 1], u = (y - a[0]) / (b[0] - a[0] || 1), s = u * u * (3 - 2 * u); fine.push([y, ...[1, 2, 3, 4].map((c) => (a[c] || 0) + ((b[c] || 0) - (a[c] || 0)) * s)]); } rows = fine; seg = Math.max(seg, 22); }
  const P = [], id = [], n = seg + 1;
  for (const [y, a, c, dz = 0, dx = 0] of rows) for (let i = 0; i <= seg; i++) {
    const t = (i / seg) * Math.PI * 2, u = Math.cos(t), w = Math.sin(t), q = 2 / sq; let r = 1; if (fold) for (const [amp, f, at, wide] of fold) r += amp * Math.exp(-(((y - at) / wide) ** 2)) * Math.sin(y * f + Math.sin(t * 2 + at * 9) * 1.5 + Math.sin(t * 3 + 1) * 0.7);
    P.push(dx + Math.sign(u) * Math.abs(u) ** q * a * r, y, dz + Math.sign(w) * Math.abs(w) ** q * c * r);
  }
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < seg; i++) { const k = j * n + i; id.push(k, k + n, k + 1, k + 1, k + n, k + n + 1); }
  return seam(P, id, n, rows.length);
}
function seam(P, id, n, m, col) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); if (col) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(id); g.computeVertexNormals();
  const N = g.attributes.normal; for (let j = 0; j < m; j++) { const a = j * n, b = a + n - 1, v = V().fromBufferAttribute(N, a).add(V().fromBufferAttribute(N, b)).normalize(); N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z); } return g;
}
const ball = (r, s = [1, 1, 1], a = 14, b = 10) => new THREE.SphereGeometry(r, a, b).scale(...s);

// الراس: جمجمة ثم حفر العيون وعظمة الحاجب والخد والأنف والشفايف والذقن
const SKULL = [[-0.113, 0.004, 0.004, 0.05], [-0.108, 0.026, 0.024, 0.046], [-0.095, 0.043, 0.044, 0.034], [-0.07, 0.056, 0.066, 0.02], [-0.04, 0.064, 0.082, 0.009], [0, 0.07, 0.09, 0.002], [0.04, 0.0745, 0.0965, -0.004], [0.075, 0.0725, 0.0945, -0.008], [0.105, 0.057, 0.077, -0.01], [0.122, 0.034, 0.047, -0.01], [0.13, 0.003, 0.004, -0.01]], LOW = -0.113, TALL = 0.243;
const ring = (y) => { let i = 0; while (i < SKULL.length - 2 && y > SKULL[i + 1][0]) i++; const p0 = SKULL[Math.max(0, i - 1)], p1 = SKULL[i], p2 = SKULL[i + 1], p3 = SKULL[Math.min(SKULL.length - 1, i + 2)], u = (y - p1[0]) / (p2[0] - p1[0]), cat = (c) => 0.5 * (2 * p1[c] + (p2[c] - p0[c]) * u + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * u * u + (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * u ** 3); return [Math.max(0.002, cat(1)), Math.max(0.002, cat(2)), cat(3)]; };
const spin = (u) => { const t = u * Math.PI * 2 - Math.PI; return t - 0.62 * Math.sin(t); }; // نقاط وتفاصيل أكثر قدام عند الوجه
const clamp1 = (v) => Math.min(1, Math.max(0, v));
// كثافة الشعر: شارب، ولحية تبدأ من السوالف وتنزل للذقن
const tash = (x, y, m) => g2(m - 0.011, y + 0.0415 + m * 0.12, 0.017, 0.0052) * clamp1((0.034 - m) / 0.006);
const jaw = (x, y, m) => clamp1((-0.046 + Math.max(0, m - 0.027) * 1.15 - y) / 0.006) * clamp1(clamp1((m - 0.0235 - Math.max(0, y + 0.06) * 0.3) / 0.005) + clamp1((-0.0675 - y) / 0.004) + g2(x, y + 0.0675, 0.006, 0.004));
const WIDE = [1, 1.045, 0.96, 1.02], NOSE = [1, 1.16, 0.88, 1.08];
function skullGeo(f, beard, mustache, age) {
  return get(`head${f}${!!beard}${!!mustache}${age}`, () => {
    const nu = 76, nv = 76, P = [], UV = [], id = [], wide = WIDE[f], nose = NOSE[f];
    for (let j = 0; j <= nv; j++) {
      const y = LOW + TALL * (j / nv), [a, c, dz] = ring(y);
      for (let n = 0; n <= nu; n++) {
        const th = spin(n / nu), s = Math.sin(th), k = Math.cos(th); let x = Math.sign(s) * Math.abs(s) ** 0.93 * a * wide, z = dz + Math.sign(k) * Math.abs(k) ** 0.93 * c; const m = Math.abs(x), front = Math.max(0, k) ** 0.6;
        let d = 0.0118 * nose * g2(x, y - 0.006, 0.0088, 0.024) + 0.0215 * nose * g2(x, y + 0.021, 0.0105, 0.0125) + 0.0092 * g2(m - 0.0128, y + 0.0272, 0.006, 0.0066) - 0.0055 * g2(m - 0.0065, y + 0.0345, 0.0035, 0.0025) - 0.0125 * g2(m - 0.031, y - 0.012, 0.0158, 0.0108) + 0.0062 * g2(m - 0.029, y - 0.0335, 0.02, 0.0072) + 0.005 * g2(m - 0.049, y + 0.011, 0.015, 0.014) - 0.0048 * g2(m - 0.043, y + 0.044, 0.013, 0.02) + 0.0022 * g2(m - 0.031, y + 0.0045, 0.014, 0.005);
        // شفة فوق بقوسها، وشفة تحت أعرض، وخط بينهم ينزل عند الزوايا
        const line = -0.0548 - m * 0.05; d += 0.0052 * g2(x, y - line - 0.0048 + (m < 0.004 ? 0.0006 : 0), 0.0205, 0.0036) + 0.0066 * g2(x, y - line + 0.0056, 0.017, 0.0044) - 0.0052 * g2(x, y - line, 0.0235, 0.0014) - 0.0019 * g2(x, y + 0.0415, 0.0035, 0.005) + 0.0012 * g2(m - 0.0055, y + 0.0425, 0.002, 0.005) - 0.0036 * g2(x, y + 0.0712, 0.018, 0.0045) + 0.0072 * g2(x, y + 0.09, 0.018, 0.0115) - 0.0025 * g2(m - 0.0265, y + 0.056, 0.004, 0.006);
        d -= (0.0014 + age * 0.0018) * g2(m - (0.0205 + (-0.026 - y) * 0.42), 0, 0.0024, 1) * g2(0, y + 0.041, 1, 0.012); if (mustache) d += 0.0042 * tash(x, y, m); if (beard) d += 0.0046 * jaw(x, y, m);
        z += d * front; x += Math.sign(x) * 0.0045 * g2(z - 0.02, y + 0.058, 0.03, 0.022); P.push(x, y, z); UV.push(n / nu, j / nv);
      }
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const q = j * (nu + 1) + i, w = q + nu + 1; id.push(q, q + 1, w, q + 1, w + 1, w); }
    const g = seam(P, id, nu + 1, nv + 1); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); return g;
  });
}
// جلد الوجه: لون مو متساوي، ومسام، وحمرة على الخد والأنف، وتجاعيد، وشعر الحاجب والشارب واللحية شعرة شعرة
function faceMat(f, tone, hairTone, beard, mustache, age) {
  return get(`face${f}-${tone}-${hairTone}-${!!beard}${!!mustache}${age}`, () => {
    const n = 512, W = 1024, col = document.createElement('canvas'), bmp = document.createElement('canvas'); col.width = col.height = bmp.width = bmp.height = W;
    const small = document.createElement('canvas'), low = document.createElement('canvas'); small.width = small.height = low.width = low.height = n; const g = small.getContext('2d'), h = low.getContext('2d'), I = g.createImageData(n, n), H = h.createImageData(n, n), big = tileNoise(n, 7, 31 + f, 4), pore = tileNoise(n, 120, 41 + f, 2), base = new THREE.Color(SKIN[tone]).convertLinearToSRGB().toArray(), wide = WIDE[f];
    for (let j = 0; j < n; j++) {
      const y = LOW + TALL * (1 - (j + 0.5) / n), [a] = ring(y);
      for (let i = 0; i < n; i++) {
        const th = spin((i + 0.5) / n), s = Math.sin(th), x = Math.sign(s) * Math.abs(s) ** 0.93 * a * wide, m = Math.abs(x), fr = Math.cos(th) > 0 ? 1 : 0, k = j * n + i, o = k * 4, line = -0.0548 - m * 0.05;
        const lip = fr * clamp1(1.7 * (g2(x, y - line - 0.0042, 0.0195, 0.0036) + g2(x, y - line + 0.0054, 0.0175, 0.0047)) - 0.35), seamL = fr * g2(x, y - line, 0.0235, 0.0011), red = fr * (0.55 * g2(x, y + 0.022, 0.014, 0.013) + 0.5 * g2(m - 0.046, y + 0.018, 0.018, 0.016) + 0.25 * g2(x, y + 0.092, 0.014, 0.01)), sock = fr * g2(m - 0.03, y - 0.0125, 0.0175, 0.0115), bag = fr * g2(m - 0.029, y + 0.0015, 0.0125, 0.0028), nos = fr * g2(m - 0.0062, y + 0.0345, 0.0033, 0.0019), fold = fr * g2(m - (0.0205 + (-0.026 - y) * 0.42), 0, 0.0014, 1) * g2(0, y + 0.041, 1, 0.012), shave = fr * clamp1(jaw(x, y, m) + tash(x, y, m) + 0.7 * g2(x, y + 0.0725, 0.012, 0.006));
        let crease = 0; if (age) { crease = fr * (g2(x, 0, 0.034, 1) * [0.05, 0.0585, 0.067].reduce((q, v) => q + g2(0, y - v - Math.cos(x * 90) * 0.0012, 1, 0.0007), 0) + g2(m - 0.052, 0, 0.007, 1) * [0.004, 0.0115, 0.019].reduce((q, v, e) => q + g2(0, y - v - (e - 1) * (m - 0.045) * 0.55, 1, 0.0006), 0) + g2(m - 0.005, y - 0.035, 0.0009, 0.0055)); }
        const v = 0.88 + (big[k] - 0.5) * 0.22 + (pore[k] - 0.5) * 0.13, dark = (1 - sock * 0.3) * (1 - bag * 0.12) * (1 - nos * 0.8) * (1 - fold * 0.26) * (1 - seamL * 0.62) * (1 - crease * 0.34) * (1 - shave * (hairTone === 1 ? 0.1 : 0.17)); let R = base[0] * v * dark, G = base[1] * v * dark, B = base[2] * v * dark;
        G *= 1 - red * 0.13; B *= 1 - red * 0.15; R *= 1 - shave * 0.05; R = R * (1 - lip * 0.55) + lip * 0.55 * 0.56 * v * dark * (0.8 + base[0] * 0.4); G = G * (1 - lip * 0.62) + lip * 0.62 * 0.3 * v * dark * (0.7 + base[1] * 0.6); B = B * (1 - lip * 0.62) + lip * 0.62 * 0.265 * v * dark * (0.7 + base[2] * 0.6);
        I.data[o] = R * 255; I.data[o + 1] = G * 255; I.data[o + 2] = B * 255; I.data[o + 3] = 255; H.data[o] = H.data[o + 1] = H.data[o + 2] = 255 * clamp1(0.55 + (pore[k] - 0.5) * 0.3 - crease * 0.35 - fold * 0.25 - (lip > 0.2 ? Math.abs(Math.sin(x * 2600)) * 0.09 : 0)); H.data[o + 3] = 255;
      }
    }
    g.putImageData(I, 0, 0); h.putImageData(H, 0, 0); const c = col.getContext('2d'), e = bmp.getContext('2d'); for (const [t, src] of [[c, small], [e, low]]) { t.imageSmoothingQuality = 'high'; t.drawImage(src, 0, 0, W, W); t.lineCap = 'round'; }
    const px = (x, y) => { const [a] = ring(Math.max(LOW + 0.001, y)), th = Math.asin(Math.sign(x) * Math.min(1, Math.abs(x) / (a * wide)) ** (1 / 0.93)); let t = th * 2; for (let i = 0; i < 9; i++) t -= (t - 0.62 * Math.sin(t) - th) / (1 - 0.62 * Math.cos(t)); return [(t + Math.PI) / (Math.PI * 2) * W, (1 - (y - LOW) / TALL) * W]; };
    const hair = new THREE.Color(HAIR[hairTone]).convertLinearToSRGB(), tones = [0.55, 0.8, 1.1, 1.5].map((q) => `rgb(${[hair.r, hair.g, hair.b].map((v) => Math.min(255, v * 255 * q) | 0).join()})`); let z = 7 + f * 13; const r = () => (z = (z * 16807) % 2147483647) / 2147483647;
    const lash = (x, y, a, L, w, al) => { const p = px(x, y), q = px(x + Math.cos(a) * L * 0.55, y + Math.sin(a) * L * 0.55 - L * 0.05), o = px(x + Math.cos(a) * L, y + Math.sin(a) * L - L * 0.22), k = r() * 4 | 0; for (const [t, st] of [[c, tones[k]], [e, k > 1 ? '#fff' : '#555']]) { t.globalAlpha = al; t.strokeStyle = st; t.lineWidth = w; t.beginPath(); t.moveTo(...p); t.quadraticCurveTo(...q, ...o); t.stroke(); } };
    for (const s of [-1, 1]) {
      for (let i = 0; i < 230; i++) { const u = r(), x = 0.011 + u * 0.037, y = 0.0305 + Math.sin(Math.min(1, u * 1.25) * 1.9) * 0.0062 - u * u * 0.0045 + (r() - 0.5) * 0.0062 * (1 - u * 0.65); lash(s * x, y, s > 0 ? 0.75 - u * 1.0 : Math.PI - 0.75 + u * 1.0, 0.0046 + r() * 0.003, 1.5, 0.85); }
      if (mustache) for (let i = 0; i < 620; i++) { const x = 0.0008 + r() * 0.031, y = -0.0355 - x * 0.12 - r() * 0.0105; if (r() < tash(x, y, x) * 1.9) lash(s * x, y, s > 0 ? -1.05 + x * 22 : Math.PI + 1.05 - x * 22, 0.0055 + r() * 0.003, 1.6, 0.9); }
      if (beard) for (let i = 0; i < 5200; i++) { const x = r() * 0.074, y = -0.112 + r() * 0.115; if (r() < jaw(x, y, x) * 1.1) lash(s * x, y, s > 0 ? -1.35 + r() * 0.5 : Math.PI + 1.35 - r() * 0.5, 0.005 + r() * 0.004, 1.7, 0.85); }
      else for (let i = 0; i < 1500; i++) { const x = r() * 0.072, y = -0.108 + r() * 0.1; if (r() < (jaw(x, y, x) + tash(x, y, x)) * 0.8) lash(s * x, y, -1.5, 0.0011, 1, 0.3); }
    }
    const map = new THREE.CanvasTexture(col), bump = new THREE.CanvasTexture(bmp); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = bump.anisotropy = 4; return std({ map, bumpMap: bump, bumpScale: 1.1, roughness: 0.56 });
  });
}
const irisMat = (tone) => get(`iris${tone}`, () => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), q = g.createRadialGradient(64, 64, 10, 64, 64, 64); [[0, ['#6b4423', '#4d3018', '#7a5a34'][tone]], [0.55, ['#4a2c14', '#331d0d', '#5a4126'][tone]], [0.86, '#1d1008'], [1, '#0d0704']].forEach(([p, v]) => q.addColorStop(p, v)); g.fillStyle = q; g.fillRect(0, 0, 128, 128); g.strokeStyle = 'rgba(190,130,70,.28)'; for (let i = 0; i < 70; i++) { const a = i / 70 * 6.283; g.beginPath(); g.moveTo(64 + Math.cos(a) * 22, 64 + Math.sin(a) * 22); g.lineTo(64 + Math.cos(a + 0.06) * (38 + (i * 7) % 13), 64 + Math.sin(a + 0.06) * (38 + (i * 7) % 13)); g.stroke(); } g.fillStyle = '#030202'; g.beginPath(); g.arc(64, 64, 23, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.ellipse(80, 46, 8, 6, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.25)'; g.beginPath(); g.ellipse(50, 84, 7, 4, 0.4, 0, 7); g.fill(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return std({ map: t, roughness: 0.08 }); });

// قماش مموّه صحراوي، وفوقه ثنيات
function camo() {
  const n = 512, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'); g.fillStyle = '#a89670'; g.fillRect(0, 0, n, n); let s = 9; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (const [col, k, z] of [['#8b7852', 60, 30], ['#6f6445', 46, 22], ['#c4b68f', 48, 17], ['#544b32', 36, 12]]) for (let i = 0; i < k; i++) { const x = r() * n, y = r() * n, w = z * (0.5 + r()), e = r() * 6; g.fillStyle = col; for (const ox of [0, -n, n]) for (const oy of [0, -n, n]) { g.beginPath(); for (let a = 0; a < 22; a++) { const q = a / 22 * 6.283, d = w * (0.62 + 0.24 * Math.sin(q * 3 + e) + 0.14 * Math.sin(q * 5 + e * 2)); g.lineTo(x + ox + Math.cos(q) * d * 1.8, y + oy + Math.sin(q) * d); } g.fill(); } }
  g.globalAlpha = 0.07; for (let i = 0; i < n; i += 2) { g.fillStyle = i % 4 ? '#000' : '#fff'; g.fillRect(i, 0, 1, n); g.fillRect(0, i, n, 1); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const m = 256, a = tileNoise(m, 5, 911, 4, true, 9), b = tileNoise(m, 40, 912, 2), h = new Float32Array(m * m); for (let i = 0; i < h.length; i++) h[i] = a[i] * 1.6 + b[i] * 0.16; return std({ map: t, normalMap: normalTex(m, h, 2.6), roughness: 0.96 });
}
const KIT = () => get('kit', () => ({ cloth: camo(), vest: std({ color: 0x7d6a45, roughness: 0.95 }), strap: std({ color: 0x5d4f34, roughness: 0.95 }), belt: std({ color: 0x3f3524, roughness: 0.8 }), boot: std({ color: 0x6a5335, roughness: 0.85 }), sole: std({ color: 0x1d1813, roughness: 0.9 }), gold: std({ color: 0xd9aa48, metalness: 0.85, roughness: 0.34 }), board: std({ color: 0x2f4226, roughness: 0.85 }), dark: std({ color: 0x17150f, roughness: 0.5 }), white: std({ color: 0xd6cdbf, roughness: 0.18 }), iris: std({ color: 0x2b190c, roughness: 0.12 }), inside: std({ color: 0x2a0d0a, roughness: 0.8 }), teeth: std({ color: 0xd9d2c0, roughness: 0.4 }), hat: { cap: std({ color: 0x85794e, roughness: 0.92 }), green: std({ color: 0x33452c, roughness: 0.97 }), red: std({ color: 0x5f211d, roughness: 0.97 }), band: std({ color: 0x4d1a16, roughness: 0.85 }) } }));
const SKIN = [0xc08a62, 0xa87450, 0xcb9a74, 0x966644], HAIR = [0x1a120c, 0x66615a, 0x271a11];
const FOE = () => get('foe', () => { const K = KIT(), c = K.cloth.clone(); c.color = new THREE.Color(0x6f8a5c); return { ...K, cloth: c, vest: std({ color: 0x3f4a30, roughness: 0.95 }), strap: std({ color: 0x2f3826, roughness: 0.95 }) }; });
// نجهّز الوجوه وحدة وحدة أول الجولة عشان ما يعلّق المشهد لما يجي
export const CREW = [{ face: 0, hat: 'cap', mustache: true, hair: 1, stars: 3, age: 1, pen: true }, { face: 1, hat: 'green', beard: true, skin: 1, stars: 3 }, { face: 2, hat: 'red', skin: 2, mustache: true, vest: true }, { face: 3, headset: true, hat: 'green', skin: 3, vest: true }];
let warmed = false; export function warmCrew() { if (warmed) return; warmed = true; CREW.forEach((l, i) => setTimeout(() => { KIT(); skullGeo(l.face, l.beard, l.mustache || l.beard, l.age || 0); faceMat(l.face, l.skin || 0, l.hair || 0, l.beard, l.mustache || l.beard, l.age || 0); }, 5000 + i * 2500)); }

// look: { face, skin, hair, hat: cap|green|red, mustache, beard, headset, stars, vest, age }
export class Officer {
  constructor(look = {}) {
    const K = look.foe ? FOE() : KIT(), tint = SKIN[look.skin || 0], skin = get(`skin${look.skin || 0}`, () => std({ color: tint, roughness: 0.58 })), hair = get(`hair${look.hair || 0}`, () => std({ color: HAIR[look.hair || 0], roughness: 1 })), U = { uv: 1.7 }, seed = look.seed || 0; this.seed = seed;
    this.geos = []; const part = (parent, fn, x = 0, y = 0, z = 0) => { const g = new THREE.Group(), b = new Builder(); fn(b); const m = b.build(); m.traverse((o) => { if (o.isMesh) this.geos.push(o.geometry); }); g.add(m); g.position.set(x, y, z); parent.add(g); return g; };
    this.root = new THREE.Group();
    this.hips = part(this.root, (b) => { b.add(loft([[-0.115, 0.03, 0.03], [-0.1, 0.125, 0.1], [-0.02, 0.17, 0.126], [0.06, 0.162, 0.118], [0.1, 0.152, 0.108]], 22, 2.3, [[0.03, 95, -0.04, 0.05]]), K.cloth, U); b.add(loft([[0.043, 0.169, 0.125], [0.091, 0.166, 0.123]], 24, 2.3), K.belt); b.box(0.062, 0.046, 0.018, K.gold, 0, 0.067, 0.126); for (const s of [-1, 1]) for (const z of [0.07, -0.08]) b.box(0.016, 0.062, 0.012, K.cloth, s * (z > 0 ? 0.115 : 0.1), 0.067, z * 1.42, { ...U, r: 0 }); b.box(0.05, 0.19, 0.095, K.dark, -0.192, -0.075, 0.015, { r: 0.012 }); b.box(0.035, 0.07, 0.05, K.dark, -0.195, 0.045, 0.02, { r: 0.01, rx: 0.2 }); b.box(0.045, 0.1, 0.06, K.strap, 0.186, 0.02, -0.01, { r: 0.01 }); });
    this.spine = part(this.hips, (b) => {
      b.add(loft([[-0.055, 0.156, 0.114], [0.03, 0.161, 0.116, 0.002], [0.1, 0.16, 0.113, 0.003], [0.2, 0.177, 0.121, 0.007], [0.3, 0.195, 0.131, 0.008], [0.385, 0.19, 0.117, 0.001], [0.44, 0.152, 0.091, -0.006], [0.47, 0.095, 0.07, -0.006], [0.486, 0.052, 0.052, 0]], 30, 2.35, [[0.034, 120, 0.02, 0.06], [0.014, 60, 0.25, 0.12]]), K.cloth, U);
      // ياقة مفتوحة، وصف أزرار
      for (const s of [-1, 1]) b.add(new THREE.BoxGeometry(0.062, 0.05, 0.007), K.cloth, { ...U, x: s * 0.037, y: 0.468, z: 0.066, rx: -0.5, ry: s * 0.45, rz: s * 0.5 }); b.add(loft([[0.446, 0.08, 0.077, 0.002], [0.488, 0.0675, 0.069, 0.004], [0.5, 0.066, 0.067, 0.003]], 18), K.cloth, U); b.box(0.034, 0.36, 0.006, K.cloth, 0, 0.23, 0.133, { ...U, r: 0, rx: -0.03 });
      if (look.vest) {
        b.add(loft([[0.045, 0.176, 0.137, 0.002], [0.06, 0.183, 0.146, 0.004], [0.2, 0.19, 0.15, 0.008], [0.33, 0.186, 0.152, 0.008], [0.372, 0.15, 0.135, 0.004], [0.378, 0.13, 0.115, 0.002]], 26, 3.2), K.vest); for (const s of [-1, 1]) { b.box(0.055, 0.02, 0.23, K.strap, s * 0.098, 0.445, 0, { r: 0.008, rz: -s * 0.25 }); b.box(0.055, 0.1, 0.016, K.strap, s * 0.095, 0.4, 0.112, { r: 0, rx: -0.5 }); }
        for (let i = -1; i <= 1; i++) { b.box(0.075, 0.13, 0.036, K.strap, i * 0.088, 0.13, 0.166 - Math.abs(i) * 0.012, { r: 0.01, ry: i * 0.14 }); b.box(0.077, 0.036, 0.042, K.vest, i * 0.088, 0.186, 0.167 - Math.abs(i) * 0.012, { r: 0.008, ry: i * 0.14 }); } for (let i = 0; i < 3; i++) b.box(0.27, 0.014, 0.006, K.strap, 0, 0.235 + i * 0.034, 0.161, { r: 0 }); b.box(0.052, 0.115, 0.034, K.dark, 0.13, 0.31, 0.148, { r: 0.008 }); b.cyl(0.0045, 0.006, 0.2, K.dark, 0.145, 0.46, 0.14, { seg: 6 });
      } else for (const s of [-1, 1]) { b.box(0.098, 0.1, 0.022, K.cloth, s * 0.088, 0.272, 0.13, { ...U, r: 0.009, rx: -0.06 }); b.box(0.1, 0.03, 0.027, K.cloth, s * 0.088, 0.322, 0.131, { ...U, r: 0.007 }); b.add(ball(0.0055, [1, 1, 0.5], 8, 6), K.strap, { x: s * 0.088, y: 0.316, z: 0.146 }); }
      for (const s of [-1, 1]) { b.box(0.056, 0.012, 0.1, K.board, s * 0.143, 0.457, -0.004, { rz: -s * 0.42, r: 0.004 }); for (let i = 0; i < (look.stars || 2); i++) b.add(new THREE.OctahedronGeometry(0.0105).scale(1, 0.5, 1), K.gold, { x: s * 0.145, y: 0.4665, z: -0.032 + i * 0.026, rz: -s * 0.42 }); }
      b.box(0.08, 0.018, 0.006, K.board, 0.088, 0.352, look.vest ? 0.156 : 0.137, { r: 0 }); if (look.stars > 2) for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) b.box(0.02, 0.0105, 0.006, [K.gold, K.hat.red, K.hat.green, K.white][(i + j * 3) % 4], -0.12 + i * 0.0215, 0.352 + j * 0.0125, look.vest ? 0.156 : 0.136, { r: 0 });
    }, 0, 0.1, 0);
    const o = 0.13; // الراس فوق الرقبة
    this.head = part(this.spine, (b) => {
      b.add(loft([[-0.045, 0.06, 0.06, -0.004], [0.0, 0.052, 0.054, 0], [0.075, 0.05, 0.056, 0.006]], 18), skin); b.add(ball(0.009, [1, 1.4, 1], 8, 6), skin, { y: 0.012, z: 0.054 });
      for (const s of [-1, 1]) { b.add(new THREE.TorusGeometry(0.0165, 0.0055, 7, 14, 4.9).scale(0.8, 1.35, 0.8), skin, { x: s * 0.074, y: o + 0.002, z: -0.004, ry: s * 1.25, rz: s * 0.7 }); b.add(ball(0.013, [0.4, 1.4, 0.85], 10, 8), skin, { x: s * 0.0705, y: o - 0.001, z: -0.002 }); }
      // الشعر ورا وعلى الجنب، وسوالف
      b.add(loft([[o - 0.045, 0.054, 0.05, -0.037], [o - 0.01, 0.0705, 0.07, -0.027], [o + 0.03, 0.0765, 0.083, -0.021], [o + 0.075, 0.0762, 0.088, -0.017], [o + 0.1, 0.066, 0.08, -0.014]], 22), hair); for (const s of [-1, 1]) b.box(0.006, 0.045, 0.016, hair, s * 0.071, o + 0.015, 0.026, { r: 0.002 });
      if (look.hat === 'cap') b.add(loft([[o + 0.045, 0.0765, 0.094, -0.008], [o + 0.075, 0.0765, 0.0985, -0.009], [o + 0.105, 0.062, 0.083, -0.011], [o + 0.124, 0.038, 0.052, -0.011], [o + 0.1335, 0.004, 0.005, -0.011]], 22), hair);
      else { const H = K.hat[look.hat] || K.hat.green; b.add(loft([[o + 0.05, 0.0795, 0.102, -0.004], [o + 0.064, 0.0805, 0.103, -0.004]], 28), K.dark); b.add(loft([[o + 0.062, 0.081, 0.103, -0.004], [o + 0.08, 0.094, 0.111, -0.002, -0.011], [o + 0.1, 0.104, 0.115, 0, -0.022], [o + 0.115, 0.096, 0.106, 0, -0.027], [o + 0.127, 0.072, 0.082, -0.002, -0.024], [o + 0.134, 0.035, 0.042, -0.003, -0.02], [o + 0.136, 0.003, 0.003, 0, -0.02]], 30, 2, [[0.018, 160, o + 0.1, 0.03]]), H); b.add(ball(0.0125, [1, 1.2, 0.4], 10, 8), K.gold, { x: 0.036, y: o + 0.088, z: 0.1 }); }
      if (look.headset) { b.add(new THREE.TorusGeometry(0.1, 0.006, 6, 24, Math.PI).scale(0.93, 1.42, 1), K.dark, { y: o + 0.01 }); for (const s of [-1, 1]) { b.cyl(0.032, 0.032, 0.024, K.dark, s * 0.088, o + 0.0, 0, { axis: 'x', seg: 18 }); b.add(new THREE.TorusGeometry(0.026, 0.008, 6, 16), K.strap, { x: s * 0.078, y: o, ry: Math.PI / 2 }); } b.cyl(0.003, 0.003, 0.085, K.dark, 0.071, o - 0.035, 0.045, { seg: 5, rx: 1.1 }); b.add(ball(0.0085, [1, 1, 1], 8, 6), K.dark, { x: 0.05, y: o - 0.052, z: 0.092 }); b.cyl(0.0028, 0.0028, 0.045, K.dark, 0.062, o - 0.051, 0.087, { seg: 5, rz: 1.5 }); }
    }, 0, 0.485, 0.004);
    if (look.hat === 'cap') this.cap = part(this.head, (b) => { b.add(loft([[o + 0.05, 0.081, 0.103, -0.004], [o + 0.09, 0.082, 0.104, -0.004]], 28), K.hat.band); b.add(loft([[o + 0.086, 0.083, 0.105, -0.004], [o + 0.1, 0.096, 0.118, -0.002], [o + 0.114, 0.107, 0.131, 0.002], [o + 0.126, 0.111, 0.136, 0.004], [o + 0.138, 0.104, 0.128, 0.003], [o + 0.146, 0.08, 0.1, 0], [o + 0.15, 0.004, 0.004, 0]], 32), K.hat.cap); b.add(new THREE.CylinderGeometry(0.098, 0.102, 0.006, 26, 1, false, -1.12, 2.24).scale(0.84, 1, 1.26).rotateX(0.24), K.dark, { y: o + 0.066, z: 0.02 }); b.add(new THREE.TorusGeometry(0.088, 0.0035, 6, 24, 2.6).rotateX(-Math.PI / 2), K.gold, { y: o + 0.066, z: 0.018, ry: Math.PI + 0.27 + Math.PI }); for (const [x, y, r] of [[0, 0, 0.011], [-0.014, -0.004, 0.007], [0.014, -0.004, 0.007], [0, 0.013, 0.006]]) b.add(ball(r, [1, 1, 0.45], 10, 8), K.gold, { x, y: o + 0.108 + y, z: 0.128 }); });
    const fc = look.face || 0, skull = new THREE.Mesh(skullGeo(fc, look.beard, look.mustache || look.beard, look.age || 0), faceMat(fc, look.skin || 0, look.hair || 0, look.beard, look.mustache || look.beard, look.age || 0)); skull.position.y = o; this.head.add(skull);
    // العيون تلف وتناظر، والجفون ترمش
    const lidGeo = get('lid', () => new THREE.SphereGeometry(0.0133, 20, 10, 0, Math.PI * 2, 0, 1.45)), rim = get('rim', () => new THREE.TorusGeometry(0.01328, 0.00055, 5, 24, Math.PI).rotateX(Math.PI / 2).translate(0, 0.0014, 0)), eyeGeo = get('eye', () => ball(0.0122, [1, 1, 1], 18, 14)), irisGeo = get('iris', () => new THREE.SphereGeometry(0.0124, 16, 6, 0, Math.PI * 2, 0, 0.5).rotateX(Math.PI / 2)); if (!irisGeo.userData.flat) { const p = irisGeo.attributes.position, u = irisGeo.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, 0.5 + p.getX(i) / 0.0122, 0.5 + p.getY(i) / 0.0122); irisGeo.userData.flat = true; }
    this.eyes = [-1, 1].map((s) => { const e = new THREE.Group(); e.position.set(s * 0.031, o + 0.0122, 0.0672); const r = new THREE.Group(); r.add(new THREE.Mesh(eyeGeo, K.white), new THREE.Mesh(irisGeo, irisMat(fc % 3))); const up = new THREE.Mesh(lidGeo, skin), low = new THREE.Mesh(lidGeo, skin), edge = new THREE.Mesh(rim, K.dark); up.add(edge); low.rotation.x = Math.PI + 0.3; e.add(r, up, low); this.head.add(e); return { r, up, low }; });
    this.mouth = new THREE.Group(); const hole = new THREE.Mesh(get('mouth', () => ball(0.0165, [1, 0.6, 0.45], 14, 8)), K.inside), teeth = new THREE.Mesh(get('teeth', () => new THREE.BoxGeometry(0.02, 0.0035, 0.004)), K.teeth); teeth.position.set(0, 0.0055, 0.0045); this.mouth.add(hole, teeth); this.mouth.position.set(0, o - 0.0555, 0.0935); this.head.add(this.mouth);
    this.head.scale.setScalar(1.075);
    this.arms = [-1, 1].map((s) => {
      const a = part(this.spine, (b) => { b.add(loft([[-UP - 0.012, 0.046, 0.048], [-0.16, 0.053, 0.057], [-0.05, 0.062, 0.067], [0.02, 0.059, 0.062], [0.048, 0.034, 0.036], [0.056, 0.004, 0.004]], 18, 2, [[0.075, 130, -0.27, 0.05], [0.03, 80, -0.05, 0.06]]), K.cloth, U); b.box(0.008, 0.062, 0.062, K.board, s * 0.058, -0.11, 0, { r: 0.003 }); }, s * 0.19, 0.4, -0.002);
      const f = part(a, (b) => { b.add(ball(0.0485), K.cloth, U); b.add(loft([[-FORE + 0.018, 0.035, 0.037], [-FORE + 0.05, 0.038, 0.04], [-0.12, 0.044, 0.047], [0, 0.048, 0.05]], 18, 2, [[0.07, 140, -0.02, 0.045], [0.04, 120, -0.2, 0.05]]), K.cloth, U); b.add(loft([[-FORE + 0.012, 0.0365, 0.038], [-FORE + 0.036, 0.038, 0.0395]], 18), K.cloth, U); b.add(loft([[-FORE - 0.022, 0.022, 0.0175], [-FORE + 0.025, 0.026, 0.021]], 12), skin); if (s < 0) { b.add(loft([[-FORE + 0.0, 0.0275, 0.0235], [-FORE + 0.012, 0.028, 0.024]], 14), K.dark); b.cyl(0.017, 0.017, 0.009, K.steel || K.dark, s * 0.027, -FORE + 0.006, 0, { axis: 'x', seg: 14 }); } }, 0, -UP, 0);
      // كف وأربع أصابع بمفصلين وإبهام. السبابة لحالها عشان يأشر
      const seg = (b, z, w, L, mat = skin) => { b.add(loft([[-L, w * 0.62, w * 0.6], [-L + 0.004, w * 0.86, w * 0.84], [-L * 0.45, w * 0.95, w * 0.95], [-0.002, w * 1.04, w * 1.04], [0.004, w * 0.7, w * 0.7]], 9), mat, { z }); };
      const h = part(f, (b) => { b.add(loft([[-0.092, 0.0115, 0.036, 0.002], [-0.075, 0.0145, 0.041, 0.001], [-0.045, 0.0165, 0.041, 0.002], [-0.015, 0.0175, 0.03, 0], [0.004, 0.018, 0.022, 0]], 16, 2.6), skin); b.add(ball(0.0165, [0.8, 1.5, 0.95], 10, 8), skin, { x: -s * 0.007, y: -0.038, z: 0.026 }); }, 0, -FORE, 0);
      const row = (zs, y, L1, L2) => { const p = part(h, (b) => zs.forEach((z, i) => seg(b, z, 0.0089 - i * 0.0004, L1 - i * 0.003)), 0, y, 0), q = part(p, (b) => zs.forEach((z, i) => seg(b, z, 0.0081 - i * 0.0004, L2 - i * 0.003)), 0, -L1 + 0.002, 0); return [p, q]; };
      const index = row([0.0285], -0.0885, 0.043, 0.041), rest = row([0.0095, -0.0095, -0.028], -0.091, 0.046, 0.043), thumb = part(h, (b) => { seg(b, 0, 0.0105, 0.036); }, -s * 0.006, -0.036, 0.034), tip = part(thumb, (b) => seg(b, 0, 0.0095, 0.03), 0, -0.034, 0);
      return { a, f, h, s, index, rest, thumb, tip };
    });
    if (look.pen) { const p = new THREE.Mesh(get('pen', () => new THREE.CylinderGeometry(0.004, 0.003, 0.14, 8)), K.hat.red); p.position.set(-0.012, -0.105, 0.046); p.rotation.set(0.75, 0, 0.35); this.arms[1].h.add(p); }
    this.legs = [-1, 1].map((s) => {
      const a = part(this.hips, (b) => { b.add(loft([[-THIGH - 0.012, 0.06, 0.065], [-0.2, 0.077, 0.085], [-0.05, 0.092, 0.101], [0.035, 0.082, 0.092]], 20, 2.1, [[0.05, 105, -0.39, 0.06], [0.035, 70, -0.03, 0.06]]), K.cloth, U); b.box(0.032, 0.155, 0.115, K.cloth, s * 0.08, -0.25, 0, { ...U, r: 0.012 }); b.box(0.035, 0.034, 0.119, K.cloth, s * 0.081, -0.185, 0, { ...U, r: 0.008 }); }, s * 0.09, -0.04, 0);
      const f = part(a, (b) => { b.add(ball(0.062), K.cloth, U); b.add(loft([[-0.28, 0.054, 0.06], [-0.24, 0.063, 0.069, -0.002], [-0.12, 0.064, 0.072, -0.008], [0, 0.061, 0.065]], 20, 2, [[0.06, 115, -0.24, 0.045], [0.05, 110, -0.02, 0.05]]), K.cloth, U); b.add(loft([[-SHIN - 0.02, 0.043, 0.05], [-0.36, 0.045, 0.052], [-0.24, 0.055, 0.061]], 18), K.boot); for (let i = 0; i < 5; i++) b.box(0.045, 0.004, 0.006, K.sole, 0, -0.29 - i * 0.026, 0.055 - i * 0.0012, { r: 0, rz: i % 2 ? 0.22 : -0.22 }); }, 0, -THIGH, 0);
      const h = part(f, (b) => { b.add(loft([[-0.075, 0.046, 0.13, 0.045], [-0.055, 0.0475, 0.129, 0.045], [-0.035, 0.046, 0.112, 0.036], [-0.01, 0.043, 0.082, 0.018], [0.03, 0.041, 0.05, 0]], 22, 2.5), K.boot); b.add(loft([[-0.093, 0.004, 0.004, 0.046], [-0.092, 0.049, 0.136, 0.046], [-0.072, 0.05, 0.136, 0.046]], 20, 2.5), K.sole); }, 0, -SHIN, 0);
      return { a, f, h, s };
    });
    this.root.traverse((m) => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; } }); this.now = null; this.vel = null;
  }

  // عضو بمفصلين يوصل لمكان، والمفصل يميل باتجاه hint
  limb(o, at, A, B, hint) {
    const p = o.a.position, d = V().subVectors(at, p), L = Math.min(A + B - 0.002, Math.max(0.12, d.length())); d.normalize();
    const h = hint.clone().addScaledVector(d, -hint.dot(d)).normalize(), x = (A * A - B * B + L * L) / (2 * L), y = Math.sqrt(Math.max(0, A * A - x * x)), e = d.clone().multiplyScalar(x).addScaledVector(h, y), end = d.clone().multiplyScalar(L).sub(e).normalize();
    o.a.quaternion.setFromUnitVectors(DOWN, e.normalize()); o.f.quaternion.copy(o.a.quaternion).invert().multiply(new THREE.Quaternion().setFromUnitVectors(DOWN, end));
  }

  // الجسم يلحق الوقفة المطلوبة بثقل: يبدأ بهدوء ويزيد شوي ثم يستقر. stiff أعلى = أسرع
  drive(p, dt, stiff = 1) {
    if (!this.now) { this.now = structuredClone(p); this.vel = {}; for (const k in p) this.vel[k] = Array.isArray(p[k]) ? p[k].map(() => 0) : 0; }
    const n = Math.max(1, Math.ceil(dt * 90)), h = dt / n;
    for (const k in p) {
      const w = (RATE[k] || 9) * stiff, z = k === 'lh' || k === 'rh' || k === 'hy' ? 0.82 : 0.95, run = (x, v, t) => { for (let i = 0; i < n; i++) { v += (w * w * (t - x) - 2 * z * w * v) * h; x += v * h; } return [x, v]; };
      if (Array.isArray(p[k])) for (let i = 0; i < p[k].length; i++) [this.now[k][i], this.vel[k][i]] = run(this.now[k][i], this.vel[k][i], p[k][i]); else [this.now[k], this.vel[k]] = run(this.now[k], this.vel[k], p[k]);
    }
    this.set(this.now);
  }

  // كل الأماكن بالنسبة للأرض تحت الشخص، ووجهه باتجاه +z
  set(p) {
    this.pose = p; this.root.position.set(p.x, 0, p.z); this.root.rotation.y = p.ry;
    this.hips.position.set(p.dx, p.y, p.dz); this.hips.rotation.set(p.rx, 0, p.rz); this.spine.rotation.set(p.sp, p.sy, p.sr); this.head.rotation.set(p.hp, p.hy, p.hr);
    this.hips.updateMatrix(); this.spine.updateMatrix(); const inv = this.hips.matrix.clone().invert(), top = this.hips.matrix.clone().multiply(this.spine.matrix).invert();
    [[this.arms[0], p.lh, p.lc, p.lt], [this.arms[1], p.rh, p.rc, p.rt]].forEach(([o, t, curl, twist]) => {
      this.limb(o, V(...t).applyMatrix4(top), UP, FORE + 0.075, V(o.s * p.el[0], p.el[1], p.el[2])); o.h.rotation.set(0, o.s * twist, -o.s * 0.08); const c = Math.max(0, curl), i = o === this.arms[1] ? Math.max(0, c - p.point * 1.2) : c;
      for (const [row, k] of [[o.index, i], [o.rest, c]]) { row[0].rotation.z = -o.s * (0.1 + k * 1.25); row[1].rotation.z = -o.s * (0.12 + k * 1.35); } o.thumb.rotation.set(-0.6 + c * 0.25, 0, -o.s * (0.25 + c * 0.55)); o.tip.rotation.z = -o.s * (0.15 + c * 0.7);
    });
    [[this.legs[0], p.lf], [this.legs[1], p.rf]].forEach(([o, t]) => { this.limb(o, V(...t).applyMatrix4(inv), THIGH, SHIN, V(o.s * 0.16, 0, 1)); o.h.quaternion.copy(this.hips.quaternion).multiply(o.a.quaternion).multiply(o.f.quaternion).invert().slerp(new THREE.Quaternion(), Math.min(1, Math.abs(p.rx))); });
    const open = Math.max(0, p.talk); this.mouth.visible = open > 0.04; this.mouth.scale.set(1 - open * 0.15, 0.25 + open * 1.15, 1); this.mouth.position.y = 0.0745 - open * 0.004;
    const shut = Math.min(1, Math.max(0, p.lid)); for (const e of this.eyes) { e.r.rotation.set(p.gy, p.gx, 0); e.up.rotation.x = -0.16 + shut * 0.86 + p.gy * 0.35; }
  }
  // رمشة كل كم ثانية
  blink(t) { const k = (t + this.seed * 2.3) % 3.4; return k < 0.16 ? Math.sin(k / 0.16 * Math.PI) : 0; }
  dispose() { for (const g of this.geos) g.dispose(); }
}
const RATE = { x: 9, z: 9, ry: 7, y: 9, dx: 5, dz: 8, sp: 7, sy: 6.5, sr: 6, hp: 10, hy: 9.5, hr: 8, lh: 11, rh: 11.5, lf: 17, rf: 17, lc: 14, rc: 14, point: 14, talk: 40, lid: 60, gx: 30, gy: 30, rx: 9, rz: 8 };

// وقفات. كل رقم فيها ينمزج مع غيره
const P = (o) => ({ x: 0, z: 0, ry: 0, y: 0.972, dx: 0, dz: 0, rx: 0, rz: 0, sp: 0, sy: 0, sr: 0, hp: 0, hy: 0, hr: 0, gx: 0, gy: 0, lid: 0, talk: 0, lc: 0.35, rc: 0.35, lt: 0, rt: 0, point: 0, lh: [-0.27, 0.78, 0.06], rh: [0.27, 0.78, 0.06], lf: [-0.12, 0.09, 0], rf: [0.12, 0.09, 0], el: [0.75, -0.75, -0.55], ...o });
export const POSES = {
  stand: P({}), back: P({ lh: [-0.05, 0.92, -0.19], rh: [0.06, 0.95, -0.2], sp: -0.03, lc: 0.6, rc: 0.6 }),
  arms: P({ lh: [0.12, 1.2, 0.2], rh: [-0.1, 1.16, 0.235], el: [0.8, -0.7, 0.35], lc: 0.45, rc: 0.45, sp: -0.02, lf: [-0.16, 0.09, 0.03], rf: [0.14, 0.09, -0.06] }),
  belt: P({ lh: [-0.2, 1.02, 0.09], rh: [0.2, 1.02, 0.09], el: [1, -0.2, -0.5], lc: 0.7, rc: 0.7, lf: [-0.17, 0.09, 0.02], rf: [0.16, 0.09, -0.05] }),
  lean: P({ y: 0.9, dz: -0.1, sp: 0.46, hp: 0.05, lh: [-0.32, 0.955, 0.36], rh: [0.32, 0.955, 0.36], lt: -1.35, rt: -1.35, lc: 0.05, rc: 0.05, lf: [-0.15, 0.09, -0.05], rf: [0.17, 0.09, -0.22] }),
  plan: P({ y: 0.9, dz: -0.06, sp: 0.5, sy: -0.1, hp: 0.14, lh: [-0.33, 0.955, 0.33], rh: [0.16, 1.0, 0.52], lt: -1.35, rt: -0.7, lc: 0.05, rc: 0.55, point: 1, lf: [-0.15, 0.09, 0.04], rf: [0.17, 0.09, -0.2] }),
  sit: P({ y: 0.56, dz: -0.05, sp: 0.12, hp: 0.02, lh: [-0.16, 0.87, 0.36], rh: [0.18, 0.87, 0.36], lt: -1.3, rt: -1.3, lc: 0.3, rc: 0.3, lf: [-0.15, 0.09, 0.4], rf: [0.17, 0.09, 0.33] }),
  warn: P({ y: 0.62, dz: -0.02, sp: 0.05, sy: 0.85, hp: -0.08, hy: 0.75, talk: 1, lh: [-0.2, 0.9, 0.3], rh: [0.22, 1.42, 0.52], rc: 0.9, point: 1, rt: -0.6, lf: [-0.17, 0.09, 0.34], rf: [0.2, 0.09, 0.12] }),
  shout: P({ sp: 0.08, sy: 0.25, hp: -0.16, talk: 1, lh: [-0.46, 1.2, 0.32], rh: [0.36, 1.68, 0.36], lt: -1, lc: 0.05, rc: 0.05, lf: [-0.2, 0.09, 0.2], rf: [0.17, 0.09, -0.16] }),
  brace: P({ y: 0.6, dz: -0.05, sp: 0.62, hp: 0.4, lid: 0.9, lh: [-0.09, 1.2, 0.36], rh: [0.1, 1.23, 0.33], el: [0.55, -0.6, 0.8], lc: 0.2, rc: 0.2, lf: [-0.2, 0.09, 0.22], rf: [0.2, 0.12, -0.28] }),
  dash: P({ y: 0.85, dz: 0.05, sp: 0.36, hp: -0.26, talk: 1, lh: [-0.24, 1.1, 0.42], rh: [0.2, 1.36, 0.6], lc: 0.1, rc: 0.05, rt: -1, lf: [-0.13, 0.09, 0.34], rf: [0.13, 0.16, -0.42] }),
  // لحظة الضربة: مقذوف وأطرافه مفتوحة
  fly: P({ y: 0.9, rx: -0.75, sp: -0.25, hp: -0.4, lid: 1, talk: 0.8, lh: [-0.62, 1.32, 0.3], rh: [0.6, 1.4, 0.25], el: [0.6, 0.3, -0.6], lc: 0.1, rc: 0.1, lf: [-0.24, 0.42, 0.5], rf: [0.26, 0.24, 0.35] }),
  flyFwd: P({ y: 0.85, rx: 0.8, sp: 0.15, hp: -0.3, lid: 1, talk: 0.8, lh: [-0.55, 1.05, 0.62], rh: [0.5, 1.15, 0.7], el: [0.7, 0.2, -0.5], lc: 0.1, rc: 0.1, lf: [-0.2, 0.34, -0.45], rf: [0.24, 0.2, -0.55] }),
  // نهاية الجولة: روس نازلة، والقائد يشيل قبعته، وواحد راسه بين يدينه
  bow: P({ sp: 0.16, hp: 0.5, gy: 0.3, lid: 0.45, lh: [-0.25, 0.76, 0.08], rh: [0.25, 0.76, 0.08] }),
  capUp: P({ hp: 0.12, rh: [0.13, 1.83, 0.2], lh: [-0.28, 0.8, 0.1], rt: -0.6, rc: 0.35, el: [1, -0.3, 0.4] }),
  capDown: P({ y: 0.92, dz: -0.04, sp: 0.38, hp: 0.42, lid: 0.35, lh: [-0.3, 0.955, 0.38], rh: [0.2, 1.03, 0.5], lt: -1.35, rt: -1.35, lc: 0.05, rc: 0.3, lf: [-0.15, 0.09, 0], rf: [0.17, 0.09, -0.16] }),
  rest: P({ y: 0.9, dz: -0.1, sp: 0.56, hp: 0.52, lid: 0.7, lh: [-0.34, 0.955, 0.36], rh: [0.36, 0.955, 0.34], lt: -1.35, rt: -1.35, lc: 0.05, rc: 0.05, lf: [-0.15, 0.09, -0.02], rf: [0.17, 0.09, -0.2] }),
  slump: P({ y: 0.56, dz: 0.02, sp: 0.62, hp: 0.45, lid: 1, lh: [-0.09, 1.17, 0.44], rh: [0.09, 1.17, 0.44], el: [0.6, -0.9, 0.5], lc: 0.25, rc: 0.25, lf: [-0.17, 0.09, 0.36], rf: [0.19, 0.09, 0.2] }),
  salute: P({ sp: -0.05, hp: -0.03, lh: [-0.235, 0.77, 0.03], rh: [0.105, 1.685, 0.13], lc: 0.4, rc: 0.02, rt: -1.35, el: [1, 0.02, 0.1], lf: [-0.055, 0.09, 0], rf: [0.055, 0.09, 0] }),
  // طايحين بدون حركة
  prone: P({ y: 0.15, rx: 1.5, sp: 0.02, sr: 0.06, hp: -0.12, hy: 1.05, lid: 1, lh: [-0.46, 0.05, 0.42], rh: [0.3, 0.05, 0.92], lt: -1.3, rt: -1.3, lc: 0.3, rc: 0.3, el: [1, 0, -0.1], lf: [-0.17, 0.08, -0.85], rf: [0.3, 0.08, -0.7] }),
  prone2: P({ y: 0.15, rx: 1.5, sp: 0.04, sr: -0.12, hp: -0.1, hy: -1.0, lid: 1, lh: [-0.4, 0.05, 0.78], rh: [0.5, 0.05, 0.15], lt: -1.3, rt: -1.3, lc: 0.35, rc: 0.35, el: [1, 0, -0.1], lf: [-0.28, 0.08, -0.72], rf: [0.13, 0.08, -0.86] }),
  supine: P({ y: 0.14, rx: -1.52, sp: 0.03, hp: 0.12, hy: 0.7, lid: 1, lh: [-0.58, 0.05, -0.3], rh: [0.44, 0.05, -0.05], lt: 1.2, rt: 1.2, lc: 0.4, rc: 0.4, el: [1, 0, 0.1], lf: [-0.2, 0.08, 0.84], rf: [0.3, 0.09, 0.66] }),
  side: P({ y: 0.17, rx: -1.45, rz: 0.5, sp: 0.38, hp: 0.3, hy: -0.4, lid: 1, lh: [-0.12, 0.1, -0.1], rh: [0.5, 0.06, -0.34], lc: 0.5, rc: 0.4, el: [0.9, 0, 0.3], lf: [-0.08, 0.1, 0.62], rf: [0.32, 0.09, 0.44] }),
};
export const mixPose = (a, b, k) => { if (k <= 0) return a; if (k >= 1) return { ...b }; const o = {}; for (const i in a) o[i] = Array.isArray(a[i]) ? a[i].map((v, n) => v + (b[i][n] - v) * k) : a[i] + (b[i] - a[i]) * k; return o; };
// خطوة مشي: k طور الخطوة، وamount قوتها
export const stride = (p, k, amount) => { const s = Math.sin(k), c = Math.cos(k), up = (v) => Math.max(0, v); return { ...p, y: p.y - 0.02 * amount + Math.abs(s) * 0.018 * amount, sr: p.sr + s * 0.03 * amount, sy: p.sy - s * 0.09 * amount, sp: p.sp + 0.05 * amount, lf: [p.lf[0], 0.09 + up(c) * 0.1 * amount, s * 0.33 * amount], rf: [p.rf[0], 0.09 + up(-c) * 0.1 * amount, -s * 0.33 * amount], lh: [-0.26, 0.8 + Math.abs(s) * 0.03, 0.05 - s * 0.24 * amount], rh: [0.26, 0.8 + Math.abs(s) * 0.03, 0.05 + s * 0.24 * amount] }; };
