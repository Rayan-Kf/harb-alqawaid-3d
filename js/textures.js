// خامات مولّدة بالكود: دهان عسكري، رمل، صخر، خرسانة، قماش، ودخان. بدون أي ملفات صور.
import * as THREE from 'three';

let S = 512;
export function setTextureQuality(q) { S = q === 'low' ? 256 : 512; }

function rngOf(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ضجيج يتكرر بدون ما تبان الحدود
export function tileNoise(n, freq, seed, oct = 4, ridged = false, fy = freq) {
  const out = new Float32Array(n * n);
  const rnd = rngOf(seed);
  let amp = 0.5, total = 0;
  for (let o = 0; o < oct; o++) {
    const fx = freq << o, f2 = fy << o;
    const lat = new Float32Array(fx * f2);
    for (let i = 0; i < lat.length; i++) lat[i] = rnd();
    for (let y = 0; y < n; y++) {
      const v = (y / n) * f2, yi = Math.floor(v), yf = v - yi, wy = yf * yf * (3 - 2 * yf);
      const r0 = (yi % f2) * fx, r1 = ((yi + 1) % f2) * fx;
      for (let x = 0; x < n; x++) {
        const u = (x / n) * fx, xi = Math.floor(u), xf = u - xi, wx = xf * xf * (3 - 2 * xf);
        const x0 = xi % fx, x1 = (xi + 1) % fx;
        const a = lat[r0 + x0], b = lat[r0 + x1], c = lat[r1 + x0], d = lat[r1 + x1];
        let val = a + (b - a) * wx + (c - a) * wy + (a - b - c + d) * wx * wy;
        if (ridged) val = 1 - Math.abs(val * 2 - 1);
        out[y * n + x] += val * amp;
      }
    }
    total += amp; amp *= 0.5;
  }
  for (let i = 0; i < out.length; i++) out[i] /= total;
  return out;
}

const clamp = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const hex = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255];

export function dataTex(n, fn, srgb) {
  const d = new Uint8Array(n * n * 4), px = [0, 0, 0, 255];
  for (let i = 0; i < n * n; i++) { px[3] = 255; fn(i, px, i % n, (i / n) | 0); d[i * 4] = px[0]; d[i * 4 + 1] = px[1]; d[i * 4 + 2] = px[2]; d[i * 4 + 3] = px[3]; }
  const t = new THREE.DataTexture(d, n, n);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}
export function normalTex(n, h, k) {
  return dataTex(n, (i, p, x, y) => {
    const l = h[y * n + ((x + n - 1) % n)], r = h[y * n + ((x + 1) % n)];
    const u = h[((y + n - 1) % n) * n + x], d = h[((y + 1) % n) * n + x];
    const nx = (l - r) * k, ny = (u - d) * k, m = 1 / Math.hypot(nx, ny, 1);
    p[0] = (nx * m * 0.5 + 0.5) * 255; p[1] = (ny * m * 0.5 + 0.5) * 255; p[2] = (m * 0.5 + 0.5) * 255;
  });
}

