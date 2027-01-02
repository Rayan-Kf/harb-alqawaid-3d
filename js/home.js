// الصفحة الرئيسية: اللعب، الأصدقاء، حسابي، الإعدادات. وبطاقة الدعوة اللي تطلع فوق أي قائمة.
import { duelText } from './duel.js';
import { drawNext, marks, titleOf, ruknTag } from './hooks.js';
import { errorText } from './account.js';
import { store } from './ui.js';
import { RANKS, epaulette, insignia, rankIndex, rankName, rankProgress, renderTrack } from './ranks.js';
import { celebrate } from './promo.js';
import { Shop } from './shop.js';
import { Admin, mode, duoMine } from './admin.js';
import { isLive, liveOn } from './base.js';
import { enterDuo } from './layout.js';
import { Flags } from './flags.js';
import { Guide, showWin, showNow } from './guide.js';
import { Notes, noteText, ago } from './notes.js';
import { Hero } from './hero.js';
import { News } from './news.js';
import { initJoin, showPin, botPlays, FREE_BOT } from './join.js';
import { FlagEditor, drawFlag, cleanLine, MAX_WIN } from './flag.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const STATUS = { home: 'متصل', room: 'في غرفة', battle: 'في جولة', offline: 'غير متصل' };
const SETTINGS = ['settings', 'account', 'flag', 'win', 'lang', 'graphics', 'sound', 'screen', 'help'];
// صفحات يقدر الأدمن يقفلها عند الكل: أي زر يوديك لها يختفي
const GATE = { store: 'store', base: 'store', stats: 'stats', board: 'board' }, shut = (view) => !!GATE[view] && !isLive(GATE[view]);
const saved = (t) => { for (const e of document.querySelectorAll('.look-saved')) e.textContent = t; };
const RANK = { home: 0, room: 1, battle: 2, offline: 3 };

const BIN = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6.500h16M9 6.500V4.200h6v2.300M6.300 6.500l.9 13.300h9.600l.9-13.300M10 10.500v5.500M14 10.500v5.500"/></svg>';

