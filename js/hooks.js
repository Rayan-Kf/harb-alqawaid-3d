// اللي يرجّع اللاعب: وين كان القائد، وسلسلة الفوز وجوائزها، ومين فوقك في الترتيب، ومجموعات المتجر.
import * as THREE from 'three';
import { tentPos } from './layout.js';
import { ITEMS, isLive } from './base.js';
import { money } from './missions.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const svg = (cls, label, path) => { const s = el('span', cls); s.title = label; s.innerHTML = `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="${path}"/></svg>`; return s; };

// ---------- جنب الاسم: شارة النار إذا فاز 5 ورا بعض، وتاج إذا كمّل مجموعة ----------
export function marks(p) {
  const out = [];
  if (p.streak >= 5) { const f = svg('fire', `${p.streak} انتصارات ورا بعض`, 'M12.500 1.500c.6 3.700 5.900 6.200 5.900 12.200a6.400 6.400 0 0 1-12.800 0c0-2.700 1.300-4.600 2.700-6 .1 1.900.8 3 1.900 3.500-.4-3.900.4-7.500 2.300-9.700zM12 21a2.900 2.900 0 0 0 2.900-3c0-2-1.700-2.900-2.400-4.700-1.600 1.200-3.400 2.600-3.400 4.700A2.900 2.900 0 0 0 12 21z'); f.append(el('b', '', p.streak)); out.push(f); }
  if (p.sets > 0) { const c = svg('crown', 'كمّل مجموعة من المتجر', 'M3 7.500l4.600 3.700L12 4l4.400 7.200L21 7.500 19.300 18H4.700zM4.700 19.500h14.600V21H4.700z'); if (p.sets > 1) c.append(el('b', '', p.sets)); out.push(c); }
  return out;
}

// بطل بطولة الأركان: «عميد» تصير «عميد ركن»
export const ruknTag = (p) => (p?.rukn > 0 ? [el('u', 'rk', 'ركن')] : []);

// ---------- المجموعات ----------
const TITLES = { jet: 'سيد الجو', tent: 'سيد الخيام', wall: 'سيد الأسوار', ad: 'درع السماء', ml: 'سيد الصواريخ', dp: 'سيد المسيّرات', rd: 'عين الصقر', air: 'سيد المطارات', mark: 'سيد المرافق', floor: 'سيد الساحة', paint: 'سيد التمويه' };
const have = (kind, items) => { const all = ITEMS.filter((i) => i.kind === kind && !i.old); return [all.filter((i) => !i.price || items.includes(i.id)).length, all.length]; };
export const titleOf = (items = []) => { const k = Object.keys(TITLES).find((x) => { const [n, all] = have(x, items); return n === all; }); return k ? TITLES[k] : ''; };
export function drawSet(kind, items = []) {
  const [n, all] = have(kind, items), box = $('shop-set'), done = n === all, key = `${kind}${n}`; if (box.dataset.key === key) return; box.dataset.key = key;
  const bar = el('i', 'meter'), u = el('u'), p = el('p'); u.style.width = `${n / all * 100}%`; bar.append(u);
  p.textContent = done ? `كمّلت المجموعة! لقبك «${TITLES[kind]}»` : `كمّلها وخذ لقب «${TITLES[kind]}» وتاج ذهبي جنب اسمك`;
  box.replaceChildren(el('b', '', `${n} من ${all}`), bar, el('span', '', done ? 'كاملة' : `باقي لك ${all - n}`), p); box.classList.toggle('done', done);
}

// ---------- الاسم اللي فوقك ----------
// النقاط كلها مضاعفات 10، والتعادل ما يعدّيك، فنزيد 10
export function above(board, points) {
  if (!board?.mine) return null;
  const up = board.top.filter((p) => !p.me && p.points >= points && p.place < board.mine.place).pop() || (board.above?.points >= points ? board.above : null);
  return up && { p: up, need: up.points - points + 10 };
}
const words = (n) => (n <= 10 ? `${n} نقاط` : `${n.toLocaleString('en-US')} نقطة`);
function nextLine(home, a, points, before) {
  const box = [], text = el('span', 'next-text'), t = el('b'), bar = el('i', 'meter'), u = el('u');
  const passed = before != null && home.board?.top.filter((p) => !p.me && p.points >= before && p.points < points && p.place < home.board.mine?.place)[0];
  t.textContent = passed ? `عدّيت ${passed.name}!${a ? ` باقي لك ${words(a.need)} وتعدّي ${a.p.name}` : ''}` : a ? `باقي لك ${words(a.need)} وتعدّي ${a.p.name}` : 'أنت الأول على كل اللاعبين';
  u.style.width = `${a ? Math.max(4, points / (points + a.need) * 100) : 100}%`; bar.append(u); text.append(t, bar);
  if (a) box.push(home.flags.badge(a.p)); box.push(text); return box;
}
export function drawNext(home) {
  const box = $('next-up'), B = home.board, me = home.account.me, on = !!(B?.mine && me && isLive('board') && B.total > 1); box.hidden = !on; if (!on) return;
  box.replaceChildren(...nextLine(home, above(B, me.points), me.points)); // كل مرة من جديد: رسمة العلم توصل بعد الاسم بشوي
}