// دهان مركبات: تمويه + غبار + خدوش + خطوط ألواح
export function paint(cols, seed, { rough = 0.72, metal = 0.25, panels = true, dirt = 0.5, scale = 3 } = {}) {
  const n = S, c = cols.map(hex);
  const a = tileNoise(n, scale, seed, 4), b = tileNoise(n, scale, seed + 7, 4), g = tileNoise(n, 5, seed + 13, 5), f = tileNoise(n, 64, seed + 21, 2);
  const h = new Float32Array(n * n), line = new Float32Array(n * n);
  if (panels) {
    const rnd = rngOf(seed + 3);
    const put = (x, y, v) => { const i = ((y + n) % n) * n + ((x + n) % n); line[i] = Math.max(line[i], v); };
    for (let k = 0; k < 6; k++) {
      const p = Math.floor(((k + rnd() * 0.6) / 6) * n), q = Math.floor(((k + rnd() * 0.6) / 6) * n);
      for (let t = 0; t < n; t++) { put(p, t, 1); put(t, q, 1); if (t % 14 === 0) { for (const o of [4, 5]) { put(p + o, t, 0.7); put(t, q + o, 0.7); } } }
    }
  }
  const dust = [176, 146, 104];
  const map = dataTex(n, (i, p) => {
    let col = c[0];
    const e = (f[i] - 0.5) * 0.02;
    if (c[1] && a[i] + e > 0.53) col = c[1];
    if (c[2] && b[i] + e > 0.58) col = c[2];
    const d = ss(0.42, 0.72, g[i]) * dirt, l = 0.9 + (f[i] - 0.5) * 0.12 + (g[i] - 0.5) * 0.25;
    const chip = f[i] > 0.86 && g[i] > 0.55 ? 0.55 : 1;
    for (let k = 0; k < 3; k++) p[k] = clamp(((col[k] * (1 - d) + dust[k] * d) * l * chip * (1 - line[i] * 0.45)) / 255) * 255;
    h[i] = f[i] * 0.12 - line[i] * 0.6 + g[i] * 0.2;
  }, true);
  const rm = dataTex(n, (i, p) => { p[0] = 0; p[1] = clamp(rough + (g[i] - 0.5) * 0.5) * 255; p[2] = clamp(metal * (1 - ss(0.45, 0.7, g[i]))) * 255; });
  return new THREE.MeshStandardMaterial({ map, normalMap: normalTex(n, h, 2.2), roughnessMap: rm, metalnessMap: rm, roughness: 1, metalness: 1, envMapIntensity: 0.9 });
}

function concreteTextures() {
  const n = S;
  const g = tileNoise(n, 3, 91, 6), f = tileNoise(n, 90, 92, 2), cr = tileNoise(n, 5, 93, 4, true), st = tileNoise(n, 4, 95, 3);
  const h = new Float32Array(n * n);
  const map = dataTex(n, (i, p, x, y) => {
    const joint = Math.min(x, y, n - x, n - y) < n / 170 ? 1 : 0;
    const crack = cr[i] > 0.935 && st[i] > 0.55 ? 1 : 0;
    const oil = ss(0.62, 0.78, st[i]);
    const sand = ss(0.5, 0.75, g[i]);
    const v = (0.82 + (g[i] - 0.5) * 0.45 + (f[i] - 0.5) * 0.18) * (1 - joint * 0.5) * (1 - crack * 0.4) * (1 - oil * 0.2);
    p[0] = clamp((168 * (1 - sand * 0.6) + 190 * sand * 0.6) * v / 255) * 255;
    p[1] = clamp((158 * (1 - sand * 0.6) + 155 * sand * 0.6) * v / 255) * 255;
    p[2] = clamp((144 * (1 - sand * 0.6) + 108 * sand * 0.6) * v / 255) * 255;
    h[i] = f[i] * 0.25 + g[i] * 0.3 - joint - crack * 0.7;
  }, true);
  return { map, normalMap: normalTex(n, h, 2) };
}

export function clothMat(color, seed) {
  const n = S, c = hex(color);
  const g = tileNoise(n, 4, seed, 5), w = tileNoise(n, 3, seed + 4, 3, true, 9);
  const h = new Float32Array(n * n);
  const map = dataTex(n, (i, p, x, y) => {
    const weave = ((x >> 1) + (y >> 1)) % 2 ? 0.96 : 1.03;
    const v = weave * (0.78 + g[i] * 0.45), d = ss(0.5, 0.8, g[i]) * 0.4;
    p[0] = clamp((c[0] * (1 - d) + 178 * d) * v / 255) * 255; p[1] = clamp((c[1] * (1 - d) + 148 * d) * v / 255) * 255; p[2] = clamp((c[2] * (1 - d) + 106 * d) * v / 255) * 255;
    h[i] = w[i] * 1.4 + weave * 0.15;
  }, true);
  return new THREE.MeshStandardMaterial({ map, normalMap: normalTex(n, h, 3.2), roughness: 0.95, metalness: 0, side: THREE.DoubleSide });
}

