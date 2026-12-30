// منطق اللعبة كامل، بدون رسم. يشتغل في المتصفح وفي Node للاختبار.
import { GAME_RULES as R, TYPES, TYPE_INFO, SIDES } from './rules.js';
import { toWorld, slotPos, tentPos, targetPos, baseCenter, dist2D, other, airPos, JET_PARK_X, BASE_Z, DIR } from './layout.js';
import { topAt, droneY, hump } from './clear.js';
import { heatUp, coolDown, slowBy } from './heat.js';

export function makeRng(seed = 12345) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function cleanMinutes(m) {
  const n = Math.round(Number(m));
  return n > 0 ? Math.min(R.MAX_MINUTES, Math.max(R.MIN_MINUTES, n)) : R.DEFAULT_MINUTES;
}

const KIND_OF = { MISSILE_LAUNCHER: 'MISSILE', DRONE_PAD: 'DRONE' };
const LAUNCHER_OF = { MISSILE: TYPES.MISSILE_LAUNCHER, DRONE: TYPES.DRONE_PAD };

function newSide(name) {
  const slots = [];
  for (let i = 0; i < R.SLOTS + R.EXPANSION_SLOTS; i++) {
    slots.push({
      index: i, type: null, status: i < R.SLOTS ? 'empty' : 'locked',
      buildLeft: 0, cooldown: 0, ready: 0, reloadT: 0, hp: 0,
      destroyed: false, rebuilt: false, uid: 0, paid: 0, rushed: false,
    });
  }
  const tents = [];
  for (let i = 0; i < R.TENTS; i++) tents.push({ index: i, level: 0, hp: R.TENT_HP[0], maxHp: R.TENT_HP[0], damaged: false, destroyed: false });
  return {
    name, money: R.ECONOMY.START, morale: R.MORALE.START, general: 0, ready: false,
    slots, tents, expanded: false,
    air: { status: 'none', hp: 0, buildLeft: 0, uid: 0, jet: 'none', left: 0, paid: 0, rushed: false }, // الطائرة: none, ready, flying, prep, repair, lost, buying
    radarLevel: 0, batteryCap: 0, batteryReload: 0, launchSpeed: 0,
    mags: {
      MISSILE: { level: 0, ammo: R.MAGAZINE.START.MISSILE, restockLeft: 0 },
      DRONE: { level: 0, ammo: R.MAGAZINE.START.DRONE, restockLeft: 0 },
    },
    stats: { launched: 0, hits: 0, plat: 0, tent: 0, jet: 0, intercepts: 0, interceptorsFired: 0, earned: 0, spent: 0 },
    knowledge: { tents: Array(R.TENTS).fill(null) }, // وش يعرف هالطرف عن خيام خصمه
  };
}

// مسار ناعم يمر على نقاط لكل وحدة وقتها بالثواني
function pathAt(w, t) {
  let i = 0;
  while (i < w.length - 2 && t > w[i + 1].t) i++;
  const a = w[i], b = w[i + 1], h = b.t - a.t, u = Math.min(1, Math.max(0, (t - a.t) / h));
  const slope = (j, k) => { const p = w[Math.max(0, j - 1)], q = w[Math.min(w.length - 1, j + 1)]; return j === 0 || j === w.length - 1 ? 0 : (q[k] - p[k]) / (q.t - p.t); };
  const u2 = u * u, u3 = u2 * u, out = {};
  for (const k of ['x', 'y', 'z']) out[k] = (2 * u3 - 3 * u2 + 1) * a[k] + (u3 - 2 * u2 + u) * h * slope(i, k) + (3 * u2 - 2 * u3) * b[k] + (u3 - u2) * h * slope(i + 1, k);
  out.y = Math.max(1.3, out.y);
  return out;
}

// هبوط: تلف على يمين القاعدة وتنزل على المدرج لين مكان وقوفها
function landing(rz, D, t) {
  return [
    { t, x: 72, y: 22, z: rz + D * 48 }, { t: t + 1.5, x: 60, y: 7, z: rz + D * 5 },
    { t: t + 2.4, x: 34, y: 1.3, z: rz }, { t: t + 5, x: JET_PARK_X, y: 1.3, z: rz },
  ];
}

// الطلعة كاملة: إقلاع، غارة فوق الهدف، ورجوع
function sortiePath(from, to) {
  const D = Math.sign(to.z - from.z), rz = from.z, S = R.WEAPONS.JET.strikeAt;
  return [
    { t: 0, x: JET_PARK_X, y: 1.3, z: rz }, { t: 1, x: JET_PARK_X + 12, y: 1.3, z: rz }, { t: 2.4, x: 22, y: 1.6, z: rz },
    { t: 3.5, x: 58, y: 12, z: rz + D * 10 }, { t: 4.8, x: 62, y: 26, z: rz + D * 52 },
    { t: S - 2.6, x: to.x + (62 - to.x) * 0.28, y: 32, z: to.z - D * 108 },
    { t: S, x: to.x, y: 30, z: to.z },
    // لفة الرجوع نص دائرة بسرعة ثابتة، مو زاوية حادة
    ...[0, 1, 2, 3, 4].map((i) => { const a = i * Math.PI / 4, r = (80 - to.x) / 2; return { t: S + 0.65 + i * 0.62, x: to.x + r * (1 - Math.cos(a)), y: 32 + i * 3, z: to.z + D * (24 + Math.sin(a) * 25) }; }),
    ...landing(rz, D, S + 9),
  ];
}

// الضيف في الأونلاين: skew كم ثانية متأخر أو متقدم عن المضيف، نعوّضها بالتدريج بدون ما يرجع السلاح لورا
function catchUp(o, dt) {
  if (!o.skew) return dt;
  const add = Math.max(-0.7, Math.min(0.7, o.skew * 2)) * dt; o.skew -= add; return dt + add;
}

export class GameState {
  constructor({ seed = Date.now() % 1e9, autoDefense = true } = {}) {
    this.rng = makeRng(seed);
    this.time = 0;
    this.phase = 'setup';
    this.autoDefense = autoDefense;
    this.heatOn = false; // البطاريات تسخن؟ مفتاح الأدمن
    this.setMinutes(R.DEFAULT_MINUTES);
    this.sides = { player: newSide('player'), enemy: newSide('enemy') };
    this.projectiles = [];
    this.interceptors = [];
    this.nextId = 1;
    this.events = [];
    this.winner = null;
    this.endReason = null;
    this.incomeAcc = 0;
    this.wipeWins = true; // التدريب يوقفها
  }

