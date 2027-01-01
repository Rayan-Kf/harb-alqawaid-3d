// روبوتات اللعب العشوائي: كل واحد له طبع ثابت تعرفه من اسمه. يهجم على شكل موجات ويوقف يجمع،
// ويتعلّق بهدف، ويزعل إذا انضرب، ويسرح أحياناً. ما يغش: يشوف اللي يشوفه أي لاعب بس.
import { GAME_RULES as R, TYPES } from './rules.js';
import { StrategicBotAI } from './bot.js';
import { makeBot as makeOldBot } from './personas-old.js';

const ML = TYPES.MISSILE_LAUNCHER, DP = TYPES.DRONE_PAD, RD = TYPES.RADAR, AD = TYPES.AIR_DEFENSE;

// opens: بدايات يختار منها. aim: وش يحب يضرب. moves: كيف يهجم. wave: كم ثانية يهدا وكم ثانية يهجم
// rank: رتبته في العشوائي (0 ملازم، 9 فريق أول)، وقوته منها. موزعة على ترتيبهم الفعلي لما لعبوا ضد بعض
// manual: بدايات ثانية إذا ما فيه دفاع آلي
// air: كم ثانية بعد فتح المطار يفكر فيه (null = ما يهتم). mood: وش يسوي إذا بدا يخسر. maps: خرايطه المفضلة
const P = (o) => ({ tempo: 1, focus: 0.5, fakes: 0.3, fortify: 2, reserve: 1, slip: 0.07, wave: [10, 16], air: 40, mood: 'calm', maps: [], ...o });
export const PERSONAS = {
  'صقر الصحراء': P({ rank: 5, says: 'يعشق الطائرة', opens: [[RD, AD, ML, DP], [RD, AD, AD, ML]], build: [AD, DP, ML, RD], upgrades: ['RADAR', 'MAG_DRONE', 'BATTERY_CAPACITY', 'LAUNCH_SPEED', 'MAG_MISSILE'],
    aim: { ad: 3, radar: 1, guns: 1, air: 3, tent: 2 }, moves: { drone: 3, missile: 2, combo: 2 }, wave: [11, 15], air: 0, saves: true, maps: ['desert', 'sea'] }),
  'الذيب': P({ rank: 0, says: 'يصبر ثم ينقض', opens: [[ML, DP, RD, AD], [RD, AD, DP, ML]], build: [DP, ML, AD, RD, AD], upgrades: ['MAG_DRONE', 'MAG_MISSILE', 'RADAR', 'LAUNCH_SPEED', 'BATTERY_CAPACITY'],
    aim: { ad: 2, radar: 1, guns: 1, air: 1, tent: 3 }, wounded: 4, moves: { combo: 6, missile: 2, double: 2 }, wave: [15, 26], focus: 0.85, maps: ['snow', 'city'] }),
  'رعد': P({ rank: 9, says: 'صواريخ ورا صواريخ', opens: [[ML, ML, AD, RD]], build: [AD, DP, RD, DP], upgrades: ['LAUNCH_SPEED', 'MAG_MISSILE', 'MAG_MISSILE', 'BATTERY_CAPACITY', 'RADAR'],
    aim: { ad: 3, radar: 1, guns: 1, air: 1, tent: 3 }, moves: { missile: 5, double: 5, drone: 1 }, wave: [7, 26], tempo: 0.9, mood: 'rage', maps: ['city', 'desert'] }),
  'عاصفة 9': P({ rank: 1, says: 'يغرقك مسيّرات', opens: [[DP, ML, RD, AD]], build: [DP, AD, RD, ML], upgrades: ['MAG_DRONE', 'LAUNCH_SPEED', 'MAG_DRONE', 'BATTERY_CAPACITY', 'RADAR'],
    aim: { ad: 4, radar: 1, guns: 0.7, air: 1, tent: 4 }, moves: { swarm: 6, drone: 1, combo: 6 }, wave: [11, 22], focus: 0.75, maps: ['sea', 'island'] }),
  'النمر': P({ rank: 8, says: 'مندفع وما يوقف', opens: [[ML, ML, RD, AD], [ML, ML, DP, AD]], build: [AD, DP, AD, RD], upgrades: ['LAUNCH_SPEED', 'MAG_MISSILE', 'MAG_DRONE', 'BATTERY_CAPACITY'],
    aim: { ad: 1, radar: 0, guns: 1, air: 1, tent: 7 }, moves: { missile: 5, combo: 3, double: 2, drone: 1 }, wave: [3, 40], tempo: 0.7, focus: 0.3, fakes: 0.05, reserve: 0.4, air: 90, mood: 'rage', maps: ['island', 'desert'] }),
  'سهيل': P({ rank: 7, says: 'هادي ويقرا لعبك', opens: [[ML, DP, RD, AD], [RD, AD, ML, DP]], build: [AD, ML, DP, RD, AD], upgrades: ['RADAR', 'BATTERY_CAPACITY', 'MAG_MISSILE', 'LAUNCH_SPEED', 'MAG_DRONE', 'BATTERY_RELOAD'],
    aim: { ad: 3, radar: 1, guns: 1, air: 1, tent: 4 }, reads: true, moves: { combo: 4, missile: 2, drone: 2, feint: 1 }, wave: [9, 18], slip: 0.03, maps: ['desert', 'snow'] }),
  'البرق': P({ rank: 2, says: 'سريع وما تعرف وش يضرب', opens: [[ML, DP, RD, AD], [ML, DP, RD, AD], [ML, ML, DP, AD]], build: [ML, AD, DP, RD], upgrades: ['LAUNCH_SPEED', 'MAG_DRONE', 'MAG_MISSILE', 'RADAR'],
    aim: { ad: 2, radar: 2, guns: 2, air: 2, tent: 2 }, moves: { drone: 5, missile: 5, feint: 2 }, wave: [5, 14], tempo: 0.6, focus: 0.05, reserve: 0.5, slip: 0.12, mood: 'rage', maps: ['sea', 'city'] }),
  'الدرع': P({ rank: 3, says: 'يتحصّن ثم يهجم في الآخر', opens: [[RD, AD, AD, ML], [RD, AD, AD, DP]], manual: [[RD, AD, ML, DP], [RD, AD, ML, ML]], build: [ML, DP, RD, DP], upgrades: ['BATTERY_CAPACITY', 'RADAR', 'BATTERY_RELOAD', 'MAG_MISSILE', 'RADAR', 'MAG_DRONE'],
    aim: { ad: 3, radar: 1, guns: 1.5, air: 2, tent: 4 }, moves: { combo: 5, missile: 2, drone: 2 }, wave: [11, 20], late: true, tempo: 1, reserve: 1.3, mood: 'turtle', maps: ['snow', 'sea'] }),
  'ظل الجبل': P({ rank: 4, says: 'مخادع يشغلك بمكان ويضرب بمكان', opens: [[ML, DP, RD, AD]], build: [AD, ML, DP, RD], upgrades: ['MAG_DRONE', 'RADAR', 'LAUNCH_SPEED', 'BATTERY_CAPACITY', 'MAG_MISSILE'],
    aim: { ad: 2, radar: 1, guns: 1, air: 1, tent: 4 }, moves: { feint: 8, combo: 2, drone: 1 }, wave: [12, 18], fakes: 1, focus: 0.25, maps: ['city', 'snow'] }),
  'المدار': P({ rank: 6, says: 'يعميك أول ثم يضرب', opens: [[RD, ML, DP, AD], [RD, RD, ML, AD]], build: [AD, DP, ML, RD], upgrades: ['RADAR', 'RADAR', 'MAG_MISSILE', 'BATTERY_CAPACITY', 'LAUNCH_SPEED'],
    aim: { ad: 1.5, radar: 9, guns: 0.5, air: 1, tent: 3 }, moves: { missile: 3, combo: 4, double: 1, drone: 1 }, wave: [11, 18], focus: 0.7, air: 20, maps: ['island', 'sea'] }),
};