export class Home {
  // act: { play(mode), invite(friend), join(invite), canJoin(), room(), name(n), color(c), chime() }
  constructor(account, act) {
    this.account = account; this.act = act;
    this.shop = new Shop(account, { ...act.shop, audio: act.audio, go: (v) => this.go(v), join: () => this.join.open('new') });
    // الجوال بالعرض: شكل المهام يفتح لوحتها، وأي ضغطة تسكّرها
    const mis = document.querySelector('.tile.missions'), flip = (on) => { mis.classList.toggle('open', on); $('missions-open').setAttribute('aria-expanded', on); };
    $('missions-open').onclick = (e) => { e.stopPropagation(); flip(true); }; mis.addEventListener('click', () => flip(false));
    this.admin = new Admin(account, act.audio, { ...act, apply: act.modeChanged, modeChanged: () => { act.modeChanged(); this.render(); } });
    this.flags = new Flags((...a) => account.call(...a), () => { this.render(); this.renderBoard(); });
    this.view = 'play'; this.found = null; this.busy = new Set();
    for (const b of document.querySelectorAll('#home-nav button, #set-nav button, [data-go]')) b.onclick = () => this.go(b.dataset.view || b.dataset.go);
    // بدون حساب: التدريب مفتوح، وأول جولتين ضد البوت. والباقي يبي حساب
    const start = this.start = (mode) => {
      const need = account.state !== 'none' ? null : mode === 'random' || mode === 'online' ? 'new' : mode === 'bot' && botPlays() >= FREE_BOT ? 'limit' : null;
      if (need) this.join.open(need, () => act.play(mode)); else if (mode === 'train') act.play(mode); else this.pinned(() => act.play(mode));
    };
    for (const [id, mode] of [['play-random', 'random'], ['play-friend', 'online']]) $(id).onclick = () => start(mode);
    $('play-duo').onclick = () => this.pinned(enterDuo);
    for (const b of document.querySelectorAll('[data-mode]')) b.onclick = () => start(b.dataset.mode);
    this.notes = new Notes();
    $('bell').onclick = () => { this.alerts = !this.alerts; this.render(); };
    document.addEventListener('pointerdown', (e) => { if (this.alerts && !e.target.closest('#alerts, #bell')) { this.alerts = false; this.render(); } });

    this.join = initJoin(this); this.hero = new Hero(this); this.news = new News(this);

    $('set-shake').checked = store.get('7rb.shake') !== 'off'; act.shake($('set-shake').checked);
    $('set-shake').onchange = () => { const on = $('set-shake').checked; store.set('7rb.shake', on ? 'on' : 'off'); act.shake(on); };

    $('rename-form').onsubmit = (e) => { e.preventDefault(); this.submit($('rename-form'), $('rename-error'), async () => {
      const r = await account.rename($('rename-input').value);
      if (!r.error) { $('rename-input').value = account.me.name; this.showRename(); $('rename-ok').textContent = 'تغيّر اسمك'; setTimeout(() => { $('rename-ok').textContent = ''; }, 2500); }
      return r;
    }); };
    $('rename-input').oninput = () => { $('rename-error').textContent = ''; this.showRename(); };

    $('code-show').onclick = () => { this.codeOpen = !this.codeOpen; this.render(); };
    $('code-copy').onclick = async () => {
      try { await navigator.clipboard.writeText(account.code); $('code-copy').textContent = 'انتسخ'; } catch { this.codeOpen = true; this.render(); $('code-copy').textContent = 'انسخه بيدك'; }
      setTimeout(() => { $('code-copy').textContent = 'نسخ'; }, 2000);
    };
    this.twice($('account-out'), 'متأكد؟ ترجع باسمك ورمزك السري', () => this.leaveAccount());
    this.twice($('account-delete'), 'متأكد؟ ينحذف نهائياً', async () => { const r = await account.remove(); $('danger-error').textContent = r.error ? errorText(r.error) : ''; if (!r.error) this.clearLook(); });

    $('friend-search').oninput = () => { clearTimeout(this.searchTimer); this.searchTimer = setTimeout(() => this.search(), 300); };
    $('search-form').onsubmit = (e) => { e.preventDefault(); clearTimeout(this.searchTimer); this.search(); };
    this.editor = new FlagEditor($('flag-page'), { get: () => ({ flag: act.look().flag, color: act.look().savedColor() }), change: () => this.lookChanged(), pickBg: (c) => { act.look().flag.bg = c; act.look().renderFlags(); this.lookChanged(); } });
    $('win-text').value = act.look().win;
    $('win-text').oninput = () => { act.look().win = cleanLine($('win-text').value, MAX_WIN); this.lookChanged(); };
    document.fonts?.load("700 40px Changa", 'علم A').then(() => { this.render(); act.look().online.colorsChanged(); }).catch(() => {});
    $('room-ask').onclick = () => { this.asking = !this.asking; act.audio.click(); this.renderRoomFriends(); };
    $('invite-yes').onclick = () => this.answer(this.shown, true);
    $('invite-no').onclick = () => this.answer(this.shown, false);
    // العلم اللي كان في هالجهاز قبل ما يجي علم من جهاز ثاني: يتبادلون
    $('flag-old').onclick = () => {
      let old = null; try { old = JSON.parse(store.get('7rb.flagold')); } catch { /* ما فيه */ } if (!old) return;
      const L = act.look(); store.set('7rb.flagold', JSON.stringify(L.flag)); L.setLook({ flag: old, win: L.win }); this.editor.history = []; this.editor.picked = null; this.editor.fonts(); this.lookChanged(); act.audio.click();
    };
    this.guide = new Guide(this);
    // علم قديم باقي في جهاز ما فيه حساب
    { const L = act.look(); if (!account.key && (L.flag.items.length || L.win || store.get('7rb.flag') || store.get('7rb.flagold'))) this.clearLook(true); }
    this.render(); this.renderBoard(); this.loadBoard();
  }

  // الخروج: العلم ورسالة الفوز والاسم حق الحساب، فما يبقون في الجهاز. ونتأكد أول إن الحساب عنده نسخة
  async leaveAccount() {
    const A = this.account, L = this.act.look(), bad = $('danger-error'); bad.textContent = '';
    let k = await A.look();
    if (!k.error && (this.lookTimer || store.get('7rb.lookwait') === A.key || (!k.flag && (L.flag.items.length || L.win)))) k = await A.saveLook(L.flag, L.win);
    if (k.error === 'down') { bad.textContent = errorText('down'); return; }
    A.forget(); this.clearLook();
  }
  clearLook(guest) {
    clearTimeout(this.lookTimer); this.lookTimer = null; this.seenLook = null;
    for (const s of ['flag', 'flagold', 'lookwait', ...(guest ? [] : ['name', 'asked', 'askpin', 'notes'])]) store.set(`7rb.${s}`, '');
    const L = this.act.look(); L.color = L.savedColor(); if (!guest) L.name = $('setup-name').value = '';
    this.editor.history = []; this.editor.picked = null; L.setLook({ flag: null, win: '' }); $('win-text').value = '';
    L.saveLook(); L.render(); this.drawMe(); this.render();
  }

