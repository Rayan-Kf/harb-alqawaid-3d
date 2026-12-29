// يساعد اللاعب الجديد بعد التدريب: يختار لون علمه، ثم جولة سريعة تعرّفه على الرئيسية، ثم أول جولة له.
// وبعدها تلميحات، كل وحدة مرة وحدة وفي وقتها.
import { store } from './ui.js';
import { FLAG_COLORS } from './rules.js';
import { drawFlag, flagHex } from './flag.js';
import { ITEMS, isLive } from './base.js';
import { lang } from './i18n.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const QUALITY = { low: 'منخفضة', medium: 'متوسطة', high: 'عالية' };
const set = (e, t) => { if (e && e.textContent !== t) e.textContent = t; };

// القيمة الحالية جنب كل قسم في الإعدادات، عشان تعرفها بدون ما تدخل
export function showNow(home) {
  const L = home.act.look(), now = (k) => document.querySelector(`[data-now="${k}"]`), a = now('account');
  a.dataset.name = ''; set(a, home.account.me?.name || ''); set(now('win'), !home.account.key ? '🔒' : L.win ? 'مكتوبة' : 'فاضية'); const l = now('lang'); l.dataset.name = ''; set(l, lang === 'en' ? 'English' : 'العربية');
  set(now('graphics'), QUALITY[L.quality] || ''); set(now('sound'), document.querySelector('.view .vol-val')?.textContent || '');
  if (!home.account.key) { now('flag').textContent = '🔒'; return; }
  let c = now('flag').firstElementChild; if (!c) { c = el('canvas'); c.width = 60; c.height = 36; now('flag').replaceChildren(c); } drawFlag(c, L.flag, L.savedColor());
}
export function showWin(home) {
  const L = home.act.look(), box = $('win-show'); set(box.querySelector('blockquote'), L.win || '…'); set(box.querySelector('span'), home.account.me?.name || L.name || 'أنت'); drawFlag(box.querySelector('canvas'), L.flag, L.savedColor());
}

const STEPS = [
  { at: '#me-flag-btn', title: 'علمك', text: 'اضغط عليه وصممه. يرفرف على قاعدتك ويشوفه خصمك', guest: 'سجّل وصممه. يرفرف على قاعدتك ويشوفه خصمك' },
  { at: '#home-nav [data-view="base"]', title: 'المتجر', text: 'اكسب عملات من اللعب وغيّر شكل قاعدتك وأسلحتك. شكل بس، ما يعطي قوة' },
  { at: '#home-nav [data-view="friends"]', title: 'الأصدقاء', text: 'ضيف خويك باسمه وادعه لجولة' },
  { at: '#gear', title: 'الإعدادات', text: 'من هنا تغيّر اللغة والصوت والجرافيكس' },
  { at: '#play-bot', title: 'جولتك الأولى', text: 'ابدأ ضد البوت على مستوى «تدريب»، وإذا فزت جرّب العشوائي', go: 'العب الحين' },
];

export class Guide {
  constructor(home) {
    this.h = home; addEventListener('resize', () => this.place());
    $('help-train').onclick = () => home.act.play('train');
    $('help-tour').onclick = () => { home.go('play'); this.tour(0); };
  }
  get open() { return !!this.box; }
  // الرئيسية ظاهرة وما فوقها شي
  clear() { const H = $('home'); if (H.classList.contains('hidden') || this.h.view !== 'play') return false; const e = document.elementFromPoint(innerWidth / 2, innerHeight / 2); return !!e && H.contains(e); }
  home() { clearTimeout(this.timer); this.tries = 0; const go = () => { if (this.open) return; if (this.clear()) this.start(); else if (this.tries++ < 40) this.timer = setTimeout(go, 700); }; this.timer = setTimeout(go, 600); }
  changed() { if (this.open && this.h.view !== 'play') this.close(); else if (!this.open && this.later && this.h.view === 'play') { this.later = false; this.home(); } }

  start() {
    // الجديد: لين يخلص التعريف. واللي طلع يصمم علمه نكمّل معه من بعد العلم
    if (store.get('7rb.fresh') === 'on' && store.get('7rb.trained')) { const at = +(store.get('7rb.tour') || -1); if (at < 0 && this.h.account.key) this.color(); else this.tour(Math.max(0, at)); return; }
    this.tip();
  }
  close() { this.box?.remove(); this.box = null; this.spot = null; document.querySelector('.guide-lit')?.classList.remove('guide-lit'); }
  finish() { this.close(); store.set('7rb.fresh', ''); store.set('7rb.tour', ''); }

  // أول علم: لون بضغطة
  color() {
    this.close(); const L = this.h.act.look(), box = this.box = el('div', 'guide'), card = el('div', 'gcard first'), pic = el('canvas'), row = el('div', 'guide-colors'), go = el('button', 'btn primary big', 'هذا علمي'), more = el('button', 'btn', 'أصممه بنفسي');
    pic.width = 360; pic.height = 214; const paint = () => { drawFlag(pic, L.flag, L.savedColor()); for (const b of row.children) b.setAttribute('aria-checked', b.dataset.id === (L.flag.bg || L.savedColor())); };
    row.setAttribute('role', 'radiogroup'); row.setAttribute('aria-label', 'لون العلم');
    for (const c of FLAG_COLORS) { const b = el('button'); b.dataset.id = c.id; b.setAttribute('role', 'radio'); b.setAttribute('aria-label', c.name); b.style.background = flagHex(c.id); b.onclick = () => { this.h.editor.pickBg?.(c.id); store.set('7rb.flag', c.id); L.color = c.id; L.flag.bg = c.id; L.renderFlags(); this.h.lookChanged(); paint(); this.h.act.audio.click(); }; row.append(b); }
    go.onclick = () => { store.set('7rb.tour', '1'); this.tour(1); }; more.onclick = () => { store.set('7rb.tour', '1'); this.close(); this.later = true; this.h.go('flag'); };
    card.append(el('h2', '', 'اختر لون علمك'), pic, row, el('p', '', 'يرفرف على قاعدتك، ويشوفه خصمك في كل جولة'), go, more); box.append(card); this.dialog(box, 'اختر لون علمك'); paint(); go.focus({ preventScroll: true });
  }