// قادة بطولة الأركان: نفس طبع الروبوت، وفوقه خطة أقوى تشتغل في البطولة بس. مجرّبة بمحاكاة ضد كل الروبوتات.
// power: قوة التفكير. الكبار يبدون بدفاعين جويين، وهذا أكثر شي فرق
const C = (power, open, o) => ({ power, opens: [open], build: [AD, ML, DP, RD, AD], upgrades: ['RADAR', 'LAUNCH_SPEED', 'MAG_MISSILE', 'BATTERY_CAPACITY', 'BATTERY_RELOAD', 'MAG_DRONE'], fakes: 0, fortify: 2, reserve: 0.3, press: true, focus: 0.95, tempo: 0.9, ...o });
export const CHIEF = {
  'البرق': { power: 5, plain: true }, // أول قائد: بطبعه العادي بدون الخطة القوية، عشان الجديد يقدر يعدّيه
  'ظل الجبل': C(4, [ML, AD, RD, DP], { fakes: 1, focus: 0.3 }),
  'الدرع': C(8, [RD, AD, AD, ML], { focus: 0.8 }),
  'المدار': C(7, [AD, ML, AD, RD], { aim: { ad: 3, radar: 14, guns: 0.5, air: 1, tent: 4 } }),
  'صقر الصحراء': C(8, [RD, AD, AD, ML]),
  'النمر': C(9, [AD, ML, AD, RD], { tempo: 0.7, wave: [3, 40], aim: { ad: 5, radar: 0, guns: 0.7, air: 1, tent: 6 } }),
  'رعد': C(9, [AD, ML, AD, RD], { tempo: 0.7, aim: { ad: 6.9, radar: 1, guns: 0.7, air: 1, tent: 4 } }),
};

