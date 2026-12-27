// صفحة القاعدة: تجرّب الشكل على قاعدتك أول، وبعدها تشتريه بعملاتك أو تركّبه.
import { KINDS, ITEMS, itemOf, cleanLook, onSale, kindOpen, isLive } from './base.js';
import { COIN, money, renderMissions } from './missions.js';
import { errorText } from './account.js';
import { mode } from './admin.js';
import { spotOf } from './cover.js';
import { canParade } from './parade.js';

const $ = (id) => document.getElementById(id);
const rest = (ms = 30) => new Promise((r) => setTimeout(r, ms));

// الصورة الكبيرة تقرّب على اللي تختاره، والباقي ينشاف مع القاعدة كلها
const VIEW = { ad: 'ad', rd: 'rd', dp: 'dp', ml: 'ml', jet: 'jet', air: 'air', tent: 'tent', wall: 'wall', mark: 'front' }, CLOSE = new Set(['ad', 'rd', 'dp', 'ml', 'jet', 'air', 'tent', 'wall']);

// صوت كل شي في المتجر. الأسلحة صوتها باسمها، والطائرة صوت مرورها
const WALL = { wall0: 'sack', wall5: 'sack', wall2: 'stone', wall8: 'stone' }, MARK = { mark1: 'truck', mark2: 'track', mark3: 'heli' };
const soundOf = (i) => ({ jet: `${i.id}-pass`, air: 'jet0-pass', wall: WALL[i.id] || 'steel', tent: ['tent2', 'tent3', 'tent9'].includes(i.id) ? 'stone' : 'cloth', mark: MARK[i.id], floor: i.id === 'floor5' ? 'steel' : i.id === 'floor4' ? 'sack' : 'stone', paint: 'spray' }[i.kind] ?? (i.kind === 'mark' ? '' : i.id));

