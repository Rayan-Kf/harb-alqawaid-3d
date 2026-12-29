// قوانين 2 ضد 2: قائدين في قاعدة وحدة، لكل واحد محفظته وخيمته. الأسلحة مشتركة، والمطار فيه طيارتين.
// كل شي ثاني نفس الجولة العادية في state.js، وهنا الفرق بس.
import { GAME_RULES as R, TYPES, TYPE_INFO, SIDES } from './rules.js';
import { GameState } from './state.js';
import { StrategicBotAI } from './bot.js';
import { StrategicBotAI as OldBotAI } from './bot-old.js';
import { other, JET2 } from './layout.js';

export const DUO_RULES = {
  REVIVES: 1,          // لكل فريق إنعاش واحد في الجولة
  DOWN: 60,            // المصاب ينتظر خويه دقيقة، وبعدها يموت
  REVIVE: 15,          // مدة الإنعاش نفسه
  HEAD_BOUNTY: 40, HEAD_MORALE: 10,
  GIVE: [20, 50, 100], // تحويل فلوس لخويك
  START_SLOTS: [[0, 1, 2, 6, 7, 8], [3, 4, 5, 9, 10, 11]], // كل قائد يعبّي ست خانات من جهته
};
// رسايل سريعة بين الخويان. الرقم هو اللي ينرسل
export const SIGNALS = ['أنا على الدفاع', 'أنا على الهجوم', 'اهجم الحين', 'احتاج فلوس', 'ابنِ دفاع جوي', 'ابنِ رادار', 'جهّز الطائرة', 'تمام'];
const D2 = DUO_RULES, FREE = new Set(['TENT', 'SURRENDER', 'PING']); // اللي يقدر عليه المصاب

const swap = (a) => { for (const k of ['jet', 'left', 'rushed']) { const v = a[k]; a[k] = a.b[k]; a.b[k] = v; } };

export class DuoState extends GameState {
  constructor(o = {}) {
    super(o); this.view = { player: 0, enemy: 0 }; // أي قائد نقرأ محفظته وخيمته الحين
    for (const side of SIDES) {
      const s = this.sides[side], me = this; delete s.money; delete s.general;
      s.heads = [0, 1].map(() => ({ tent: -1, money: R.ECONOMY.START, status: 'up', left: 0, healing: 0, ready: false, quit: false }));
      s.revives = D2.REVIVES; s.air.b = { jet: 'none', left: 0, rushed: false };
      Object.defineProperty(s, 'money', { enumerable: true, get: () => s.heads[me.view[side]].money, set: (v) => { s.heads[me.view[side]].money = v; } });
      Object.defineProperty(s, 'general', { enumerable: true, get: () => s.heads[me.view[side]].tent, set: (v) => { s.heads[me.view[side]].tent = v; } });
    }
  }

  // نفّذ شي باسم قائد معيّن
  as(side, who, fn) { const old = this.view[side]; this.view[side] = who; try { return fn(); } finally { this.view[side] = old; } }
  head(side, who) { return this.sides[side].heads[who]; }
  up(side) { return this.sides[side].heads.filter((h) => h.status === 'up').length; }

  apply(side, action, who = this.view[side]) {
    const h = this.head(side, who); if (!h) return { ok: false, reason: 'أمر غير معروف' };
    if (this.phase === 'battle' && h.status !== 'up' && !FREE.has(action.type)) return { ok: false, reason: h.status === 'dead' ? 'قائدك مات، وخويك يكمّل' : 'قائدك مصاب، انتظر خويك ينعشك' };
    return this.as(side, who, () => { this.who = who; const r = super.apply(side, action); if (r.proj) r.proj.who = who; this.who = null; return r; });
  }

