// بوت يفكر مثل الإنسان: ما يغش، يتأخر ويغلط، وعنده خطة ويغيّرها.
// له يد وحدة: يسوي شي واحد في كل لحظة، والضغطة تاخذ وقت، وإذا فتح القمر الصناعي غفل عن الباقي.
// وله عين وحدة: يعرف قاعدة خصمه من آخر مرة فتح فيها القمر الصناعي، والمباني اللي هدها توصله رسالتها.
import { GAME_RULES as R, TYPES } from './rules.js';
import { other, slotPos, baseCenter, dist2D, BASE_Z, DIR } from './layout.js';
import { makeRng } from './state.js';
import { heatStage } from './heat.js';

const ML = TYPES.MISSILE_LAUNCHER, DP = TYPES.DRONE_PAD, RD = TYPES.RADAR, AD = TYPES.AIR_DEFENSE;

const STYLES = {
  balanced: { start: [ML, DP, RD, AD], build: [AD, ML, DP, RD, AD], upgrades: ['RADAR', 'BATTERY_CAPACITY', 'MAG_MISSILE', 'LAUNCH_SPEED', 'RADAR', 'MAG_DRONE', 'BATTERY_RELOAD'], tentBias: 0.6, salvoMin: 2, hold: false, fortifyGeneral: 2 },
  aggressive: { start: [ML, ML, DP, AD], build: [DP, RD, AD, DP], upgrades: ['LAUNCH_SPEED', 'MAG_DRONE', 'MAG_MISSILE', 'RADAR', 'BATTERY_CAPACITY', 'MAG_DRONE'], tentBias: 0.75, salvoMin: 1, hold: false, fortifyGeneral: 2 },
  cautious: { start: [RD, AD, AD, ML], build: [DP, RD, ML, DP], upgrades: ['RADAR', 'BATTERY_CAPACITY', 'BATTERY_RELOAD', 'RADAR', 'MAG_MISSILE', 'MAG_DRONE'], tentBias: 0.45, salvoMin: 3, hold: true, fortifyGeneral: 2 },
  deceptive: { start: [RD, AD, ML, DP], build: [DP, AD, ML, RD], upgrades: ['RADAR', 'MAG_DRONE', 'BATTERY_CAPACITY', 'RADAR', 'LAUNCH_SPEED'], tentBias: 0.55, salvoMin: 3, hold: true, fortifyGeneral: 1 },
};
export const STYLE_NAMES = { balanced: 'متوازن', aggressive: 'مندفع', cautious: 'حذر', deceptive: 'مخادع' };

export class StrategicBotAI {
  constructor(state, net, { side = 'enemy', difficulty = 'field', seed = 7 } = {}) {
    this.state = state; this.net = net; this.side = side;
    this.difficulty = difficulty;
    this.p = R.BOT[difficulty];
    this.rng = makeRng(seed);
    const pool = difficulty === 'training' ? ['balanced'] : ['aggressive', 'cautious', 'deceptive', 'balanced'];
    this.style = pool[Math.floor(this.rng() * pool.length)];
    this.nextThink = 2 + this.rng() * 2;
    this.seen = new Map();
    this.scheduled = [];
    this.task = null; this.handAt = 0; this.lastAim = null;
    this.map = null; // وش يتذكر عن قاعدة خصمه
    this.lastAdapt = 0;
    this.fakeDone = 0;
  }

  get plan() { return STYLES[this.style]; }
  get says() { return STYLE_NAMES[this.style]; }
  rand(a, b) { return a + this.rng() * (b - a); }
  me() { return this.state.sides[this.side]; }
  foe() { return this.state.sides[other(this.side)]; }
  act(action) {
    const r = this.net.dispatch(this.side, action, this.who);
    if (this.state.phase === 'battle') this.handAt = this.state.time + this.rand(...this.p.hand);
    return r;
  }

