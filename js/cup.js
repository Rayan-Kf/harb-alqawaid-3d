// بطولة الأركان: سبعة قادة روبوت، من نقيب إلى فريق أول. خسارة وحدة تطلّعك، واللي يهزمهم كلهم ياخذ لقب «ركن».
// السيرفر يعرف مستواك ويعطي الجوائز (game_cup)، وهنا الصفحة والمواجهة وشاشات النهاية.
import { officer } from './officer.js';
import { RANKS, rankIndex, rankName, epaulette } from './ranks.js';
import { ROBOTS } from './match.js';
import { PERSONAS, CHIEF } from './personas.js';
import { cupMine } from './admin.js';
import { ruknTag } from './hooks.js';
import { store } from './ui.js';
import { lang } from './i18n.js';

const $ = (id) => document.getElementById(id), wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids.filter((k) => k != null)); return e; };
const btn = (cls, text, run) => { const b = el('button', cls, text); b.onclick = run; return b; };
const num = (n) => n.toLocaleString('en-US');

// rank: رتبته اللي تطلع. dare: وش يقول لك في الرئيسية. وخطته وقوته في CHIEF (personas.js)
export const CHIEFS = [
  { name: 'البرق', rank: 2, prize: 250, says: 'سريع وما تعرف وش يضرب', dare: 'تلحق علي؟', me: 'أنا البرق. أضرب من كل مكان وما أعطيك وقت.' },
  { name: 'ظل الجبل', rank: 3, prize: 500, says: 'يشغلك بمكان ويضرب بمكان', dare: 'وين بضربك؟', me: 'أنا ظل الجبل. تصد هنا، وأنا أضربك هناك.' },
  { name: 'الدرع', rank: 4, prize: 750, says: 'دفاعه صعب ينكسر', dare: 'تقدر تكسرني؟', me: 'أنا الدرع. اضرب مثل ما تبي، وبعدها دوري.' },
  { name: 'المدار', rank: 5, prize: 1000, says: 'يعميك أول ثم يضرب', dare: 'تقدر علي؟', me: 'أنا المدار. أعميك أول، وبعدها أضرب.' },
  { name: 'صقر الصحراء', rank: 6, prize: 1500, says: 'يعشق الطائرة', dare: 'ارفع راسك فوق', me: 'أنا صقر الصحراء. طيارتي تعرف طريق خيمتك.' },
  { name: 'النمر', rank: 8, prize: 2000, says: 'مندفع وما يوقف', dare: 'لا تطوّل علي', me: 'أنا النمر. ما أوقف لين تطيح خيمتك.' },
  { name: 'رعد', rank: 9, prize: 12000, says: 'صواريخ ورا صواريخ', dare: 'وصلت لآخر واحد', me: 'أنا رعد. اهزمني وخذ لقب ركن.' },
];
const LAST = CHIEFS.length - 1;
const coin = () => { const s = el('span'); s.innerHTML = '<svg class="coin gold" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11"/><circle cx="12" cy="12" r="8.500"/><path d="m12 6.500 1.700 3.500 3.800.5-2.800 2.700.7 3.800-3.400-1.800-3.400 1.800.7-3.800-2.800-2.700 3.800-.5z"/></svg>'; return s.firstChild; };
const CUP = '<svg class="ic" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 3h12v2h3v3c0 2.800-1.900 4.700-4.300 5A5.500 5.500 0 0 1 13 15.900V18h3.500v3h-9v-3H11v-2.100A5.500 5.500 0 0 1 7.300 13C4.900 12.700 3 10.800 3 8V5h3zM5 7v1c0 1.300.6 2.300 1.500 2.800A10 10 0 0 1 6 7zm14 0h-1c0 1.500-.2 2.800-.5 3.800C18.400 10.300 19 9.300 19 8z"/></svg>';

