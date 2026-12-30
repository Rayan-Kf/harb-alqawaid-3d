// اللعب العشوائي: ندوّر على لاعب حقيقي والأعلام تدور في مربعين، وإذا ما لقينا خلال مدة قصيرة يوقف على روبوت.
import { flagPicture, cleanFlag } from './flag.js';
import { RANKS, rankIndex, rankName, insignia } from './ranks.js';
import { MapVote } from './vote.js';
import { PERSONAS } from './personas.js';
import { ruknTag } from './hooks.js';
import { bust } from './officer.js';

const $ = (id) => document.getElementById(id);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const SEARCH = 10000, ASK = 1500, MIN_SPIN = 2600, JOIN = 10000;
const T = (c, w, t, x = 150, y = 92) => ({ c, w, t, x, y });
const L = (c, w, ...p) => ({ c, w, p });
// علم بخطوط عريضة وفوقه كتابة أو شكل
export const ROBOTS = [
  { name: 'صقر الصحراء', bg: 'yellow', items: [L('black', 30, 30, 125, 150, 60, 270, 125), L('black', 14, 150, 60, 150, 140)], win: 'الصقر ما يخطي هدفه' },
  { name: 'الذيب', bg: 'black', items: [T('white', 64, 'الذيب'), L('red', 14, 20, 160, 280, 160)], win: 'لا تنام وعين الذيب صاحية' },
  { name: 'رعد', bg: 'purple', items: [L('yellow', 20, 185, 15, 120, 95, 175, 88, 110, 165)], win: 'سمعت الصوت متأخر' },
  { name: 'عاصفة 9', bg: 'orange', items: [T('white', 64, '9', 235), L('white', 16, 25, 50, 90, 35, 150, 60, 195, 45), L('white', 16, 25, 95, 90, 80, 150, 105, 195, 90), L('white', 16, 25, 140, 90, 125, 150, 150, 195, 135)], win: 'العاصفة عدّت من هنا' },
  { name: 'النمر', bg: 'orange', items: [L('black', 18, 60, 10, 80, 70, 55, 120), L('black', 18, 130, 60, 150, 120, 125, 170), L('black', 18, 210, 10, 230, 70, 205, 120)], win: 'هجمة وحدة تكفي' },
  { name: 'سهيل', bg: 'blue', items: [L('white', 14, 150, 25, 150, 155), L('white', 14, 85, 90, 215, 90), L('white', 9, 105, 45, 195, 135), L('white', 9, 195, 45, 105, 135)], win: 'جولة زينة، نتقابل مرة ثانية' },
  { name: 'البرق', bg: 'white', items: [L('red', 34, 0, 20, 300, 20), L('red', 34, 0, 160, 300, 160), T('black', 42, 'البرق')], win: 'أسرع مما توقعت؟' },
  { name: 'الدرع', bg: 'green', items: [L('white', 18, 95, 30, 205, 30, 205, 90, 150, 150, 95, 90, 95, 30)], win: 'دفاعي قوي، وهجومي أقوى' },
  { name: 'ظل الجبل', bg: 'red', items: [L('black', 26, 20, 150, 100, 60, 150, 115, 205, 40, 285, 150)], win: 'ما شفتني إلا متأخر' },
  { name: 'المدار', bg: 'black', items: [L('yellow', 40, 150, 89, 151, 89), L('blue', 9, 45, 120, 60, 60, 150, 25, 240, 60, 255, 120), L('blue', 9, 45, 120, 150, 155, 255, 120)], win: 'قمري كان فوقك طول الوقت' },
].map((r) => ({ ...r, color: r.bg, flag: cleanFlag(r), robot: true }));
// كل روبوت له رتبة، ويطلع لك اللي قريب من رتبتك: نفسها أكثر شي، وأبعد شي ثلاث رتب
const NEAR = [5, 4, 2, 0.7];
export function pickRobot(points, last, rnd = Math.random) {
  const mine = rankIndex(points), list = ROBOTS.filter((r) => r.name !== last).map((r) => [NEAR[Math.abs(PERSONAS[r.name].rank - mine)] || 0, r]);
  let n = rnd() * list.reduce((s, [w]) => s + w, 0);
  return (list.find(([w]) => (n -= w) < 0) || list[0])[1];
}

