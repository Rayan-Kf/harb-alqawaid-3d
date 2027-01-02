// صفحة الأدمن: مفاتيح تشغّل وتقفل أشياء في اللعبة عند كل اللاعبين.
// السيرفر هو اللي يقرر مين الأدمن (عمود admin في جدول اللاعبين) ويتأكد في كل ضغطة، فإظهار الصفحة لحاله ما يعطي أحد صلاحية.
import { errorText } from './account.js';
import { rescueRow } from './rescue.js';

// وضع الأدمن: في هالجهاز بس. وهو شغال كل جولة ضد البوت بلا حدود وما تنحسب، وكل أشكال المتجر مفتوحة.
// ما يلمس الحساب أبداً: الشكل المستعار محفوظ هنا، فإذا انقفل يرجع كل شي مثل ما هو في السيرفر.
const box = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* بدون تخزين */ } } };
export const mode = {
  boss: false, on: box.get('7rb.adminmode') === 'on', look: (() => { try { return JSON.parse(box.get('7rb.adminlook')); } catch { return null; } })(),
  get live() { return this.boss && this.on; },
  set(on) { this.on = on; box.set('7rb.adminmode', on ? 'on' : null); if (!on) this.wear(null); },
  wear(look) { this.look = look; box.set('7rb.adminlook', look && JSON.stringify(look)); },
};

// 2 ضد 2: «أنا بس» محفوظة في هالجهاز، وما تشتغل إلا لحساب الأدمن
export const duoMine = { get on() { return mode.boss && box.get('7rb.duome') === 'on'; }, set(on) { box.set('7rb.duome', on ? 'on' : null); } };

// البطولة: «أنا بس» محفوظة في هالجهاز
export const cupMine = { get on() { return mode.boss && box.get('7rb.cupme') === 'on'; }, set(on) { box.set('7rb.cupme', on ? 'on' : null); } };

const $ = (id) => document.getElementById(id);
const SWITCHES = [
  ['store', 'المتجر', 'يختفي المتجر وصفحة القاعدة والعملات. وكل لاعب يبقى على شكله اللي مركّبه.'],
  ['missions', 'المهام اليومية', 'تختفي المهام وما تعطي عملات وهي مقفلة. عملات الجولات تكمّل عادي.'],
  ['stats', 'الإحصائيات', 'تختفي صفحة الإحصائيات ومسار الرتب. النقاط والرتبة تكمّل تنحسب.'],
  ['board', 'ترتيب اللاعبين', 'يختفي الترتيب من الرئيسية ومن القائمة.'],
  ['walls', 'الأسوار', 'السواتر والجدران وأبراج الحراسة. إذا قفلتها ترجع أكياس الرمل عند الكل، ويختفي قسم السور من المتجر.'],
  ['tents', 'المقر', 'المقر المموّه والملاجئ. إذا قفلتها ترجع الخيام العادية عند الكل، ويختفي قسم المقر من المتجر.'],
  ['mind', 'الروبوت يفكر كإنسان', 'شغّال: كل الروبوتات تلعب كإنسان، يد وحدة وعين وحدة، وكل روبوت له أسلوبه. مقفل: ترجع الروبوتات القديمة مثل «حفظ الروبوت». التغيير يمشي من الجولة الجاية.'],
  ['guard', 'حماية الفوز المزوّر', 'شغّال: ما تنحسب النقاط إلا لجولة سجّل السيرفر بدايتها، وضد لاعب لازم يكون خصمه فيها. مقفل: ترجع النقاط مثل قبل. إذا أحد اشتكى إن نقاطه ما تنحسب، اقفلها.'],
  ['heat', 'سخونة الدفاع الجوي', 'شغّال: البطارية تسخن كل ما صدّت أكثر، وتعبّي أبطأ لين ترتاح، فاللي يضغط بهجومه يكسر الدفاع. مقفل: الدفاع مثل ما كان. التغيير يمشي من الجولة الجاية.'],
];

export class Admin {
  constructor(account, audio, act) {
    const { testEnd: test, lab } = act; this.act = act; this.account = account; this.audio = audio; this.boxes = {};
    $('mode-on').onchange = () => { mode.set($('mode-on').checked); audio[mode.on ? 'buildDone' : 'click'](); act.modeChanged(); this.render(); };
    $('mode-play').onclick = () => act.play('bot');
    $('lab-open').onclick = () => { if (this.allowed) lab(); };
    for (const b of document.querySelectorAll('[data-end]')) b.onclick = () => { if (this.allowed) test(b.dataset.end, b.dataset.kind); };
    $('admin-list').replaceChildren(...SWITCHES.map(([key, name, about]) => {
      const row = document.createElement('div'), label = document.createElement('label'), box = document.createElement('input'), knob = document.createElement('span'), title = document.createElement('b'), state = document.createElement('small'), note = document.createElement('p');
      row.className = 'admin-row'; label.className = 'toggle'; box.type = 'checkbox'; box.id = `admin-${key}`; title.textContent = name; state.className = 'admin-state'; note.className = 'note'; note.textContent = about;
      label.append(box, knob, title, state); row.append(label, note); this.boxes[key] = { box, state };
      box.onchange = () => this.flip(key, box.checked); return row;
    }), this.duoRow(), this.cupRow(), this.directRow(), rescueRow(account, audio));
  }