// كم باقي على الرجعة: يوم وساعة ودقيقة
const clock = (sec) => { const m = Math.max(1, Math.ceil(sec / 60)), box = el('div', 'clock'); for (const [n, w] of [[Math.floor(m / 1440), 'يوم'], [Math.floor(m / 60) % 24, 'ساعة'], [m % 60, 'دقيقة']]) box.append(el('span', '', el('b', '', String(n)), el('small', '', w))); return box; };
const pips = (won, at, lost) => { const box = el('div', 'cup-pips'); CHIEFS.forEach((c, i) => box.append(el('i', i < won ? 'd' : i === at ? (lost ? 'x' : 'n') : '', RANKS[c.rank].name))); return box; };

export class Cup {
  constructor(game) {
    this.game = game; this.account = game.account; this.state = null; this.want = this.on = false;
    const A = game.account, send = A.result.bind(A), search = game.search.bind(game), home = game.goHome.bind(game), U = game.setupScreen;
    A.result = (mode, outcome, ...rest) => { if (!this.on) return send(mode, outcome, ...rest); this.sent = this.end(outcome); return Promise.resolve(null); };
    game.search = (cfg) => (this.want ? this.fight(cfg) : search(cfg));
    game.goHome = () => { this.want = this.on = false; $('result').classList.remove('cup-look'); home(); };
    const render = U.render.bind(U), hint = document.querySelector('#random-wrap .hint'), usual = hint.textContent;
    U.render = () => { render(); hint.textContent = this.want ? 'اختيارك يمشي عليك وعلى القائد. الجولة 8 دقايق.' : usual; if (this.want) { $('setup-title').textContent = 'بطولة الأركان'; if (!U.waiting) $('setup-ready').textContent = `واجه ${this.chief.name}`; } };
    queueMicrotask(() => this.build());
  }

  get chief() { return CHIEFS[this.state?.level || 0]; }
  get open() { return this.account.switches?.cup === true || cupMine.on; }
  get left() { return this.state?.wait ? Math.max(0, this.state.wait - (performance.now() - this.at) / 1000) : 0; } // كم ثانية باقي على الرجعة

  // ---------- الرئيسية ----------
  build() {
    const H = this.home = this.game.home; H.cup = this;
    const b = this.button = el('button', 'play cup-play'); b.innerHTML = CUP; this.text = el('small'); this.bars = el('i', 'bars'); b.append(el('span', '', el('b', '', 'بطولة الأركان'), this.text), this.bars);
    b.onclick = () => { if (this.account.state === 'none') H.join.open('new', () => H.go('cup')); else H.go('cup'); };
    [...document.querySelectorAll('.hero-text .play-row')].at(-1).after(b);
    this.page = el('section', 'view'); this.page.dataset.is = 'cup'; $('home-body').append(this.page);
    this.draw(); setInterval(() => { if (this.state?.wait && !$('home').classList.contains('hidden')) { if (!this.left) this.load(); this.draw(true); } }, 20000);
  }

  async load() {
    if (this.loading || this.account.state !== 'ready') return; this.loading = true;
    const r = await this.account.call('cup', { p_do: 'state' }); this.loading = false; if (!r.error) { this.take(r); this.draw(true); }
  }
  take(r) { if (r.level == null) return; this.state = r; this.at = performance.now(); this.who = this.account.key; if (this.account.me) this.account.me.rukn = r.rukn; }

  // تنادى مع كل رسمة للرئيسية
  draw(again) {
    if (!this.button) return; const A = this.account, on = this.open; this.button.hidden = !on;
    if (!on) { this.dare?.remove(); this.dare = null; if (this.home.view === 'cup') this.home.go('play'); return; }
    if (A.state === 'ready' && this.who !== A.key) { this.state = null; this.load(); }
    const s = A.state === 'ready' ? this.state : null, back = this.left, key = `${A.state}${JSON.stringify(s)}${this.home.view}${Math.ceil(back / 60)}`; if (key === this.key && !again) return; this.key = key;
    this.text.textContent = back ? 'ترجع لها قريب' : `دورك ضد ${this.chief.name}`;
    this.bars.replaceChildren(...CHIEFS.map((_, i) => el('u', !s || back ? '' : i < s.level ? 'd' : i === s.level ? 'n' : '')));
    if (this.home.view === 'cup') this.drawPage(back); else if (this.home.view === 'play') this.challenge(); if (this.home.view !== 'play') { this.dare?.remove(); this.dare = null; }
  }