export class Matchmaker {
  // game: { open(room, host), drop(), startOnline(map), startRobot(robot, cfg, map), send(vote), me() , cancel(), tick(), chime() }
  constructor(account, game) {
    this.account = account; this.game = game; this.on = false; this.turn = 0; this.vote = new MapVote(game);
    $('match-cancel').onclick = () => { this.stop(); game.cancel(); };
  }

  async start(cfg) {
    const turn = ++this.turn;
    this.vote.reset(); this.cfg = cfg; this.on = true; this.found = false; this.t0 = performance.now();
    $('match').classList.remove('hidden', 'landed', 'voted');
    $('match-title').textContent = 'ندوّر لك على خصم'; $('match-rule').textContent = cfg.autoDefense ? 'جولة بدفاع آلي' : 'جولة بدون دفاع آلي';
    for (const s of ['mine', 'foe']) { $(`${s}-reel`).parentElement.querySelector('.off')?.remove(); this.spin(s); $(`${s}-name`).textContent = ''; $(`${s}-rank`).textContent = ''; }
    // عد تنازلي: إذا وصل صفر يجيه روبوت
    const left = () => { if (!this.found) $('match-time').textContent = `${Math.max(0, Math.ceil((SEARCH - (performance.now() - this.t0)) / 1000))} ث`; };
    this.clock = setInterval(left, 200); left(); $('match-cancel').classList.remove('hidden');
    this.search(turn);
  }

  live(turn) { return this.on && turn === this.turn; }

  async search(turn) {
    let fails = 0;
    while (this.live(turn)) {
      // آخر فرصة: لو انربطنا بلاعب في نفس لحظة الاستسلام ندخل معه
      const last = performance.now() - this.t0 >= SEARCH || fails > 2;
      const r = await this.account.call(last ? 'match_leave' : 'match', last ? {} : { p_auto: this.cfg.autoDefense });
      if (!this.live(turn)) { if (r.waiting) this.account.call('match_leave', {}); return; }
      if (r.room) { this.join(turn, r); return; }
      if (last) { this.robot(turn); return; }
      if (r.error) fails++;
      await wait(Math.max(50, Math.min(ASK, SEARCH - (performance.now() - this.t0)))); // آخر سؤال مع الصفر بالضبط
    }
  }

  join(turn, r) {
    this.host = !!r.host; this.game.open(r.room, r.host);
    this.joinTimer = setTimeout(() => { if (this.live(turn) && !this.found) this.lost(); }, JOIN);
  }

  // الخصم انقطع قبل البداية: نكمل البحث
  lost() {
    if (!this.on) return;
    clearTimeout(this.joinTimer); this.game.drop();
    this.stop(); this.start(this.cfg);
  }

  // وصل اسم الخصم وعلمه
  async peer(foe) {
    if (!this.on || this.found) return;
    const turn = this.turn;
    clearTimeout(this.joinTimer); this.vote.hello();
    if (!await this.reveal(turn, foe)) return;
    const map = await this.vote.run(this.host ? 'host' : 'guest');
    if (this.live(turn)) this.game.startOnline(map);
  }

  // جيم ثاني مع نفس الخصم: على التصويت على طول
  async again(foe) {
    this.stop();
    const turn = this.turn, me = this.game.me();
    this.on = this.found = true;
    $('match').classList.remove('hidden', 'voted'); $('match').classList.add('landed');
    $('match-rule').textContent = ''; $('match-cancel').classList.add('hidden');
    for (const [side, who] of [['mine', me], ['foe', foe]]) { $(`${side}-reel`).replaceChildren(this.strip([who])); this.label(side, who); }
    if (!foe.robot) this.vote.hello();
    const map = await this.vote.run(foe.robot ? 'robot' : this.host ? 'host' : 'guest', foe.robot && PERSONAS[foe.name]);
    if (!this.live(turn)) return;
    if (foe.robot) this.game.startRobot(foe, this.cfg, map); else this.game.startOnline(map);
  }