  // 2 ضد 2: مقفل، أو الأدمن يجربه لحاله، أو للكل
  duoRow() {
    const row = document.createElement('div'), title = document.createElement('b'), note = document.createElement('p'), line = document.createElement('div');
    row.className = 'admin-row'; title.textContent = '2 ضد 2'; note.className = 'note'; line.className = 'line direct-pick'; line.setAttribute('role', 'radiogroup'); line.setAttribute('aria-label', title.textContent);
    note.textContent = 'مقفل: يختفي زره من الرئيسية عند الكل، حتى عندك. أنا بس: يطلع لك في هالجهاز بس. الكل: يطلع لكل اللاعبين. والجولة الشغالة تكمّل لين تخلص.';
    this.duos = [['off', 'مقفل'], ['me', 'أنا بس'], ['all', 'الكل']].map(([to, name]) => { const b = document.createElement('button'); b.className = 'btn'; b.textContent = name; b.dataset.to = to; b.id = `duo-${to}`; b.setAttribute('role', 'radio'); b.onclick = () => this.duo(to); return b; });
    line.append(...this.duos); row.append(title, line, note); return row;
  }
  get duoNow() { return this.account.switches?.duo === true ? 'all' : duoMine.on ? 'me' : 'off'; }
  async duo(to) {
    if (this.busy || to === this.duoNow) return; this.busy = 'duo'; this.want = to; $('admin-error').textContent = ''; this.render();
    const live = this.account.switches?.duo === true, r = live === (to === 'all') ? {} : await this.account.setSwitch('duo', to === 'all'); this.busy = null;
    if (r.error) { $('admin-error').textContent = errorText(r.error); this.audio.deny(); } else { duoMine.set(to === 'me'); this.audio.click(); }
    this.render(); this.act.modeChanged();
  }

  // بطولة الأركان: نفس الثلاث حالات
  cupRow() {
    const row = document.createElement('div'), title = document.createElement('b'), note = document.createElement('p'), line = document.createElement('div');
    row.className = 'admin-row'; title.textContent = 'بطولة الأركان'; note.className = 'note'; line.className = 'line direct-pick'; line.setAttribute('role', 'radiogroup'); line.setAttribute('aria-label', title.textContent);
    note.textContent = 'مقفل: يختفي زر البطولة والقائد اللي يتحداك من الرئيسية. أنا بس: تطلع لك في هالجهاز بس، وجوائزها ولقبها تنحسب لك. الكل: تطلع لكل اللاعبين. ولقب «ركن» يبقى للي أخذه حتى لو قفلتها.';
    this.cups = [['off', 'مقفل'], ['me', 'أنا بس'], ['all', 'الكل']].map(([to, name]) => { const b = document.createElement('button'); b.className = 'btn'; b.textContent = name; b.dataset.to = to; b.id = `cup-${to}`; b.setAttribute('role', 'radio'); b.onclick = () => this.cup(to); return b; });
    line.append(...this.cups); row.append(title, line, note); return row;
  }
  get cupNow() { return this.account.switches?.cup === true ? 'all' : cupMine.on ? 'me' : 'off'; }
  async cup(to) {
    if (this.busy || to === this.cupNow) return; this.busy = 'cup'; this.want = to; $('admin-error').textContent = ''; this.render();
    const live = this.account.switches?.cup === true, r = live === (to === 'all') ? {} : await this.account.setSwitch('cup', to === 'all'); this.busy = null;
    if (r.error) { $('admin-error').textContent = errorText(r.error); this.audio.deny(); } else { cupMine.set(to === 'me'); this.audio.click(); }
    this.render(); this.act.modeChanged();
  }

  // الاتصال المباشر له ثلاث حالات بدل مفتاح
  directRow() {
    const row = document.createElement('div'), title = document.createElement('b'), note = document.createElement('p'), line = document.createElement('div');
    row.className = 'admin-row'; title.textContent = 'الاتصال المباشر بين الأجهزة'; note.className = 'note'; line.className = 'line direct-pick'; line.setAttribute('role', 'radiogroup'); line.setAttribute('aria-label', title.textContent);
    note.textContent = 'رسائل الجولة تمشي بين الجهازين على طول وتخفف على السيرفر. وإذا ما ضبط بينهم أو انقطع، ترجع على السيرفر لحالها. ومع الاتصال المباشر يقدر الخصم الخبير يعرف عنوان الإنترنت حق خصمه. التغيير يمشي من الجولة الجاية.';
    this.picks = [['off', 'مقفل'], ['friends', 'الأصدقاء بس'], ['all', 'الكل']].map(([to, name]) => { const b = document.createElement('button'); b.className = 'btn'; b.textContent = name; b.dataset.to = to; b.id = `direct-${to}`; b.setAttribute('role', 'radio'); b.onclick = () => this.pick(to); return b; });
    this.links = document.createElement('p'); this.links.id = 'admin-links'; this.links.className = 'note'; line.append(...this.picks); row.append(title, line, note, this.links); return row;
  }