const SKILL = { training: { trick: 0.3, slip: 3, know: 0.2, rest: 1.2 }, field: { trick: 1, slip: 1, know: 0.5, rest: 1 }, elite: { trick: 1.5, slip: 0.4, know: 0.75, rest: 0.6 } };
// قوة الروبوت من رتبته: ملازم يخطي ويتأخر، وفريق أول نخبة كاملة، واللي بينهم درجة درجة
const mix = (a, b, k) => (Array.isArray(a) ? a.map((v, i) => mix(v, b[i], k)) : typeof a === 'number' ? a + (b - a) * k : a);
const between = (set, x) => { const [a, b, k] = x < 0.5 ? [set.training, set.field, x * 2] : [set.field, set.elite, x * 2 - 1]; return Object.fromEntries(Object.keys(a).map((n) => [n, mix(a[n], b[n], k)])); };
const powerOf = (rank) => 0.1 + 0.1 * rank;
const TRICKS = ['combo', 'swarm', 'feint', 'double'];

export class PersonaBot extends StrategicBotAI {
  constructor(state, net, { persona, rank, ...opts }) {
    const x = rank == null ? null : powerOf(rank);
    if (x != null) opts.difficulty = x < 0.35 ? 'training' : x < 0.85 ? 'field' : 'elite';
    super(state, net, opts);
    if (x != null) this.p = between(R.BOT, x);
    const own = PERSONAS[persona], c = this.who = own.chief ? { ...own, manual: null, ...own.chief } : own, j = () => this.rand(0.85, 1.18);
    this.skill = x == null ? SKILL[this.difficulty] : between(SKILL, x);
    // قادة البطولة: خططهم أقوى (chief)، وما يسرحون ويرتاحون أقل. بس سرعة يدهم وعينهم، وذخيرتهم وفلوسهم، مثل أي لاعب
    this.chief = !!own.chief; if (this.chief) this.skill = { trick: 2.2, slip: 0, know: 1, rest: 0.3 };
    // نفس الطبع، بس كل جولة تفرق شوي
    this.tempo = c.tempo * j();
    this.p = { ...this.p, think: this.p.think.map((v) => v * this.tempo * (this.chief ? 0.7 : 1)), reaction: this.p.reaction.map((v) => v * j()), fakeFortify: c.fakes, adapt: false };
    this.wave = [c.wave[0] * j() * this.skill.rest * (state.autoDefense ? 0.75 : 0.5), c.wave[1] * j()];
    const opens = (!state.autoDefense && c.manual) || c.opens;
    this.open = opens[Math.floor(this.rng() * opens.length)];
    this.on = false; this.turnAt = 6 + this.wave[0] * this.rand(0.1, 0.5);
    this.hurtAt = -99; this.pain = 0; this.mark = null; this.seenKinds = { MISSILE: 0, DRONE: 0, JET: 0 }; this.known = new Set();
  }

  get plan() { return { start: this.open, build: this.who.build, upgrades: this.who.upgrades, fortifyGeneral: this.who.fortify }; }
  get says() { return this.who.says; }

  update(dt) {
    super.update(dt);
    if (this.state.phase !== 'battle') return;
    // يعد وش يرسل عليه خصمه، من اللي انكشف في راداره
    if (this.who.reads) for (const p of this.state.projectiles) if (p.owner !== this.side && p.detected && p.kind in this.seenKinds && !this.known.has(p.id)) { this.known.add(p.id); this.seenKinds[p.kind]++; }
  }