  dialog(box, name) { box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', name); box.onkeydown = (e) => { if (e.key === 'Escape') this.finish(); e.stopPropagation(); }; document.body.append(box); }

  tour(at) {
    this.close(); const L = STEPS.map((s) => ({ ...s, ...(s.guest && !this.h.account.key ? { text: s.guest } : {}), el: document.querySelector(s.at) })).filter((s) => s.el && !s.el.hidden && s.el.getClientRects().length), show = L.findIndex((s) => STEPS.findIndex((x) => x.at === s.at) >= at); if (show < 0) { this.finish(); return; }
    const box = this.box = el('div', 'guide tour'), ring = el('i', 'guide-ring'), card = el('div', 'gcard'), title = el('h2'), text = el('p'), foot = el('div', 'guide-foot'), dots = el('span', 'guide-dots'), next = el('button', 'btn primary'), skip = el('button', 'guide-skip', 'تخطَّ');
    L.forEach(() => dots.append(el('i'))); foot.append(next, dots, skip); card.append(title, text, foot); box.append(ring, card); this.ring = ring; this.card = card; this.dialog(box, 'جولة تعريف');
    let n = show; const draw = () => { const s = L[n]; this.spot = s.el; set(title, s.title); set(text, s.text); set(next, s.go || 'التالي'); [...dots.children].forEach((d, i) => d.classList.toggle('on', i === n)); set(skip, s.go ? 'بعدين' : 'تخطَّ'); this.place(); next.focus({ preventScroll: true }); };
    next.onclick = () => { this.h.act.audio.click(); if (L[n].go) { this.finish(); store.get('7rb.difficulty') || this.easy(); this.h.start('bot'); return; } n++; if (n >= L.length) { this.finish(); return; } store.set('7rb.tour', `${STEPS.findIndex((x) => x.at === L[n].at)}`); draw(); };
    skip.onclick = () => this.finish(); draw();
  }
  // أول جولة حقيقية تبدأ على أسهل مستوى، ويقدر يغيّره
  easy() { const L = this.h.act.look(); L.difficulty = 'training'; }
  place() {
    if (!this.spot || !this.box) return; const r = this.spot.getBoundingClientRect(), p = 7, W = innerWidth, H = innerHeight, c = this.card.getBoundingClientRect(), s = this.ring.style;
    s.left = `${r.left - p}px`; s.top = `${r.top - p}px`; s.width = `${r.width + p * 2}px`; s.height = `${r.height + p * 2}px`;
    const x = Math.max(12, Math.min(W - c.width - 12, r.left + r.width / 2 - c.width / 2)), below = r.bottom + 20 + c.height < H, above = r.top - 20 - c.height > 0; let y = below ? r.bottom + 20 : above ? r.top - 20 - c.height : (H - c.height) / 2, left = x;
    if (!below && !above) left = r.left > W / 2 ? Math.max(12, r.left - c.width - 20) : Math.min(W - c.width - 12, r.right + 20);
    this.card.style.left = `${left}px`; this.card.style.top = `${y}px`;
  }

  // ---------- تلميحات ----------
  tip() {
    if (this.tipped || $('guide-tip')) return; const L = this.h.act.look(), me = this.h.account.me, seen = (k) => store.get(`7rb.tip-${k}`), plain = !L.flag.items.length;
    const mine = (me?.items || []).length, cheap = Math.min(...ITEMS.filter((i) => i.price > 0 && !i.old).map((i) => i.price));
    const list = [
      ['pin', me && me.pin === false, 'حط رمز سري لحسابك', 'تدخل فيه من أي جهاز، وما يضيع حسابك', 'حطه الحين', 'account'],
      ['flag', me && plain && store.get('7rb.sawflag') === 'on', 'عجبك علم خصمك؟', 'ارسم علمك وخله يرفرف على قاعدتك', 'صمم علمك', 'flag'],
      ['shop', isLive('store') && me && !mine && me.coins >= cheap, 'عملاتك تكفي لأول قطعة', 'غيّر شكل قاعدتك، ويشوفها خصمك', 'المتجر', 'base'],
      ['win', me?.wins > 0 && !L.win, 'فزت؟ خل خصمك يتذكرك', 'اكتب رسالة تطلع له إذا خسر منك', 'اكتبها', 'win'],
    ], t = list.find(([k, ok]) => ok && !seen(k)); if (!t) return;
    const [k, , title, text, act, view] = t, bar = el('div'), say = el('span'), go = el('button', 'btn primary', act), no = el('button', 'full-no', '✕'), end = () => { store.set(`7rb.tip-${k}`, 'on'); bar.remove(); };
    bar.id = 'guide-tip'; bar.setAttribute('role', 'status'); no.setAttribute('aria-label', 'إخفاء'); say.append(el('b', '', title), el('small', '', text)); bar.append(say, go, no); go.onclick = () => { end(); this.h.go(view); }; no.onclick = end; $('home').append(bar); this.tipped = true;
  }
  // بعد جولة ضد واحد علمه مصمم
  sawFlag(f) { if (f?.items?.length) store.set('7rb.sawflag', 'on'); }
}