  setMinutes(m) { this.matchSeconds = cleanMinutes(m) * 60; }
  get doubleAt() { return Math.max(this.matchSeconds - R.DOUBLE_INCOME_LAST, this.matchSeconds * 0.4); }

  emit(type, data = {}) { this.events.push({ ...data, type, time: this.time }); }
  drainEvents() { const e = this.events; this.events = []; return e; }

  // ---------- معلومات ----------
  countType(side, type) {
    return this.sides[side].slots.filter((s) => s.type === type && (s.status === 'active' || s.status === 'building')).length;
  }
  activeOf(side, type) { return this.sides[side].slots.filter((s) => s.type === type && s.status === 'active'); }
  batteryCapacity(side) { return R.BATTERY.CAPACITY[this.sides[side].batteryCap]; }
  batteryReloadTime(side) { return R.BATTERY.RELOAD[this.sides[side].batteryReload]; }
  radarRange(side) {
    const n = this.activeOf(side, TYPES.RADAR).length;
    if (n === 0) return R.RADAR.OPTICAL_RANGE;
    return R.RADAR.RANGE[this.sides[side].radarLevel] * (n > 1 ? R.RADAR.SECOND_BONUS : 1);
  }
  // من كم كم يقدر الدفاع يصيد طائرة الخصم. الرادار يشوفها قبل بكثير
  jetRange(side) {
    const n = this.activeOf(side, TYPES.RADAR).length;
    return n === 0 ? R.RADAR.OPTICAL_RANGE : R.RADAR.JET_RANGE[this.sides[side].radarLevel] * (n > 1 ? R.RADAR.JET_SECOND : 1);
  }
  // وش يقدر يعرف هالطرف عن التهديد: 0 مجهول، 1 النوع، 2 النوع والهدف
  radarInfo(side) {
    if (this.activeOf(side, TYPES.RADAR).length === 0) return 0;
    return this.sides[side].radarLevel;
  }
  launchCooldown(side, kind) {
    return R.WEAPONS[kind].cooldown * (this.sides[side].launchSpeed ? R.LAUNCH_SPEED_FACTOR : 1);
  }
  magCapacity(side, kind) { return R.MAGAZINE[kind].capacity[this.sides[side].mags[kind].level]; }
  refillPrice(side, kind) { return R.MAGAZINE[kind].refill[this.sides[side].mags[kind].level]; }
  incomeRate() { return this.time >= this.doubleAt ? R.ECONOMY.INCOME_DOUBLE : R.ECONOMY.INCOME; }
  buildPrice(slot) { return slot.status === 'ruins' ? R.COSTS.REBUILD : R.COSTS.BUILD; }
  fortifiedCount(side) { return this.sides[side].tents.filter((t) => t.level > 0).length; }
  timeLeft() { return Math.max(0, this.matchSeconds - this.time); }

  canLaunch(side, kind) {
    const s = this.sides[side];
    if (kind === 'JET') {
      const a = s.air;
      if (a.status !== 'active') return { ok: false, reason: 'ما عندك مطار شغال' };
      if (a.jet !== 'ready') return { ok: false, reason: { flying: 'الطائرة بالجو', prep: 'الطائرة تتجهز', repair: 'الطائرة تتصلح', lost: 'ما عندك طائرة', buying: 'الطائرة الجديدة بالطريق' }[a.jet] || 'ما عندك طائرة', wait: a.left || undefined };
      if (s.money < R.AIR.SORTIE) return { ok: false, reason: `الطلعة تحتاج ${R.AIR.SORTIE}⚡` };
      return { ok: true };
    }
    if (!s.mags[kind]) return { ok: false, reason: 'سلاح غير معروف' };
    const m = s.mags[kind];
    if (m.ammo <= 0) return { ok: false, reason: m.restockLeft > 0 ? 'المخزن يتعبّى' : 'المخزن فاضي' };
    const pads = this.activeOf(side, LAUNCHER_OF[kind]);
    if (pads.length === 0) return { ok: false, reason: kind === 'MISSILE' ? 'ما عندك منصة صواريخ شغالة' : 'ما عندك منصة مسيّرات شغالة' };
    const readyPad = pads.find((p) => p.cooldown <= 0);
    if (!readyPad) return { ok: false, reason: 'المنصة تتجهز', wait: Math.min(...pads.map((p) => p.cooldown)) };
    return { ok: true, pad: readyPad };
  }

  validTarget(attacker, target) {
    const d = this.sides[other(attacker)];
    if (!target) return false;
    if (target.kind === 'tent') return target.index >= 0 && target.index < R.TENTS && !d.tents[target.index].destroyed;
    if (target.kind === 'slot') {
      const sl = d.slots[target.index];
      return !!sl && (sl.status === 'active' || sl.status === 'building');
    }
    if (target.kind === 'air') return d.air.status === 'active' || d.air.status === 'building';
    return false;
  }

  // ---------- الأوامر ----------
  apply(side, action) {
    const fn = this['act_' + action.type];
    if (!fn) return { ok: false, reason: 'أمر غير معروف' };
    if (this.phase === 'over') return { ok: false, reason: 'الجولة انتهت' };
    if (this.phase === 'setup' && action.type !== 'SETUP') return { ok: false, reason: 'الجولة ما بدأت' };
    return fn.call(this, side, action);
  }

  spend(side, amount) {
    const s = this.sides[side];
    if (s.money < amount) return false;
    s.money -= amount; s.stats.spent += amount;
    return true;
  }
  earn(side, amount) {
    const s = this.sides[side];
    const before = s.money;
    s.money = Math.min(R.ECONOMY.CAP, s.money + amount);
    s.stats.earned += s.money - before;
  }

  act_SETUP(side, { general, platforms }) {
    const s = this.sides[side];
    if (!Array.isArray(platforms) || platforms.length !== R.START_PLATFORMS) return { ok: false, reason: 'لازم تختار 4 منصات' };
    const counts = {};
    for (const t of platforms) {
      if (!TYPE_INFO[t]) return { ok: false, reason: 'نوع غير معروف' };
      counts[t] = (counts[t] || 0) + 1;
      if (counts[t] > R.MAX_PER_TYPE) return { ok: false, reason: 'أقصى شي منصتين من نفس النوع' };
    }
    if (!(general >= 0 && general < R.TENTS)) return { ok: false, reason: 'اختر خيمتك' };
    s.general = general;
    platforms.forEach((t, i) => this.placePlatform(side, i, t));
    s.ready = true;
    return { ok: true };
  }