// ---------- السلسلة ----------
const AT = { 3: 1000, 5: 3000 }, wins = (n) => (n === 1 ? 'فوز واحد' : n === 2 ? 'فوزين' : `${n} انتصارات`);
const step = (n) => (n ? (n - 1) % 5 + 1 : 0);
export function streakBox(r) {
  const lost = !r.streak && r.was > 1, n = step(lost ? r.was : r.streak); if (!n) return null;
  const total = lost ? r.was : r.streak, left = n < 3 ? 3 - n : 5 - n, goal = money(n < 3 ? AT[3] : AT[5]), box = el('div', `streak${lost ? ' lost' : ''}`), p = el('p'), row = el('div', 'steps'), u = el('u'), gifts = el('div', 'gifts');
  p.append(el('b', '', lost ? 'انكسرت سلسلتك' : total === 1 ? 'بدأت سلسلتك!' : `${total > 10 ? `${total} انتصار` : wins(total)} ورا بعض!`), el('span', '', r.prize ? `أخذت ${money(r.prize)} عملة` : lost ? (left ? `كان باقي لك ${wins(left)} على ${goal} عملة` : `كانت ${wins(total)}`) : `باقي لك ${wins(left)} على ${goal} عملة`));
  u.style.width = `${(n - 1) * 25}%`; row.append(u, ...[1, 2, 3, 4, 5].map((i) => el('i', `${i <= n ? 'on' : ''}${AT[i] ? ' big' : ''}`, i > n ? i : lost && i === n ? '✕' : lost ? i : '✓')));
  for (const [i, text] of [[3, `${money(AT[3])} عملة`], [5, `${money(AT[5])} عملة وعلامة نار`]]) { const g = el('span', !lost && n >= i ? 'got' : ''); g.append(el('small', '', `فوز ${i}`), el('b', '', text)); gifts.append(g); }
  box.append(p, row, gifts); return box;
}

export class Hooks {
  constructor(game) {
    this.game = game; const A = game.account, send = A.result.bind(A), over = game.onGameOver.bind(game);
    // السلسلة تنحسب في العشوائي بس، والسيرفر هو اللي يعدّها
    A.result = (mode, outcome, seconds, stats) => (this.gain = send(mode, outcome, seconds, { ...stats, random: game.random ? 1 : 0 }));
    game.onGameOver = (e) => { if (!game.ended) this.over(e); over(e); };
  }

  // آخر لحظة في الجولة: نصوّر خيام الخصم مثل ما هي قبل ما يبدأ المشهد
  over(e) {
    this.near = this.gain = null; this.lost = e.winner === 'enemy'; const g = this.game, foe = g.state.sides.enemy;
    if (e.winner === 'player' || g.training || foe.tents.length > 3) return;
    const at = e.spots ? e.spots[1] : foe.general; if (!(at >= 0)) return;
    try { this.near = { at, tents: foe.tents.map((t, i) => ({ hit: t.destroyed, pic: this.shot(i) })) }; } catch (x) { console.warn(x); }
  }
  shot(i) {
    const r = this.game.renderer, w = 360, h = 200, c = new THREE.PerspectiveCamera(36, w / h, 0.5, 3000), p = tentPos('enemy', i), size = r.getSize(new THREE.Vector2()), dpr = r.getPixelRatio(), vw = Math.floor(Math.min(size.x, w)), vh = Math.floor(vw * h / w), o = document.createElement('canvas');
    c.position.set(p.x + 12, 11, p.z + 27); c.lookAt(p.x, 3, p.z); c.updateMatrixWorld(); r.setRenderTarget(null); r.setScissorTest(true); r.setScissor(0, 0, vw, vh); r.setViewport(0, 0, vw, vh); r.render(this.game.scene, c); r.setScissorTest(false); r.setViewport(0, 0, size.x, size.y);
    o.width = w; o.height = h; o.getContext('2d').drawImage(r.domElement, 0, r.domElement.height - vh * dpr, vw * dpr, vh * dpr, 0, 0, w, h); return o;
  }

  // شاشة النتيجة طلعت
  async show() {
    const card = document.querySelector('.result-card'), g = this.game, near = this.near, gain = this.gain, stats = $('result-stats'); this.near = null;
    for (const e of card.querySelectorAll('.near, .streak, .next-line')) e.remove(); card.classList.add('short'); card.classList.toggle('miss', !!near);
    if (near) stats.before(this.nearBox(near));
    const r = await gain; if (!r || r.error || gain !== this.gain) return;
    const s = r.streak != null && streakBox(r); if (s && g.random) stats.before(s);
    const H = g.home, now = r.before + r.gain; if (r.gain && !this.lost && isLive('board') && H.board?.mine && H.board.total > 1) { const n = el('div', 'next-line'); n.append(...nextLine(H, above(H.board, now), now, r.before)); stats.before(n); }
  }
  nearBox({ at, tents }) {
    const name = this.game.setupScreen.peerName(), left = tents.filter((t) => !t.hit).length, box = el('div', 'near'), row = el('div', 'row'), foe = this.game.setupScreen.foe() ? `قائد ${name}` : 'قائد العدو';
    box.append(el('h4', '', `${left === 1 ? 'كنت قريب! ' : ''}${foe} كان في الخيمة ${at + 1}`)); row.style.setProperty('--n', tents.length);
    row.append(...tents.map((t, i) => { const d = el('div', `t${i === at ? ' him' : t.hit ? ' hit' : ''}`), s = el('span'); s.append(el('b', '', `خيمة ${i + 1}`), el('small', '', i === at ? '★ القائد كان هنا' : t.hit ? 'ضربتها، فاضية' : 'فاضية')); d.append(t.pic, el('em', '', i + 1), s); return d; }));
    box.append(row); return box;
  }
}