  // ---------- العين ----------
  // يفتح القمر الصناعي ويشوف القاعدة مثل ما هي الحين
  look() {
    const f = this.foe();
    this.map = { slots: f.slots.map((s) => ({ index: s.index, type: s.type, status: s.status, hp: s.hp, uid: s.uid, hot: heatStage(s) })), air: { status: f.air.status, uid: f.air.uid }, at: this.state.time };
  }
  // اللي يعرفه عن خصمه: ذاكرته، ومعها اللي انهدم لأن رسالته توصل للكل. والمعنويات والخيام المدمّرة ظاهرة للاعبين
  recall() {
    if (!this.map) this.look();
    const f = this.foe(), m = this.map;
    for (const s of m.slots) { const now = f.slots[s.index]; if (now && (now.status === 'ruins' || now.status === 'empty')) s.status = now.status; else if (now && now.uid === s.uid) s.hp = now.hp; }
    if (f.air.status === 'ruins' || f.air.status === 'none') m.air.status = f.air.status;
    return { slots: m.slots, air: m.air, tents: f.tents, morale: f.morale };
  }
  knownAD() { return this.recall().slots.filter((s) => s.type === AD && s.status === 'active').length; }

  // ---------- اليد ----------
  get busy() { return !!this.task || this.state.time < this.handAt; }
  // الإطلاق: يفتح القمر الصناعي ويختار الهدف ويضغط، وهذا ياخذ وقت. ونفس الهدف مرة ثانية أسرع
  fire(kind, target) {
    if (!this.state.canLaunch(this.side, kind).ok) return false;
    const same = this.lastAim && this.lastAim.kind === target.kind && this.lastAim.index === target.index && this.state.time - this.lastAim.at < 12;
    this.task = { kind, target, at: this.state.time + this.rand(...this.p.look) * (same ? 0.55 : 1) };
    return true;
  }
  finish() {
    const S = this.state, { kind, target } = this.task;
    if (S.time < this.task.at) return;
    this.task = null;
    if (S.validTarget(this.side, target)) this.act({ type: 'LAUNCH', kind, target });
    this.lastAim = { ...target, at: S.time };
  }

  setup() {
    const st = this.plan;
    const general = Math.floor(this.rng() * R.TENTS);
    this.act({ type: 'SETUP', general, platforms: [...st.start] });
  }

  update(dt) {
    const S = this.state;
    if (S.phase !== 'battle') return;
    const guard = !S.autoDefense || !S.hasRadar(this.side); // حتى مع الدفاع الآلي يساعد بعينه إذا راداره طاح
    if (guard) this.defend();
    if (this.task) return this.finish();
    if (this.busy) return;
    this.runScheduled();
    if (this.busy || S.time < this.nextThink) return;
    // إذا فيه شي جاي عليه، يخلص دفاعه أول
    if (guard && this.worried) { this.nextThink = S.time + this.rand(...this.p.hand); return; }
    this.nextThink = S.time + this.rand(...this.p.think);
    this.think();
    if (this.rng() < 0.3) this.nextThink = Math.min(this.nextThink, S.time + this.rand(...this.p.hand) * 1.5); // أحياناً يسوي شيئين ورا بعض
  }

  // ---------- الدفاع اليدوي ----------
  // بدون رادار: مثل اللاعب، يضغط على مكان قدّام الهدف. يحسبه بعينه فيغلط، والسريع يغلط فيه أكثر
  aimAt(p, m) {
    const S = this.state, bat = S.pickBattery(this.side, p.pos); if (!bat) return null;
    const from = slotPos(this.side, bat.index); let dur = R.BATTERY.INTERCEPTOR_FLIGHT, at = p.pos;
    for (let i = 0; i < 4; i++) { const t = p.t + dur / p.dur; if (t > 0.97) return null; at = S.projPosAt(p, t); dur = Math.max(R.BATTERY.INTERCEPTOR_FLIGHT, dist2D(from, at) / R.BATTERY.JET_CHASE_SPEED); }
    const x = at.x, f = (at.z - BASE_Z[this.side]) * DIR[this.side];
    if (Math.hypot(x, f) > R.AIM.REACH - 8) return null;
    // أول ضغطة تقدير، والثانية يصحح فيها شوي
    const off = this.p.miss * (p.kind === 'DRONE' ? 0.55 : 1) * (m.shots ? 0.8 : 1), g = () => (this.rng() + this.rng() + this.rng() - 1.5) * 2 * off;
    return { x: x + g() * 0.7, f: f + g(), dur };
  }