export class Shop {
  // act: { snap(look, kind, w, h) يرسم صورة، audio, go(view) }
  constructor(account, act) {
    this.account = account; this.act = act; this.kind = 'wall'; this.pick = null; this.thumbs = new Map();
const tab = (label, kinds) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.kind = kinds[0]; b.kinds = kinds; b.textContent = label; b.onclick = () => { this.kind = kinds.find(kindOpen) || kinds[0]; this.pick = null; this.sure = false; this.stop(); this.render(); }; return b; }, groups = new Map(); for (const [k, name, group] of KINDS) groups.set(group || name, [...(groups.get(group || name) || []), k]);
    $('shop-tabs').replaceChildren(...[...groups].map(([name, kinds]) => tab(name, kinds))); $('shop-sub').replaceChildren(...KINDS.filter((k) => k[2]).map(([k, name]) => tab(name, [k])));
    $('shop-view').onclick = () => this.toggle(this.chosen);
    $('shop-go').onclick = () => this.submit(); $('shop-open').onclick = () => this.unlock();
    let wide = innerWidth; addEventListener('resize', () => { if (innerWidth === wide && this.running) return; wide = innerWidth; this.seen = ''; this.stop(); if (this.open) this.draw(); });
  }

  get me() { return this.account.state === 'ready' ? this.account.me : null; }
  get worn() { return cleanLook((mode.live && mode.look) || this.me?.base); }
  get chosen() { return this.pick || this.worn[this.kind]; }
  owns(id) { return mode.live || this.bought(id); }
  bought(id) { return itemOf(id).price === 0 || !!this.me?.items?.includes(id); }

  listed(i) { return i.kind === this.kind && onSale(i) && (!i.old || this.bought(i.id)); }

  render() {
    const seen = `${isLive('walls')}${isLive('tents')}${mode.live}`; if (this.mode !== seen) { this.mode = seen; this.seen = ''; this.thumbs.clear(); if (!kindOpen(this.kind)) this.kind = 'mark'; if (this.pick && !onSale(itemOf(this.pick))) this.pick = null; for (const b of $('shop-tabs').children) b.hidden = !b.kinds.some(kindOpen); }
    const coins = this.me?.coins || 0; $('coins').textContent = mode.live ? '∞' : money(coins); renderMissions($('missions-list'), this.me?.missions);
    this.open = $('home').dataset.view === 'base' && !$('home').classList.contains('hidden'); if (!this.open) return;
    for (const b of [...$('shop-tabs').children, ...$('shop-sub').children]) b.setAttribute('aria-pressed', b.kinds.includes(this.kind)); $('shop-sub').hidden = !KINDS.find(([k]) => k === this.kind)[2];
    const shut = [['walls', 'السور'], ['tents', 'المقر']].filter(([k]) => this.account.switches?.[k] === false).map((x) => x[1]); $('shop-lock').hidden = !this.me?.admin || !shut.length; $('shop-shut').textContent = shut.length > 1 ? 'السور والمقر مقفلة عند كل اللاعبين.' : `${shut[0]} مقفل عند كل اللاعبين.`;
    const id = this.chosen, it = itemOf(id), on = this.worn[this.kind] === id, own = this.owns(id), short = it.price - coins, go = $('shop-go');
    $('shop-name').textContent = it.name; $('shop-kind').textContent = KINDS.find(([k]) => k === this.kind)[1];
    go.disabled = this.busy || on || (!!this.me && !own && short > 0); go.classList.toggle('primary', !go.disabled);
    go.innerHTML = this.busy ? 'لحظة…' : on ? 'مركّبة على قاعدتك' : !this.me ? 'سوّ حساب واجمع عملات' : own ? 'ركّبها' : short > 0 ? `باقي لك ${money(short)} ${COIN}` : this.sure ? `متأكد؟ تدفع ${money(it.price)} ${COIN}` : `اشترها بـ ${money(it.price)} ${COIN}`;
    const list = ITEMS.filter((i) => this.listed(i)), sign = `${seen}|${this.kind}|${id}|${this.worn[this.kind]}|${coins}|${this.me?.items}`;
    if (this.sign !== sign) {
      this.sign = sign; this.act.audio.ready(['ad', 'rd', 'dp', 'ml', 'jet'].includes(this.kind) ? list.flatMap((i) => [soundOf(i), i.id]) : list.map(soundOf).filter(Boolean));
      $('shop-list').replaceChildren(...list.map((i) => {
        const b = document.createElement('button'), pic = document.createElement('canvas'); b.type = 'button'; b.dataset.id = i.id; b.className = 'item'; b.setAttribute('aria-pressed', i.id === id); pic.width = 320; pic.height = 200;
        const tag = document.createElement('span'), w = this.worn[this.kind] === i.id; tag.innerHTML = w ? 'مركّبة' : this.bought(i.id) ? 'عندك' : mode.live ? 'مفتوحة' : `${COIN}${money(i.price)}`; tag.className = w ? 'on' : this.owns(i.id) ? 'own' : 'cost';
        const n = document.createElement('b'); n.textContent = i.name; b.append(pic, n, tag); const t = this.thumbs.get(i.id); if (t) pic.getContext('2d').drawImage(t, 0, 0, 320, 200);
        b.onclick = () => { this.pick = i.id; this.sure = false; $('shop-error').textContent = ''; if (canParade(i.kind)) this.toggle(i.id); else this.act.audio.preview(soundOf(i)); this.render(); $('shop-view').parentNode.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }; return b;
      }));
    }
    this.draw();
  }

  // السور والمقر مقفلة عند الكل؟ الأدمن يفتحها من هنا بضغطة
  async unlock() {
    const b = $('shop-open'); b.disabled = true; let bad = '';
    for (const k of ['walls', 'tents']) if (this.account.switches?.[k] === false) { const r = await this.account.setSwitch(k, true); if (r.error) bad = errorText(r.error); }
    b.disabled = false; $('shop-error').textContent = bad; this.act.audio[bad ? 'deny' : 'buildDone'](); this.render();
  }

  // قسم جديد: تشوف القاعدة كلها ثم تقرّب على مكانه. ونفس القسم: القديم يختفي والجديد يطلع مكانه
  show(look, w, h) {
    const c = $('shop-view'), o = $('shop-old'), g = c.getContext('2d'), close = CLOSE.has(this.kind), moved = this.shown !== this.kind, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    for (const e of [c, o]) e.getAnimations().forEach((a) => a.cancel());
    const from = close && moved && !calm ? this.act.snap(look, 'all', w, h) : this.shown && !calm ? c : null;
    if (from) { o.width = w; o.height = h; o.getContext('2d').drawImage(from, 0, 0, w, h); }
    const now = this.act.snap(look, VIEW[this.kind] || 'all', w, h, close ? (this.kind === 'air' ? 0.02 : 0.09) : 0); c.width = w; c.height = h; g.drawImage(now, 0, 0); this.shown = this.kind; if (!from) return;
    if (close && moved) {
      o.style.transformOrigin = spotOf(VIEW[this.kind], w, h).map((v) => `${v}%`).join(' ');
      o.animate([{ transform: 'scale(1)', opacity: 1, easing: 'cubic-bezier(.5, 0, .8, .6)' }, { transform: 'scale(2.4)', opacity: 1, offset: 0.6 }, { transform: 'scale(3.2)', opacity: 0 }], { duration: 950 });
    } else { o.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260 }); if (close) c.animate([{ transform: 'scale(1.07)' }, { transform: 'scale(1)' }], { duration: 420, easing: 'ease-out' }); }
  }

  // ضغطة تشغّل العرض، والثانية توقفه، والثالثة ترجعه. وضغطة على سلاح ثاني تنقل له
  toggle(id) { if (!canParade(itemOf(id).kind)) return; if (this.running === id) this.stop(); else this.celebrate(id); }
  stop() { this.turn = (this.turn || 0) + 1; this.running = null; }
  // العرض: إذا ضغط على السلاح، وبعد الشراء أو التركيب لحاله
  async celebrate(id) {
    const { kind } = itemOf(id), a = this.act.audio; if (this.running === id) return; if (!canParade(kind)) { a.preview(soundOf(itemOf(id)), { over: true }); return; }
    this.stop(); const my = this.turn, here = () => this.turn === my && $('home').dataset.view === 'base' && !$('home').classList.contains('hidden'); this.running = id; a.hush(); a.unlock();
    while (this.drawing) await rest(20); if (!here()) { if (this.turn === my) this.running = null; return; }
    this.drawing = true; for (const e of [$('shop-view'), $('shop-old')]) e.getAnimations().forEach((x) => x.cancel());
    let full = false; try { full = await this.act.parade({ ...this.worn, [kind]: id }, kind, id, $('shop-view'), (s, o) => a.preview(s, { ...o, over: true }), here); } catch (e) { console.warn(e); }
    // خلص لآخره: تبقى آخر لقطة مكانها، وما نقفز لصورة ثانية
    a.hush(); this.drawing = this.again = false; this.seen = full && this.turn === my && this.chosen === id ? this.keyOf() : ''; if (this.turn === my) this.running = null; if (!this.running) this.render();
  }

  keyOf() { return JSON.stringify({ ...this.worn, [this.kind]: this.chosen }) + this.kind + this.act.color(); }
  // الصورة الكبيرة أول، وبعدها صور القطع وحدة وحدة عشان ما تعلّق الصفحة
  async draw() {
    const look = { ...this.worn, [this.kind]: this.chosen }, key = this.keyOf(); if (this.tint !== this.act.color()) { this.tint = this.act.color(); this.thumbs.clear(); }
    if (this.drawing || this.running) { this.again = true; return; } this.drawing = true;
    try {
      if (this.seen !== key) { await rest(); const c = $('shop-view'), w = Math.min(1500, Math.round(c.clientWidth * Math.min(2, devicePixelRatio || 1))) || 900, h = Math.round(w * (c.clientHeight / c.clientWidth || 0.5)); this.show(look, w, h); this.seen = key; }
      for (const i of ITEMS.filter((x) => this.listed(x))) {
        if (this.again || this.running || !this.open || $('home').dataset.view !== 'base') break; if (this.thumbs.has(i.id)) continue;
        await rest(40); const t = this.act.snap(cleanLook({ [i.kind]: i.id }), i.kind, 320, 200); this.thumbs.set(i.id, t); document.querySelector(`#shop-list [data-id="${i.id}"] canvas`)?.getContext('2d').drawImage(t, 0, 0, 320, 200);
      }
    } catch (e) { console.warn(e); }
    this.drawing = false; if (this.again && !this.running) { this.again = false; this.draw(); }
  }

  async submit() {
    const id = this.chosen; if (this.busy) return;
    if (mode.live) { mode.wear({ ...this.worn, [this.kind]: id }); this.pick = null; this.act.wore(); this.act.audio.buildDone(); this.render(); this.celebrate(id); return; } // استعارة، والحساب ما ينلمس
    if (!this.me) { this.act.go('account'); return; }
    if (!this.owns(id) && !this.sure) { this.sure = true; this.render(); return; }
    this.busy = true; this.sure = false; this.render();
    const buy = !this.owns(id), r = await (buy ? this.account.buy(id) : this.account.equip(id));
    this.busy = false; $('shop-error').textContent = r.error ? errorText(r.error) : ''; if (!r.error) { if (buy) this.act.audio.cash(); this.act.audio.buildDone(); this.pick = null; } else this.act.audio.deny();
    this.render(); if (!r.error) this.celebrate(id);
  }
}