  // ---------- المزاج ----------
  feel() {
    const S = this.state, me = this.me(), T = S.time;
    const pain = me.slots.filter((s) => s.status === 'ruins').length + me.tents.filter((t) => t.destroyed || t.damaged).length * 2 + (me.air.status === 'ruins' ? 1 : 0);
    if (pain > this.pain) { this.hurtAt = T; if (this.who.mood === 'rage') { this.on = true; this.turnAt = Math.max(this.turnAt, T + 20); } }
    this.pain = pain;
    this.behind = me.morale < this.foe().morale - 8 || pain >= 3;
    if (T >= this.turnAt) { this.on = !this.on; this.turnAt = T + this.wave[this.on ? 1 : 0] * this.rand(0.7, 1.35); if (this.on) this.mark = null; }
  }
  get angry() { return this.who.mood === 'rage' && this.state.time - this.hurtAt < 25; }
  get hiding() { return this.who.mood === 'turtle' && this.state.time - this.hurtAt < 12; }
  get push() { return (this.who.press && this.state.time > 60) || this.state.time >= this.state.doubleAt || (this.behind && !this.hiding); }

  reserve() { return super.reserve() * (this.angry ? 0.2 : this.who.reserve); }

  think() {
    this.feel();
    if (this.rng() < this.who.slip * this.skill.slip) return; // سرح شوي
    const S = this.state, attack = () => this.fight(), me = this.me(), g = me.tents[me.general];
    // خيمة القائد أول شي، وما فيه لاعب يخليها مكشوفة
    if (g.level < this.who.fortify && !g.damaged && S.time < 60 && this.act({ type: 'FORTIFY', tent: me.general }).ok) return;
    const saving = this.who.saves && S.time > 30 && S.time < 200 && me.air.status === 'none' && me.money < R.AIR.PRICE + 40;
    let order;
    if (S.time < 40) order = this.on ? [attack, () => this.restock(), () => this.fortify(), () => this.upgrade()] : [() => this.fortify(), () => this.upgrade(), () => this.restock()];
    else if (this.angry) order = [() => this.restock(), attack, () => this.airStrike(), () => this.rebuildOrBuild()];
    else if (this.hiding) order = [() => this.rebuildOrBuild(), () => this.fortify(), () => this.upgrade(), () => this.restock()];
    else {
      order = [() => this.restock(), () => this.rebuildOrBuild(), () => this.airfield(), () => this.rush(), () => this.airStrike(), attack, () => this.upgrade(), () => this.fortify(), () => this.expand()];
      if (saving) order = [() => this.restock(), () => this.airfield(), attack];
    }
    for (const step of order) if (step()) break;
    if (this.angry) this.nextThink -= this.p.think[0] * 0.35;
  }

  airfield() {
    const { air } = this.who;
    if (air == null || this.state.time < R.AIR.OPEN_AT + air) return false;
    return super.airfield();
  }

  // ---------- وين يضرب ----------
  chooseTarget() {
    const S = this.state, foe = this.recall(), w = { ...this.who.aim }, up = (s) => s.status === 'active' || s.status === 'building';
    if (this.mark && S.validTarget(this.side, this.mark) && this.rng() < this.who.focus) return this.mark;
    const slots = foe.slots.filter(up), noAD = !slots.some((s) => s.type === AD);
    // دفاعه طايح؟ أي لاعب يشوفها فرصة على الخيام
    if (noAD && this.difficulty !== 'training') w.tent = (w.tent + 2) * 3;
    if (this.behind || S.time >= S.doubleAt) w.tent *= 1.6; w.ad *= 1.8;
    // القائد يكسر الدفاع الجوي أول، وإذا طاح كله على الخيام
    if (this.chief) { if (noAD) { w.ad = w.radar = w.guns = 0.2; w.tent *= 2; } else { w.ad *= 2; w.radar *= 0.4; w.guns *= 0.4; w.tent *= 0.5; } }
    if (this.who.reads) { const k = this.seenKinds; if (k.JET >= 2) w.air += 4; w.missile = k.MISSILE > k.DRONE ? 1 : 0; w.drone = k.DRONE > k.MISSILE ? 1 : 0; }
    const list = [];
    for (const s of slots) {
      let v = s.type === AD ? w.ad : s.type === RD ? w.radar : w.guns + (s.type === ML ? w.missile || 0 : w.drone || 0);
      if (s.hp < R.PLATFORM_HP) v += this.who.wounded || 0.8;
      list.push([v, { kind: 'slot', index: s.index }]);
    }
    if (up(foe.air)) list.push([w.air, { kind: 'air', index: 0 }]);
    const known = this.me().knowledge.tents, alive = foe.tents.filter((t) => !t.destroyed);
    for (const t of alive) list.push([(w.tent / alive.length) * (known[t.index] === 'survived' ? 1 + 5 * this.skill.know : 1) * 1.6, { kind: 'tent', index: t.index }]);
    return (this.mark = this.weigh(list));
  }