  // الدخل لكل واحد. مكافأة الضربة للي أطلقها، ومكافأة الصد بالنص
  earn(side, amount) {
    const s = this.sides[side], pay = (w, n) => this.as(side, w, () => super.earn(side, n));
    if (this.paid?.side === side) { pay(this.paid.who, amount); return; }
    const n = this.income ? amount : Math.ceil(amount / 2); s.heads.forEach((h, w) => { if (h.status !== 'dead') pay(w, n); });
  }
  update(dt) {
    super.update(dt); if (this.phase !== 'battle') return;
    for (const side of SIDES) this.sides[side].heads.forEach((h, w) => {
      if (h.status !== 'hurt') return;
      if (h.healing > 0) { h.healing -= dt; if (h.healing <= 0) this.stand(side, w); return; }
      h.left -= dt; if (h.left <= 0) this.die(side, w);
    });
  }
  updateSide(side, dt) {
    super.updateSide(side, dt); const a = this.sides[side].air;
    if (a.status === 'active' && a.b.left > 0) { a.b.left -= dt * (a.b.rushed ? R.RUSH : 1); if (a.b.left <= 0) { a.b.left = 0; a.b.jet = 'ready'; this.emit('jet_ready', { side, n: 1 }); } }
  }

  // ---------- التجهيز ----------
  act_SETUP(side, { general, platforms }) {
    const s = this.sides[side], w = this.who ?? 0, h = s.heads[w];
    if (!Array.isArray(platforms) || platforms.length !== R.START_PLATFORMS) return { ok: false, reason: 'لازم تختار 6 منصات' };
    for (const t of platforms) if (!TYPE_INFO[t]) return { ok: false, reason: 'نوع غير معروف' }; else if (platforms.filter((x) => x === t).length > R.MAX_PER_TYPE / 2) return { ok: false, reason: 'كل قائد يختار 3 منصات من نفس النوع بالكثير' };
    if (!(general >= 0 && general < R.TENTS)) return { ok: false, reason: 'اختر خيمتك' };
    if (s.heads[1 - w].tent === general) return { ok: false, reason: 'خويك في هالخيمة، اختر غيرها' };
    h.tent = general; platforms.forEach((t, i) => this.placePlatform(side, D2.START_SLOTS[w][i], t));
    h.ready = true; s.ready = s.heads.every((x) => x.ready); return { ok: true };
  }
  act_EXPAND() { return { ok: false, reason: 'القاعدة كاملة' }; } // كل الخانات مفتوحة من البداية

