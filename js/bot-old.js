// تفكير الروبوت القديم («حفظ الروبوت»). يشتغل إذا كان مفتاح «الروبوت يفكر كإنسان» مقفل في صفحة الأدمن. الجديد في bot.js
import { GAME_RULES as R, TYPES } from './rules.js';
import { other } from './layout.js';
import { makeRng } from './state.js';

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
    this.lastAdapt = 0;
    this.fakeDone = 0;
  }

  get plan() { return STYLES[this.style]; }
  get says() { return STYLE_NAMES[this.style]; }
  rand(a, b) { return a + this.rng() * (b - a); }
  me() { return this.state.sides[this.side]; }
  foe() { return this.state.sides[other(this.side)]; }
  act(action) { return this.net.dispatch(this.side, action, this.who); }

  setup() {
    const st = this.plan;
    const general = Math.floor(this.rng() * R.TENTS);
    this.act({ type: 'SETUP', general, platforms: [...st.start] });
  }

  update(dt) {
    const S = this.state;
    if (S.phase !== 'battle') return;
    if (!S.autoDefense) this.defend();
    this.runScheduled();
    if (S.time >= this.nextThink) {
      this.think();
      this.nextThink = S.time + this.rand(...this.p.think);
    }
  }

  // ---------- الدفاع اليدوي ----------
  defend() {
    const S = this.state;
    const threats = S.threatsFor(this.side).filter((p) => p.kind !== 'JET' || p.inReach); // البعيدة يشوفها وما يقدر عليها
    const info = S.radarInfo(this.side);
    const ready = S.activeOf(this.side, AD).reduce((n, b) => n + b.ready, 0);
    const missilesIncoming = threats.filter((t) => t.kind === 'MISSILE' && t.engaged === 0).length;
    for (const p of threats) {
      let m = this.seen.get(p.id);
      if (!m) {
        // بدون رادار متطور يحتاج وقت أطول يعرف نوع التهديد من سرعته
        const extra = info >= 1 ? 0 : 0.6;
        m = { decideAt: S.time + this.rand(...this.p.reaction) + extra, fooled: this.rng() < this.p.fooled };
        this.seen.set(p.id, m);
      }
      if (p.engaged > 0 || S.time < m.decideAt) continue;
      let engage;
      if (p.kind === 'JET' && p.leaveAt) engage = this.difficulty !== 'training' && ready >= (this.difficulty === 'elite' ? 3 : 4); // يصيدها وهي راجعة إذا عنده فايض
      else if (p.kind !== 'DRONE') engage = true;
      else engage = m.fooled || ready - missilesIncoming >= 2;
      if (engage) {
        this.act({ type: 'INTERCEPT', targetId: p.id });
        if (p.kind !== 'DRONE' && !p.leaveAt && this.difficulty !== 'training' && ready >= R.BATTERY.DOUBLE_TAP_MIN) this.act({ type: 'INTERCEPT', targetId: p.id });
      }
      // لو أخطأ أو ما قرر، يرجع يفكر بعد شوي
      m.decideAt = S.time + this.rand(...this.p.reaction) * 0.8 + 0.4;
    }
    if (this.seen.size > 200) this.seen.clear();
  }

  // ---------- التفكير ----------
  think() {
    const S = this.state;
    if (this.p.adapt && S.time - this.lastAdapt > 60) this.adapt();
    const acts = this.rng() < 0.3 ? 2 : 1;
    let done = 0;
    const opening = S.time < 40;
    const order = opening
      ? [() => this.fortify(), () => this.attack(), () => this.restock(), () => this.upgrade()]
      : [() => this.restock(), () => this.rebuildOrBuild(), () => this.airfield(), () => this.rush(), () => this.airStrike(), () => this.attack(), () => this.upgrade(), () => this.fortify(), () => this.expand()];
    for (const step of order) {
      if (done >= acts) break;
      if (step()) done++;
    }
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
    const S = this.state, me = this.me(), foe = this.foe();
    if (!S.canLaunch(this.side, 'JET').ok || me.money < R.AIR.SORTIE + 40) return false;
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
    return this.act({ type: 'LAUNCH', kind: 'JET', target }).ok;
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
    const S = this.state, foe = this.foe(), me = this.me();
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
      const enemyAD = S.activeOf(other(this.side), AD).length;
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
    if (canM && (target.kind === 'tent' || this.rng() < 0.5)) return this.act({ type: 'LAUNCH', kind: 'MISSILE', target }).ok;
    if (canD) return this.act({ type: 'LAUNCH', kind: 'DRONE', target }).ok;
    if (canM) return this.act({ type: 'LAUNCH', kind: 'MISSILE', target }).ok;
    return false;
  }

  runScheduled() {
    const S = this.state;
    if (!this.scheduled.length) return;
    const keep = [];
    for (const job of this.scheduled) {
      if (S.time < job.at) { keep.push(job); continue; }
      let target = job.target;
      if (!S.validTarget(this.side, target)) target = this.chooseTarget();
      if (!target) continue;
      const r = this.act({ type: 'LAUNCH', kind: job.kind, target });
      if (!r.ok && S.time < job.until && (r.reason === 'المنصة تتجهز' || r.reason === 'المخزن يتعبّى')) keep.push({ ...job, at: S.time + 0.5 });
    }
    this.scheduled = keep;
  }
}