  weigh(list) {
    let sum = 0; for (const [v] of list) sum += v;
    let r = this.rng() * sum;
    for (const [v, x] of list) if ((r -= v) < 0) return x;
    return list.length ? list[list.length - 1][1] : null;
  }

  // ---------- كيف يهجم ----------
  fight() {
    const S = this.state, me = this.me(), at = S.time;
    if (this.scheduled.some((j) => j.at > at + 6) || !(this.on || this.push)) return false;
    if (this.who.late && S.autoDefense && at < S.doubleAt && this.rng() < 0.15) return false;
    if (!S.canLaunch(this.side, 'MISSILE').ok && !S.canLaunch(this.side, 'DRONE').ok) return false;
    this.look();
    const mM = me.mags.MISSILE.ammo, mD = me.mags.DRONE.ammo;
    const canM = S.canLaunch(this.side, 'MISSILE').ok, canD = S.canLaunch(this.side, 'DRONE').ok;
    const can = { drone: canD, missile: canM, double: canM && mM >= 2, swarm: canD && mD >= 3, combo: canD && mD >= 2 && mM >= 1 && S.activeOf(this.side, ML).length > 0, feint: canD && mD >= 2 && mM >= 1 && S.activeOf(this.side, ML).length > 0 };
    let list = Object.entries(this.who.moves).filter(([k]) => can[k]).map(([k, v]) => [v * (TRICKS.includes(k) ? this.skill.trick : 1), k]);
    if (!list.length) list = ['missile', 'drone'].filter((k) => can[k]).map((k) => [1, k]);
    const move = this.weigh(list), target = move && this.chooseTarget();
    if (!target) return false;
    if (move === 'missile') return this.fire('MISSILE', target);
    if (move === 'drone' && target.kind === 'tent' && canM && this.rng() < 0.7) return this.fire('MISSILE', target);
    if (move === 'drone') return this.fire('DRONE', target);
    const add = (kind, t, goal, keep = 14) => this.scheduled.push({ at: at + t, kind, target: goal, until: at + t + keep });
    const gap = S.launchCooldown(this.side, 'DRONE') / Math.max(1, S.activeOf(this.side, DP).length), wide = R.WEAPONS.DRONE.flight - R.WEAPONS.MISSILE.flight;
    if (move === 'double') { add('MISSILE', 0, target); add('MISSILE', this.rand(0.3, 1.2), target); return true; }
    const enemyAD = this.knownAD();
    if (move === 'swarm') { const n = Math.min(mD, 3 + Math.floor(this.rng() * 4)); for (let i = 0; i < n; i++) add('DRONE', i * gap * this.rand(0.7, 1), target, 20); return true; }
    const n = Math.min(mD, 2 + Math.round(enemyAD * this.skill.trick * 0.7) + Math.floor(this.rng() * 2));
    if (move === 'feint') {
      // المسيّرات تشغله في جهة، والصاروخ على هدف ثاني
      this.mark = null; let goal = this.chooseTarget();
      for (let i = 0; i < 4 && goal.kind === target.kind && goal.index === target.index; i++) { this.mark = null; goal = this.chooseTarget(); }
      for (let i = 0; i < n; i++) add('DRONE', i * gap, target, 20);
      add('MISSILE', wide + this.rand(-1, 1.5), goal);
      if (this.push && mM > 1) add('MISSILE', wide + 2, goal);
      return true;
    }
    for (let i = 0; i < n; i++) add('DRONE', i * gap, target, 20);
    for (let k = 0; k < Math.min(mM, this.push ? 2 : 1); k++) add('MISSILE', wide + (n - 1) * gap * 0.3 + k * 0.5, target);
    return true;
  }
}

// human: مفتاح «الروبوت يفكر كإنسان» في صفحة الأدمن. إذا مقفل يرجع الروبوت القديم مثل ما كان
export function makeBot(state, net, difficulty, name, human) {
  if (!human) return makeOldBot(state, net, difficulty, name);
  const opts = { side: 'enemy', difficulty, seed: Math.floor(Math.random() * 1e9) };
  // كل الروبوتات لها شخصية، وتتغير كل جولة. بس التدريب يبقى هادي للاعب الجديد
  const rank = PERSONAS[name]?.rank; // العشوائي بس يحدد الاسم، فالرتبة له. وضع البوت العادي قوته من مستواه
  if (!PERSONAS[name] && difficulty !== 'training') { const all = Object.keys(PERSONAS); name = all[Math.floor(Math.random() * all.length)]; }
  return PERSONAS[name] ? new PersonaBot(state, net, { ...opts, persona: name, rank }) : new StrategicBotAI(state, net, opts);
}