  keepLook(k, color) {
    const L = this.act.look(); if (color) { store.set('7rb.flag', color); L.color = L.savedColor(); }
    if (k.flag || k.win) { let flag = null; try { flag = JSON.parse(k.flag); } catch { /* بدون علم */ } L.setLook({ flag, win: k.win }); $('win-text').value = L.win; }
    else L.flag.bg = L.savedColor();
    L.saveLook(); L.render(); this.drawMe();
  }

  // نفس الحساب على أكثر من جهاز: آخر علم انحفظ يطلع فيها كلها خلال ثواني. look بصمة تجي مع كل مزامنة وتتغير إذا تغيّر العلم.
  // ولو فيه تعديل هنا ما وصل السيرفر نرسله بدل ما نمسحه
  async pullLook() {
    const A = this.account, calm = () => A.me && !this.lookTimer && A.status() === 'home' && !['flag', 'win'].includes(this.view), now = A.me?.look;
    if (!now || now === this.seenLook || this.pulling || !calm()) return;
    if (store.get('7rb.lookwait') === A.key) { this.lookChanged(); return; }
    this.pulling = true; const k = await A.look(), L = this.act.look(); this.pulling = false;
    if (k.error || !calm() || store.get('7rb.lookwait')) return;
    this.seenLook = now; if (!k.flag || (k.flag === JSON.stringify(L.flag) && (k.win || '') === L.win)) return;
    if (L.flag.items.length) store.set('7rb.flagold', JSON.stringify(L.flag));
    this.keepLook(k, A.me.color);
  }

  // ينحفظ لحاله: في الجهاز على طول، وفي الحساب بعد ما توقف
  lookChanged() {
    if (this.account.key) store.set('7rb.lookwait', this.account.key);
    clearTimeout(this.lookTimer); saved(''); showWin(this);
    this.lookTimer = setTimeout(async () => {
      this.lookTimer = null;
      const L = this.act.look(); L.saveLook(); this.drawMe();
      const r = this.account.key ? await this.account.saveLook(L.flag, L.win) : {};
      if (!r.error && !this.lookTimer) store.set('7rb.lookwait', '');
      saved(r.error ? 'انحفظ في جهازك. السيرفر ما رد' : 'انحفظ');
    }, 700);
  }

  drawMe() { const L = this.act.look(); drawFlag($('me-flag'), L.flag, L.savedColor()); }

  async submit(form, err, run) {
    const btn = form.querySelector('button');
    if (btn.disabled) return;
    btn.disabled = true; err.textContent = '';
    const r = await run();
    btn.disabled = false;
    if (r.error) err.textContent = errorText(r.error);
    this.render();
  }

  // زر خطير: أول ضغطة تسأل، والثانية تنفّذ
  twice(btn, ask, run) {
    const text = btn.textContent; let timer = 0;
    const reset = () => { clearTimeout(timer); timer = 0; btn.textContent = text; btn.classList.remove('sure'); };
    btn.onclick = () => {
      if (timer) { reset(); run(); return; }
      btn.textContent = ask; btn.classList.add('sure'); timer = setTimeout(reset, 4000);
    };
  }

  show() { $('home').classList.remove('hidden'); $('play-train').classList.toggle('new', !store.get('7rb.trained')); this.render(); this.loadBoard(); this.guide.home(); }
  // ترقيت؟ أول ما ترجع للرئيسية ينفتح لك الصندوق. نحفظ آخر رتبة احتفلنا فيها لكل حساب
  promote() {
    const me = this.account.me; if (!me || $('home').classList.contains('hidden')) return;
    const now = rankIndex(me.points ?? 0); let id, seen;
    try { const was = localStorage.getItem('7rb.rank') || '', next = `${me.id}:${now}`; if (was === next) return; [id, seen] = was.split(':'); localStorage.setItem('7rb.rank', next); } catch { return; }
    if (String(me.id) === id && now > Number(seen)) celebrate({ from: Number(seen), to: now, name: me.name, face: me.face, audio: this.act.audio });
  }
  hide() { $('home').classList.add('hidden'); }
  go(view) {
    // الإعدادات في الشاشة الواسعة تفتح على أول قسم، وفي الجوال تطلع القائمة أول
    if (view === 'settings' && matchMedia('(min-width: 701px)').matches) view = 'account';
    if (view === 'store') view = 'base'; if (shut(view)) return;
    this.view = view; this.codeOpen = this.alerts = false;
    this.render();
    if (view === 'board' || view === 'play') this.loadBoard();
    $('home-body').scrollTop = 0;
  }