  drawPage(back) {
    const lv = back ? -1 : this.state?.level || 0, slip = this.state?.slipped && !back;
    const head = el('div', 'cup-head', el('div', '', el('h2', '', 'بطولة الأركان'), el('p', '', 'سبعة قادة روبوت، كل واحد أصعب من اللي قبله. خسارة وحدة تطلّعك، وترجع من البداية بعد 3 أيام (أول قائد: ساعة).')),
      back ? el('div', 'cup-back', el('b', '', 'ترجع لها بعد'), clock(back)) : el('div', 'cup-go', btn('cup-btn', `واجه ${this.chief.name}`, () => this.enter()), el('small', '', slip ? 'انتبه: طلعت من نص مواجهة، والمرة الثانية خسارة' : 'تقدمك محفوظ، كمّل متى ما تبي')));
    this.error = el('p', 'error'); this.error.setAttribute('role', 'alert');
    const stairs = el('ol', 'stairs'); CHIEFS.forEach((c, i) => {
      const cls = i < lv ? 'done' : i === lv ? 'now' : 'lock', li = el('li', `step ${cls}`, officer(c.name, c.rank), el('span', 'tag', i < lv ? 'هزمته' : i === lv ? 'دورك الحين' : 'مقفول'), el('small', '', RANKS[c.rank].name), el('b', '', c.name), el('p', '', c.says), el('span', 'coins', coin(), el('span', '', i === LAST ? `${num(c.prize)} + 700 نقطة` : num(c.prize))));
      li.style.setProperty('--i', i); stairs.append(li); });
    this.page.replaceChildren(head, this.error, stairs);
  }

  // قائدك الجاي يطلع لك في المكان الفاضي، مرة في اليوم
  challenge() {
    const day = new Date().toDateString(), hero = document.querySelector('.hero-text'), view = hero?.closest('.view');
    if (this.dare) { if (this.dareFor !== this.state?.level || this.left) { this.dare.remove(); this.dare = null; } return; }
    if (!this.state || this.left || store.get('7rb.dare') === day || document.querySelector('.pop-card:not(.hidden), #hello:not(.hidden), #promo, .news')) return;
    const w = hero.getBoundingClientRect().left - view.getBoundingClientRect().left, h = view.querySelector('.tiles').getBoundingClientRect().top - view.getBoundingClientRect().top; if (w < 560 || h < 250) return;
    const c = this.chief, close = btn('x', '✕', () => { this.dare?.remove(); this.dare = null; }); close.setAttribute('aria-label', 'إغلاق'); this.dareFor = this.state.level; store.set('7rb.dare', day);
    const talk = el('div', 'talk', close, el('b', '', c.dare), el('p', '', c.me), el('p', '', `اهزمني وخذ ${num(c.prize)}.`), btn('cup-btn gold', 'واجهه', () => { this.dare?.remove(); this.dare = null; this.home.go('cup'); }));
    this.dare = el('div', 'dare', officer(c.name, c.rank, { look: 0.8, box: '-130 -486 260 306' }), talk); this.dare.style.height = `${h - 14}px`; view.append(this.dare);
  }

  // ---------- المواجهة ----------
  enter() { if (!this.left) this.home.pinned(() => this.setup()); }
  setup() { this.game.openSetup('random'); this.want = true; this.game.setupScreen.render(); }

