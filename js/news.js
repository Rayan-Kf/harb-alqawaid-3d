// «وش الجديد»: تطلع للاعب أول ما يدخل بعد تحديث كبير، مرة وحدة. وبعدها يلقاها في الجرس.
// خبر جديد؟ حطه أول القائمة برقم ما تكرر، واللي ما شافه يطلع له. when: ما يطلع إلا إذا الميزة مفتوحة له
import { officer } from './officer.js';
import { store } from './ui.js';
import { DAY } from './notes.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
const NEWS = [
  { id: 'cup7', when: (H) => H.cup?.open, title: 'بطولة الأركان', text: 'سبعة قادة، كل واحد أصعب من اللي قبله. اهزمهم كلهم وخذ لقب «ركن» و12,000 عملة.', go: 'cup', button: 'ادخل البطولة', art: [['البرق', 2], ['ظل الجبل', 3], ['المدار', 5], ['النمر', 8], ['رعد', 9]] },
  { id: 'hero', title: 'صمم شخصيتك', text: 'شماغ وخوذة ولحية ونظارة. كلها مجانية، ويشوفك خصمك فيها قبل الجولة.', go: 'hero', button: 'صممها الحين', art: [['1330001', 3], ['2404110', 6], ['0220122', 4], ['3013103', 7], ['4102005', 8]] },
  { id: 'streak', title: 'سلسلة الفوز', text: '3 ورا بعض بألف عملة، و5 بثلاثة آلاف وعلامة نار.' },
  { id: 'near', title: 'وين كان القائد؟', text: 'إذا خسرت، تشوف أي خيمة كان فيها قائد خصمك.' },
  { id: 'sets', title: 'مجموعات المتجر', text: 'كمّل مجموعة وخذ لقب وتاج ذهبي جنب اسمك.', go: 'base' },
];

export class News {
  constructor(home) { this.home = home; this.old = !!home.account.key; }
  get list() { return NEWS.filter((n) => !n.when || n.when(this.home)); }
  get seen() { return (store.get('7rb.news') || '').split(','); }
  read(list) { store.set('7rb.news', [...new Set([...this.seen, ...list.map((n) => n.id)])].filter(Boolean).join()); }

  // مع كل رسمة للرئيسية
  draw() {
    if (this.box || this.home.account.state !== 'ready') return;
    const list = this.list, fresh = list.filter((n) => !this.seen.includes(n.id)); if (!fresh.length) return;
    if (!this.old) { this.read(list); return; } // حساب جديد: كل شي جديد عليه
    if (this.home.view !== 'play' || $('home').classList.contains('hidden') || document.querySelector('.pop-card:not(.hidden), #hello, #promo, #turn:not(.hidden), .guide, .cup-screen') || !$('seat').classList.contains('hidden') || !$('invite').classList.contains('hidden')) return;
    this.show(fresh.find((n) => n.art));
  }

  show(top) {
    const list = this.list, H = this.home, big = top || list.find((n) => n.art), rest = [...list].filter((n) => n !== big).sort((a, b) => this.seen.includes(a.id) - this.seen.includes(b.id)).slice(0, 3), back = document.activeElement;
    const close = (to) => { this.read(list); this.box?.remove(); this.box = null; removeEventListener('keydown', esc, true); H.act.audio.click(); if (to) H.go(to); else back?.focus?.(); }, esc = (e) => { e.stopPropagation(); if (e.key === 'Escape') close(); };
    const button = (cls, text, to) => { const b = el('button', cls, text); b.onclick = () => close(to); return b; }, x = button('x', '✕'); x.setAttribute('aria-label', 'إغلاق');
    const play = button('cup-btn', 'يلا نلعب'), art = el('div', 'news-art', ...big.art.map(([who, rank]) => officer(who, rank, { smile: 0.5, box: '-100 -488 200 332' })));
    const card = el('div', 'news-card', el('div', 'news-top', art, el('div', 'news-big', el('small', '', 'الجديد في اللعبة'), el('h2', '', big.title), el('p', '', big.text), button('cup-btn gold', big.button, big.go))),
      el('div', 'news-more', ...rest.map((n) => { const d = el(n.go ? 'button' : 'div', '', el('b', '', n.title), el('span', '', n.text)); if (n.go) d.onclick = () => close(n.go); return d; })),
      el('div', 'news-foot', play, el('small', '', 'تلقاها في الجرس فوق لمدة يوم')), x);
    card.setAttribute('role', 'dialog'); card.setAttribute('aria-modal', 'true'); card.setAttribute('aria-label', 'وش الجديد؟');
    this.box = el('div', 'news', card); document.body.append(this.box); addEventListener('keydown', esc, true); card.tabIndex = -1; card.focus({ preventScroll: true });
  }

  // سطرها في الجرس: يبقى يوم من أول ما طلع، أو لين يضغط «إزالة». وإذا جا خبر جديد يرجع
  get shelf() { const [ids = '', at = '0'] = (store.get('7rb.newsrow') || '').split('|'); return { ids: ids.split(','), at: +at }; }
  keep(at) { store.set('7rb.newsrow', `${[...new Set([...this.shelf.ids, ...this.list.map((n) => n.id)])].filter(Boolean).join()}|${at}`); }
  row() {
    if (this.list.some((n) => !this.shelf.ids.includes(n.id))) this.keep(Date.now());
    if (Date.now() - this.shelf.at > DAY) return null;
    const b = el('button', 'btn small', 'شفها'); b.onclick = () => { this.home.alerts = false; this.home.render(); this.show(); };
    return el('div', 'news-row', el('div', '', el('b', '', 'وش الجديد؟'), el('span', '', this.list.slice(0, 2).map((n) => n.title).join('، '))), b, this.home.drop('وش الجديد؟', () => this.keep(0)));
  }
}