  async search() {
    const q = $('friend-search').value.trim();
    if (q.length < 2) { this.found = null; this.renderFriends(); return; }
    const r = await this.account.search(q);
    if (q !== $('friend-search').value.trim()) return;
    this.found = r.error ? { error: r.error } : r.players;
    this.renderFriends();
  }

  // حساب بدون رمز ما يدخل أي جولة: نطلب الرمز، وأول ما ينحفظ يكمّل للي كان يبيه
  pinned(go) { if (this.account.key && this.account.me?.pin === false) this.join.open('must', go); else return go(); }

  answer(i, yes) {
    if (yes && this.account.me?.pin === false) { this.pinned(() => this.answer(i, true)); return null; }
    this.notes.answered(i, yes); const r = this.account.answer(i.id, yes); this.renderInvite();
    if (yes) { this.alerts = false; this.act.join(i); }
    return r;
  }

  // زر في سطر لاعب: ينقفل لين يرد السيرفر
  button(id, label, run, cls = '') {
    const b = el('button', `btn small ${cls}`, label);
    b.disabled = this.busy.has(id);
    b.onclick = async () => {
      this.busy.add(id); this.render();
      const r = await run();
      this.busy.delete(id);
      $('friends-error').textContent = r?.error ? errorText(r.error) : '';
      this.render();
    };
    return b;
  }

  row(p, status, ...buttons) {
    const li = el('li'), flag = this.flags.badge(p), who = el('div'), name = el('b', '', p.name);
    if (p.points != null) name.append(insignia(p.points)); name.append(...marks(p));
    who.append(name);
    if (status) who.append(el('span', p.status && p.status !== 'offline' ? 'on' : '', status));
    li.append(flag, who, ...buttons);
    return li;
  }

  // سلة «إزالة» جنب الإشعار
  drop(what, run) { const b = el('button', 'btn small drop'); b.innerHTML = BIN; b.title = 'إزالة'; b.setAttribute('aria-label', `إزالة إشعار ${what}`); b.onclick = () => { run(); this.act.audio?.click(); this.render(); }; return b; }

  // الجرس: دعوات اللعب وطلبات الصداقة ومعها أزرارها، وتحتها سجل اللي راح
  renderAlerts() {
    const box = $('alerts'), A = this.account; box.classList.toggle('hidden', !this.alerts); $('bell').setAttribute('aria-expanded', String(!!this.alerts));
    if (!this.alerts) return;
    const N = this.notes, ul = el('ul', 'people'), old = N.past(), can = this.act.canJoin(), news = this.news.row();
    ul.append(...A.invites.map((i) => this.row(i, 'يدعوك تلعب معه', ...(can ? [this.button(i.id, 'انضم', () => this.answer(i, true), 'primary')] : []), this.button(i.id, 'ارفض', () => this.answer(i, false)))));
    ul.append(...A.requests.map((p) => this.row(p, 'يبي يضيفك', this.button(p.id, 'اقبل', () => A.addFriend(p.id), 'primary'), this.button(p.id, 'ارفض', () => A.removeFriend(p.id)))));
    ul.append(...old.map((n) => { const li = this.row(n.p, noteText(n)); li.classList.add('past'); li.append(el('time', '', ago(n.at)), this.drop(n.p.name, () => N.remove(n))); return li; }));
    const at = box.querySelector('ul')?.scrollTop || 0;
    box.replaceChildren(el('h3', '', 'الإشعارات'), ...(news ? [news] : []), ...(ul.childElementCount ? [ul] : news ? [] : [el('p', 'note', 'ما عندك إشعارات')])); ul.scrollTop = at; N.read();
  }