  // ---------- القائدين ----------
  headDown(att, def, tent, p) {
    const D = this.sides[def], w = D.heads.findIndex((h) => h.tent === tent && h.status === 'up'); if (w < 0) return false;
    const h = D.heads[w], save = D.revives > 0 && this.up(def) > 1, last = this.up(def) === 1 || D.heads.every((x) => x.status !== 'up' || x.tent === tent);
    this.sides[att].knowledge.tents[tent] = 'general'; h.tent = -1;
    if (last) {
      for (const x of D.heads) if (x.status === 'up') x.status = 'dead';
      this.emit('impact', { proj: p, result: 'general', tent, side: def, who: w }); this.finish(att, 'general', { tent, kind: p.kind, who: w }); return true;
    }
    this.earn(att, D2.HEAD_BOUNTY); D.morale = Math.max(0, D.morale - D2.HEAD_MORALE);
    this.emit('impact', { proj: p, result: 'head', tent, side: def, who: w });
    if (save) { h.status = 'hurt'; h.left = D2.DOWN; h.healing = 0; this.emit('head_hurt', { side: def, who: w }); } else this.die(def, w);
    return true;
  }
  die(side, w) {
    const s = this.sides[side], h = s.heads[w], mate = s.heads[1 - w]; h.status = 'dead'; h.left = h.healing = 0;
    mate.money = Math.min(R.ECONOMY.CAP, mate.money + h.money); h.money = 0; // محفظته تروح لخويه
    this.emit('head_dead', { side, who: w });
  }
  freeTents(side, w) { const s = this.sides[side], all = s.tents.filter((t) => !t.destroyed).map((t) => t.index), clear = all.filter((i) => s.heads[1 - w].tent !== i); return clear.length ? clear : all; }
  stand(side, w) {
    const h = this.head(side, w), open = this.freeTents(side, w); h.healing = h.left = 0;
    if (!open.length) { this.die(side, w); return; }
    if (!open.includes(h.tent)) h.tent = open[Math.floor(this.rng() * open.length)];
    h.status = 'up'; this.emit('head_up', { side, who: w });
  }
  act_REVIVE(side) {
    const s = this.sides[side], w = 1 - this.who, h = s.heads[w];
    if (h.status !== 'hurt') return { ok: false, reason: 'خويك مو مصاب' }; if (h.healing > 0) return { ok: false, reason: 'الإنعاش شغّال' };
    if (s.revives < 1) return { ok: false, reason: 'استخدمتوا الإنعاش' };
    s.revives--; h.healing = D2.REVIVE; this.emit('revive', { side, who: w }); return { ok: true };
  }
  // المصاب يختار بالسر وين يرجع
  act_TENT(side, { tent }) {
    const h = this.head(side, this.who); if (h.status !== 'hurt') return { ok: false, reason: 'ما تقدر تنقل الحين' };
    if (!this.freeTents(side, this.who).includes(tent)) return { ok: false, reason: 'اختر خيمة ثانية' }; h.tent = tent; return { ok: true };
  }
  act_GIVE(side, { amount }) {
    const me = this.head(side, this.who), mate = this.head(side, 1 - this.who); if (!D2.GIVE.includes(amount)) return { ok: false, reason: 'مبلغ غير صالح' };
    if (mate.status === 'dead') return { ok: false, reason: 'خويك طلع من الجولة' }; if (me.money < amount) return { ok: false, reason: `تحتاج ${amount}⚡` };
    if (mate.money + amount > R.ECONOMY.CAP) return { ok: false, reason: 'محفظة خويك مليانة' };
    me.money -= amount; mate.money += amount; this.emit('give', { side, who: this.who, amount }); return { ok: true };
  }
  act_PING(side, { id }) { if (!SIGNALS[id]) return { ok: false, reason: 'أمر غير معروف' }; this.emit('ping', { side, who: this.who, id }); return { ok: true }; }
  // الاستسلام لازم يوافق عليه الاثنين
  act_SURRENDER(side) {
    if (this.phase !== 'battle') return { ok: false, reason: 'الجولة مو شغالة' };
    const s = this.sides[side], h = s.heads[this.who]; h.quit = true;
    if (s.heads.every((x) => x.quit || x.status === 'dead' || x.robot)) return super.act_SURRENDER(side);
    this.emit('quit_ask', { side, who: this.who }); return { ok: true, waiting: true };
  }

  // ---------- طيارتين ----------
  // نفس قوانين الطائرة الوحدة: نبدّل خانة الثانية مكان الأولى، ننفّذ، ونرجعها
  jet(side, n, fn) { const a = this.sides[side].air; if (n) swap(a); try { return fn(); } finally { if (n) swap(a); } }
  pick(side, want) { const a = this.sides[side].air; return a.jet === want ? 0 : a.b.jet === want ? 1 : 0; }
  canLaunch(side, kind) { return kind === 'JET' ? this.jet(side, this.pick(side, 'ready'), () => super.canLaunch(side, kind)) : super.canLaunch(side, kind); }
  launchJet(side, target) {
    const n = this.pick(side, 'ready'), r = this.jet(side, n, () => { this.canLaunch = (s, k) => GameState.prototype.canLaunch.call(this, s, k); try { return super.launchJet(side, target); } finally { delete this.canLaunch; } });
    if (r.ok) { r.proj.n = n; if (n) this.reroute(r.proj, true); } return r;
  }
  // الثانية تطلع من الساحة للمدرج، وترجع لمكانها
  reroute(p, start) {
    const w = p.path, out = Math.sign(p.from.z), rz = p.from.z, e = w[w.length - 1];
    if (start) { w[0] = { ...w[0], x: JET2.x, z: rz + out * JET2.z }; w[1] = { ...w[1], x: JET2.x + 13, z: rz + out * 4.5 }; }
    e.x = JET2.x; e.z = rz + out * JET2.z; w.splice(w.length - 1, 0, { t: e.t - 1.1, x: -14, y: 1.3, z: rz + out * 3 });
  }
  abortJet(p) { super.abortJet(p); if (p.n) this.reroute(p, false); }
  updateJet(p, v) { const had = this.projectiles.length; this.jet(p.owner, p.n, () => super.updateJet(p, v)); if (this.projectiles.length > had) this.projectiles[had].who = p.who; }
  interceptHit(itc, p) { return p.kind === 'JET' ? this.jet(p.owner, p.n, () => super.interceptHit(itc, p)) : super.interceptHit(itc, p); }
  act_AIRFIELD(side) { const a = this.sides[side].air, first = a.status === 'none', r = super.act_AIRFIELD(side); if (r.ok && first) a.b.jet = 'ready'; return r; }
  act_BUY_JET(side) { return this.jet(side, this.pick(side, 'lost'), () => super.act_BUY_JET(side)); }
// التسريع: أول طائرة تنتظر وما تسرّعت
  rushInfo(side, what) {
    const one = super.rushInfo(side, what), a = this.sides[side].air; if (what !== 'air' || a.status !== 'active' || (one && !one.rushed)) return one;
    const two = this.jet(side, 1, () => super.rushInfo(side, 'air')); if (two) two.it = a.b; return two && !two.rushed ? two : one || two;
  }