function charredMat() {
  const n = S;
  const g = tileNoise(n, 4, 301, 6), f = tileNoise(n, 40, 302, 3), r = tileNoise(n, 6, 303, 4);
  const h = new Float32Array(n * n);
  const map = dataTex(n, (i, p) => {
    const rust = ss(0.52, 0.68, r[i]), ash = ss(0.6, 0.8, g[i]), v = 0.7 + f[i] * 0.6;
    p[0] = (20 + rust * 62 + ash * 60) * v; p[1] = (18 + rust * 27 + ash * 56) * v; p[2] = (17 + rust * 10 + ash * 52) * v;
    h[i] = f[i] * 0.8 + g[i];
  }, true);
  const glow = dataTex(n >> 1, (i, p, x, y) => { const j = y * 2 * n + x * 2; const e = ss(0.66, 0.78, f[j]) * ss(0.5, 0.65, g[j]); p[0] = 255 * e; p[1] = 70 * e; p[2] = 10 * e; }, true);
  return new THREE.MeshStandardMaterial({ map, normalMap: normalTex(n, h, 3), roughness: 0.95, metalness: 0.2, emissiveMap: glow, emissive: 0xffffff, emissiveIntensity: 0.6 });
}

// شبكة هوائيات الرادار
function arrayMat() {
  const n = 256, h = new Float32Array(n * n);
  const map = dataTex(n, (i, p, x, y) => {
    const u = x % 16, v = y % 16, on = u > 3 && u < 13 && v > 5 && v < 10 ? 1 : 0;
    h[i] = on; const c = on ? 96 : 66; p[0] = c; p[1] = c + 6; p[2] = c - 8;
  }, true);
  return new THREE.MeshStandardMaterial({ map, normalMap: normalTex(n, h, 1.6), roughness: 0.55, metalness: 0.35 });
}

function tireMat() {
  const n = 128, h = new Float32Array(n * n);
  const map = dataTex(n, (i, p, x, y) => { const on = (x + (y < n / 2 ? y : n - y)) % 22 < 13 ? 1 : 0; h[i] = on; const c = on ? 40 : 20; p[0] = c + 6; p[1] = c + 2; p[2] = c - 3; }, true);
  return new THREE.MeshStandardMaterial({ map, normalMap: normalTex(n, h, 2), roughness: 0.95 });
}

export function groundTextures() {
  const n = S;
  const grain = tileNoise(n, 100, 11, 2), ripple = tileNoise(n, 3, 12, 3), patch = tileNoise(n, 4, 13, 5), peb = tileNoise(n, 40, 14, 2);
  const sand = dataTex(n, (i, p, x, y) => {
    // تموّجات الرياح على الرمل
    const rp = Math.sin(((y / n) * 26 + ripple[i] * 5) * Math.PI * 2) * 0.5 + 0.5;
    const pb = ss(0.72, 0.82, peb[i]);
    p[0] = clamp(0.55 + (grain[i] - 0.5) * 0.5 - pb * 0.22) * 255; p[1] = clamp(rp * 0.55 + grain[i] * 0.2 + pb * 0.4) * 255; p[2] = patch[i] * 255;
  });
  const rk = tileNoise(n, 4, 31, 6, true), strata = tileNoise(n, 2, 32, 6, false, 14), rf = tileNoise(n, 30, 33, 3);
  const rock = dataTex(n, (i, p) => { const v = rk[i] * 0.45 + strata[i] * 0.4 + rf[i] * 0.15; p[0] = clamp(v) * 255; p[1] = clamp((strata[i] - 0.5) * 1.9 + 0.5) * 255; p[2] = clamp((rf[i] - 0.5) * 1.6 + 0.5) * 255; });
  return { sand, rock };
}