  // ترتيب اللاعبين: يتحدث وأنت فاتح الرئيسية أو صفحة الترتيب
  boardRow(p) {
    const li = el('li', p.me ? 'me' : ''), who = el('span', 'who'); li.dataset.place = p.place;
    const name = el('span', 'nm'), rank = el('small', '', rankName(p.points)); name.append(el('b', '', p.name), ...marks(p)); rank.append(...ruknTag(p)); who.append(name, rank); li.classList.toggle('rukn', p.rukn > 0);
    li.append(el('i', 'place', p.place), this.flags.badge(p), epaulette(rankIndex(p.points)), who, el('span', 'pts', p.points.toLocaleString('en-US')));
    return li;
  }
  renderBoard() {
    drawNext(this);
    const B = this.board, none = this.account.state === 'none';
    $('board-total').textContent = B?.total ? `${B.total.toLocaleString('en-US')} لاعب` : '';
    $('board-note').textContent = !B ? (this.boardDown ? errorText('down') : 'نجيب الترتيب…') : !B.top.length ? 'ما فيه لاعبين للحين. كن الأول!' : none ? 'سوّ حساب عشان يطلع اسمك هنا' : B.mine ? `ترتيبك ${B.mine.place.toLocaleString('en-US')}` : '';
    const top = B?.top || [], out = B?.mine && !top.some((p) => p.me);
    $('board-list').replaceChildren(...top.map((p) => this.boardRow(p)), ...(out ? [this.boardRow(B.mine)] : [])); $('board-list').classList.toggle('far', !!out);
    const mini = top.slice(0, 3); if (B?.mine && B.mine.place > 3) mini[2] = B.mine;
    $('board-mini').replaceChildren(...(mini.length ? mini.map((p) => this.boardRow(p)) : [el('li', 'empty', this.boardDown ? 'تعذّر الاتصال بالسيرفر' : B ? 'ما فيه لاعبين للحين' : 'نجيب الترتيب…')]));
  }
  async loadBoard() {
    clearTimeout(this.boardTimer);
    const on = !$('home').classList.contains('hidden') && (this.view === 'board' || this.view === 'play') && !document.hidden;
    if (on && !this.boardBusy) {
      this.boardBusy = true; const r = await this.account.call('top', {}); this.boardBusy = false;
      this.boardDown = !!r.error || !r.top; if (!this.boardDown) this.board = r;
      this.renderBoard();
    }
    clearTimeout(this.boardTimer); this.boardTimer = setTimeout(() => this.loadBoard(), this.view === 'board' ? 8000 : 30000);
  }

  relation(p) {
    const A = this.account;
    if (A.friends.some((f) => f.id === p.id)) return 'friend';
    if (A.sent.some((f) => f.id === p.id)) return 'sent';
    if (A.requests.some((f) => f.id === p.id)) return 'incoming';
    return null;
  }

  inviteButton(f) {
    const room = this.act.room();
    const sent = room && this.account.invited.find((i) => i.id === f.id && i.room === room);
    if (sent && !sent.declined) return el('span', 'sent', 'انرسلت الدعوة');
    return this.button(f.id, sent ? 'اعتذر، ادعُه ثاني' : 'ادعُ', () => this.pinned(() => this.act.invite(f)), 'primary');
  }