  eyeing() {
    const S = this.state, base = baseCenter(this.side);
    return S.projectiles.filter((p) => p.owner !== this.side && S.isThreat(p) && (p.kind !== 'JET' || S.jetOut(p)) && dist2D(p.pos, base) <= R.AIM.EYE[p.kind]);
  }

  defend() {
    const S = this.state, eye = !S.hasRadar(this.side);
    const threats = eye ? this.eyeing() : S.threatsFor(this.side).filter((p) => p.kind !== 'JET' || p.inReach); // البعيدة يشوفها وما يقدر عليها
    const info = S.radarInfo(this.side);
    const ready = S.activeOf(this.side, AD).reduce((n, b) => n + b.ready, 0);
    const blind = S.activeOf(this.side, RD).length === 0 ? 1.4 : 1; // بدون رادار يدوّر الهدف بعينه في السما
    const open = [], hot = S.activeOf(this.side, AD).some((b) => heatStage(b) === 2);
    for (const p of threats) {
      let m = this.seen.get(p.id);
      if (!m) {
        // ولو لمحه في السما قبل ما يطلع في راداره، يكون مستعد له
        // الرادار الضعيف يطلّع علامة ؟ بس، فيخمّن السلاح من سرعته، وبعد ثواني يتأكد
        const real = info >= 1 || this.rng() < this.p.read;
        m = { decideAt: S.time + this.rand(...this.p.reaction) * blind + (info >= 1 || (!eye && this.rng() < this.p.spot) ? 0 : 0.6), fooled: this.rng() < this.p.fooled, sureAt: S.time + (real ? 0 : this.rand(2.5, 4)), guess: real ? p.kind : p.kind === 'DRONE' ? 'MISSILE' : 'DRONE', drop: this.rng() < this.p.drop, missed: eye && this.rng() > this.p.spot };
        this.seen.set(p.id, m);
      }
      if (info >= 1 || S.time >= m.sureAt) m.guess = p.kind;
      if (eye && m.missed) continue; // ما انتبه له، مثل أي لاعب
      if (p.engaged === 0 || m.again) open.push([p, m]);
    }
    const heavy = open.filter(([p, m]) => m.guess === 'MISSILE' && p.engaged === 0).length;
    // الأخطر أول: الثقيل، ثم اللي رايح لخيمة قائده إذا راداره يبيّن الهدف، ثم الأقرب
    const fear = ([p, m]) => (m.guess === 'DRONE' ? 0 : 4) + (info >= 2 && p.target?.kind === 'tent' && p.target.index === this.me().general ? 3 : 0) + (p.t || 0) * 2;
    const want = open.filter(([p, m]) => {
      if (S.time < m.decideAt) return false;
      if (eye && !this.aimAt(p, m)) return false; // للحين بعيد، أو فات وقته
      if (m.again) return ready > 0;
      if (m.guess === 'JET' && p.leaveAt) return this.difficulty !== 'training' && ready >= (this.difficulty === 'elite' ? 3 : 4); // يصيدها وهي راجعة إذا عنده فايض
      return m.guess !== 'DRONE' || m.fooled || ready - heavy >= (hot ? 4 : 2); // بطاريته حامية؟ يوفّر للثقيل
    }).sort((a, b) => fear(b) - fear(a));
    this.worried = want.length > 0 && ready > 0;
    if (!this.worried) return;
    // فاتح القمر الصناعي وسمع الإنذار: يا يترك هجمته ويرجع يدافع، يا يكمّلها ويتأخر
    if (this.task) { if (!want.some(([, m]) => m.drop && m.guess !== 'DRONE')) return; this.task = null; this.handAt = Math.max(this.handAt, S.time + this.rand(...this.p.hand) * 0.6); }
    if (S.time < this.handAt) return;
    const [p, m] = want[0];
    const aim = eye && this.aimAt(p, m);
    if (aim) this.act({ type: 'AIM', x: aim.x, f: aim.f }); else this.act({ type: 'INTERCEPT', targetId: p.id });
    // على الثقيل يضغط مرة ثانية إذا عنده فايض. ولو طاش الاعتراض يرجع يفكر بعد شوي
    m.again = !m.again && m.guess !== 'DRONE' && !p.leaveAt && this.difficulty !== 'training' && ready >= R.BATTERY.DOUBLE_TAP_MIN;
    m.shots = (m.shots || 0) + 1;
    m.decideAt = S.time + (m.again ? 0 : (aim ? aim.dur : 0) + this.rand(...this.p.reaction) * 0.8 + 0.4);
    if (this.seen.size > 200) this.seen.clear();
  }

