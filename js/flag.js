// علم اللاعب: لون خلفية فوقه خطوط وكتابات. ينحفظ كنقاط مو كصورة، فحجمه صغير وينرسم واضح بأي مقاس.
// الخط: { c: لون, w: عرض, p: [x, y, …], d: متقطع, e: ممحاة }. الكتابة: { c, w: حجم, t: نص, f: نوع الخط, x, y }.
// والتعديل على أي عنصر: s تكبير، k تعريض، r ميلان بالدرجات، ومعها x وy إزاحة للخطوط. اللوحة 300×178.
import { FLAG_COLORS } from './rules.js';

export const FW = 300, FH = 178;
const MAX_ITEMS = 80, MAX_NUMBERS = 3000;
export const MAX_WIN = 80;
export const FONTS = [
  { id: 'changa', name: 'عريض', css: 'Changa' }, { id: 'kufi', name: 'كوفي', css: 'Reem Kufi' }, { id: 'amiri', name: 'نسخ', css: 'Amiri' },
  { id: 'ruqaa', name: 'رقعة', css: 'Aref Ruqaa' }, { id: 'rakkas', name: 'ثقيل', css: 'Rakkas' }, { id: 'lalezar', name: 'ملصق', css: 'Lalezar' },
];
const HEX = /^#[0-9a-f]{6}$/;
const isColor = (c) => HEX.test(c) || FLAG_COLORS.some((f) => f.id === c);
// اللون يا اسم من الثمانية، يا لون من الدائرة مثل ‎#12ab9f
export const flagHex = (id) => (HEX.test(id) ? id : `#${(FLAG_COLORS.find((f) => f.id === id) || FLAG_COLORS[0]).hex.toString(16).padStart(6, '0')}`);
export const isCustom = (c) => HEX.test(c);
export const cleanLine = (s, max) => String(s ?? '').replace(/[\u0000-\u001f\u007f-\u009f\u200e\u200f\u2028-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

// أي علم يجي من برا (صديقك أو السيرفر) يمر من هنا قبل ما ينرسم
export function cleanFlag(f) {
  const out = { bg: isColor(f?.bg) ? f.bg : null, items: [] };
  const num = (v, lo, hi, or = 0) => { const n = Number(v ?? or); return Math.max(lo, Math.min(hi, Number.isFinite(n) ? n : or)); };
  const int = (v, lo, hi) => Math.round(num(v, lo, hi)), two = (v) => Math.round(v * 100) / 100;
  let left = MAX_NUMBERS;
  for (const i of Array.isArray(f?.items) ? f.items.slice(0, MAX_ITEMS) : []) {
    if (!i || typeof i !== 'object') continue;
    const o = { c: isColor(i.c) ? i.c : 'white', w: Math.max(2, int(i.w, 0, 90)) };
    const s = two(num(i.s, 0.2, 5, 1)), k = two(num(i.k, 0.3, 3, 1)), r = int(i.r, -180, 180);
    if (s !== 1) o.s = s; if (k !== 1) o.k = k; if (r) o.r = r;
    if (typeof i.t === 'string') {
      const t = cleanLine(i.t, 16); if (!t) continue;
      Object.assign(o, { t, x: int(i.x, 0, FW), y: int(i.y, 0, FH) });
      if (FONTS.some((q) => q.id === i.f) && i.f !== 'changa') o.f = i.f;
      out.items.push(o); continue;
    }
    if (!Array.isArray(i.p) || i.p.length < 2) continue;
    o.p = i.p.slice(0, Math.min(left, i.p.length) & ~1).map((v, n) => int(v, 0, n % 2 ? FH : FW));
    left -= o.p.length;
    if (!o.p.length) continue;
    if (i.d) o.d = 1; if (i.e) o.e = 1;
    const x = int(i.x, -FW, FW), y = int(i.y, -FH, FH); if (x) o.x = x; if (y) o.y = y;
    out.items.push(o);
  }
  return out;
}

export const flagRoom = (f) => f.items.length < MAX_ITEMS && f.items.reduce((n, i) => n + (i.p ? i.p.length : 0), 0) < MAX_NUMBERS;
// علم الشخص ثابت بلونه في كل جيم، حتى لو تغيّر لون أسلحته عشان خصمه اختار نفس اللون
export const flagBg = (f, team) => f?.bg || team;

const fontOf = (i) => `700 ${i.w}px '${(FONTS.find((q) => q.id === i.f) || FONTS[0]).css}', 'Segoe UI', Tahoma, sans-serif`;
const tried = new Set();
// الخطوط تتحمل وقت الحاجة. يرجع وعد إذا فيه خط توه يتحمل، عشان نعيد الرسم بعده
export function loadFonts(...flags) {
  const need = flags.flatMap((f) => f?.items || []).filter((i) => i.t).map(fontOf).map((f) => f.replace(/\d+px/, '40px')).filter((f) => !tried.has(f));
  if (!need.length || !document.fonts) return null;
  return Promise.all([...new Set(need)].map((f) => { tried.add(f); return document.fonts.load(f, 'علم A1').catch(() => {}); }));
}

const ruler = document.createElement('canvas').getContext('2d');
// مركز العنصر ونص عرضه ونص ارتفاعه قبل التكبير والميلان
function boxOf(i) {
  if (i.t) { ruler.font = fontOf(i); return { cx: i.x, cy: i.y, hw: ruler.measureText(i.t).width / 2 + 3, hh: i.w * 0.62 }; }
  let a = 1e9, b = 1e9, c = -1e9, d = -1e9;
  for (let n = 0; n < i.p.length; n += 2) { a = Math.min(a, i.p[n]); c = Math.max(c, i.p[n]); b = Math.min(b, i.p[n + 1]); d = Math.max(d, i.p[n + 1]); }
  return { cx: (a + c) / 2, cy: (b + d) / 2, hw: (c - a + i.w) / 2, hh: (d - b + i.w) / 2 };
}
const shift = (i) => (i.t ? [0, 0] : [i.x || 0, i.y || 0]);

export function drawFlag(canvas, f, team) {
  const g = canvas.getContext('2d'), k = canvas.width / FW, bg = flagHex(flagBg(f, team));
  g.setTransform(k, 0, 0, canvas.height / FH, 0, 0);
  g.fillStyle = bg; g.fillRect(0, 0, FW, FH);
  g.lineCap = g.lineJoin = 'round'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const i of f?.items || []) {
    g.save();
    if (i.s || i.k || i.r || i.x || i.y) {
      const b = boxOf(i), [dx, dy] = shift(i), s = i.s || 1;
      g.translate(b.cx + dx, b.cy + dy); g.rotate((i.r || 0) * Math.PI / 180); g.scale(s * (i.k || 1), s); g.translate(-b.cx, -b.cy);
    }
    g.fillStyle = g.strokeStyle = i.e ? bg : flagHex(i.c);
    if (i.t) { g.font = fontOf(i); g.direction = /[\u0600-\u06ff]/.test(i.t) ? 'rtl' : 'ltr'; g.fillText(i.t, i.x, i.y); g.restore(); continue; }
    g.lineWidth = i.w; g.setLineDash(i.d ? [i.w * 0.1, i.w * 1.9] : []);
    g.beginPath(); g.moveTo(i.p[0], i.p[1]);
    if (i.p.length === 2) g.lineTo(i.p[0] + 0.1, i.p[1]);
    // منحنى يمر بين النقاط عشان الخط يطلع ناعم
    for (let n = 2; n < i.p.length; n += 2) {
      const last = n + 2 >= i.p.length;
      if (last) g.lineTo(i.p[n], i.p[n + 1]); else g.quadraticCurveTo(i.p[n], i.p[n + 1], (i.p[n] + i.p[n + 2]) / 2, (i.p[n + 1] + i.p[n + 3]) / 2);
    }
    g.stroke(); g.restore();
  }
}

export function flagPicture(f, team, cls = 'flag-pic', k = 1) {
  const c = document.createElement('canvas'); c.width = 90 * k; c.height = 53 * k; c.className = cls;
  drawFlag(c, f, team);
  return c;
}

// ---------- دائرة الألوان ----------
const hsl = (h, s, l) => { const a = s * Math.min(l, 1 - l), f = (n) => { const q = (n + h / 30) % 12; return Math.round((l - a * Math.max(-1, Math.min(q - 3, 9 - q, 1))) * 255).toString(16).padStart(2, '0'); }; return `#${f(0)}${f(8)}${f(4)}`; };
function toHsl(hex) {
  const [r, g, b] = [1, 3, 5].map((n) => parseInt(hex.slice(n, n + 2), 16) / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn, l = (mx + mn) / 2;
  const h = !d ? 0 : mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: h * 60, s: d ? d / (1 - Math.abs(2 * l - 1)) : 0, l };
}

class Wheel {
  constructor(box, pick) {
    this.box = box; this.canvas = box.querySelector('canvas'); this.light = box.querySelector('input'); this.dot = box.querySelector('i');
    this.v = { h: 0, s: 1, l: 0.5 };
    const c = this.canvas, N = c.width = c.height = 220, g = c.getContext('2d'), img = g.createImageData(N, N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const dx = x + 0.5 - N / 2, dy = y + 0.5 - N / 2, r = Math.hypot(dx, dy) / (N / 2), o = (y * N + x) * 4;
      if (r > 1) continue;
      const hex = hsl((Math.atan2(dy, dx) * 180 / Math.PI + 360) % 360, r, 0.5 + (1 - r) * 0.45);
      for (let n = 0; n < 3; n++) img.data[o + n] = parseInt(hex.slice(1 + n * 2, 3 + n * 2), 16);
      img.data[o + 3] = Math.min(1, (1 - r) * N / 2) * 255;
    }
    g.putImageData(img, 0, 0);
    const go = (e) => {
      const b = c.getBoundingClientRect(), dx = e.clientX - b.left - b.width / 2, dy = e.clientY - b.top - b.height / 2;
      this.v.h = (Math.atan2(dy, dx) * 180 / Math.PI + 360) % 360; this.v.s = Math.min(1, Math.hypot(dx, dy) / (b.width / 2));
      // من اللون الغامق جداً أو الفاتح جداً ما يبان اختيارك، فنرجّعه للنص
      if (this.v.l < 0.12 || this.v.l > 0.9) this.v.l = 0.5;
      this.show(); pick(this.hex(), false);
    };
    c.onpointerdown = (e) => { this.held = true; try { c.setPointerCapture(e.pointerId); } catch { /* مؤشر انتهى */ } go(e); };
    c.onpointermove = (e) => { if (this.held) go(e); };
    c.onpointerup = c.onpointercancel = () => { if (this.held) { this.held = false; pick(this.hex(), true); } };
    this.light.oninput = () => { this.v.l = this.light.value / 100; this.show(); pick(this.hex(), false); };
    this.light.onchange = () => pick(this.hex(), true);
  }
  hex() { return hsl(this.v.h, this.v.s, this.v.l); }
  set(color) { const v = toHsl(flagHex(color)); if (!v.s) v.h = this.v.h; this.v = v; this.show(); }
  show() {
    const a = this.v.h * Math.PI / 180, r = this.v.s * 50;
    this.dot.style.left = `${50 + Math.cos(a) * r}%`; this.dot.style.top = `${50 + Math.sin(a) * r}%`; this.dot.style.background = this.hex();
    this.light.value = Math.round(this.v.l * 100);
    this.light.style.setProperty('--track', `linear-gradient(to right, #000, ${hsl(this.v.h, this.v.s, 0.5)}, #fff)`);
  }
}

// ---------- لوحة الرسم في صفحة «علمي» ----------
const GRAB = 17;
export class FlagEditor {
  // get() يعطي { flag, color }، وchange() بعد كل تعديل، وpickBg(لون) للون العلم
  constructor(root, { get, change, pickBg }) {
    this.get = get; this.change = change; this.pickBg = pickBg;
    this.$ = (s) => root.querySelector(s); this.all = (s) => root.querySelectorAll(s);
    this.canvas = this.$('.flag-canvas'); this.canvas.width = FW * 3; this.canvas.height = FH * 3;
    this.tool = 'pen'; this.ink = 'white'; this.dash = false; this.font = 'changa'; this.picked = null; this.history = []; this.wheelFor = null;
    this.sizes = { pen: 9, erase: 22, text: 48 };
    for (const b of this.all('[data-tool]')) b.onclick = () => { this.tool = b.dataset.tool; if (this.tool !== 'move') this.picked = null; else this.picked ||= this.get().flag.items.filter((i) => !i.e).pop() || null; this.render(); };
    for (const b of this.all('[data-line]')) b.onclick = () => { this.dash = b.dataset.line === 'dash'; this.render(); };
    for (const f of FONTS) {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = f.name; b.dataset.font = f.id; b.style.fontFamily = `'${f.css}', var(--font)`;
      b.onclick = () => { this.font = f.id; if (this.picked?.t) this.edit(() => { this.picked.f = f.id; }); this.fonts(); this.render(); };
      this.$('.fonts').append(b);
    }
    const swatch = (color, name) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'flag'; b.style.setProperty('--c', flagHex(color)); b.setAttribute('role', 'radio'); b.setAttribute('aria-label', name); b.title = name; return b; };
    for (const f of FLAG_COLORS) { const b = swatch(f.id, f.name); b.dataset.ink = f.id; b.onclick = () => { this.wheelFor = null; this.setInk(f.id, true); }; this.$('.inks').append(b); }
    // آخر خانة تفتح دائرة الألوان تحت صفها
    for (const [row, key] of [['.inks', 'ink'], ['.bg-more', 'bg']]) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'flag any'; b.dataset.wheel = key; b.title = 'لون ثاني'; b.setAttribute('aria-label', 'لون ثاني من دائرة الألوان');
      b.onclick = () => { this.wheelFor = this.wheelFor === key ? null : key; if (this.wheelFor) this.wheel.set(key === 'ink' ? this.ink : flagBg(this.get().flag, this.get().color)); this.render(); };
      this.$(row).append(b);
    }
    this.wheel = new Wheel(this.$('.wheel'), (hex, done) => { if (this.wheelFor === 'ink') this.setInk(hex, done); else { this.pickBg(hex, done); this.render(); } });

    this.$('.undo').onclick = () => { const last = this.history.pop(); if (!last) return; this.get().flag.items = JSON.parse(last); this.picked = null; this.change(); this.render(); };
    this.$('.wipe').onclick = () => { this.edit(() => { this.get().flag.items.length = 0; }); this.picked = null; this.render(); };
    this.$('.drop').onclick = () => { this.edit(() => { const l = this.get().flag.items; l.splice(l.indexOf(this.picked), 1); }); this.picked = null; this.render(); };
    this.$('.text-form').onsubmit = (e) => {
      e.preventDefault();
      const input = this.$('.text-form input'), t = cleanLine(input.value, 16), { flag } = this.get();
      if (!t || !flagRoom(flag)) return;
      this.edit(() => { this.picked = { c: this.ink, w: this.sizes.text, t, f: this.font, x: FW / 2, y: FH / 2 }; flag.items.push(this.picked); });
      input.value = ''; input.blur(); this.tool = 'move'; this.fonts(); this.render();
    };
    this.$('.words').oninput = () => { const t = cleanLine(this.$('.words').value, 16); if (!t || !this.picked?.t) return; this.once('words'); this.picked.t = t; this.change(); this.paint(); };
    const slide = (cls, on) => { const e = this.$(cls); e.oninput = () => { on(Number(e.value)); this.render(); }; e.onchange = () => { this.group = null; }; };
    slide('.size', (v) => { if (this.tool in this.sizes) this.sizes[this.tool] = v; else if (this.picked) { this.once('s'); this.picked.s = v / 100; this.change(); } });
    slide('.wide', (v) => { if (!this.picked) return; this.once('k'); this.picked.k = v / 100; this.change(); });
    slide('.tilt', (v) => { if (!this.picked) return; this.once('r'); this.picked.r = Math.abs(v) < 4 ? 0 : v; this.change(); });
    this.bindPointer();
  }

  snap() { this.history.push(JSON.stringify(this.get().flag.items)); if (this.history.length > 40) this.history.shift(); }
  edit(fn) { this.snap(); this.group = null; fn(); this.change(); }
  // تحريك شريط واحد كله يعتبر خطوة وحدة في التراجع
  once(key) { if (this.group !== key) { this.snap(); this.group = key; } }
  fonts() { loadFonts(this.get().flag, { items: [{ t: 'ا', w: 40, f: this.font }] })?.then(() => { this.render(); this.change(); }); }
  setInk(color, done) {
    this.ink = color;
    if (this.picked) { this.once('ink'); this.picked.c = color; if (done) this.group = null; this.change(); }
    this.render();
  }

  // نقطة على اللوحة بمحاور العنصر نفسه قبل ما يتكبر ويميل
  local(i, x, y) {
    const b = boxOf(i), [dx, dy] = shift(i), a = -(i.r || 0) * Math.PI / 180, s = i.s || 1, px = x - b.cx - dx, py = y - b.cy - dy;
    return { b, x: (px * Math.cos(a) - py * Math.sin(a)) / (s * (i.k || 1)), y: (px * Math.sin(a) + py * Math.cos(a)) / s };
  }
  handles(i) {
    const b = boxOf(i), [dx, dy] = shift(i), a = (i.r || 0) * Math.PI / 180, s = i.s || 1, w = b.hw * s * (i.k || 1) + 4, h = b.hh * s + 4;
    const at = (x, y) => [b.cx + dx + x * Math.cos(a) - y * Math.sin(a), b.cy + dy + x * Math.sin(a) + y * Math.cos(a)];
    return { c: at(0, 0), corners: [[-w, -h], [w, -h], [w, h], [-w, h]].map((p) => at(...p)), size: at(w, h), wide: at(-w, 0), turn: at(0, -h - 14), w, h };
  }
  hit(x, y) {
    return [...this.get().flag.items].reverse().find((i) => {
      if (i.e) return false;
      const q = this.local(i, x, y), pad = 7 / (i.s || 1);
      if (Math.abs(q.x) > q.b.hw + pad || Math.abs(q.y) > q.b.hh + pad) return false;
      if (i.t) return true;
      const X = q.x + q.b.cx, Y = q.y + q.b.cy, p = i.p, r = i.w / 2 + pad + 3;
      for (let n = 0; n < p.length; n += 2) {
        const m = Math.min(n + 2, p.length - 2), ex = p[m] - p[n], ey = p[m + 1] - p[n + 1], l = ex * ex + ey * ey, t = l ? Math.max(0, Math.min(1, ((X - p[n]) * ex + (Y - p[n + 1]) * ey) / l)) : 0;
        if (Math.hypot(X - p[n] - ex * t, Y - p[n + 1] - ey * t) < r) return true;
      }
      return false;
    }) || null;
  }

  bindPointer() {
    const C = this.canvas; let job = null;
    const at = (e) => { const r = C.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * FW, (e.clientY - r.top) / r.height * FH]; };
    const inside = (x, y) => [Math.round(Math.max(0, Math.min(FW, x))), Math.round(Math.max(0, Math.min(FH, y)))];
    C.onpointerdown = (e) => {
      if (job || e.button) return;
      const [x, y] = at(e), { flag } = this.get(); let i = this.picked;
      e.preventDefault(); document.activeElement?.blur?.();
      if (this.tool === 'text') this.tool = 'move';
      if (this.tool === 'move') {
        const near = (p) => Math.hypot(p[0] - x, p[1] - y) < GRAB, H = i && this.handles(i);
        const kind = !H ? null : near(H.size) ? 'size' : near(H.wide) ? 'wide' : near(H.turn) ? 'turn' : null;
        if (!kind) { this.picked = i = this.hit(x, y); if (i) { this.font = i.f || 'changa'; this.ink = i.c; } }
        if (i) { const h = this.handles(i); job = { kind: kind || 'move', i, x, y, c: h.c, was: { ...i }, d: Math.hypot(x - h.c[0], y - h.c[1]), a: Math.atan2(y - h.c[1], x - h.c[0]) }; }
      } else {
        if (!flagRoom(flag)) { this.render(); return; }
        this.snap(); this.group = null;
        const line = { c: this.ink, w: this.sizes[this.tool], p: inside(x, y) }; if (this.tool === 'erase') line.e = 1; else if (this.dash) line.d = 1;
        flag.items.push(line); job = { kind: 'line', i: line };
      }
      try { C.setPointerCapture(e.pointerId); } catch { /* مؤشر انتهى */ }
      this.render();
    };
    C.onpointermove = (e) => {
      if (!job) return;
      const [x, y] = at(e), i = job.i, w = job.was;
      if (job.kind === 'line') { const p = i.p, [a, b] = inside(x, y); if (Math.hypot(a - p[p.length - 2], b - p[p.length - 1]) < 4 || !flagRoom(this.get().flag)) return; p.push(a, b); this.paint(); return; }
      if (!job.moved) { if (Math.hypot(x - job.x, y - job.y) < 2) return; job.moved = true; this.snap(); this.group = null; }
      if (job.kind === 'move') {
        const nx = (w.x || 0) + x - job.x, ny = (w.y || 0) + y - job.y;
        // مركز العنصر يبقى داخل العلم عشان ما يضيع
        const b = boxOf(w), ox = i.t ? 0 : b.cx, oy = i.t ? 0 : b.cy;
        i.x = Math.round(Math.max(-ox, Math.min(FW - ox, nx))); i.y = Math.round(Math.max(-oy, Math.min(FH - oy, ny)));
      } else if (job.kind === 'size') i.s = Math.max(0.2, Math.min(5, (w.s || 1) * Math.hypot(x - job.c[0], y - job.c[1]) / Math.max(4, job.d)));
      else if (job.kind === 'wide') i.k = Math.max(0.3, Math.min(3, (w.k || 1) * Math.hypot(x - job.c[0], y - job.c[1]) / Math.max(4, job.d)));
      else { let r = Math.round((w.r || 0) + (Math.atan2(y - job.c[1], x - job.c[0]) - job.a) * 180 / Math.PI); r = ((r + 540) % 360) - 180; i.r = Math.abs(r) < 4 ? 0 : r; }
      this.render();
    };
    C.onpointerup = C.onpointercancel = () => { if (!job) return; const done = job.kind === 'line' || job.moved; job = null; if (done) this.change(); this.render(); };
  }

  paint() {
    const { flag, color } = this.get(); drawFlag(this.canvas, flag, color);
    if (this.tool !== 'move' || !this.picked) return;
    // إطار العنصر المختار ومقابضه، ينرسم في اللوحة بس وما ينحفظ
    const g = this.canvas.getContext('2d'), H = this.handles(this.picked);
    g.lineWidth = 1.4; g.setLineDash([5, 4]);
    for (const [col, off] of [['#000', 0], ['#fff', 4.5]]) { g.strokeStyle = col; g.lineDashOffset = off; g.beginPath(); H.corners.forEach((p, n) => (n ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); g.stroke(); }
    g.setLineDash([]);
    for (const [p, mark] of [[H.size, '⤡'], [H.wide, '↔'], [H.turn, '↻']]) {
      g.beginPath(); g.arc(p[0], p[1], 9, 0, 7); g.fillStyle = '#fff'; g.fill(); g.strokeStyle = '#1c2318'; g.stroke();
      g.fillStyle = '#1c2318'; g.font = '700 12px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(mark, p[0], p[1] + 0.5);
    }
  }

  render() {
    const { flag, color } = this.get(), i = this.picked, t = this.tool, bg = flagBg(flag, color);
    if (i && !flag.items.includes(i)) this.picked = null;
    this.paint();
    const on = (sel, test) => { for (const b of this.all(sel)) b.classList.toggle('on', test(b)); }, show = (sel, v) => this.$(sel).classList.toggle('hidden', !v);
    on('[data-tool]', (b) => b.dataset.tool === t); on('[data-line]', (b) => (b.dataset.line === 'dash') === this.dash); on('[data-font]', (b) => b.dataset.font === (this.picked?.t ? this.picked.f || 'changa' : this.font));
    for (const b of this.all('[data-ink]')) b.setAttribute('aria-checked', String(b.dataset.ink === this.ink));
    for (const b of this.all('[data-wheel]')) { const c = b.dataset.wheel === 'ink' ? this.ink : bg; b.setAttribute('aria-checked', String(isCustom(c))); b.style.setProperty('--c', isCustom(c) ? c : ''); b.setAttribute('aria-expanded', String(this.wheelFor === b.dataset.wheel)); }
    show('.wheel', this.wheelFor); if (this.wheelFor) this.$(this.wheelFor === 'ink' ? '.inks' : '.bg-more').after(this.$('.wheel'));
    show('.text-form', t === 'text'); show('.fonts', t === 'text' || (t === 'move' && this.picked?.t)); show('.lines', t === 'pen');
    show('.move-hint', t === 'move' && !this.picked); show('.item-tools', t === 'move' && this.picked); show('.drop', t === 'move' && this.picked); show('.words', t === 'move' && this.picked?.t);
    show('.size-row', t !== 'move' || this.picked);
    if (this.picked?.t && document.activeElement !== this.$('.words')) this.$('.words').value = this.picked.t;
    const range = (cls, lo, hi, v) => { const e = this.$(cls); e.min = lo; e.max = hi; e.value = v; e.style.setProperty('--v', `${((e.value - lo) / (hi - lo)) * 100}%`); };
    if (t === 'move') { if (this.picked) { range('.size', 20, 300, (this.picked.s || 1) * 100); range('.wide', 30, 300, (this.picked.k || 1) * 100); range('.tilt', -180, 180, this.picked.r || 0); } }
    else range('.size', t === 'text' ? 16 : 2, t === 'text' ? 90 : 60, this.sizes[t]);
    this.$('.undo').disabled = !this.history.length; this.$('.wipe').disabled = !flag.items.length;
    show('.full', !flagRoom(flag));
    this.canvas.style.cursor = t === 'move' ? 'move' : 'crosshair';
  }
}