// أربع أشكال دخان: R الكثافة، G و B اتجاه السطح عشان الشمس تضيء الدخان من جهتها
export function smokeAtlas() {
  const T = S >> 1, n = T * 2, big = new Float32Array(n * n);
  for (let k = 0; k < 4; k++) {
    const a = tileNoise(T, 3, 500 + k * 9, 6), b = tileNoise(T, 5, 503 + k * 9, 4, true);
    const ox = (k % 2) * T, oy = (k >> 1) * T;
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
      const dx = (x / T - 0.5) * 2, dy = (y / T - 0.5) * 2, i = y * T + x;
      const r = Math.hypot(dx, dy) + (a[i] - 0.5) * 0.75;
      big[(y + oy) * n + x + ox] = ss(0.92, 0.12, r) * (0.55 + b[i] * 0.6) * ss(1, 0.86, Math.hypot(dx, dy));
    }
  }
  const t = dataTex(n, (i, p, x, y) => {
    const g = (xx, yy) => big[Math.min(n - 1, Math.max(0, yy)) * n + Math.min(n - 1, Math.max(0, xx))];
    const q = 3, k = 5;
    p[0] = clamp(big[i]) * 255; p[1] = clamp(0.5 + (g(x - q, y) - g(x + q, y)) * k * 0.5) * 255; p[2] = clamp(0.5 + (g(x, y + q) - g(x, y - q)) * k * 0.5) * 255;
  });
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

export function scorchTex() {
  const n = 256, a = tileNoise(n, 6, 701, 5), b = tileNoise(n, 24, 702, 2);
  return dataTex(n, (i, p, x, y) => {
    const dx = (x / n - 0.5) * 2, dy = (y / n - 0.5) * 2, r = Math.hypot(dx, dy), an = Math.atan2(dy, dx);
    const ray = Math.sin(an * 13 + a[i] * 7) * 0.12 + Math.sin(an * 29) * 0.05;
    p[0] = 22; p[1] = 17; p[2] = 13; p[3] = clamp(ss(0.95, 0.2, r + (a[i] - 0.5) * 0.6 + ray) * (0.75 + b[i] * 0.3) * ss(1, 0.9, r)) * 235;
  }, true);
}