  renderFriends() {
    const A = this.account, list = $('friends-list'), found = $('search-results');
    const section = (box, title, rows) => { if (!rows.length) return; if (title) box.append(el('h3', '', title)); const ul = el('ul', 'people'); ul.append(...rows); box.append(ul); };
    found.replaceChildren(); list.replaceChildren();
    if (A.state !== 'ready') return;
    const searching = !!this.found;
    list.classList.toggle('hidden', searching);
    if (searching) {
      if (this.found.error) found.append(el('p', 'note', errorText(this.found.error)));
      else if (!this.found.length) found.append(el('p', 'note', 'ما لقينا لاعب بهالاسم. تأكد إنه سوّى حساب'));
      else section(found, '', this.found.map((p) => {
        const rel = this.relation(p);
        return rel === 'friend' ? this.row(p, 'صديقك') : rel === 'sent' ? this.row(p, 'بانتظار موافقته')
          : this.row(p, rel ? 'أرسل لك طلب' : '', this.button(p.id, rel ? 'اقبل' : 'أضف', () => A.addFriend(p.id), 'primary'));
      }));
      return;
    }
    section(list, 'طلبات جديدة', A.requests.map((p) => this.row(p, 'يبي يضيفك', this.button(p.id, 'اقبل', () => A.addFriend(p.id), 'primary'), this.button(p.id, 'ارفض', () => A.removeFriend(p.id)))));
    const friends = [...A.friends].sort((a, b) => RANK[a.status] - RANK[b.status]);
    section(list, A.requests.length ? 'أصدقائي' : '', friends.map((f) => {
      if (this.editing) return this.row(f, STATUS[f.status], this.button(f.id, 'حذف', () => A.removeFriend(f.id), 'danger'));
      const li = this.row(f, `${STATUS[f.status]}، ${rankName(f.points)}`, ...(f.status === 'home' || f.status === 'room' ? [this.inviteButton(f)] : [])), d = duelText(f);
      if (d) li.children[1].append(el('span', 'duel', d)); return li;
    }));
    if (friends.length) {
      const b = el('button', 'link', this.editing ? 'تم' : 'حذف صديق');
      b.onclick = () => { this.editing = !this.editing; this.renderFriends(); };
      list.append(b);
    } else { this.editing = false; if (!A.requests.length) list.append(el('p', 'note', 'ما عندك أصدقاء للحين. ابحث عن اسم صديقك فوق وأضفه')); }
    section(list, 'أرسلت لهم طلب', A.sent.map((p) => this.row(p, 'بانتظار موافقته', this.button(p.id, 'إلغاء', () => A.removeFriend(p.id)))));
  }

  // «ادعُ صديق»: أصدقاءك المتصلين، وضغطة وحدة تفتح غرفة وترسل الدعوة. وتبقى ظاهرة وأنت تنتظر في غرفتك
  renderRoomFriends() {
    const A = this.account, box = $('room-friends'), U = this.act.look(), waiting = !!this.act.room(), idle = U.mode === 'online' && !U.random && ['idle', 'error', undefined].includes(U.room.state);
    if (!idle && !waiting) this.asking = false; $('room-ask').setAttribute('aria-expanded', !!this.asking);
    const all = A.state === 'ready' ? A.friends.filter((f) => f.status !== 'offline').sort((a, b) => RANK[a.status] - RANK[b.status]) : [], free = all.filter((f) => f.status === 'home' || f.status === 'room'), show = (idle && this.asking) || (waiting && (this.asking || free.length > 0));
    box.classList.toggle('hidden', !show); box.replaceChildren(); if (!show) return;
    const say = (text, label, view) => { box.append(el('p', 'note', text)); if (label) { const b = el('button', 'btn small', label); b.onclick = () => this.act.leaveTo(view); box.append(b); } };
    box.append(el('h3', '', 'أصدقاءك المتصلين'));
    if (A.state === 'none') say('سوّ حساب عشان تضيف أصدقاءك وتدعوهم.', 'سوّ حساب', 'account');
    else if (A.state !== 'ready') say('تعذّر الاتصال بالسيرفر. نحاول مرة ثانية…');
    else if (!A.friends.length) say('ما عندك أصدقاء للحين.', 'أضف صديق', 'friends');
    else if (!all.length) say('ما فيه أحد من أصدقائك متصل الحين. أول ما يدخل واحد يطلع لك هنا.');
    else { const ul = el('ul', 'people'); ul.append(...all.map((f) => this.row(f, STATUS[f.status], ...(free.includes(f) ? [this.inviteButton(f)] : [])))); box.append(ul); }
  }

  renderInvite() {
    const i = this.act.canJoin() ? this.account.invites[0] : null;
    if (i && (!this.shown || this.shown.id !== i.id || this.shown.at !== i.at)) { $('invite-text').textContent = `${i.name} يدعوك تلعب معه`; this.act.chime(); }
    if (i) $('invite-flag').replaceChildren(this.flags.badge(i));
    this.shown = i || null;
    $('invite').classList.toggle('hidden', !i);
    document.title = i ? `${i.name} يدعوك | حرب القواعد 3D` : 'حرب القواعد 3D';
  }

  showRename() { $('rename-save').disabled = !this.account.me || $('rename-input').value.trim() === this.account.me.name; }