  async fight(cfg) {
    const side = lang === 'en' ? -1 : 1, g = this.game, U = g.setupScreen, c = this.chief, A = this.account, me = A.me || {}; this.want = false;
    U.hide(); $('hud').classList.add('hidden');
    const mine = el('div', 'half mine', officer(me.face, rankIndex(me.points || 0), { look: -0.8 * side, rukn: me.rukn > 0 }), el('div', 'plate', el('b', '', U.name || 'أنت'), el('span', '', rankName(me.points || 0), ...ruknTag(me)))); mine.querySelector('b').dataset.name = '';
    const foe = el('div', 'half foe', officer(c.name, c.rank, { look: 0.8 * side }), el('div', 'plate', el('b', '', c.name), el('span', '', RANKS[c.rank].name, el('i', 'bot', 'روبوت'))));
    const box = this.screen('cup-vs', el('h2', '', `بطولة الأركان، المستوى ${CHIEFS.indexOf(c) + 1} من ${CHIEFS.length}`), el('div', 'halves', mine, foe), el('strong', '', 'VS'), el('div', 'fact him', el('b', '', 'طبعه'), c.says), el('div', 'fact same', el('b', '', 'نفس اللي عندك'), 'نفس الذخيرة والوقت، وما يشوف من قاعدتك إلا اللي تشوفه أنت من قاعدته.'));
    const [r] = await Promise.all([A.call('cup', { p_do: 'start' }), wait(3600)]); this.take(r);
    if (!r.round) { box.remove(); g.goHome(); this.home.go('cup'); this.draw(true); if (this.error) this.error.textContent = r.error === 'cup_left' ? 'طلعت من نص المواجهة مرتين، فانحسبت خسارة.' : r.error === 'closed' ? 'البطولة مقفلة الحين' : r.error === 'cup_wait' ? '' : 'ما وصلنا للسيرفر. تأكد من النت وجرّب مرة ثانية'; return; }
    this.round = r.round; this.level = r.level; this.on = true;
    g.leaveRoom(); g.newMatch(); g.randomCfg = cfg; U.setRoom({ state: 'idle' }); U.random = true; g.voted = PERSONAS[c.name].maps[0];
    // تفكير إنسان دايم، وبقوة مستواه في البطولة مو رتبته في العشوائي
    const P = PERSONAS[c.name], was = P.rank, sw = A.switches; const plan = CHIEF[c.name]; P.chief = plan.plain ? undefined : plan; P.rank = plan.power; A.switches = { ...sw, mind: true };
    try { g.beginRobot({ ...ROBOTS.find((x) => x.name === c.name), rank: c.rank }, cfg); } finally { P.rank = was; delete P.chief; A.switches = sw; }
    box.classList.add('out'); setTimeout(() => box.remove(), 400);
  }

  async end(outcome) {
    let r; for (let i = 0; i < 4; i++) { r = await this.account.call('cup', { p_do: 'end', p_round: this.round, p_outcome: outcome }); if (r.error !== 'down') break; await wait(1200 * (i + 1)); }
    this.take(r); if (!r.error) this.account.poll?.(); return { ...r, outcome };
  }

  // ---------- النهاية ----------
  screen(cls, ...kids) { document.querySelector('.cup-screen')?.remove(); const d = el('div', `cup-screen ${cls}`, el('div', 'bg'), ...kids); document.body.append(d); return d; }
  back(to) { document.querySelector('.cup-screen')?.remove(); const g = this.game; $('result').classList.add('hidden'); g.leaveRoom(); g.mode = 'bot'; g.newMatch(); g.goHome(); if (to) this.home.go(to); }