export function shrubTex() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d'), rnd = rngOf(77);
  // عشب صحراوي ناشف: سيقان رفيعة طالعة من نقطة وحدة
  for (let i = 0; i < 150; i++) {
    const a = -Math.PI / 2 + (rnd() - 0.5) * 2.5, l = 110 + rnd() * 125, v = rnd(), bend = (rnd() - 0.5) * 50;
    x.strokeStyle = `rgb(${120 + v * 70},${98 + v * 58},${54 + v * 40})`; x.lineWidth = 2.6 + rnd() * 2.4;
    x.beginPath(); x.moveTo(128 + (rnd() - 0.5) * 26, 255); x.quadraticCurveTo(128 + Math.cos(a) * l * 0.4, 255 + Math.sin(a) * l * 0.6, 128 + Math.cos(a) * l * 0.62 + bend * 0.3, 255 + Math.sin(a) * l); x.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// أرضية الخانة: خرسانة وعلامات تحذير ورقم الخانة
export function slotPadTex(num, css) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d'), rnd = rngOf(num * 31);
  x.fillStyle = '#7f776a'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) { const v = rnd() < 0.5 ? 0 : 255; x.fillStyle = `rgba(${v},${v},${v},${rnd() * 0.07})`; x.fillRect(rnd() * 256, rnd() * 256, 1 + rnd() * 4, 1 + rnd() * 4); }
  x.save(); x.beginPath(); x.rect(6, 6, 244, 244); x.rect(18, 18, 220, 220); x.clip('evenodd');
  x.fillStyle = '#c79a2e'; x.fillRect(0, 0, 256, 256); x.fillStyle = '#26231e';
  for (let i = -256; i < 256; i += 26) { x.beginPath(); x.moveTo(i, 256); x.lineTo(i + 13, 256); x.lineTo(i + 269, 0); x.lineTo(i + 256, 0); x.fill(); }
  x.restore();
  x.fillStyle = css; x.globalAlpha = 0.85; x.font = 'bold 44px Arial'; x.textAlign = 'center'; x.fillText(String(num), 40, 66); x.fillText(String(num), 216, 226); x.globalAlpha = 1;
  for (let i = 0; i < 9; i++) { const px = rnd() * 256, py = rnd() * 256, r = 12 + rnd() * 34, g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, 'rgba(18,14,10,.5)'); g.addColorStop(1, 'rgba(18,14,10,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); }
  for (let i = 0; i < 9; i++) { const px = rnd() * 256, py = rnd() * 256, r = 20 + rnd() * 40, g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, 'rgba(196,160,112,.45)'); g.addColorStop(1, 'rgba(196,160,112,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

let cache = null;
// مدرج الطيران: أسفلت بخط وسط وعلامات البداية وآثار كفرات
export function runwayTex() {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 192; const g = c.getContext('2d');
  g.fillStyle = '#4b4a47'; g.fillRect(0, 0, 2048, 192);
  for (let i = 0; i < 5200; i++) { const v = 50 + Math.random() * 50; g.fillStyle = `rgba(${v},${v * 0.97},${v * 0.92},.35)`; g.fillRect(Math.random() * 2048, Math.random() * 192, 1 + Math.random() * 5, 1 + Math.random() * 2); }
  for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(190,150,105,${0.05 + Math.random() * 0.1})`; g.beginPath(); g.ellipse(Math.random() * 2048, Math.random() * 192, 40 + Math.random() * 130, 6 + Math.random() * 20, 0, 0, 7); g.fill(); }
  g.fillStyle = 'rgba(20,20,20,.28)'; for (let i = 0; i < 24; i++) g.fillRect(1300 + Math.random() * 380, 62 + (i % 2) * 58 + Math.random() * 8, 60 + Math.random() * 160, 4);
  g.fillStyle = 'rgba(232,228,214,.85)';
  for (let x = 330; x < 1720; x += 130) g.fillRect(x, 93, 74, 6);
  for (const x0 of [40, 1890]) for (let i = 0; i < 8; i++) g.fillRect(x0, 18 + i * 20, 118, 10);
  g.fillRect(0, 5, 2048, 4); g.fillRect(0, 183, 2048, 4);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

export function materials() {
  if (cache) return cache;
  const std = (o) => new THREE.MeshStandardMaterial(o);
  const conc = concreteTextures();
  cache = {
    // كل جيش له دهان: لنا الصحراوي، وللعدو الزيتي
    paint: { player: paint([0xb39a6c, 0x8c7850, 0x6b5f42], 41), enemy: paint([0x68704a, 0x464f33, 0x2d3326], 57) },
    paintDark: paint([0x43463a, 0x393c32], 73, { dirt: 0.35 }),
    white: paint([0xc9c9c2], 83, { rough: 0.5, metal: 0.15, dirt: 0.16 }),
    steel: paint([0x7c8084], 89, { rough: 0.45, metal: 0.85, dirt: 0.25, panels: false }),
    drone: paint([0x8f9088, 0x7f817a], 97, { rough: 0.6, metal: 0.1, dirt: 0.2 }),
    jet: { player: paint([0x8a939c, 0x747d87], 131, { rough: 0.5, metal: 0.35, dirt: 0.18 }), enemy: paint([0x6b6256, 0x544c42], 137, { rough: 0.55, metal: 0.3, dirt: 0.25 }) },
    crate: paint([0x5d6040, 0x565a3c], 99, { metal: 0, rough: 0.9 }),
    container: paint([0x8a7650], 101, { dirt: 0.4 }),
    dark: std({ color: 0x1b1d1f, roughness: 0.6, metalness: 0.4 }),
    glass: std({ color: 0x0a1114, roughness: 0.08, metalness: 0.9, envMapIntensity: 1.6 }),
    lens: std({ color: 0xfff2d8, emissive: 0xffdca0, emissiveIntensity: 1.2, roughness: 0.2 }),
    red: std({ color: 0x8c1f16, roughness: 0.6 }),
    tire: tireMat(), array: arrayMat(), charred: charredMat(),
    canvas: { player: clothMat(0x9a8a62, 201), enemy: clothMat(0x5f6644, 211) },
    bag: clothMat(0xa58d63, 221),
    scaffold: std({ color: 0xb58a2c, roughness: 0.55, metalness: 0.5 }),
    concrete: std({ map: conc.map, normalMap: conc.normalMap, roughness: 0.92, metalness: 0 }),
    team: { player: std({ color: 0x2f74d8, roughness: 0.6 }), enemy: std({ color: 0xc23a2c, roughness: 0.6 }) },
  };
  return cache;
}