  async robot(turn) {
    // الروبوت القديم ما له رتب، كله نخبة
    const ranked = this.account.switches?.mind === true, pool = ROBOTS.filter((r) => r.name !== this.lastRobot);
    let r = ranked ? pickRobot(this.game.me().points || 0, this.lastRobot) : pool[Math.floor(Math.random() * pool.length)];
    if (ranked) r = { ...r, rank: PERSONAS[r.name].rank };
    this.lastRobot = r.name;
    if (!await this.reveal(turn, r)) return;
    const map = await this.vote.run('robot', PERSONAS[r.name]);
    if (this.live(turn)) this.game.startRobot(r, this.cfg, map);
  }

  async reveal(turn, foe) {
    this.found = true;
    $('match-cancel').classList.add('hidden');
    await wait(Math.max(0, MIN_SPIN - (performance.now() - this.t0)));
    if (!this.live(turn)) return false;
    $('match-title').textContent = 'لقينا خصمك'; $('match-time').textContent = '';
    const me = this.game.me();
    await this.land('mine', me); if (!this.live(turn)) return false;
    await this.land('foe', foe); if (!this.live(turn)) return false;
    $('match').classList.add('landed'); this.game.chime();
    await wait(1300);
    return this.live(turn);
  }

  stop() {
    this.on = false; this.turn++; this.vote.reset();
    clearInterval(this.clock); clearTimeout(this.joinTimer);
    for (const s of ['mine', 'foe']) $(`${s}-reel`).getAnimations({ subtree: true }).forEach((a) => a.cancel());
  }
  cancelSearch() { this.stop(); this.account.call('match_leave', {}); }
  hide() { this.stop(); $('match').classList.add('hidden'); }

  // ---------- بكرة الأعلام ----------
  strip(flags) {
    const s = document.createElement('div'); s.className = 'strip';
    s.append(...flags.map((f) => flagPicture(f.flag, f.color, 'reel-flag', 3)));
    return s;
  }
  shuffled() { return [...ROBOTS].sort(() => Math.random() - 0.5); }
  still() { return matchMedia('(prefers-reduced-motion: reduce)').matches; }

  spin(side) {
    const set = this.shuffled(), s = this.strip([...set, set[0]]);
    $(`${side}-reel`).replaceChildren(s);
    if (!this.still()) s.animate([{ transform: `translateY(${-100 * set.length / (set.length + 1)}%)` }, { transform: 'translateY(0)' }], { duration: side === 'mine' ? 1000 : 860, iterations: Infinity });
  }

  // تبطى البكرة لين توقف على العلم المطلوب
  async land(side, who) {
    const flags = [who, ...this.shuffled().slice(0, 9)], s = this.strip(flags);
    $(`${side}-reel`).replaceChildren(s);
    if (!this.still()) {
      const a = s.animate([{ transform: `translateY(${-100 * (flags.length - 1) / flags.length}%)` }, { transform: 'translateY(1.2%)', offset: 0.88 }, { transform: 'translateY(0)' }], { duration: side === 'mine' ? 1100 : 1700, easing: 'cubic-bezier(.12,.7,.25,1)' });
      const tick = setInterval(() => this.game.tick(), 130);
      // النافذة المغطاة توقف حركتها، فما ننتظرها أكثر من وقتها
      await Promise.race([a.finished.catch(() => {}), wait(side === 'mine' ? 1400 : 2000)]); a.finish(); clearInterval(tick);
    }
    this.label(side, who);
  }

  label(side, who) {
    $(`${side}-name`).textContent = who.name;
    // شخصيته تطلع جنب علمه
    $(`${side}-reel`).parentElement.querySelector('.off')?.remove(); $(`${side}-reel`).after(bust(who.robot ? who.name : who.face, who.robot ? who.rank ?? 0 : rankIndex(who.points || 0), { rukn: who.rukn > 0, look: side === 'mine' ? -0.7 : 0.7 }));
    $(`${side}-rank`).replaceChildren(...(who.robot ? (who.rank == null ? ['روبوت'] : [insignia(RANKS[who.rank].at), RANKS[who.rank].name, ' · ', 'روبوت']) : who.points == null ? [] : [insignia(who.points), rankName(who.points), ...ruknTag(who)]));
  }
}