  render() {
    const A = this.account, s = A.state; mode.boss = this.admin.allowed; if ((this.view === 'admin' && !mode.boss) || shut(this.view)) this.view = 'play';
    for (const b of document.querySelectorAll('#home-nav button, [data-go]')) { const v = b.dataset.view || b.dataset.go; if (GATE[v] && !b.classList.contains('rank-tile')) b.hidden = shut(v); } document.querySelector('.tile.missions').hidden = !isLive('missions');
    $('home').dataset.view = this.view; $('play-duo').hidden = !liveOn('duo') && !duoMine.on;
    $('home').dataset.account = s; if (s === 'ready') this.pullLook();
    const inSet = SETTINGS.includes(this.view), tab = inSet ? 'settings' : ['board', 'modes', 'cup', 'hero'].includes(this.view) ? 'play' : this.view;
    $('home').classList.toggle('in-settings', inSet);
    for (const b of document.querySelectorAll('#home-nav button, #set-nav button')) b.setAttribute('aria-current', b.dataset.view === (b.closest('#set-nav') ? this.view : tab) ? 'page' : 'false');
    this.notes.track(A); this.renderAlerts();
    const count = s === 'ready' ? A.requests.length + A.invites.length + this.notes.unread : 0;
    $('nav-count').textContent = count || ''; $('nav-count').classList.toggle('hidden', !count);
    const online = A.friends.filter((f) => f.status !== 'offline').length;
    $('friends-online').textContent = s === 'ready' && A.friends.length ? `${online} من ${A.friends.length} متصلين` : '';
    this.hero?.draw(); this.news?.draw(); $('me-name').textContent = s === 'ready' ? A.me.name : s === 'none' ? 'سوّ حسابك' : 'حسابي';
    this.drawMe(); if (s === 'ready') $('me-name').append(...marks(A.me)); drawNext(this);
    const pts = A.me?.points || 0, next = RANKS[rankIndex(pts) + 1];
    $('career-text').textContent = s === 'none' ? 'سوّ حساب وابدأ مشوارك من ملازم إلى فريق أول'
      : `رتبتك ${rankName(pts)} ومعك ${pts.toLocaleString('en-US')} نقطة${next ? `، باقي ${(next.at - pts).toLocaleString('en-US')} على ${next.name}` : ''}`;
    $('me-rank').textContent = s === 'ready' ? [rankName(pts), !A.me.rukn && titleOf(A.me.items)].filter(Boolean).join('، ') : 'عشان تحفظ رتبتك'; if (s === 'ready') $('me-rank').append(...ruknTag(A.me));
    $('tile-badge').replaceChildren(epaulette(rankIndex(pts))); $('tile-rank').textContent = rankName(pts); if (A.me) $('tile-rank').append(...ruknTag(A.me)); $('tile-badge').classList.toggle('rukn', A.me?.rukn > 0); this.cup?.draw();
    $('tile-bar').style.width = `${rankProgress(pts) * 100}%`; $('tile-points').textContent = next ? `${pts.toLocaleString('en-US')} / ${next.at.toLocaleString('en-US')} نقطة` : `${pts.toLocaleString('en-US')} نقطة`;
    const w = A.me?.wins || 0, l = A.me?.losses || 0;
    $('st-points').textContent = pts.toLocaleString('en-US'); $('st-wins').textContent = w; $('st-losses').textContent = l; $('st-rate').textContent = `${w + l ? Math.round((w / (w + l)) * 100) : 0}%`;
    renderTrack($('rank-track'), pts);
    if (this.view === 'flag') { this.editor.render(); $('flag-old').hidden = !store.get('7rb.flagold'); }
    for (const e of document.querySelectorAll('.down-note')) e.classList.toggle('hidden', s !== 'down');
    if (s === 'ready') {
      if (this.loadedFor !== A.me.id) { this.loadedFor = A.me.id; $('rename-input').value = A.me.name; this.act.name(A.me.name); }
      else if (this.nameWas !== A.me.name) this.act.name(A.me.name);
      this.nameWas = A.me.name;
      this.showRename(); showPin(A.me);
      $('account-code').textContent = this.codeOpen ? A.code : '••••-••••-••••-••••-••••';
      $('code-show').textContent = this.codeOpen ? 'إخفاء' : 'إظهار';
    } else if (this.loadedFor) { this.loadedFor = null; this.found = null; $('friend-search').value = ''; this.act.name(null); }
    this.renderFriends(); this.renderRoomFriends(); this.renderInvite();
    if (inSet) { showNow(this); showWin(this); }
    this.promote(); this.admin.render(); this.shop.render(); this.guide?.changed();
  }
}
