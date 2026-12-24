// صفحة القاعدة: تجرّب الشكل على قاعدتك أول، وبعدها تشتريه بعملاتك أو تركّبه.
import { KINDS, ITEMS, itemOf, cleanLook, onSale, kindOpen, isLive } from './base.js';
import { COIN, money, renderMissions } from './missions.js';
import { errorText } from './account.js';
import { mode } from './admin.js';

const $ = (id) => document.getElementById(id);
const rest = (ms = 30) => new Promise((r) => setTimeout(r, ms));

export class Shop {
  // act: { snap(look, kind, w, h) يرسم صورة، audio, go(view) }
  constructor(account, act) {
    this.account = account; this.act = act; this.kind = 'wall'; this.pick = null; this.thumbs = new Map();
const tab = (label, kinds) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.kind = kinds[0]; b.kinds = kinds; b.textContent = label; b.onclick = () => { this.kind = kinds.find(kindOpen) || kinds[0]; this.pick = null; this.sure = false; this.render(); }; return b; }, groups = new Map(); for (const [k, name, group] of KINDS) groups.set(group || name, [...(groups.get(group || name) || []), k]);
    $('shop-tabs').replaceChildren(...[...groups].map(([name, kinds]) => tab(name, kinds))); $('shop-sub').replaceChildren(...KINDS.filter((k) => k[2]).map(([k, name]) => tab(name, [k])));
    $('shop-go').onclick = () => this.submit();
    addEventListener('resize', () => { this.seen = ''; if (this.open) this.draw(); });
  }

  get me() { return this.account.state === 'ready' ? this.account.me : null; }
  get worn() { return cleanLook((mode.live && mode.look) || this.me?.base); }
  get chosen() { return this.pick || this.worn[this.kind]; }
  owns(id) { return mode.live || this.bought(id); }
  bought(id) { return itemOf(id).price === 0 || !!this.me?.items?.includes(id); }

  render() {
    const seen = `${isLive('walls')}${isLive('tents')}${mode.live}`; if (this.mode !== seen) { this.mode = seen; this.seen = ''; this.thumbs.clear(); if (!kindOpen(this.kind)) this.kind = 'mark'; if (this.pick && !onSale(itemOf(this.pick))) this.pick = null; for (const b of $('shop-tabs').children) b.hidden = !b.kinds.some(kindOpen); }
    const coins = this.me?.coins || 0; $('coins').textContent = mode.live ? '∞' : money(coins); renderMissions($('missions-list'), this.me?.missions);
    this.open = $('home').dataset.view === 'base' && !$('home').classList.contains('hidden'); if (!this.open) return;
    for (const b of [...$('shop-tabs').children, ...$('shop-sub').children]) b.setAttribute('aria-pressed', b.kinds.includes(this.kind)); $('shop-sub').hidden = !KINDS.find(([k]) => k === this.kind)[2];
    const id = this.chosen, it = itemOf(id), on = this.worn[this.kind] === id, own = this.owns(id), short = it.price - coins, go = $('shop-go');
    $('shop-name').textContent = it.name; $('shop-kind').textContent = KINDS.find(([k]) => k === this.kind)[1];
    go.disabled = this.busy || on || (!!this.me && !own && short > 0); go.classList.toggle('primary', !go.disabled);
    go.innerHTML = this.busy ? 'لحظة…' : on ? 'مركّبة على قاعدتك' : !this.me ? 'سوّ حساب واجمع عملات' : own ? 'ركّبها' : short > 0 ? `باقي لك ${money(short)} ${COIN}` : this.sure ? `متأكد؟ تدفع ${money(it.price)} ${COIN}` : `اشترها بـ ${money(it.price)} ${COIN}`;
    const list = ITEMS.filter((i) => i.kind === this.kind && onSale(i)), sign = `${seen}|${this.kind}|${id}|${this.worn[this.kind]}|${coins}|${this.me?.items}`;
    if (this.sign !== sign) {
      this.sign = sign;
      $('shop-list').replaceChildren(...list.map((i) => {
        const b = document.createElement('button'), pic = document.createElement('canvas'); b.type = 'button'; b.dataset.id = i.id; b.className = 'item'; b.setAttribute('aria-pressed', i.id === id); pic.width = 320; pic.height = 200;
        const tag = document.createElement('span'), w = this.worn[this.kind] === i.id; tag.innerHTML = w ? 'مركّبة' : this.bought(i.id) ? 'عندك' : mode.live ? 'مفتوحة' : `${COIN}${money(i.price)}`; tag.className = w ? 'on' : this.owns(i.id) ? 'own' : 'cost';
        const n = document.createElement('b'); n.textContent = i.name; b.append(pic, n, tag); const t = this.thumbs.get(i.id); if (t) pic.getContext('2d').drawImage(t, 0, 0, 320, 200);
        b.onclick = () => { this.pick = i.id; this.sure = false; $('shop-error').textContent = ''; this.act.audio.click(); this.render(); }; return b;
      }));
    }
    this.draw();
  }

  // الصورة الكبيرة أول، وبعدها صور القطع وحدة وحدة عشان ما تعلّق الصفحة
  async draw() {
    const look = { ...this.worn, [this.kind]: this.chosen }, key = JSON.stringify(look) + this.kind + this.act.color(); if (this.tint !== this.act.color()) { this.tint = this.act.color(); this.thumbs.clear(); }
    if (this.drawing) { this.again = true; return; } this.drawing = true;
    try {
      if (this.seen !== key) { await rest(); const c = $('shop-view'), w = Math.min(1500, Math.round(c.clientWidth * Math.min(2, devicePixelRatio || 1))) || 900, h = Math.round(w * (c.clientHeight / c.clientWidth || 0.5)); c.width = w; c.height = h; c.getContext('2d').drawImage(this.act.snap(look, { light: 'night', mark: 'front' }[this.kind] || 'all', w, h), 0, 0); this.seen = key; }
      for (const i of ITEMS.filter((x) => x.kind === this.kind && onSale(x))) {
        if (this.again || !this.open || $('home').dataset.view !== 'base') break; if (this.thumbs.has(i.id)) continue;
        await rest(40); const t = this.act.snap(cleanLook({ [i.kind]: i.id }), i.kind, 320, 200); this.thumbs.set(i.id, t); document.querySelector(`#shop-list [data-id="${i.id}"] canvas`)?.getContext('2d').drawImage(t, 0, 0, 320, 200);
      }
    } catch (e) { console.warn(e); }
    this.drawing = false; if (this.again) { this.again = false; this.draw(); }
  }

  async submit() {
    const id = this.chosen; if (this.busy) return;
    if (mode.live) { mode.wear({ ...this.worn, [this.kind]: id }); this.pick = null; this.act.wore(); this.act.audio.buildDone(); this.render(); return; } // استعارة، والحساب ما ينلمس
    if (!this.me) { this.act.go('account'); return; }
    if (!this.owns(id) && !this.sure) { this.sure = true; this.render(); return; }
    this.busy = true; this.sure = false; this.render();
    const buy = !this.owns(id), r = await (buy ? this.account.buy(id) : this.account.equip(id));
    this.busy = false; $('shop-error').textContent = r.error ? errorText(r.error) : ''; if (!r.error) { if (buy) this.act.audio.cash(); this.act.audio.buildDone(); this.pick = null; } else this.act.audio.deny();
    this.render();
  }
}