  // ترجع true إذا الجولة من البطولة، فما تطلع أزرار العشوائي
  show() {
    if (!this.on) return false; this.on = false; const level = this.level, c = CHIEFS[level], me = this.account.me || {}; $('result').classList.add('cup-look');
    const box = this.screen('cup-end wait', el('p', 'soon', 'لحظة، نسجّل النتيجة')), text = el('div', 'txt'), pic = el('div', 'pic'), row = el('div', 'row'), ladder = () => this.back('cup'), rank = rankIndex(me.points || 0), BOX = '-150 -486 300 430';
    const put = (cls, who) => { pic.append(who); box.className = `cup-screen cup-end ${cls}`; box.replaceChildren(el('div', 'bg'), text, pic); };
    const draw = (r) => {
      if (r.error === 'down') { row.replaceChildren(btn('cup-btn', 'حاول مرة ثانية', async () => { row.firstChild.disabled = true; draw(await this.end(r.outcome)); })); text.replaceChildren(el('h2', '', 'النت مقطوع'), el('p', '', 'نتيجتك ما وصلت للسيرفر. لا تسكّر الصفحة، وجرّب مرة ثانية.'), row); pic.replaceChildren(); put('lose', officer(c.name, c.rank, { box: BOX })); return; }
      pic.replaceChildren(); row.replaceChildren();
      if (r.error) { text.append(el('h2', '', 'ما انحسبت المواجهة'), el('p', '', 'فيه شي ما ضبط مع السيرفر. مستواك مثل ما هو، وعيد المواجهة.'), row); row.append(btn('cup-btn', 'رجوع للبطولة', ladder)); put('lose', officer(c.name, c.rank, { box: BOX })); return; }
      const prize = el('div', 'prize', coin(), el('bdi', '', `+${num(r.prize)}`));
      if (r.champion) {
        text.append(el('h2', 'gold', 'بطل الأركان'), el('p', '', 'هزمت القادة السبعة بدون ولا خسارة.'), el('div', 'now-rank', epaulette(rank), el('div', '', el('b', '', me.name || 'أنت'), el('span', '', rankName(me.points || 0), ...ruknTag({ rukn: 1 })))), el('p', '', 'اللقب يبقى لك، ويطلع جنب رتبتك عند خصمك وفي ترتيب اللاعبين.'), prize, row);
        text.querySelector('.now-rank b').dataset.name = ''; prize.append(el('small', '', 'و 700 نقطة')); row.append(btn('cup-btn', 'الرئيسية', () => this.back())); put('champ', officer(me.face, rank, { salute: true, smile: 1, rukn: true, box: BOX }));
      } else if (r.outcome === 'win') {
        const n = LAST - level; text.append(el('h2', '', `هزمت ${c.name}`), el('p', '', `وقف لك التحية. باقي بينك وبين اللقب ${n === 1 ? 'قائد واحد' : n === 2 ? 'قائدين' : `${n} قادة`}.`), prize, pips(level + 1, level + 1), row);
        row.append(btn('cup-btn', `واجه ${CHIEFS[level + 1].name}`, () => { this.back(); this.enter(); }), btn('cup-ghost', 'أكمّل بعدين', ladder)); put('win', officer(c.name, c.rank, { salute: true, look: 0.4, box: BOX }));
      } else if (r.outcome === 'draw') {
        text.append(el('h2', '', `تعادلت مع ${c.name}`), el('p', '', 'ما خسرت وما فزت. مستواك مثل ما هو، وعيد المواجهة.'), pips(level, level), row); row.append(btn('cup-btn', 'عيد المواجهة', () => { this.back(); this.enter(); }), btn('cup-ghost', 'أكمّل بعدين', ladder)); put('win', officer(c.name, c.rank, { box: BOX }));
      } else {
        const got = CHIEFS.slice(0, level).reduce((s, x) => s + x.prize, 0); text.append(el('h2', '', `${c.name} طلّعك من البطولة`), el('p', '', `وصلت للمستوى ${level + 1} من ${CHIEFS.length}.${got ? ` والعملات اللي جمعتها لك: ${num(got)}.` : ''}`), pips(level, level, true), el('p', '', 'ترجع تبدأ من النقيب بعد'), clock(r.wait), row);
        row.append(btn('cup-btn', 'شف وين كان قائده', () => box.remove()), btn('cup-ghost', 'الرئيسية', () => this.back())); put('lose', officer(c.name, c.rank, { look: 0.6, box: BOX }));
      }
      if (r.outcome === 'win') this.game.audio.victory();
    };
    this.sent.then(draw); return true;
  }
}