  placePlatform(side, i, type) {
    const sl = this.sides[side].slots[i];
    sl.type = type; sl.status = 'active'; sl.cooldown = 0; sl.uid = this.nextId++; sl.hp = R.PLATFORM_HP;
    if (type === TYPES.AIR_DEFENSE) { sl.ready = this.batteryCapacity(side); sl.reloadT = 0; }
  }

  act_LAUNCH(side, { kind, target }) {
    if (kind === 'JET') return this.launchJet(side, target);
    if (!this.sides[side].mags[kind]) return { ok: false, reason: 'سلاح غير معروف' };
    if (!this.validTarget(side, target)) return { ok: false, reason: 'الهدف غير صالح' };
    const c = this.canLaunch(side, kind);
    if (!c.ok) return c;
    const s = this.sides[side];
    s.mags[kind].ammo -= 1;
    c.pad.cooldown = this.launchCooldown(side, kind);
    s.stats.launched++;
    const from = slotPos(side, c.pad.index);
    from.y = kind === 'MISSILE' ? 3 : 2;
    const to = targetPos(other(side), target);
    to.y = 1;
    const p = {
      id: this.nextId++, owner: side, kind, target: { ...target }, from, to,
      t: 0, dur: R.WEAPONS[kind].flight, pos: { ...from }, prev: { ...from },
      state: 'flying', detected: false, detectedAt: 0, engaged: 0, padIndex: c.pad.index,
      weave: (this.rng() - 0.5) * 2, weaveF: 2 + this.rng() * 2,
    };
    this.projectiles.push(p);
    this.emit('launch', { proj: p });
    return { ok: true, proj: p };
  }

  // ---------- المطار ----------
  act_AIRFIELD(side) {
    const a = this.sides[side].air;
    if (this.time < R.AIR.OPEN_AT) return { ok: false, reason: 'المطار ينفتح بعد أول دقيقة' };
    if (a.status !== 'none' && a.status !== 'ruins') return { ok: false, reason: 'عندك مطار' };
    const price = a.status === 'ruins' ? R.AIR.REBUILD : R.AIR.PRICE;
    if (!this.spend(side, price)) return { ok: false, reason: `تحتاج ${price}⚡` };
    if (a.status === 'none') a.jet = 'ready';
    a.paid = price; a.rushed = false;
    a.status = 'building'; a.buildLeft = R.AIR.BUILD; a.hp = R.AIR.HP; a.uid = this.nextId++;
    this.emit('air_start', { side });
    return { ok: true };
  }

  act_BUY_JET(side) {
    const a = this.sides[side].air;
    if (a.status !== 'active') return { ok: false, reason: 'ما عندك مطار شغال' };
    if (a.jet !== 'lost') return { ok: false, reason: 'عندك طائرة' };
    if (!this.spend(side, R.AIR.NEW_JET)) return { ok: false, reason: `تحتاج ${R.AIR.NEW_JET}⚡` };
    a.jet = 'buying'; a.left = R.AIR.NEW_JET_WAIT; a.rushed = false;
    this.emit('jet_bought', { side });
    return { ok: true };
  }

  launchJet(side, target) {
    if (!this.validTarget(side, target)) return { ok: false, reason: 'الهدف غير صالح' };
    const c = this.canLaunch(side, 'JET');
    if (!c.ok) return c;
    const s = this.sides[side], from = airPos(side), to = targetPos(other(side), target);
    this.spend(side, R.AIR.SORTIE);
    from.x = JET_PARK_X; from.y = 1.3; to.y = 1;
    s.air.jet = 'flying'; s.air.left = 0;
    s.stats.launched++;
    const path = sortiePath(from, to);
    const p = {
      id: this.nextId++, owner: side, kind: 'JET', target: { ...target }, from, to, path,
      t: 0, dur: path[path.length - 1].t, pos: { ...from }, prev: { ...from },
      state: 'flying', detected: false, detectedAt: 0, engaged: 0, hp: R.AIR.JET_HP, struck: false, leaveAt: 0,
    };
    this.projectiles.push(p);
    this.emit('launch', { proj: p });
    return { ok: true, proj: p };
  }

  // الطائرة تبقى هدف حتى وهي راجعة، لين تطلع من مدى رادار الخصم أو توصل قاعدتها
  isThreat(p) {
    if (p.state !== 'flying' || p.kind === 'BOMB') return false;
    const def = other(p.owner);
    return p.kind !== 'JET' || !p.leaveAt || (this.jetOut(p) && dist2D(p.pos, baseCenter(def)) <= this.radarRange(def));
  }

  // برا قاعدتها؟
  jetOut(p) { return (p.pos.z - BASE_Z[p.owner]) * DIR[p.owner] >= R.RADAR.JET_LEAVES; }

  updateJet(p, visualOnly) {
    const s = p.t * p.dur, a = this.sides[p.owner].air;
    if (p.t >= 1) {
      p.state = 'done';
      if (visualOnly) return;
      const hurt = p.hp < R.AIR.JET_HP;
      a.rushed = false; a.jet = hurt ? 'repair' : 'prep'; a.left = hurt ? R.AIR.REPAIR : R.AIR.PREP;
      this.emit('jet_back', { side: p.owner, hurt });
      return;
    }
    if (visualOnly || p.struck || p.leaveAt || s < R.WEAPONS.JET.strikeAt - R.WEAPONS.BOMB.flight) return;
    p.struck = true; p.leaveAt = s;
    const from = { ...p.pos, y: p.pos.y - 1 };
    const bomb = {
      id: this.nextId++, owner: p.owner, kind: 'BOMB', target: { ...p.target }, from, to: { ...p.to },
      t: 0, dur: R.WEAPONS.BOMB.flight, pos: { ...from }, prev: { ...from }, state: 'flying', detected: false, detectedAt: 0, engaged: 0,
    };
    this.projectiles.push(bomb);
    this.emit('bomb', { proj: bomb });
  }