  async pick(to) {
    if (this.busy || to === this.account.direct) return; this.busy = 'link'; this.want = to; $('admin-error').textContent = ''; this.render();
    const r = await this.account.setDirect(to); this.busy = null;
    if (r.error) { $('admin-error').textContent = errorText(r.error); this.audio.deny(); } else this.audio.click();
    this.render();
  }

  get allowed() { return this.account.state === 'ready' && this.account.me.admin === true; }

  async flip(key, on) {
    if (this.busy) return; this.busy = key; this.want = on; $('admin-error').textContent = ''; this.render();
    const r = await this.account.setSwitch(key, on); this.busy = null;
    if (r.error) { $('admin-error').textContent = errorText(r.error); this.audio.deny(); } else this.audio.click();
    this.render();
  }

  // كم جولة اليوم مشت مباشرة، وكم عن طريق السيرفر
  async count() {
    if (!this.allowed || !this.links.checkVisibility() || performance.now() - (this.counted ?? -1e9) < 15000) return;
    this.counted = performance.now(); const r = await this.account.call('admin_links', {}); if (r.error) return;
    this.links.textContent = `جولات اليوم: مباشرة ${r.direct}، عن طريق السيرفر ${r.server}، بدأت مباشرة وانقطعت ${r.fell}`;
  }

  render() {
    this.count();
    const ok = mode.boss = this.allowed; document.body.classList.toggle('admin-mode', mode.live); $('mode-on').checked = mode.on; $('mode-state').textContent = mode.on ? 'شغّال' : 'مقفل'; $('mode-state').classList.toggle('on', mode.on); $('mode-play').hidden = !mode.on; if (!!this.was !== mode.live) { this.was = mode.live; this.act.apply(); } for (const e of document.querySelectorAll('.admin-only')) e.hidden = !ok; if (!ok) return;
    const link = this.busy === 'link' ? this.want : this.account.direct;
    for (const b of this.picks) { const on = b.dataset.to === link; b.classList.toggle('primary', on); b.setAttribute('aria-checked', on); b.disabled = !!this.busy; }
    const duo = this.busy === 'duo' ? this.want : this.duoNow;
    for (const b of this.duos) { const on = b.dataset.to === duo; b.classList.toggle('primary', on); b.setAttribute('aria-checked', on); b.disabled = !!this.busy; }
    const cup = this.busy === 'cup' ? this.want : this.cupNow;
    for (const b of this.cups) { const on = b.dataset.to === cup; b.classList.toggle('primary', on); b.setAttribute('aria-checked', on); b.disabled = !!this.busy; }
    for (const [key, { box, state }] of Object.entries(this.boxes)) {
      const mine = this.busy === key, on = mine ? this.want : this.account.switches?.[key] !== false;
      box.checked = on; box.disabled = !!this.busy; state.textContent = mine ? 'لحظة…' : on ? 'شغّالة عند الكل' : 'مقفلة عند الكل'; state.classList.toggle('on', on && !mine);
    }
  }
}

// شف النهاية على طول: من صفحة الأدمن تبدأ جولة ضد البوت وتنهيها، ومن داخل الجولة تنهيها مكانها.
// ما تشتغل في جولة ضد لاعب حقيقي، وما تنحسب فيها نقاط ولا عملات ولا مهام.
export const canTest = (game) => game.mode === 'bot' && !game.random && !game.training && !game.ended;
// how: win أو lose أو draw. kind: سلاح الضربة، أو MORALE للمعنويات، أو RUINS لقاعدة كلها ركام
export function testEnd(game, how, kind = 'MISSILE') {
  const won = how === 'win';
  const end = () => {
    const S = game.state, side = won ? 'enemy' : 'player'; if (S.phase !== 'battle' || !canTest(game)) return false;
    const D = S.sides[side], A = S.sides[won ? 'player' : 'enemy'], tent = D.general, up = won ? 'player' : 'enemy'; game.setMenu(false); S.tested = true;
    if (how === 'draw') { A.morale = D.morale; S.finish(null, 'draw'); return true; }
    if (kind === 'MORALE') { D.morale = Math.min(D.morale, 34); A.morale = Math.max(A.morale, 72); S.finish(up, 'morale'); return true; }
    if (kind === 'RUINS') { for (const s of D.slots) if (s.status === 'active' || s.status === 'building') { s.status = 'ruins'; s.destroyed = true; s.hp = s.ready = s.buildLeft = s.cooldown = 0; } if (D.air.status !== 'none') Object.assign(D.air, { status: 'ruins', hp: 0, buildLeft: 0 }); S.finish(up, 'wiped'); return true; }
    S.sides[side].tents[tent].destroyed = true; S.finish(won ? 'player' : 'enemy', 'general', { tent, kind }); return true;
  };
  if (end()) return;
  clearInterval(testEnd.timer); game.openSetup('bot'); game.setupScreen.ready(); let left = 300;
  testEnd.timer = setInterval(() => { if (end() || --left < 0 || !document.getElementById('home').classList.contains('hidden')) clearInterval(testEnd.timer); }, 100);
}