  impact(p) {
    const a = this.sides[other(p.owner)].air, was = a.status; this.paid = p.who != null ? { side: p.owner, who: this.head(p.owner, p.who).status === 'dead' ? 1 - p.who : p.who } : null;
    super.impact(p); this.paid = null;
    if (was !== 'ruins' && a.status === 'ruins' && a.b.jet !== 'flying') { a.b.jet = 'lost'; a.b.left = 0; }
  }
}

// روبوت في فريق: نفس عقل البوت، وفوقه ينعش خويه وما يتضارب معه في الدفاع
const duoBot = (Base) => class extends Base {
  constructor(state, net, o) { super(state, net, o); this.who = o.who; state.head(o.side, o.who).robot = true; }
  // خويه اللاعب كلمه
  hear(id) { if (id === 2) this.nextThink = this.state.time; else if (id === 3) { const h = this.state.head(this.side, this.who), n = [...D2.GIVE].reverse().find((x) => h.money >= x + 60); if (n) this.act({ type: 'GIVE', amount: n }); } }
  mate() { return this.state.head(this.side, 1 - this.who); }
  setup() {
    const open = this.state.sides[this.side].tents.map((t) => t.index).filter((i) => i !== this.mate().tent);
    this.act({ type: 'SETUP', general: open[Math.floor(this.rng() * open.length)], platforms: this.six() });
  }
  // منصات خطته الأربع، ويكمّلها لست بدون ما يزيد عن منصتين من نوع
  six() {
    const l = [...this.plan.start], T = TYPES; for (const t of [T.AIR_DEFENSE, T.MISSILE_LAUNCHER, T.DRONE_PAD, T.RADAR, T.AIR_DEFENSE]) if (l.length < R.START_PLATFORMS && l.filter((x) => x === t).length < 2) l.push(t); return l;
  }
  update(dt) {
    const S = this.state; if (S.phase !== 'battle' || S.head(this.side, this.who).status !== 'up') return;
    const m = this.mate();
    if (m.status === 'hurt' && !m.healing && S.sides[this.side].revives > 0) { this.saveAt ??= S.time + this.rand(1.5, 5); if (S.time >= this.saveAt) { this.saveAt = null; this.act({ type: 'REVIVE' }); } } else this.saveAt = null;
    S.as(this.side, this.who, () => super.update(dt));
  }
  // الدفاع على الروبوت الأول. الثاني يمسكه إذا طاح خويه، وإذا خويه لاعب يخليه له إلا المتأخر
  defend() { const m = this.mate(); if (this.who === 0 || m.status !== 'up' || !m.robot) super.defend(); }
};
export const DuoBot = duoBot(StrategicBotAI), OldDuoBot = duoBot(OldBotAI); // حسب مفتاح «الروبوت يفكر كإنسان»