  // انعطبت: تلف وترجع بدون ما ترمي
  abortJet(p) {
    const s = p.t * p.dur, D = Math.sign(p.to.z - p.from.z), rz = p.from.z;
    const a = this.projPosAt(p, p.t), b = this.projPosAt(p, Math.min(1, p.t + 0.4 / p.dur));
    const v = { x: (b.x - a.x) / 0.4, y: (b.y - a.y) / 0.4, z: (b.z - a.z) / 0.4 };
    const side = a.x > 40 ? 0 : 1;
    const back = Math.max(2.5, Math.abs(a.z - (rz + D * 48)) / 42);
    const way = [
      { t: s - 0.5, x: a.x - v.x * 0.5, y: a.y - v.y * 0.5, z: a.z - v.z * 0.5 }, { t: s, x: a.x, y: a.y, z: a.z },
      { t: s + 1, x: a.x + v.x * 0.7 + 14 * side, y: a.y + 3, z: a.z + v.z * 0.6 },
      { t: s + 2.2, x: Math.min(76, a.x + 36), y: a.y + 5, z: a.z + v.z * 0.35 },
      ...landing(rz, D, s + 2.2 + back),
    ];
    p.path = way; p.leaveAt = s;
    p.dur = way[way.length - 1].t; p.t = s / p.dur;
  }

  act_RESTOCK(side, { kind }) {
    const s = this.sides[side];
    const m = s.mags[kind];
    if (!m) return { ok: false, reason: 'نوع غير معروف' };
    if (m.restockLeft > 0) return { ok: false, reason: 'يتعبّى الحين' };
    if (m.ammo >= this.magCapacity(side, kind)) return { ok: false, reason: 'المخزن مليان' };
    const price = this.refillPrice(side, kind);
    if (!this.spend(side, price)) return { ok: false, reason: `تحتاج ${price}⚡` };
    // تتعبى وحدة وحدة، وكل وحدة تنرمي أول ما تجهز. المخزن الكامل ياخذ restock ثانية، والناقص أقل
    const cap = this.magCapacity(side, kind);
    m.loading = cap - m.ammo; m.each = R.WEAPONS[kind].restock / cap; m.restockLeft = m.loading * m.each;
    this.emit('restock_start', { side, kind });
    return { ok: true };
  }

  act_BUILD(side, { slot, platform: type }) {
    const s = this.sides[side];
    const sl = s.slots[slot];
    if (!sl || !TYPE_INFO[type]) return { ok: false, reason: 'خانة غير صالحة' };
    if (sl.status === 'locked') return { ok: false, reason: 'وسّع القاعدة أول' };
    const isRebuild = sl.status === 'ruins';
    if (isRebuild && sl.rebuilt) return { ok: false, reason: 'هالخانة انبنت مرة من قبل' };
    if (sl.status !== 'empty' && !isRebuild) return { ok: false, reason: 'الخانة مشغولة' };
    if (this.countType(side, type) >= R.MAX_PER_TYPE) return { ok: false, reason: R.MAX_PER_TYPE > 2 ? `أقصى شي ${R.MAX_PER_TYPE} منصات من نفس النوع` : 'أقصى شي منصتين من نفس النوع' };
    const price = this.buildPrice(sl);
    if (!this.spend(side, price)) return { ok: false, reason: `تحتاج ${price}⚡` };
    if (isRebuild) sl.rebuilt = true;
    sl.paid = price; sl.rushed = false;
    sl.type = type; sl.status = 'building'; sl.buildLeft = R.BUILD_SECONDS; sl.cooldown = 0; sl.uid = this.nextId++; sl.hp = R.PLATFORM_HP;
    this.emit('build_start', { side, slot, ptype: type });
    return { ok: true };
  }

  // التسريع. what: رقم خانة، أو 'air' للمطار وطائرته. ترجع null إذا ما فيه شي يتسرّع
  rushInfo(side, what) {
    const s = this.sides[side], a = s.air, it = what === 'air' ? a : s.slots[what];
    if (!it) return null;
    const info = (name, price, left) => ({ it, name, price, left: left / (it.rushed ? R.RUSH : 1), after: left / R.RUSH, rushed: it.rushed });
    if (it.status === 'building') return info(what === 'air' ? 'المطار' : TYPE_INFO[it.type].name, it.paid, it.buildLeft);
    if (what === 'air' && a.status === 'active' && a.left > 0 && a.jet === 'repair') return info('تصليح الطائرة', R.AIR.SORTIE, a.left);
    if (what === 'air' && a.status === 'active' && a.left > 0 && a.jet === 'buying') return info('الطائرة الجديدة', R.AIR.NEW_JET, a.left);
    return null;
  }

  act_RUSH(side, { what }) {
    const r = this.rushInfo(side, what);
    if (!r) return { ok: false, reason: 'ما فيه شي ينبني هنا' };
    if (r.rushed) return { ok: false, reason: 'سرّعته من قبل، والتسريع مرة وحدة' };
    if (!this.spend(side, r.price)) return { ok: false, reason: `تحتاج ${r.price}⚡` };
    r.it.rushed = true;
    this.emit('rush', { side, name: r.name });
    return { ok: true };
  }

  act_SURRENDER(side) {
    if (this.phase !== 'battle') return { ok: false, reason: 'الجولة مو شغالة' };
    this.finish(other(side), 'surrender', { surrendered: side });
    return { ok: true };
  }

  act_EXPAND(side) {
    const s = this.sides[side];
    if (s.expanded) return { ok: false, reason: 'القاعدة موسّعة' };
    if (!this.spend(side, R.COSTS.EXPAND)) return { ok: false, reason: `تحتاج ${R.COSTS.EXPAND}⚡` };
    s.expanded = true;
    s.slots[R.SLOTS].status = 'empty';
    this.emit('expand', { side });
    return { ok: true };
  }

  upgradeInfo(side, what) {
    const s = this.sides[side];
    const C = R.COSTS;
    switch (what) {
      case 'RADAR': return s.radarLevel < 2 ? { price: C.RADAR[s.radarLevel + 1] } : null;
      case 'BATTERY_CAPACITY': return s.batteryCap < 1 ? { price: C.BATTERY_CAPACITY } : null;
      case 'BATTERY_RELOAD': return s.batteryReload < 1 ? { price: C.BATTERY_RELOAD } : null;
      case 'LAUNCH_SPEED': return s.launchSpeed < 1 ? { price: C.LAUNCH_SPEED } : null;
      case 'MAG_MISSILE': return s.mags.MISSILE.level < 2 ? { price: C.MAGAZINE[s.mags.MISSILE.level + 1] } : null;
      case 'MAG_DRONE': return s.mags.DRONE.level < 2 ? { price: C.MAGAZINE[s.mags.DRONE.level + 1] } : null;
      default: return null;
    }
  }