  // ---------- التفكير ----------
  think() {
    const S = this.state;
    if (this.p.adapt && S.time - this.lastAdapt > 60) this.adapt();
    const opening = S.time < 40;
    const order = opening
      ? [() => this.fortify(), () => this.attack(), () => this.restock(), () => this.upgrade()]
      : [() => this.restock(), () => this.rebuildOrBuild(), () => this.airfield(), () => this.rush(), () => this.airStrike(), () => this.attack(), () => this.upgrade(), () => this.fortify(), () => this.expand()];
    for (const step of order) if (step()) return;
  }

  adapt() {
    const S = this.state;
    this.lastAdapt = S.time;
    const me = this.me(), foe = this.foe();
    const lost = me.slots.filter((s) => s.status === 'ruins').length;
    if (me.morale < foe.morale - 8 && this.style !== 'aggressive') this.style = 'aggressive';
    else if (lost >= 2 && this.style === 'aggressive') this.style = 'cautious';
  }

  reserve() {
    // البوت الذكي يخلّي فلوس احتياط عشان يعيد بناء دفاعه لو انضرب
    const base = this.state.time > this.state.doubleAt ? 40 : 70;
    return this.difficulty === 'training' ? base : base + 60;
  }

  restock() {
    const S = this.state, me = this.me();
    for (const kind of ['MISSILE', 'DRONE']) {
      const m = me.mags[kind];
      const launcher = kind === 'MISSILE' ? ML : DP;
      if (m.restockLeft > 0 || S.activeOf(this.side, launcher).length === 0) continue;
      const cap = S.magCapacity(this.side, kind);
      const price = S.refillPrice(this.side, kind);
      const low = m.ammo === 0 || (m.ammo <= cap / 3 && me.money > price + 200);
      if (low && me.money >= price) return this.act({ type: 'RESTOCK', kind }).ok;
    }
    return false;
  }

  rebuildOrBuild() {
    const S = this.state, me = this.me();
    const st = this.plan;
    // الركام أول لأن إعادة بنائه أرخص
    const free = me.slots.filter((s) => s.status === 'empty' || (s.status === 'ruins' && !s.rebuilt)).sort((a, b) => S.buildPrice(a) - S.buildPrice(b));
    if (free.length === 0 || me.money < S.buildPrice(free[0])) return false;
    // أول شي يرجّع الأساسيات: دفاع ورادار ومنصة إطلاق
    const essentials = [AD, RD, ML];
    for (const t of essentials) {
      if (S.countType(this.side, t) === 0) return this.act({ type: 'BUILD', slot: free[0].index, platform: t }).ok;
    }
    if (me.money < S.buildPrice(free[0]) + this.reserve() * 0.5) return false;
    const late = S.time > 120 ? [ML, DP, ML, DP] : [];
    for (const t of [...late, ...st.build]) {
      if (S.countType(this.side, t) < R.MAX_PER_TYPE) {
        return this.act({ type: 'BUILD', slot: free[0].index, platform: t }).ok;
      }
    }
    return false;
  }

  // المطار: يبنيه إذا أساسياته واقفة، ويرجّعه ويشتري طيارة بدال الساقطة
  // البوت الذكي يسرّع إذا فلوسه زايدة
  rush() {
    const S = this.state, me = this.me();
    if (this.difficulty !== 'elite') return false;
    for (const what of ['air', ...me.slots.map((s) => s.index)]) { const r = S.rushInfo(this.side, what); if (r && !r.rushed && r.left > 8 && me.money > r.price + 260) return this.act({ type: 'RUSH', what }).ok; }
    return false;
  }

  airfield() {
    const S = this.state, me = this.me(), a = me.air;
    const from = R.AIR.OPEN_AT + { training: 90, field: 25, elite: 0 }[this.difficulty];
    if (S.time < from || S.timeLeft() < 60) return false;
    if (S.countType(this.side, AD) === 0 || S.countType(this.side, ML) === 0) return false;
    const spare = this.reserve() * 0.5;
    if (a.status === 'none' && me.money >= R.AIR.PRICE + spare) return this.act({ type: 'AIRFIELD' }).ok;
    if (a.status === 'ruins' && me.money >= R.AIR.REBUILD + spare) return this.act({ type: 'AIRFIELD' }).ok;
    if (a.status === 'active' && a.jet === 'lost' && me.money >= R.AIR.NEW_JET + spare) return this.act({ type: 'BUY_JET' }).ok;
    return false;
  }

