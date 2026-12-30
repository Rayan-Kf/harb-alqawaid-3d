// «شخصيتك»: اللاعب يصمم شكله. زرها صورة شخصيته جنب اسمه فوق. شكل بس، ومجاني، وينحفظ في الحساب.
import { officer, bust } from './officer.js';
import { PARTS, cleanFace, hatColors, isCheck } from './gear.js';
import { rankIndex, rankName } from './ranks.js';
import { ruknTag } from './hooks.js';
import { errorText } from './account.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
// كل قسم: وش يختار من صور، وتحته ألوانه
const TABS = [['الوجه', null, 'skin', 'لون البشرة'], ['القبعة', 'hat', 'hatColor', 'اللون'], ['اللحية', 'beard', 'hair', 'لون الشعر'], ['النظارة', 'glasses'], ['الزي', 'uniform']];
const HEAD = '-92 -486 184 190', FACE = '-74 -444 148 144', BODY = '-112 -400 224 232';
const pencil = () => { const i = el('i'); i.innerHTML = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4 16.500V20h3.500L18 9.500 14.500 6zM20.300 7.200a1 1 0 0 0 0-1.400l-2.100-2.100a1 1 0 0 0-1.400 0L15.500 5 19 8.500z"/></svg>'; return i; };
const any = (n) => Math.floor(Math.random() * n);

export class Hero {
  constructor(home) {
    this.home = home; this.account = home.account; this.tab = 1;
    this.button = el('button'); this.button.id = 'me-face'; this.button.title = 'صمم شخصيتك'; this.button.setAttribute('aria-label', 'صمم شخصيتك'); $('me-chip').before(this.button);
    this.button.onclick = () => { if (this.account.state === 'none') home.join.open('new', () => home.go('hero')); else home.go('hero'); };
    this.page = el('section', 'view'); this.page.dataset.is = 'hero'; $('home-body').append(this.page);
  }
  get saved() { return cleanFace(this.account.me?.face); }
  get rank() { return rankIndex(this.account.me?.points || 0); }

  // مع كل رسمة للرئيسية
  draw() {
    const me = this.account.me, key = `${this.saved}${this.rank}${me?.rukn > 0}`;
    if (key !== this.key) { this.key = key; this.button.replaceChildren(bust(me?.face, this.rank, { box: '-66 -480 132 176', rukn: me?.rukn > 0 }), pencil()); }
    this.button.classList.toggle('new', !!me && !me.face);
    if (this.home.view !== 'hero') { this.face = null; return; }
    if (!this.face) { this.face = this.saved; this.note = ''; this.show(); }
  }
  set(part, i) { const f = [...this.face]; f[PARTS[part].at] = i; if (part === 'hat') f[2] = 0; this.face = f.join(''); this.note = ''; this.home.act.audio.click(); this.show(); }
  random() { const f = [any(5), any(6), 0, any(5), any(5), any(3), any(6)]; f[2] = any(hatColors(f).length || 1); this.face = f.join(''); this.note = ''; this.home.act.audio.click(); this.show(); }

  show() {
    const me = this.account.me || {}, face = this.face, [, part, tint, tintName] = TABS[this.tab], rukn = me.rukn > 0, change = face !== this.saved || !me.face;
    const name = el('b', '', me.name || 'أنت'); name.dataset.name = '';
    const big = el('div', 'hero-big', officer(face, this.rank, { smile: 0.6, rukn, box: '-140 -488 280 400' }), el('div', 'hero-name', name, el('span', '', rankName(me.points || 0), ...ruknTag(me))));
    const tabs = el('div', 'hero-tabs', ...TABS.map(([t], i) => { const b = el('button', i === this.tab ? 'on' : '', t); b.setAttribute('aria-pressed', i === this.tab); b.onclick = () => { this.tab = i; this.home.act.audio.click(); this.show(); }; return b; }));
    const pick = (p, i, ...kids) => { const on = +face[PARTS[p].at] === i, b = el('button', on ? 'on' : '', ...kids); b.setAttribute('aria-pressed', on); b.onclick = () => this.set(p, i); return b; };
    const list = part || tint, opts = el('div', 'hero-opts'), P = PARTS[list];
    (P.names || P.colors).forEach((n, i) => { const f = [...face]; f[P.at] = i; if (list === 'hat') f[2] = 0; opts.append(pick(list, i, officer(f.join(''), this.rank, { smile: 0.6, box: list === 'uniform' ? BODY : list === 'hat' || list === 'skin' ? HEAD : FACE }), ...(P.names ? [el('span', '', n)] : []))); });
    const colors = !part ? [] : tint === 'hatColor' ? hatColors(face) : tint ? PARTS[tint].colors : [], row = el('div', 'hero-colors');
    if (colors.length) { row.append(el('b', '', tintName), ...colors.map((c, i) => { const b = pick(tint, i); b.style.background = tint === 'hatColor' && isCheck(face) ? `repeating-linear-gradient(45deg, ${c} 0 6px, #f4efe4 6px 12px)` : c; b.setAttribute('aria-label', `${tintName} ${i + 1}`); return b; })); }
    const save = el('button', 'cup-btn', change ? 'احفظ شخصيتك' : 'محفوظة'), mix = el('button', 'cup-ghost', 'شكل عشوائي'), err = el('p', 'error', this.note || ''); err.setAttribute('role', 'alert');
    save.disabled = !change; save.onclick = () => this.save(save); mix.onclick = () => this.random();
    this.page.replaceChildren(el('div', 'hero-side', el('h2', '', 'شخصيتك'), el('p', '', 'كذا يشوفك خصمك قبل الجولة. شكل بس، وما يعطيك أفضلية.'), tabs, opts, row, err, el('div', 'hero-act', save, mix)), big);
  }

  async save(b) {
    b.disabled = true; const face = this.face, r = await this.account.act('save_face', { p_face: face });
    if (this.home.view !== 'hero') return;
    if (r.error) { this.note = errorText(r.error); this.home.act.audio.deny(); } else { this.note = ''; this.home.act.audio.buildDone(); }
    this.show();
  }
}