  act_UPGRADE(side, { what }) {
    const s = this.sides[side];
    const info = this.upgradeInfo(side, what);
    if (!info) return { ok: false, reason: 'وصلت أعلى مستوى' };
    if (!this.spend(side, info.price)) return { ok: false, reason: `تحتاج ${info.price}⚡` };
    switch (what) {
      case 'RADAR': s.radarLevel++; break;
      case 'BATTERY_CAPACITY': s.batteryCap = 1; break;
      case 'BATTERY_RELOAD': s.batteryReload = 1; break;
      case 'LAUNCH_SPEED': s.launchSpeed = 1; break;
      case 'MAG_MISSILE': s.mags.MISSILE.level++; break;
      case 'MAG_DRONE': s.mags.DRONE.level++; break;
    }
    this.emit('upgrade', { side, what });
    return { ok: true };
  }

  act_FORTIFY(side, { tent }) {
    const s = this.sides[side];
    const t = s.tents[tent];
    if (!t || t.destroyed) return { ok: false, reason: 'الخيمة غير موجودة' };
    if (t.damaged) return { ok: false, reason: 'الخيمة انضربت وما تنحصّن' };
    if (t.level >= 2) return { ok: false, reason: 'وصلت أعلى تحصين' };
    if (t.level === 0 && this.fortifiedCount(side) >= R.MAX_FORTIFIED_TENTS) return { ok: false, reason: R.MAX_FORTIFIED_TENTS > 2 ? 'تقدر تحصّن 3 خيام بس' : 'تقدر تحصّن خيمتين بس' };
    const price = R.COSTS.FORTIFY[t.level];
    if (!this.spend(side, price)) return { ok: false, reason: `تحتاج ${price}⚡` };
    t.level++; t.hp = t.maxHp = R.TENT_HP[t.level];
    this.emit('fortify', { side, tent });
    return { ok: true };
  }

  act_INTERCEPT(side, { targetId }) {
    const p = this.projectiles.find((q) => q.id === targetId);
    if (!p || p.owner === side || !this.isThreat(p)) return { ok: false, reason: 'الهدف مو موجود' };
    if (!p.detected) return { ok: false, reason: 'الهدف مو ظاهر على الرادار' };
    if (p.kind === 'JET' && !p.inReach) return { ok: false, reason: 'الطائرة بعيدة عن الدفاع. اصبر حتى تقترب' };
    if (p.kind !== 'JET' && p.t > 0.97) return { ok: false, reason: 'متأخر' };
    return this.fireInterceptor(side, p) ? { ok: true } : { ok: false, reason: 'ما فيه صواريخ اعتراض جاهزة' };
  }

  hasRadar(side) { return this.activeOf(side, TYPES.RADAR).length > 0; }

  // صيد بالعين. x يمين ويسار، وf قدّام باتجاه العدو، بالكيلو من وسط قاعدتك
  act_AIM(side, { x, f }) {
    if (!Number.isFinite(x) || !Number.isFinite(f)) return { ok: false, reason: 'مكان غير صالح' };
    if (this.hasRadar(side)) return { ok: false, reason: 'رادارك شغّال، اضغط على الهدف نفسه' };
    if (Math.hypot(x, f) > R.AIM.REACH) return { ok: false, reason: 'أبعد من مدى الدفاع' };
    if (!this.activeOf(side, TYPES.AIR_DEFENSE).length) return { ok: false, reason: 'ما عندك بطارية دفاع جوي شغّالة' };
    const spot = toWorld(side, { x, f }), bat = this.pickBattery(side, spot);
    if (!bat) return { ok: false, reason: 'ما فيه صواريخ اعتراض جاهزة' };
    const from = slotPos(side, bat.index); from.y = 3;
    const dur = Math.max(R.BATTERY.INTERCEPTOR_FLIGHT, dist2D(from, spot) / R.BATTERY.JET_CHASE_SPEED), near = this.closest(side, spot, dur);
    spot.y = near && near.off < 3 ? Math.max(4, near.at.y) : 30; // الارتفاع ينحسب لحاله
    bat.ready--; if (this.heatOn) heatUp(bat); this.sides[side].stats.interceptorsFired++;
    const itc = { id: this.nextId++, owner: side, targetId: null, spot, from, pos: { ...from }, prev: { ...from }, t: 0, dur, willHit: true, offset: { x: 0, y: 0, z: 0 }, batteryIndex: bat.index, done: false };
    itc.hump = hump(from, () => spot, bat.index, side);
    this.interceptors.push(itc);
    this.emit('intercept_launch', { itc, proj: null });
    return { ok: true, id: itc.id };
  }

  // أقرب تهديد للمكان بعد كم ثانية. off: بعده بالنسبة لدائرته، وواحد يعني على طرفها
  closest(side, spot, after) {
    let best = null;
    for (const p of this.projectiles) {
      if (p.owner === side || !this.isThreat(p) || p.t + after / p.dur >= 1) continue;
      const at = this.projPosAt(p, p.t + after / p.dur), off = dist2D(at, spot) / R.AIM.RADIUS[p.kind];
      if (!best || off < best.off) best = { p, at, off };
    }
    return best;
  }

  // آخر الرحلة: فيه هدف داخل الدائرة؟ يلحقه إذا صابت النسبة
  lockOn(itc) {
    itc.looked = true;
    const c = this.closest(itc.owner, itc.spot, (1 - itc.t) * itc.dur), A = R.AIM; if (!c) return;
    itc.near = c.off < 2.2;
    if (c.off > 1 || this.rng() >= (A.BEST - (A.BEST - A.EDGE) * c.off) * (c.p.kind === 'JET' ? A.JET : 1)) return;
    itc.targetId = c.p.id; itc.lockAt = itc.t; c.p.engaged++;
  }

