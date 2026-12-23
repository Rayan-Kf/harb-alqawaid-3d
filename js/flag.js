// علم اللاعب: لون خلفية فوقه خطوط قلم وكتابات. ينحفظ كنقاط مو كصورة، فحجمه صغير وينرسم واضح بأي مقاس.
// العنصر: { c: لون, w: عرض, p: [x, y, …] } للخط، و { c, w, t: نص, x, y } للكتابة. لوحة الرسم 300×178.
import { FLAG_COLORS } from './rules.js';

export const FW = 300, FH = 178;
export const PENS = [4, 9, 18], TEXTS = [26, 42, 64];
const MAX_ITEMS = 80, MAX_NUMBERS = 3000;
export const MAX_WIN = 80;
export const flagHex = (id) => `#${(FLAG_COLORS.find((f) => f.id === id) || FLAG_COLORS[0]).hex.toString(16).padStart(6, '0')}`;
const known = (id) => (FLAG_COLORS.some((f) => f.id === id) ? id : 'white');
export const cleanLine = (s, max) => String(s ?? '').replace(/[\u0000-\u001f\u007f-\u009f\u200e\u200f\u2028-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

// أي علم يجي من برا (صديقك أو السيرفر) يمر من هنا قبل ما ينرسم
export function cleanFlag(f) {
  const out = { bg: FLAG_COLORS.some((c) => c.id === f?.bg) ? f.bg : null, items: [] };
  const num = (v, max) => Math.max(0, Math.min(max, Math.round(Number(v)) || 0));
  let left = MAX_NUMBERS;
  for (const i of Array.isArray(f?.items) ? f.items.slice(0, MAX_ITEMS) : []) {
    if (!i || typeof i !== 'object') continue;
    const c = known(i.c), w = Math.max(2, num(i.w, 80));
    if (typeof i.t === 'string') { const t = cleanLine(i.t, 16); if (t) out.items.push({ c, w, t, x: num(i.x, FW), y: num(i.y, FH) }); continue; }
    if (!Array.isArray(i.p) || i.p.length < 2) continue;
    const p = i.p.slice(0, Math.min(left, i.p.length) & ~1).map((v, k) => num(v, k % 2 ? FH : FW));
    left -= p.length;
    if (p.length) out.items.push({ c, w, p });
  }
  return out;
}

export const flagRoom = (f) => f.items.length < MAX_ITEMS && f.items.reduce((n, i) => n + (i.p ? i.p.length : 0), 0) < MAX_NUMBERS;
// العلم المرسوم يحتفظ بلونه دايم. واللي بدون رسم ياخذ لون الفريق
export const flagBg = (f, team) => (f && f.items.length && f.bg ? f.bg : team);

export function drawFlag(canvas, f, team) {
  const g = canvas.getContext('2d'), k = canvas.width / FW;
  g.setTransform(k, 0, 0, canvas.height / FH, 0, 0);
  g.fillStyle = flagHex(flagBg(f, team)); g.fillRect(0, 0, FW, FH);
  g.lineCap = g.lineJoin = 'round'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const i of f?.items || []) {
    g.fillStyle = g.strokeStyle = flagHex(i.c);
    if (i.t) { g.font = `700 ${i.w}px Changa, 'Segoe UI', Tahoma, sans-serif`; g.direction = /[\u0600-\u06ff]/.test(i.t) ? 'rtl' : 'ltr'; g.fillText(i.t, i.x, i.y, FW - 10); continue; }
    g.lineWidth = i.w; g.beginPath(); g.moveTo(i.p[0], i.p[1]);
    if (i.p.length === 2) g.lineTo(i.p[0] + 0.1, i.p[1]);
    // منحنى يمر بين النقاط عشان الخط يطلع ناعم
    for (let n = 2; n < i.p.length; n += 2) {
      const last = n + 2 >= i.p.length;
      if (last) g.lineTo(i.p[n], i.p[n + 1]); else g.quadraticCurveTo(i.p[n], i.p[n + 1], (i.p[n] + i.p[n + 2]) / 2, (i.p[n + 1] + i.p[n + 3]) / 2);
    }
    g.stroke();
  }
}

export function flagPicture(f, team, cls = 'flag-pic', k = 1) {
  const c = document.createElement('canvas'); c.width = 90 * k; c.height = 53 * k; c.className = cls;
  drawFlag(c, f, team);
  return c;
}

// لوحة الرسم في صفحة «علمي»
export class FlagEditor {
  constructor(root, { get, change }) {
    this.get = get; this.change = change; // get() يعطي { flag, color }
    this.canvas = root.querySelector('canvas'); this.canvas.width = FW * 3; this.canvas.height = FH * 3;
    this.tool = 'pen'; this.ink = 'white'; this.size = 1; this.picked = null;
    this.$ = (s) => root.querySelector(s);
    for (const b of root.querySelectorAll('[data-tool]')) b.onclick = () => { this.tool = b.dataset.tool; this.render(); };
    for (const b of root.querySelectorAll('[data-size]')) b.onclick = () => {
      this.size = Number(b.dataset.size);
      if (this.tool === 'text' && this.picked) { this.picked.w = TEXTS[this.size]; this.change(); }
      this.render();
    };
    for (const f of FLAG_COLORS) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'flag'; b.style.setProperty('--c', flagHex(f.id)); b.dataset.ink = f.id;
      b.setAttribute('role', 'radio'); b.setAttribute('aria-label', f.name); b.title = f.name;
      b.onclick = () => { this.ink = f.id; if (this.tool === 'text' && this.picked) { this.picked.c = f.id; this.change(); } this.render(); };
      this.$('.inks').append(b);
    }
    this.$('.undo').onclick = () => { this.get().flag.items.pop(); this.picked = null; this.change(); this.render(); };
    this.$('.wipe').onclick = () => { this.get().flag.items.length = 0; this.picked = null; this.change(); this.render(); };
    this.$('.text-form').onsubmit = (e) => {
      e.preventDefault();
      const input = this.$('.text-form input'), t = cleanLine(input.value, 16), { flag } = this.get();
      if (!t || !flagRoom(flag)) return;
      this.picked = { c: this.ink, w: TEXTS[this.size], t, x: FW / 2, y: FH / 2 };
      flag.items.push(this.picked); input.value = ''; this.change(); this.render();
    };
    this.bindPointer();
  }

  bindPointer() {
    const C = this.canvas; let line = null, drag = null;
    const at = (e) => { const r = C.getBoundingClientRect(); return [Math.round(Math.max(0, Math.min(FW, (e.clientX - r.left) / r.width * FW))), Math.round(Math.max(0, Math.min(FH, (e.clientY - r.top) / r.height * FH)))]; };
    C.onpointerdown = (e) => {
      if (line || drag || e.button) return;
      const [x, y] = at(e), { flag } = this.get();
      if (this.tool === 'text') {
        const near = flag.items.filter((i) => i.t && Math.abs(i.y - y) < i.w * 0.8 && Math.abs(i.x - x) < Math.max(30, i.t.length * i.w * 0.35)).pop();
        this.picked = near || null; if (!near) { this.render(); return; }
        drag = { i: near, dx: near.x - x, dy: near.y - y }; this.size = Math.max(0, TEXTS.indexOf(near.w)); this.ink = near.c;
      } else { if (!flagRoom(flag)) { this.render(); return; } line = { c: this.ink, w: PENS[this.size], p: [x, y] }; flag.items.push(line); }
      try { C.setPointerCapture(e.pointerId); } catch { /* مؤشر انتهى */ }
      e.preventDefault(); this.render();
    };
    C.onpointermove = (e) => {
      if (!line && !drag) return;
      const [x, y] = at(e);
      if (drag) { drag.i.x = Math.max(0, Math.min(FW, x + drag.dx)); drag.i.y = Math.max(0, Math.min(FH, y + drag.dy)); }
      else { const p = line.p; if (Math.hypot(x - p[p.length - 2], y - p[p.length - 1]) < 4 || !flagRoom(this.get().flag)) return; p.push(x, y); }
      this.paint();
    };
    C.onpointerup = C.onpointercancel = () => { if (!line && !drag) return; line = drag = null; this.change(); this.render(); };
  }

  paint() { const { flag, color } = this.get(); drawFlag(this.canvas, flag, color); }

  render() {
    this.paint();
    const { flag } = this.get();
    for (const b of document.querySelectorAll('[data-tool]')) b.classList.toggle('on', b.dataset.tool === this.tool);
    for (const b of document.querySelectorAll('[data-size]')) b.classList.toggle('on', Number(b.dataset.size) === this.size);
    for (const b of document.querySelectorAll('[data-ink]')) b.setAttribute('aria-checked', String(b.dataset.ink === this.ink));
    this.$('.text-form').classList.toggle('hidden', this.tool !== 'text');
    this.$('.undo').disabled = this.$('.wipe').disabled = !flag.items.length;
    this.$('.full').classList.toggle('hidden', flagRoom(flag));
    this.canvas.style.cursor = this.tool === 'text' ? 'move' : 'crosshair';
  }
}
