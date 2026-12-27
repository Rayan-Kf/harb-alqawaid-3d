// يصنع أصوات الأسلحة بالحساب، في خيط لحاله عشان ما تتقطع اللعبة. ما فيه ملفات صوت.
// الفكرة: هدير المحرك ضجيج له قمة، والسلاح يتحرك فعلًا: صوته يوصل متأخر، ونغمته تنزل إذا بعد، والهواء ياكل الحاد منه.
const SR = 24000, C = 343, TAU = Math.PI * 2;
let seed = 1;
const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const gauss = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(TAU * rnd());
const len = (d) => Math.floor(d * SR), arr = (n, f) => { const a = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = f(i, i / SR); return a; };
const noise = (n) => arr(n, () => gauss() * 0.738), clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const scale = (x, k) => { for (let i = 0; i < x.length; i++) x[i] *= k; return x; };
const rms = (x) => { let s = 0; for (const v of x) s += v * v; return scale(x, 1 / (Math.sqrt(s / x.length) + 1e-9)); };
const peak = (x) => { let m = 0; for (const v of x) m = Math.max(m, Math.abs(v)); return scale(x, 1 / (m + 1e-9)); };
const mix = (...p) => { const n = Math.min(...p.map(([x]) => x.length)); return arr(n, (i) => { let s = 0; for (const [x, k] of p) s += x[i] * k; return s; }); };
const exp = Math.exp, ramp = (t, p) => { for (let i = 1; i < p.length; i++) if (t < p[i][0]) { const [a, x] = p[i - 1], [b, y] = p[i]; return t <= a ? x : x + (y - x) * (t - a) / (b - a); } return p[p.length - 1][1]; };