  // وين رايح صاروخ الاعتراض الحين
  itcBase(itc) {
    if (!itc.spot) return itc.lastTarget || itc.pos;
    if (!itc.lastTarget) return itc.spot;
    const k = Math.min(1, (itc.t - itc.lockAt) / (1 - itc.lockAt)), a = itc.spot, b = itc.lastTarget;
    return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k };
  }

  pickBattery(side, pos) {
    return this.activeOf(side, TYPES.AIR_DEFENSE).filter((b) => b.ready > 0).sort((a, b) => dist2D(slotPos(side, a.index), pos) - dist2D(slotPos(side, b.index), pos))[0];
  }

  fireInterceptor(side, p) {
    const bat = this.pickBattery(side, p.pos); if (!bat) return false;
    bat.ready--; if (this.heatOn) heatUp(bat);
    const s = this.sides[side];
    s.stats.interceptorsFired++;
    const from = slotPos(side, bat.index); from.y = 3;
    const willHit = this.rng() < R.WEAPONS[p.kind].interceptChance;
    const ang = this.rng() * Math.PI * 2;
    const mag = R.BATTERY.MISS_OFFSET[0] + this.rng() * (R.BATTERY.MISS_OFFSET[1] - R.BATTERY.MISS_OFFSET[0]);
    const itc = {
      id: this.nextId++, owner: side, targetId: p.id, from, pos: { ...from }, prev: { ...from },
      t: 0, dur: p.kind === 'JET' ? Math.max(R.BATTERY.INTERCEPTOR_FLIGHT, dist2D(from, p.pos) / R.BATTERY.JET_CHASE_SPEED) : R.BATTERY.INTERCEPTOR_FLIGHT, willHit,
      offset: { x: Math.cos(ang) * mag, y: Math.abs(Math.sin(ang)) * mag * 0.6 + 2, z: Math.sin(ang) * mag * 0.4 },
      batteryIndex: bat.index, done: false,
    };
    itc.hump = hump(from, (e) => { const a = this.projPosAt(p, Math.min(1, p.t + e * itc.dur / p.dur)), k = willHit ? 0 : Math.min(1, e * 1.2), o = itc.offset; return { x: a.x + o.x * k, y: a.y + o.y * k, z: a.z + o.z * k }; }, bat.index, side); // يطلع من فوق السور
    p.engaged++;
    this.interceptors.push(itc);
    this.emit('intercept_launch', { itc, proj: p });
    return true;
  }

  // ---------- التحديث ----------
  startBattle() {
    this.phase = 'battle';
    this.time = 0;
    this.emit('battle_start');
  }

  update(dt) {
    if (this.phase !== 'battle') { this.updateFlight(dt, true); return; }
    const before = this.time;
    this.time += dt;
    if (before < this.doubleAt && this.time >= this.doubleAt) this.emit('double_income');

    this.incomeAcc += dt;
    while (this.incomeAcc >= 1) {
      this.incomeAcc -= 1;
      this.income = true; for (const side of SIDES) this.earn(side, this.incomeRate()); this.income = false;
    }

    for (const side of SIDES) this.updateSide(side, dt);
    this.updateFlight(dt, false);
    if (this.phase === 'battle' && this.autoDefense) for (const side of SIDES) this.autoEngage(side);

    if (this.phase === 'battle' && this.time >= this.matchSeconds) {
      const pm = Math.round(this.sides.player.morale), em = Math.round(this.sides.enemy.morale);
      if (pm > em) this.finish('player', 'morale');
      else if (em > pm) this.finish('enemy', 'morale');
      else this.finish(null, 'draw');
    }
  }

  updateSide(side, dt) {
    const s = this.sides[side];
    for (const sl of s.slots) {
      if (sl.status === 'building') {
        sl.buildLeft -= dt * (sl.rushed ? R.RUSH : 1);
        if (sl.buildLeft <= 0) {
          sl.status = 'active'; sl.buildLeft = 0;
          if (sl.type === TYPES.AIR_DEFENSE) { sl.ready = this.batteryCapacity(side); sl.reloadT = 0; sl.heat = 0; }
          this.emit('build_done', { side, slot: sl.index, ptype: sl.type });
        }
      } else if (sl.status === 'active') {
        if (sl.cooldown > 0) sl.cooldown = Math.max(0, sl.cooldown - dt);
        if (sl.type === TYPES.AIR_DEFENSE) {
          const cap = this.batteryCapacity(side); coolDown(sl, dt);
          if (sl.ready < cap) {
            sl.reloadT += dt;
            const rt = this.batteryReloadTime(side) * slowBy(sl);
            if (sl.reloadT >= rt) { sl.reloadT -= rt; sl.ready++; }
          } else sl.reloadT = 0;
        }
      }
    }
    const a = s.air;
    if (a.status === 'building') {
      a.buildLeft -= dt * (a.rushed ? R.RUSH : 1);
      if (a.buildLeft <= 0) { a.buildLeft = 0; a.status = 'active'; this.emit('air_done', { side }); }
    } else if (a.status === 'active' && a.left > 0) {
      a.left -= dt * (a.rushed ? R.RUSH : 1);
      if (a.left <= 0) { a.left = 0; a.jet = 'ready'; this.emit('jet_ready', { side }); }
    }
    for (const kind of ['MISSILE', 'DRONE']) {
      const m = s.mags[kind];
      if (m.restockLeft > 0) {
        m.restockLeft -= dt;
        while (m.loading > 0 && m.restockLeft <= (m.loading - 1) * m.each + 1e-6) { m.loading--; m.ammo = Math.min(this.magCapacity(side, kind), m.ammo + 1); }
        if (m.loading <= 0 || m.restockLeft <= 0) { m.restockLeft = m.loading = 0; this.emit('restock_done', { side, kind }); }
      }
    }
  }

  projPosAt(p, t) {
    const { from, to } = p;
    if (p.kind === 'JET') return pathAt(p.path, t * p.dur);
    if (p.kind === 'BOMB') return { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t * t, z: from.z + (to.z - from.z) * t };
    const x = from.x + (to.x - from.x) * t;
    const z = from.z + (to.z - from.z) * t;
    if (p.kind === 'MISSILE') {
      const y = from.y + (to.y - from.y) * t + R.WEAPONS.MISSILE.apex * 4 * t * (1 - t);
      return { x, y, z };
    }
    const at = (k) => { const fade = Math.min(1, k / 0.15) * Math.min(1, (1 - k) / 0.2); return { x: from.x + (to.x - from.x) * k + Math.sin(k * Math.PI * p.weaveF) * 4 * p.weave * fade, z: from.z + (to.z - from.z) * k }; };
    const here = at(t); return { x: here.x, y: droneY(p, t, at) + Math.sin(t * 40) * 0.25 * Math.min(1, t * 12, (1 - t) * 12), z: here.z };
  }

  updateFlight(dt, visualOnly) {
    for (const p of this.projectiles) {
      if (p.state === 'done') continue;
      p.prev = { ...p.pos };
      if (p.state === 'crashing') {
        const c = p.crash;
        c.vy -= 32 * dt;
        p.pos = { x: p.pos.x + c.vx * dt, y: p.pos.y + c.vy * dt, z: p.pos.z + c.vz * dt };
        c.spin += dt * c.spinRate;
        // الحطام يطيح على السور أو المبنى، ما يعدي من داخله
        const roof = topAt(p.pos.x, p.pos.z, 0, (b) => b.thin);
        if (p.pos.y <= Math.max(0.3, roof)) {
          p.pos.y = Math.max(0.3, p.pos.y); p.state = 'done';
          this.emit('crash_ground', { proj: p });
        }
        continue;
      }
      if (visualOnly && this.phase === 'setup') continue;
      p.t += dt / p.dur;
      if (p.kind === 'JET') {
        p.t = Math.min(1, p.t);
        p.pos = this.projPosAt(p, p.t);
        this.updateJet(p, visualOnly);
        if (p.state === 'done') continue;
      }
      if (p.t >= 1) {
        p.t = 1; p.pos = { ...p.to };
        p.state = 'done';
        if (visualOnly) this.emit('impact', { proj: p, result: 'late', side: other(p.owner) });
        else this.impact(p);
        continue;
      }
      if (p.kind !== 'JET') p.pos = this.projPosAt(p, p.t);
      if (!p.detected && this.isThreat(p)) {
        const def = other(p.owner);
        let range = this.radarRange(def);
        if (p.kind === 'DRONE') range *= R.RADAR.DRONE_FACTOR;
        const seen = dist2D(p.pos, baseCenter(def)) <= range && (p.kind !== 'JET' || this.jetOut(p));
        if (seen) {
          p.detected = true; p.detectedAt = this.time;
          this.emit('detected', { proj: p, side: def });
        }
      }
      // وهي راجعة تطلع من مدى الدفاع، فما عاد ينفع يطلق عليها
      if (p.kind === 'JET' && p.leaveAt && p.inReach && dist2D(p.pos, baseCenter(other(p.owner))) > this.jetRange(other(p.owner))) p.inReach = false;
      if (p.kind === 'JET' && p.detected && !p.inReach && dist2D(p.pos, baseCenter(other(p.owner))) <= this.jetRange(other(p.owner))) { p.inReach = true; p.detectedAt = this.time; }
    }
    for (const itc of this.interceptors) {
      if (itc.done) continue;
      itc.prev = { ...itc.pos };
      itc.t += dt / itc.dur;
      if (itc.spot && !itc.looked && itc.t >= R.AIM.LOCK && !visualOnly) this.lockOn(itc);
      const p = this.projectiles.find((q) => q.id === itc.targetId);
      const live = p && p.state === 'flying';
      if (live) itc.lastTarget = { ...p.pos };
      const aimBase = this.itcBase(itc);
      const k = itc.willHit ? 0 : Math.min(1, itc.t * 1.2);
      const aim = { x: aimBase.x + itc.offset.x * k, y: aimBase.y + itc.offset.y * k, z: aimBase.z + itc.offset.z * k };
      const e = Math.min(1, itc.t);
      const ease = e * e * (3 - 2 * e) * 0.35 + e * 0.65;
      itc.pos = {
        x: itc.from.x + (aim.x - itc.from.x) * ease,
        y: itc.from.y + (aim.y - itc.from.y) * ease + Math.sin(e * Math.PI) * (itc.hump || 6),
        z: itc.from.z + (aim.z - itc.from.z) * ease,
      };
      if (itc.t >= 1) {
        itc.done = true;
        itc.pos = aim;
        if (p) p.engaged = Math.max(0, p.engaged - 1);
        if (visualOnly) { this.emit('intercept_miss', { itc, proj: p }); continue; }
        if (live && itc.willHit) this.interceptHit(itc, p);
        else this.emit('intercept_miss', { itc, proj: p });
      }
    }
    this.interceptors = this.interceptors.filter((i) => !i.done);
    this.projectiles = this.projectiles.filter((p) => p.state !== 'done');
  }

  // للضيف في الأونلاين: يحرّك الأسلحة بين لقطة ولقطة عشان الحركة تكون ناعمة، بدون ما يقرر أي نتيجة
  predict(dt) {
    if (this.phase === 'battle') this.time += dt;
    for (const p of this.projectiles) {
      p.prev = { ...p.pos };
      if (p.state === 'crashing' && p.crash) {
        const c = p.crash;
        c.vy -= 32 * dt;
        p.pos = { x: p.pos.x + c.vx * dt, y: Math.max(0.3, p.pos.y + c.vy * dt), z: p.pos.z + c.vz * dt };
        c.spin += dt * c.spinRate;
      } else if (p.state === 'flying') {
        p.t = Math.min(0.995, p.t + catchUp(p, dt) / p.dur);
        p.pos = this.projPosAt(p, p.t);
      }
    }
    for (const itc of this.interceptors) {
      const p = this.projectiles.find((q) => q.id === itc.targetId);
      itc.prev = { ...itc.pos };
      itc.t = Math.min(0.99, itc.t + catchUp(itc, dt) / itc.dur);
      if (p && p.state === 'flying') itc.lastTarget = { ...p.pos };
      const base = this.itcBase(itc);
      const k = itc.willHit ? 0 : Math.min(1, itc.t * 1.2);
      const aim = { x: base.x + itc.offset.x * k, y: base.y + itc.offset.y * k, z: base.z + itc.offset.z * k };
      const e = itc.t;
      const ease = e * e * (3 - 2 * e) * 0.35 + e * 0.65;
      itc.pos = {
        x: itc.from.x + (aim.x - itc.from.x) * ease,
        y: itc.from.y + (aim.y - itc.from.y) * ease + Math.sin(e * Math.PI) * (itc.hump || 6),
        z: itc.from.z + (aim.z - itc.from.z) * ease,
      };
    }
  }

  interceptHit(itc, p) {
    const def = itc.owner;
    const s = this.sides[def];
    if (p.kind === 'JET') s.stats.jet++;
    if (p.kind === 'JET' && --p.hp > 0) {
      this.earn(def, R.BOUNTY.DAMAGE_JET);
      if (!p.leaveAt) this.abortJet(p);
      this.emit('jet_hurt', { itc, proj: p });
      return;
    }
    s.stats.intercepts++;
    const a = this.projPosAt(p, Math.min(1, p.t + 0.01));
    const sp = 60 / p.dur;
    p.state = 'crashing';
    p.crash = {
      vx: (a.x - p.pos.x) * sp * 0.6 + (this.rng() - 0.5) * 6,
      vy: p.kind === 'MISSILE' ? 4 : 2,
      vz: (a.z - p.pos.z) * sp * 0.6,
      spin: 0, spinRate: 3 + this.rng() * 4,
    };
    if (p.kind === 'JET') {
      this.sides[p.owner].air.jet = 'lost'; this.sides[p.owner].air.left = 0;
      this.earn(def, R.BOUNTY.SHOOT_JET);
      s.morale = Math.min(100, s.morale + R.MORALE.SHOOT_JET);
    } else if (p.kind === 'MISSILE') {
      this.earn(def, R.BOUNTY.INTERCEPT_MISSILE);
      s.morale = Math.min(100, s.morale + R.MORALE.INTERCEPT_MISSILE);
    } else this.earn(def, R.BOUNTY.INTERCEPT_DRONE);
    this.emit('intercept_hit', { itc, proj: p });
  }

  impact(p) {
    const att = p.owner, def = other(p.owner);
    if (this.phase !== 'battle') { this.emit('impact', { proj: p, result: 'late', side: def }); return; }
    const A = this.sides[att], D = this.sides[def];
    const tg = p.target;
    let result = 'none';
    if (tg.kind === 'air') {
      const a = D.air;
      if (a.status !== 'active' && a.status !== 'building') { this.emit('impact', { proj: p, result: 'ruins', side: def }); return; }
      A.stats.hits++;
      a.hp -= a.status === 'building' && p.kind === 'MISSILE' ? a.hp : R.WEAPONS[p.kind].damage; // وهو ينبني صاروخ واحد يكفيه
      if (a.hp > 0) { this.emit('impact', { proj: p, result: 'air_damaged', side: def }); return; }
      a.hp = 0; a.status = 'ruins'; a.buildLeft = 0;
      const jetLost = a.jet !== 'flying' && a.jet !== 'lost';
      if (a.jet !== 'flying') { a.jet = 'lost'; a.left = 0; }
      this.earn(att, R.AIR.BOUNTY);
      D.morale = Math.max(0, D.morale - R.AIR.MORALE);
      this.emit('impact', { proj: p, result: 'air', side: def, jetLost });
      this.checkWipe(def);
      return;
    }
    if (tg.kind === 'slot') {
      const sl = D.slots[tg.index];
      if (sl.status === 'active' || sl.status === 'building') {
        const type = sl.type;
        sl.hp -= R.WEAPONS[p.kind].damage;
        A.stats.hits++;
        if (sl.hp > 0) {
          this.emit('impact', { proj: p, result: 'platform_damaged', ptype: type, slot: tg.index, side: def });
          return;
        }
        sl.hp = 0;
        sl.status = 'ruins'; sl.destroyed = true; sl.ready = 0; sl.buildLeft = 0; sl.cooldown = 0;
        const info = TYPE_INFO[type]; A.stats.plat++;
        this.earn(att, info.bounty);
        D.morale = Math.max(0, D.morale - info.morale);
        result = 'platform';
        this.emit('impact', { proj: p, result, ptype: type, slot: tg.index, side: def });
        this.checkWipe(def);
      } else {
        this.emit('impact', { proj: p, result: 'ruins', slot: tg.index, side: def });
      }
    } else {
      const t = D.tents[tg.index];
      if (t.destroyed) {
        this.emit('impact', { proj: p, result: 'ruins', tent: tg.index, side: def });
      } else {
        t.hp -= R.WEAPONS[p.kind].damage;
        t.damaged = true;
        A.stats.hits++;
        if (t.hp <= 0) {
          t.hp = 0; t.destroyed = true; A.stats.tent++;
          if (this.headDown(att, def, tg.index, p)) return;
          A.knowledge.tents[tg.index] = 'empty';
          this.earn(att, R.BOUNTY.EMPTY_TENT);
          D.morale = Math.max(0, D.morale - R.MORALE.EMPTY_TENT);
          this.emit('impact', { proj: p, result: 'tent_empty', tent: tg.index, side: def });
        } else {
          A.knowledge.tents[tg.index] = 'survived';
          D.morale = Math.max(0, D.morale - R.MORALE.FORTIFIED_SURVIVED);
          this.emit('impact', { proj: p, result: 'tent_survived', tent: tg.index, side: def });
        }
      }
    }
  }

  // فيها القائد؟ انتهت الجولة. و2 ضد 2 لها حساب ثاني في duo.js
  headDown(att, def, tent, p) {
    if (this.sides[def].general !== tent) return false;
    this.sides[att].knowledge.tents[tent] = 'general';
    this.emit('impact', { proj: p, result: 'general', tent, side: def });
    this.finish(att, 'general', { tent, kind: p.kind }); return true;
  }

  // كم شي باقي واقف في القاعدة: المنصات والمطار، واللي تحت البناء محسوب
  standing(side) {
    const up = (x) => x.status === 'active' || x.status === 'building', s = this.sides[side];
    return s.slots.filter(up).length + (up(s.air) ? 1 : 0);
  }
  // القاعدة صارت كلها ركام؟ صاحبها خسر
  checkWipe(side) { if (this.wipeWins && this.phase === 'battle' && this.standing(side) === 0) this.finish(other(side), 'wiped'); }

  autoEngage(side) {
    const threats = this.projectiles
      .filter((p) => p.owner !== side && this.isThreat(p) && p.detected && p.engaged === 0 && (p.kind === 'JET' ? p.inReach && !p.backShot : p.t < 0.95))
      .sort((a, b) => a.detectedAt - b.detectedAt || a.id - b.id);
    for (const p of threats) {
      if (!this.fireInterceptor(side, p)) break;
      if (p.leaveAt) { p.backShot = true; continue; } // الآلي يجرّب عليها مرة وحدة وهي راجعة، والباقي عليك
      // عقيدة الدفاع الحقيقية: صاروخين على البالستي إذا فيه ذخيرة كافية
      if (p.kind !== 'DRONE') {
        const spare = this.activeOf(side, TYPES.AIR_DEFENSE).reduce((n, b) => n + b.ready, 0);
        if (spare >= R.BATTERY.DOUBLE_TAP_MIN - 1) this.fireInterceptor(side, p);
      }
    }
  }

  finish(winner, reason, extra = {}) {
    if (this.phase === 'over') return;
    this.phase = 'over';
    this.winner = winner;
    this.endReason = reason;
    this.emit('game_over', { winner, reason, spots: [this.sides.player.general, this.sides.enemy.general], ...extra }); // الجولة خلصت، فمكان القائدين ما عاد سر
  }

  threatsFor(side) {
    return this.projectiles.filter((p) => p.owner !== side && p.detected && this.isThreat(p));
  }
}

export { KIND_OF, LAUNCHER_OF, tentPos, slotPos };