  // الغارة: قنبلتها تهد الخيمة المحصّنة، فيبدأ باللي صمدت. والذكي يشغل الدفاع بمسيّرات قبلها
  airStrike() {
    const S = this.state, me = this.me();
    if (!S.canLaunch(this.side, 'JET').ok || me.money < R.AIR.SORTIE + 40) return false;
    this.look(); const foe = this.recall();
    const known = me.knowledge.tents;
    const held = foe.tents.filter((t) => !t.destroyed && known[t.index] === 'survived');
    const target = held.length && this.rng() < 0.85 ? { kind: 'tent', index: held[0].index } : this.chooseTarget();
    if (!target) return false;
    const mD = me.mags.DRONE;
    if (this.scheduled.length === 0 && this.rng() < this.p.salvo && mD.ammo >= 2 && S.canLaunch(this.side, 'DRONE').ok) {
      const n = Math.min(mD.ammo, 3), gap = S.launchCooldown(this.side, 'DRONE') * 0.55;
      for (let i = 0; i < n; i++) this.scheduled.push({ at: S.time + i * gap, kind: 'DRONE', target, until: S.time + 20 });
      this.scheduled.push({ at: S.time + 2 + gap, kind: 'JET', target, until: S.time + 12 });
      return true;
    }
    return this.fire('JET', target);
  }

  expand() {
    const S = this.state, me = this.me();
    if (me.expanded || S.time < 150 || me.money < R.COSTS.EXPAND + 150) return false;
    const used = me.slots.filter((s) => s.status === 'active' || s.status === 'building').length;
    if (used < R.SLOTS) return false;
    return this.act({ type: 'EXPAND' }).ok;
  }

  upgrade() {
    const S = this.state, me = this.me();
    for (const what of this.plan.upgrades) {
      const info = S.upgradeInfo(this.side, what);
      if (!info) continue;
      if (me.money >= info.price + this.reserve()) return this.act({ type: 'UPGRADE', what }).ok;
      return false;
    }
    return false;
  }

  fortify() {
    const S = this.state, me = this.me();
    if (me.money < 60 + (S.time < 40 ? 0 : this.reserve())) return false;
    const st = this.plan;
    const g = me.tents[me.general];
    if (g.level < st.fortifyGeneral && !g.damaged) {
      if (this.act({ type: 'FORTIFY', tent: me.general }).ok) return true;
    }
    if (this.fakeDone < 2 && this.rng() < this.p.fakeFortify * 0.5) {
      const decoys = me.tents.filter((t) => t.index !== me.general && !t.damaged && !t.destroyed && t.level === 0);
      if (decoys.length && S.fortifiedCount(this.side) < R.MAX_FORTIFIED_TENTS - (g.level ? 0 : 1)) {
        const d = decoys[Math.floor(this.rng() * decoys.length)];
        if (this.act({ type: 'FORTIFY', tent: d.index }).ok) { this.fakeDone++; return true; }
      }
    }
    return false;
  }