// ---------- المرشّحات ----------
function biquad(x, f, high) {
  const w = Math.tan(Math.PI * Math.min(f, SR * 0.49) / SR), k = 1 / (1 + Math.SQRT2 * w + w * w), b0 = high ? k : w * w * k, b1 = high ? -2 * k : 2 * b0, a1 = 2 * (w * w - 1) * k, a2 = (1 - Math.SQRT2 * w + w * w) * k;
  const y = new Float32Array(x.length); let p = 0, q = 0;
  for (let i = 0; i < x.length; i++) { const v = x[i], o = b0 * v + p; p = b1 * v - a1 * o + q; q = b0 * v - a2 * o; y[i] = o; }
  return y;
}
const lp = (x, f) => biquad(x, f, false), hp = (x, f) => biquad(x, f, true), bp = (x, a, b) => lp(hp(x, a), b);
function lp1(x, f) { const w = Math.tan(Math.PI * f / SR), b = w / (1 + w), a = (w - 1) / (w + 1), y = new Float32Array(x.length); let p = 0, o = 0; for (let i = 0; i < x.length; i++) { o = b * (x[i] + p) - a * o; p = x[i]; y[i] = o; } return y; }
// تذبذب بطيء مثل الريح
function slow(n, f) { const m = Math.max(4, Math.floor(n / SR * f * 4) + 4), v = new Float32Array(m + 1); let o = 0; for (let i = 0; i < m; i++) v[i] = o = 0.5 * gauss() + 0.5 * o; v[m] = v[m - 1]; return arr(n, (i) => { const p = i / (n - 1) * (m - 1), k = p | 0; return v[k] + (v[k + 1] - v[k]) * (p - k); }); }
const plans = {};
function fft(re, im) {
  const n = re.length, pl = (plans[n] ||= (() => { const c = new Float64Array(n / 2), s = new Float64Array(n / 2), r = new Uint32Array(n), b = Math.log2(n); for (let i = 0; i < n / 2; i++) { c[i] = Math.cos(TAU * i / n); s[i] = -Math.sin(TAU * i / n); } for (let i = 0; i < n; i++) r[i] = (r[i >> 1] >> 1) | ((i & 1) << (b - 1)); return { c, s, r }; })());
  for (let i = 0; i < n; i++) { const j = pl.r[i]; if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (let h = 1; h < n; h *= 2) { const st = n / h / 2; for (let k = 0; k < h; k++) { const c = pl.c[k * st], s = pl.s[k * st]; for (let i = k; i < n; i += 2 * h) { const j = i + h, a = re[j] * c - im[j] * s, b = re[j] * s + im[j] * c; re[j] = re[i] - a; im[j] = im[i] - b; re[i] += a; im[i] += b; } } }
}
const pow2 = (n) => 2 ** Math.ceil(Math.log2(n));

// ---------- مواد الصوت ----------
// ضجيج نفاث: قمة عند f0 وينزل على الجهتين
function jetnoise(n, f0, lo = 1.6, hi = 2) {
  const N = pow2(n), re = new Float32Array(N), im = new Float32Array(N);
  for (let i = 1; i < N / 2; i++) { const f = i * SR / N + 1, g = Math.sqrt(Math.min(1, f / 25) / ((f0 / f) ** lo + (f / f0) ** hi + 0.6)); re[i] = gauss() * g; im[i] = gauss() * g; }
  fft(re, im); return rms(re.subarray(0, n));
}
// فرقعة العادم: موجات صدمة حادة من جهة وحدة
function crackle(x, k) { let m = 0; const s = arr(x.length, (i) => exp(clamp(k * x[i], -6, 3.2))); for (const v of s) m += v; m /= s.length; return rms(arr(x.length, (i) => (i ? s[i] - s[i - 1] : 0) * 0.3 + (s[i] - m) * 0.5)); }
function tonal(n, f, harm, jit = 0.004, bw = 0) {
  const w = slow(n, 7), y = new Float32Array(n), ph = harm.map(() => rnd() * 6), at = typeof f === 'function' ? f : () => f; let p = 0; const q = bw * Math.sqrt(1 / SR);
  for (let i = 0; i < n; i++) { p += TAU * at(i / SR) * (1 + jit * w[i]) / SR; let s = 0; for (let k = 0; k < harm.length; k++) { if (bw) ph[k] += q * gauss(); s += harm[k][1] * Math.sin(harm[k][0] * p + ph[k]); } y[i] = s; }
  return y;
}
// الهواء ياكل الترددات العالية كل ما بعد السلاح
function air(x, dist) {
  const N = 1024, h = 256, n = x.length, out = new Float32Array(n + 2 * N), win = arr(N, (i) => 0.5 - 0.5 * Math.cos(TAU * i / N)), K = arr(N, (i) => Math.LN10 * 0.00052 * (Math.min(i, N - i) * SR / N / 1000) ** 1.55), re = new Float32Array(N), im = new Float32Array(N);
  const get = (i) => (i >= 0 && i < n ? x[i] : 0);
  for (let s = -N; s < n; s += 2 * h) {
    for (let i = 0; i < N; i++) { re[i] = get(s + i) * win[i]; im[i] = -get(s + h + i) * win[i]; }
    const d = dist[clamp(s + N / 2 + h / 2, 0, n - 1)]; fft(re, im); for (let i = 0; i < N; i++) { const g = exp(-d * K[i]) / N; re[i] *= g; im[i] *= -g; } fft(re, im);
    // النتيجة: الإطار الأول في re، والثاني في im بعد القلب
    for (let i = 0; i < N; i++) { out[s + N + i] += re[i] * win[i]; if (s + N + h + i < out.length) out[s + N + h + i] += im[i] * win[i]; }
  }
  return arr(n, (i) => out[i + N] / 1.5);
}
// مصدر يتحرك قدام سامع واقف: تأخير ونغمة متغيرة وانعكاس من الأرض
function moving(parts, pos, n, ref, turb = 0.25) {
  const out = new Float32Array(n), R = new Float32Array(n); let lead = 0; const L = 1.7;
  for (const img of [1, -1]) {
    const ta = new Float64Array(n), s = new Float32Array(n), r = new Float32Array(n); let old = pos(-1 / SR), last = 0;
    for (let i = 0; i < n; i++) {
      const p = pos(i / SR), v = [(p[0] - old[0]) * SR, (p[1] - old[1]) * SR, (p[2] - old[2]) * SR * img], q = [-p[0], -p[1], L - p[2] * img], d = Math.hypot(...q), sp = Math.hypot(...v) + 1e-6, cos = (q[0] * v[0] + q[1] * v[1] + q[2] * v[2]) / (d * sp); old = p;
      last = Math.max(last, i / SR + d / C); ta[i] = last; r[i] = d; let a = 0; for (const [x, dir] of parts) a += x[i] * dir(cos); s[i] = a * ref / Math.max(d, 8);
    }
    if (img === 1) lead = ta[0];
    const g = img === 1 ? 1 : 0.75;
    for (let i = 0, k = 0; i < n; i++) { const t = i / SR + lead; while (k < n - 2 && ta[k + 1] < t) k++; if (t < ta[0] || t > ta[n - 1]) { if (img === 1) R[i] = r[k]; continue; } const u = clamp((t - ta[k]) / (ta[k + 1] - ta[k] + 1e-12), 0, 1); out[i] += g * (s[k] + (s[k + 1] - s[k]) * u); if (img === 1) R[i] = r[k]; }
  }
  const y = air(out, R), w = slow(n, 5); for (let i = 0; i < n; i++) y[i] *= clamp(1 + turb * w[i] * clamp(R[i] / 400, 0.15, 1), 0.2, 2); return y;
}
// صدى المكان المفتوح والجبال
function outdoor(x, wet = 0.22, size = 1, tail = 1.6) {
  const m = len(tail * 1.2), d = arr(m, (i, t) => gauss() * exp(-t * 4.2 / tail) * Math.min(1, t / 0.06)), a = lp1(d, 1500), b = lp1(d, 500), ir = scale(rms(mix([a, 0.6], [b, 1])), 0.012);
  for (const [dl, g] of [[0.21, 0.34], [0.38, 0.22], [0.61, 0.26], [0.93, 0.14], [1.31, 0.1]]) { const i = len(dl * size); if (i + 490 < m) { const e = peak(lp1(arr(490, (j) => gauss() * (0.5 - 0.5 * Math.cos(TAU * j / 490))), 2200 / (1 + dl * 2))); for (let j = 0; j < 490; j++) ir[i + j] += e[j] * g * 0.12; } }
  const n = x.length + len(0.6), N = pow2(x.length + m), re = new Float32Array(N), im = new Float32Array(N); re.set(x); im.set(ir); fft(re, im);
  // ضرب الطيفين من تحويل واحد
  const pr = new Float32Array(N), pi = new Float32Array(N); for (let i = 0; i < N; i++) { const j = (N - i) & (N - 1), a1 = (re[i] + re[j]) / 2, b1 = (im[i] - im[j]) / 2, a2 = (im[i] + im[j]) / 2, b2 = (re[j] - re[i]) / 2; pr[i] = a1 * a2 - b1 * b2; pi[i] = -(a1 * b2 + b1 * a2); }
  fft(pr, pi); const k = wet * 2.2 * 1.84 / N; return arr(n, (i) => (x[i] || 0) + pr[i] * k);
}
function boom(d, ms, crack = 1, rumble = 1, body = 70) {
  const n = len(d), T0 = ms / 1000, a = hp(noise(n), 1800), b = bp(noise(n), 300, 3500), c = lp(noise(n), 240), r = jetnoise(n, 48, 1.4, 2.6), w = slow(n, 6); let ph = 0;
  return arr(n, (i, t) => {
    ph += TAU * (body * exp(-t * 2.2) + 22) / SR; const p = (1 - t / T0) * exp(-1.1 * t / T0) * Math.min(1, i / 2);
    return p * 1.3 + crack * (a[i] * exp(-t / 0.012) * 0.5 + b[i] * exp(-t / 0.07) * 0.42) + 2.34 * c[i] * exp(-t / 0.32) * Math.min(1, t / 0.004) + 0.75 * Math.sin(ph) * exp(-t / 0.38) + rumble * r[i] * ramp(t, [[0, 0], [0.05, 0.36], [0.35, 0.24], [d * 0.55, 0.07], [d, 0]]) * clamp(1 + 0.5 * w[i], 0.1, 2) * 0.8;
  });
}
const hit = (x, y, at, g = 1) => { const i = len(at), m = Math.min(y.length, x.length - i); for (let j = 0; j < m; j++) x[i + j] += y[j] * g; return x; };
function clank(f, d) { const n = len(d), h = hp(noise(n), 2500), M = [[1, 0.6, 16], [2.76, 0.5, 22], [5.4, 0.35, 30], [8.9, 0.25, 42], [1.53, 0.4, 18]].map((m) => [...m, rnd() * 6]); return arr(n, (i, t) => { let s = h[i] * exp(-t / 0.006) * 0.6; for (const [m, a, q, p] of M) s += a * Math.sin(TAU * f * m * t + p) * exp(-t * q); return s; }); }

// ---------- محركات ----------
function rocket(dur, acc, f0, k, { scream = 0, dist = 70, burn = 9, rise = 0.06, hiss = 0.25, v0 = 0, late = 0 } = {}) {
  const n = len(dur), j = jetnoise(n, f0), c = crackle(bp(j, 60, 3000), k), h = rms(hp(noise(n), 2500)), a = slow(n, 20), b = slow(n, 16), s = scream ? rms(tonal(n, (t) => 2300 * (1 + 0.25 * exp(-t * 2)), [[1, 1], [1.51, 0.5], [2.02, 0.3]], 0.02, 2.5)) : null, up = Math.sqrt(1 - 0.35 ** 2);
  const x = arr(n, (i, t) => (0.6 * j[i] + 0.75 * c[i] + hiss * 0.7 * h[i] * (1 + 0.4 * a[i]) + (s ? scream * s[i] : 0)) * clamp((t - late) / rise, 0, 1) * (t > burn ? exp(-(t - burn) / 0.15) : 1) * (1 + 0.12 * b[i]));
  return moving([[x, (q) => 0.45 + 0.8 * exp(-(((q + 0.7) / 0.5) ** 2))]], (t) => { const u = Math.max(t - late, 0), z = v0 * u + 0.5 * acc * u * u; return [z * 0.35, dist, 3 + z * up]; }, n, dist);
}
function piston(n, f) {
  const w = slow(n, 9), at = typeof f === 'function' ? f : () => f, amp = []; let ph = 0; const fr = new Float32Array(n);
  const p = arr(n, (i, t) => { ph += at(t) * (1 + 0.012 * w[i]) / SR; const k = ph | 0, q = ph - k; amp[k] ??= 1 + 0.3 * gauss(); fr[i] = q; return exp(-q * 9) * Math.sin(TAU * q * 3.1) * amp[k]; }), a = bp(p, 90, 420), b = bp(p, 500, 1400), c = bp(p, 1800, 4200), h = bp(noise(n), 800, 5000);
  return rms(arr(n, (i) => a[i] * 1.5 + b[i] * 1.1 + c[i] * 0.8 + 0.1 * h[i] * (0.4 + exp(-fr[i] * 5))));
}
const PROP = [[1, 1], [2, 0.6], [3, 0.4], [4, 0.25], [5, 0.15]];
function drone(dur, f, prop, acc, m) {
  const n = len(dur), a = piston(n, f), b = rms(tonal(n, (t) => f(t) * prop, PROP, 0.01, 0.6)), s = arr(n, (i, t) => (a[i] * 0.8 + b[i] * m) * clamp(t / 0.3, 0, 1));
  const x = moving([[s, (c) => 0.8 + 0.2 * c]], (t) => { const u = Math.max(t - 0.35, 0), q = 8 * u + 0.5 * acc * u * u; return [-25 + q, 22, 3 + q * 0.28]; }, n, 26);
  hit(x, rocket(1.5, 60, 900, 1.2, { scream: 0.05, dist: 30, burn: 0.8, rise: 0.02, hiss: 0.6 }), 0.12, 0.9); return hit(x, boom(0.5, 4, 0.9, 0.1, 100), 0.12, 1.5);
}
// الطائرات: قمة الهدير، والفرقعة، وصفير المروحة وقوته، والحارق
const JETS = [
  { f0: 330, k: 1.4, whine: 2600, wa: 0.55, ab: 0.8 }, { f0: 230, k: 2.6, whine: 2150, wa: 0.4, ab: 1.25, twin: 0.25 }, { f0: 135, k: 2.9, whine: 1700, wa: 0.3, ab: 1.35, hiss: 0.18 },
  { f0: 360, k: 2, whine: 3300, wa: 0.7, ab: 1.05, howl: 640 }, { f0: 190, k: 3.1, whine: 2800, wa: 0.28, ab: 1.45, twin: 0.12, hiss: 0.4 }, { f0: 105, k: 0.5, whine: 1250, wa: 0.42, ab: 0.12, hiss: 0.1 },
];
function jet(dur, path, abt, ref, { f0, k, whine, wa, ab, twin = 0, howl = 0, hiss = 0.25 }) {
  const n = len(dur), j = jetnoise(n, f0), c = crackle(bp(j, 50, 3500), k), h = rms(hp(noise(n), 2200)), sw = slow(n, 2);
  const x = arr(n, (i, t) => (0.65 * j[i] + ab * 0.8 * c[i] + hiss * 0.7 * h[i]) * (abt ? 0.5 + 0.5 * clamp((t - abt) / 0.5, 0, 1) : 1) * (1 + twin * 0.5 * Math.sin(TAU * 3.3 * t + 1)));
  const w = mix([rms(tonal(n, (t) => whine * (1 + 0.02 * sw[Math.min(n - 1, (t * SR) | 0)]), [[1, 1], [1.31, 0.55], [2, 0.5], [2.62, 0.3], [3.05, 0.2]], 0.003, 1.6)), wa], [rms(bp(noise(n), whine * 0.75, whine * 1.5)), wa * 0.6]);
  const p = [[x, (q) => 0.12 + exp(-(((q + 0.62) / 0.42) ** 2))], [w, (q) => clamp(0.5 + 0.5 * q, 0, 1) ** 1.3]]; if (howl) p.push([scale(rms(tonal(n, howl, [[1, 1], [1.5, 0.5], [2, 0.35]], 0.01, 1)), 0.5), () => 1]);
  return outdoor(moving(p, path, n, ref, 0.3), 0.3, 1.2, 2);
}

// ---------- كل سلاح ----------
const S = {
  ad0() { const x = rocket(3.4, 240, 520, 1.5, { scream: 0.12, dist: 60, rise: 0.03 }); return outdoor(hit(x, boom(0.8, 7, 1.1, 0.3), 0, 2.6), 0.24); },
  // سام-6: معزز ثم محرك ثاني يشتغل بعده
  ad4() { const x = mix([rocket(4.2, 170, 300, 1.9, { dist: 65, rise: 0.05 }), 0.9], [rocket(4.2, 170, 210, 1.2, { scream: 0.1, dist: 65, late: 1.15, rise: 0.25 }), 1.15]); return outdoor(hit(x, boom(1.2, 13, 0.7, 0.6, 60), 0, 3.2), 0.3, 1.1); },
  // باتريوت: صفعة حادة ويختفي
  ad5() { const x = rocket(2.9, 620, 820, 2.4, { scream: 0.22, dist: 48, rise: 0.012, hiss: 0.55 }); hit(x, boom(0.7, 4.5, 2, 0.25, 95), 0, 3.8); return outdoor(hit(x, boom(0.5, 3, 1.6, 0.1, 110), 0.045, 1.6), 0.3, 0.9); },
  ad3() { const x = new Float32Array(len(3.6)), q = { scream: 0.3, dist: 40, rise: 0.01, hiss: 0.55 }; hit(x, clank(360, 0.5), 0, 0.5); hit(x, boom(0.4, 3, 1.5, 0.1, 120), 0.1, 2); hit(x, rocket(3.2, 330, 1050, 1.7, q), 0.1, 0.9); hit(x, boom(0.4, 3, 1.5, 0.1, 130), 0.52, 2); return outdoor(hit(x, rocket(2.9, 330, 1120, 1.7, q), 0.52, 0.9), 0.26, 0.8); },
  // إس-400: ينقذف بالغاز، لحظة هدوء، ثم يشتعل فوق
  ad2() { const x = new Float32Array(len(4.6)), g = lp(noise(len(1.1)), 900); hit(x, rms(arr(g.length, (i, t) => g[i] * exp(-t / 0.09) * Math.min(1, t / 0.008))), 0, 0.9); hit(x, boom(0.9, 16, 0.25, 0.3, 48), 0, 2.6); hit(x, clank(210, 0.6), 0.02, 0.35); hit(x, boom(1.1, 8, 1.4, 0.5, 80), 1.05, 3.8); return outdoor(hit(x, rocket(3.5, 300, 430, 2.1, { scream: 0.1, dist: 75, rise: 0.015, v0: 20, hiss: 0.4 }), 1.05, 1.05), 0.22, 1.15); },
  ad6() { const x = rocket(5.2, 150, 170, 2.6, { dist: 80, rise: 0.04, hiss: 0.3 }); return outdoor(hit(x, boom(1.8, 20, 1, 1.1, 50), 0, 4), 0.4, 1.3, 2.2); },
  ml0() { const x = rocket(6.2, 26, 120, 1.4, { dist: 75, rise: 0.9, late: 0.25, hiss: 0.3 }), g = rms(bp(noise(len(0.6)), 700, 5000)); hit(x, arr(g.length, (i, t) => g[i] * ramp(t, [[0, 0], [0.25, 0.5], [0.6, 0]])), 0, 0.5); return outdoor(hit(x, boom(1.4, 14, 0.5, 0.6, 46), 0.42, 1.7), 0.36, 1.2, 2); },
  ml1() { const x = rocket(5.2, 85, 230, 2.2, { rise: 0.03, hiss: 0.35 }); return outdoor(hit(x, boom(1.3, 10, 1.3, 0.6, 66), 0, 3.4), 0.34, 1, 1.8); },
  ml2() { const x = rocket(6.6, 34, 75, 2.4, { dist: 85, rise: 0.12, hiss: 0.22 }), r = jetnoise(x.length, 34, 1.2, 3); let e = 0; for (const v of x) e += v * v; e = Math.sqrt(e / x.length) * 0.7; for (let i = 0; i < x.length; i++) x[i] += e * r[i] * ramp(i / SR, [[0, 0], [0.15, 1], [3, 0.8], [6.6, 0]]); return outdoor(hit(x, boom(2.2, 26, 0.8, 1.4, 40), 0, 3.8), 0.42, 1.4, 2.4); },
  ml3() { const x = new Float32Array(len(5.8)); hit(x, clank(260, 0.7), 0, 0.6); hit(x, rocket(5.4, 60, 165, 2, { scream: 0.05, dist: 65, rise: 0.04, hiss: 0.4 }), 0.32); return outdoor(hit(x, boom(1.6, 15, 1.2, 0.8, 55), 0.32, 3.6), 0.36, 1.1, 2); },
  // سكود: مضخة الوقود تصفّر، ثم اشتعال بطيء وثقيل
  ml4() { const n = len(6.8), w = tonal(n, (t) => 420 + 1500 * clamp(t / 0.75, 0, 1) ** 1.6, [[1, 1], [2.01, 0.4], [3.2, 0.2]], 0.006, 0.8), x = new Float32Array(n); hit(x, rocket(6.1, 22, 105, 1.7, { dist: 72, rise: 0.55, hiss: 0.34 }), 0.65); for (let i = 0; i < n; i++) { const t = i / SR; x[i] += w[i] * 0.16 * Math.min(1, t / 0.3) * exp(-Math.max(0, t - 0.75) / 0.35); } return outdoor(hit(x, boom(1.9, 19, 0.7, 0.9, 44), 0.7, 2.6), 0.4, 1.3, 2.2); },
  // هيمارس: صفعة حادة وسريعة
  ml5() { const x = rocket(4.2, 270, 470, 2.4, { scream: 0.16, dist: 55, rise: 0.012, hiss: 0.5 }); hit(x, clank(300, 0.4), 0, 0.3); return outdoor(hit(x, boom(0.9, 7, 1.9, 0.4, 82), 0.02, 3.9), 0.32, 1, 1.7); },
  // إسكندر: وقود صلب، فرقعة خشنة وقوية
  ml6() { const x = rocket(5.4, 105, 205, 2.9, { dist: 68, rise: 0.025, hiss: 0.42 }); return outdoor(hit(x, boom(1.6, 13, 1.6, 0.8, 58), 0, 4), 0.38, 1.15, 2); },
  // دي إف-21: ينقذف بالغاز، ثم يشتعل فوق
  ml7() { const x = new Float32Array(len(6.4)), g = lp(noise(len(1.3)), 620); hit(x, rms(arr(g.length, (i, t) => g[i] * exp(-t / 0.13) * Math.min(1, t / 0.01))), 0, 1.1); hit(x, boom(1.2, 24, 0.3, 0.6, 40), 0, 3.2); hit(x, boom(1.8, 17, 1.4, 1, 52), 1.0, 4.2); return outdoor(hit(x, rocket(5.3, 60, 125, 2.7, { dist: 80, rise: 0.02, v0: 14, hiss: 0.3 }), 1.0, 1.1), 0.4, 1.4, 2.3); },
  dp0: () => outdoor(drone(4.6, (t) => 78 + 42 * Math.min(1, t / 1.6), 1.5, 11, 0.4), 0.16, 0.8),
  dp1: () => outdoor(drone(4.4, (t) => 128 + 75 * Math.min(1, t / 1.2), 2, 15, 0.7), 0.16, 0.8),
  dp2: () => outdoor(drone(5, (t) => 52 + 22 * Math.min(1, t / 2), 1, 8, 0.9), 0.2, 0.9),
  dp3() { const n = len(4.2), j = jetnoise(n, 950), w = rms(tonal(n, (t) => 3300 * (0.45 + 0.55 * Math.min(1, t / 1.1)), [[1, 1], [1.5, 0.4], [2, 0.4]], 0.004, 1.2)), x = moving([[arr(n, (i, t) => (j[i] * 0.8 + w[i] * 0.42) * Math.min(1, t / 0.5)), (c) => 0.6 + 0.3 * c]], (t) => [-20 + 9 * t + 14 * t * t, 24, 3 + 4 * t * t], n, 26); return outdoor(hit(x, boom(0.5, 4, 1, 0.1, 100), 0.1, 1.4), 0.2, 0.9); },
  'hit-ml'() { const x = boom(3.8, 17, 1.3, 1.5, 72); hit(x, boom(1.2, 7, 1, 0.3, 60), 0.07, 0.5); for (let k = 0; k < 26; k++) { const g = bp(noise(len(0.09)), 900, 5200); hit(x, arr(g.length, (i, t) => g[i] * exp(-t / 0.018)), 0.5 + rnd() ** 1.4 * 2.4, 0.05 * rnd()); } return outdoor(x, 0.3, 1.25, 2.4); },
  'hit-dp': () => outdoor(boom(2.4, 8, 1.6, 0.7, 95), 0.26, 1, 1.8),
  'hit-bomb'() { const x = boom(4.6, 30, 1, 2.1, 46); hit(x, boom(2, 12, 1.2, 0.6, 60), 0.035, 0.6); return outdoor(hit(x, boom(2.4, 24, 0.3, 1.2, 38), 0.42, 0.4), 0.36, 1.5, 3); },
  air: () => outdoor(boom(1.8, 5.5, 2, 0.35, 110), 0.32, 1.4, 2.2),
};
JETS.forEach((q, i) => {
  const b2 = i === 5, [x0, v, a] = b2 ? [-95, 30, 6] : [-120, 34, 15], [fv, h, half] = b2 ? [130, 95, 2.4] : [230, 75, 1.9];
  S['jet' + i] = () => jet(6.6, (t) => [x0 + v * t + 0.5 * a * t * t, 55, 2 + Math.max(0, t - 1.6) ** 2 * a * 0.1], b2 ? 0 : 1, 60, q);
  S[`jet${i}-pass`] = () => jet(b2 ? 5.4 : 4.4, (t) => [(t - half) * fv, h * 0.45, h], 0, 75, q);
});
// المسيّرة وهي تقرب: محرك ثابت يلف بدون قطع
[[120, 1.5, 0.4], [203, 2, 0.7], [74, 1, 0.9], null].forEach((q, i) => { S[`dp${i}-fly`] = () => {
  const n = len(2.5), f = len(0.3), x = q ? mix([piston(n, q[0]), 0.8], [rms(tonal(n, q[0] * q[1], PROP.slice(0, 4), 0.01, 0.6)), q[2]]) : mix([jetnoise(n, 950), 0.8], [rms(tonal(n, 3300, [[1, 1], [1.5, 0.4], [2, 0.4]], 0.004, 1.2)), 0.42]);
  return scale(peak(arr(n - f, (i) => (i < f ? x[i] * Math.sqrt(i / f) + x[n - f + i] * Math.sqrt(1 - i / f) : x[i]))), 0.9); // نهايته ترجع لبدايته
}; });

// ---------- المتجر: الرادار، والشاحنة وهي توصل، وباقي الأشياء ----------
const thud = (f, d) => { const n = len(d), a = lp(noise(n), 500), b = bp(noise(n), 900, 4500); return arr(n, (i, t) => Math.sin(TAU * (f * exp(-t * 5) + 26) * t) * exp(-t / 0.13) + 1.6 * a[i] * exp(-t / 0.09) + 0.3 * b[i] * exp(-t / 0.05)); };
[[96, 0.75, 1], [142, 1.1, 0.7], [68, 0.55, 1.5], [112, 0.8, 1.2], [126, 0.5, 0.9], [104, 0.4, 1.1], [82, 0.62, 1.4], [60, 0.36, 1.9]].forEach(([f, turn, weight], i) => { S['rd' + i] = () => { // محرك يلف، وهوا الصحن يمر كل لفة
  const n = len(4.6), up = (t) => ramp(t, [[0, 0.25], [1, 1], [3.6, 1], [4.6, 0.3]]), m = tonal(n, (t) => f * up(t), [[1, 1], [2, 0.7], [3, 0.35], [7.3, 0.22], [14.6, 0.16]], 0.004, 0.3), w = bp(noise(n), 180, 900), g = bp(noise(n), 1400, 3000), x = arr(n, (i2, t) => (m[i2] * 0.34 * up(t) + w[i2] * weight * 2.2 * (0.5 - 0.5 * Math.cos(TAU * turn * t)) ** 3 * up(t) + g[i2] * 0.1 * up(t)) * Math.min(1, t / 0.15));
  hit(x, clank(300 + f, 0.4), 0.02, 0.35); hit(x, thud(80, 0.4), 4.0, 0.7); for (const at of [1.3, 2.5]) hit(x, arr(len(0.35), (k, t) => Math.sin(TAU * (1150 + f) * t) * exp(-t / 0.08)), at, 0.22); return outdoor(x, 0.12, 0.7); }; });
const engine = (rough, hiss) => () => { const n = len(3), r = (t) => ramp(t, [[0, 74], [1.3, 60], [2.2, 30], [3, 26]]), a = piston(n, r), low = lp(a, 260), tr = rough ? bp(noise(n), 700, 3800) : null; let p = 0; const x = arr(n, (i, t) => { p += r(t) * 0.42 / SR; const v = ramp(t, [[0, 0.5], [1.2, 1], [2.2, 0.75], [3, 0.35]]); return (low[i] * 1.6 + a[i] * 0.35 + (tr && t < 2.2 ? tr[i] * exp(-(p % 1) * 6) * 1.5 : 0)) * v; }); const h = rms(hp(noise(len(0.7)), 2200)); hit(x, arr(h.length, (i, t) => h[i] * Math.min(1, t / 0.02) * exp(-t / 0.16)), 2.1, hiss); return outdoor(hit(x, thud(70, 0.4), 2.25, 0.9), 0.14, 0.7); };
Object.assign(S, {
  truck: engine(0, 0.8), track: engine(1, 0.25),
  heli() { const n = len(3.6), a = lp(noise(n), 700), w = rms(tonal(n, 2100, [[1, 1], [1.5, 0.4]], 0.003, 1)); let p = 0; return outdoor(arr(n, (i, t) => { p += 17 / SR; const k = p % 1; return (Math.sin(TAU * k * 1.6) * exp(-k * 7) * 1.4 + a[i] * exp(-k * 4) * 2 + w[i] * 0.05) * ramp(t, [[0, 0.1], [1.4, 1], [3.6, 0.15]]); }), 0.2); },
  // ذراع هيدروليك ترفع
  hyd() { const n = len(1.9), m = tonal(n, (t) => 150 + 70 * Math.min(1, t / 0.4) + 25 * t, [[1, 1], [2, 0.6], [3, 0.5], [5.02, 0.3], [9, 0.12]], 0.006, 0.6), h = bp(noise(n), 900, 3400); return outdoor(hit(arr(n, (i, t) => (m[i] * 0.4 + h[i] * 0.35) * Math.min(1, t / 0.12) * Math.min(1, (1.75 - t) / 0.15 > 0 ? (1.75 - t) / 0.15 : 0)), clank(260, 0.35), 1.6, 0.5), 0.1, 0.6); },
  // العجلات تلمس المدرج
  touch() { const n = len(1.1), a = tonal(n, (t) => 1250 - 380 * t, [[1, 1], [1.02, 0.8], [2.1, 0.4]], 0.03, 6), h = bp(noise(n), 700, 3500); return outdoor(hit(arr(n, (i, t) => (a[i] * 0.4 + h[i]) * (exp(-t / 0.14) + (t > 0.22 ? 0.7 * exp(-(t - 0.22) / 0.16) : 0)) * Math.min(1, t / 0.01)), thud(65, 0.4), 0, 0.8), 0.15); },
  sack: () => outdoor(hit(hit(new Float32Array(len(0.9)), thud(75, 0.5), 0, 1), thud(95, 0.4), 0.26, 0.6), 0.12),
  stone: () => outdoor(hit(hit(new Float32Array(len(1.1)), thud(52, 0.8), 0, 1.3), clank(900, 0.2), 0.02, 0.12), 0.25),
  steel: () => outdoor(hit(hit(hit(new Float32Array(len(1.3)), thud(90, 0.5), 0, 0.8), clank(240, 1), 0.01, 0.6), clank(330, 0.8), 0.24, 0.4), 0.25),
  cloth() { const n = len(1.1), h = bp(noise(n), 250, 2600); return outdoor(arr(n, (i, t) => { let s = 0; for (const [a, g] of [[0.02, 1], [0.21, 0.7], [0.37, 0.85], [0.6, 0.4]]) if (t > a) s += g * exp(-(t - a) / 0.05) * Math.min(1, (t - a) / 0.012); return h[i] * s; }), 0.06); },
  spray() { const n = len(1.3), h = hp(noise(n), 2600); return arr(n, (i, t) => h[i] * (Math.min(1, t / 0.04) * (t < 0.45 ? 1 : exp(-(t - 0.45) / 0.03)) + (t > 0.62 ? Math.min(1, (t - 0.62) / 0.04) * exp(-Math.max(0, t - 1) / 0.05) : 0))); },
});

// ضبط القوة، وقص الصمت من الطرفين
function finish(x, id) {
  const hard = id.startsWith('hit') || /^(air|sack|stone|steel|cloth|spray|touch)$/.test(id), drive = hard ? 1.9 : 1.5, lim = hard ? 0.12 : id[0] === 'a' ? 0.22 : id[0] === 'm' ? 0.3 : 0.4;
  x = peak(hp(x, 28)); const e = lp1(arr(x.length, (i) => x[i] * x[i]), 14); for (let i = 0; i < e.length; i++) e[i] = Math.sqrt(Math.max(e[i], 1e-7));
  const p = Float32Array.from(e).sort()[(e.length * 0.88) | 0]; x = peak(arr(x.length, (i) => x[i] / Math.max(e[i] / p, 0.55) ** lim));
  const cut = /^jet\d$/.test(id) ? len(0.5) : 0, top = e.reduce((m, v) => Math.max(m, v), 0) * 0.02; let end = x.length; while (end > 1 && e[end - 1] < top) end--; end = Math.min(x.length, end + len(0.1));
  const n = end - cut, tail = len(0.5), inn = cut ? len(0.2) : 20, k = 0.94 / Math.tanh(drive);
  return arr(n, (i) => Math.tanh(x[cut + i] * drive) * k * Math.min(1, i / inn) * Math.min(1, (n - i) / tail) ** 1.5);
}
function make(id) { seed = 7; for (const c of id) seed = Math.imul(seed, 31) + c.charCodeAt(0) | 0; const x = S[id](); return id.endsWith('-fly') ? x : finish(x, id); }
onmessage = (e) => { const t = performance.now(), x = make(e.data); postMessage({ id: e.data, x, ms: performance.now() - t }, [x.buffer]); };