  // ---------- الهجوم ----------
  chooseTarget() {
    const S = this.state, foe = this.recall(), me = this.me();
    const st = this.plan;
    const early = S.time < 100;
    const defenses = foe.slots.filter((s) => (s.status === 'active' || s.status === 'building') && (s.type === AD || s.type === RD));
    const enemyAD = defenses.filter((s) => s.type === AD).length;
    let tentBias = early ? st.tentBias * 0.6 : st.tentBias;
    // الذكي يكسر الدفاع الجوي أول، وبعدها يركز على الخيام
    if (this.difficulty !== 'training') tentBias = enemyAD > 0 ? tentBias * 0.5 : 0.95;
    const goTents = this.rng() < tentBias;
    if (!goTents && defenses.length) {
      const ad = defenses.filter((s) => s.type === AD);
      const pick = (ad.length && this.rng() < 0.7 ? ad : defenses);
      return { kind: 'slot', index: pick[Math.floor(this.rng() * pick.length)].index };
    }
    if (foe.air.status === 'active' && this.rng() < (this.difficulty === 'training' ? 0.08 : 0.2)) return { kind: 'air', index: 0 };
    const alive = foe.tents.filter((t) => !t.destroyed);
    if (alive.length === 0) return null;
    const known = me.knowledge.tents;
    const survived = alive.filter((t) => known[t.index] === 'survived');
    const trust = this.difficulty === 'elite' ? 0.65 : this.difficulty === 'field' ? 0.45 : 0.2;
    if (survived.length && this.rng() < trust) return { kind: 'tent', index: survived[0].index };
    const unknown = alive.filter((t) => known[t.index] !== 'survived');
    const pool = unknown.length ? unknown : alive;
    return { kind: 'tent', index: pool[Math.floor(this.rng() * pool.length)].index };
  }

  attack() {
    const S = this.state, me = this.me();
    const st = this.plan;
    if (!S.canLaunch(this.side, 'MISSILE').ok && !S.canLaunch(this.side, 'DRONE').ok) return false;
    this.look();
    const target = this.chooseTarget();
    if (!target) return false;
    const mM = me.mags.MISSILE, mD = me.mags.DRONE;
    const canM = S.canLaunch(this.side, 'MISSILE').ok;
    const canD = S.canLaunch(this.side, 'DRONE').ok;
    // الحذر يجمع ذخيرة ويهجم مرة وحدة كبيرة
    if (st.hold && mD.ammo + mM.ammo < st.salvoMin + 1 && S.time < S.doubleAt) return false;

    const finalPush = S.time >= S.doubleAt;
    const salvoChance = finalPush ? Math.max(this.p.salvo, 0.5) : this.p.salvo;
    if (this.scheduled.length === 0 && this.rng() < salvoChance && canD && mD.ammo >= 2 && (mM.ammo >= 1)) {
      // هجمة منسقة: مسيّرات أول، وبعدها صاروخ يوصل معهم
      // كل ما كان دفاع الخصم أقوى، يحتاج مسيّرات طُعم أكثر
      const enemyAD = this.knownAD();
      const want = (finalPush ? 3 : 2) + enemyAD * (this.difficulty === 'elite' ? 2 : 1) + Math.floor(this.rng() * 2);
      if (this.difficulty === 'elite' && mD.ammo < Math.min(want, S.magCapacity(this.side, 'DRONE')) && !finalPush) return false;
      const n = Math.min(mD.ammo, want);
      const gap = S.launchCooldown(this.side, 'DRONE');
      for (let i = 0; i < n; i++) this.scheduled.push({ at: S.time + i * gap * 0.55, kind: 'DRONE', target, until: S.time + 20 });
      const delay = R.WEAPONS.DRONE.flight - R.WEAPONS.MISSILE.flight + (n - 1) * gap * 0.3;
      const nm = Math.min(mM.ammo, finalPush ? 2 : 1);
      for (let j = 0; j < nm; j++) this.scheduled.push({ at: S.time + delay + j * 0.4, kind: 'MISSILE', target, until: S.time + delay + 12 });
      return true;
    }
    if (canM && (target.kind === 'tent' || this.rng() < 0.5)) return this.fire('MISSILE', target);
    if (canD) return this.fire('DRONE', target);
    if (canM) return this.fire('MISSILE', target);
    return false;
  }

  // الهجمة المنسقة: ضغطة ضغطة، وكل ضغطة تاخذ وقتها
  runScheduled() {
    const S = this.state;
    this.scheduled = this.scheduled.filter((job) => S.time < job.until);
    const k = this.scheduled.findIndex((job) => S.time >= job.at);
    if (k < 0) return;
    const job = this.scheduled[k];
    const target = S.validTarget(this.side, job.target) ? job.target : (this.look(), this.chooseTarget());
    this.scheduled.splice(k, 1);
    if (!target || this.fire(job.kind, target)) return;
    const { reason } = S.canLaunch(this.side, job.kind);
    if (reason === 'المنصة تتجهز' || reason === 'المخزن يتعبّى') this.scheduled.push({ ...job, target, at: S.time + 0.5 });
  }
}
