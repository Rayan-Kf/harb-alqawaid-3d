// تصويت الخريطة في اللعب العشوائي: خمس ثواني، وإذا اتفقوا تبدأ على طول، وإذا اختلفوا القرعة بين اختيارهم.
// صاحب الغرفة هو اللي يمسك الوقت ويحسم، والضيف يرسل اختياره ويستقبل النتيجة.
import { MAPS, ANY, pickMap, mapArt } from './maps.js';

const $ = (id) => document.getElementById(id);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
export const VOTE = 5000;
const OPEN = 5000, SLOW = 14000, GRACE = 250, LATE = 4000; // انتظار الخصم، وانتظاره إذا عرفنا إنه بيصوّت، ومهلة آخر صوت، ومهلة وصول النتيجة
const known = (id) => MAPS.some((m) => m.id === id);
const nameOf = (id) => MAPS.find((m) => m.id === id).name;
// شاشة التجهيز فيها نفس الرسمات، فنغيّر معرّفات الألوان عشان ما تتعارض
const art = (id) => mapArt(id).replace(/id="(\w+)"/g, 'id="v-$1"').replace(/url\(#(\w+)\)/g, 'url(#v-$1)');

export function settle(a, b) {
  if (a && b) return a === b ? { map: a, how: 'same' } : { map: Math.random() < 0.5 ? a : b, how: 'split' };
  return a || b ? { map: a || b, how: 'one' } : { map: pickMap(ANY), how: 'none' };
}

export class MapVote {
  // game: { send(data), tick(), chime() }
  constructor(game) { this.game = game; this.reset(); }

  reset() {
    clearInterval(this.clock); clearInterval(this.knock); clearTimeout(this.limit);
    this.end?.(null); this.end = null;
    this.mine = this.foe = null; this.foeOpen = this.foeHi = false; this.phase = 'off'; this.role = null; this.cards = new Map();
    $('match').classList.remove('voting'); $('match-maps').replaceChildren();
  }

  // أول ما ينربطون: يقول لخصمه إن نسخته فيها تصويت
  hello() { this.game.send({ k: 'hi' }); }

  // role: 'host' أو 'guest' أو 'robot'. ترجع الخريطة، أو null إذا ما صار تصويت (خصمك على نسخة قديمة)
  run(role, robot) {
    // الروبوت الطيّب يمشي مع اختيارك
    this.kind = Math.random() < 0.35;
    this.role = role; this.phase = 'open';
    $('match').classList.add('voting');
    $('match-title').textContent = 'صوّتوا على الخريطة'; $('match-time').textContent = 'ننتظر خصمك';
    this.cards = new Map(MAPS.map(({ id, name }) => {
      const b = document.createElement('button'); b.type = 'button';
      b.innerHTML = `${art(id)}<b>${name}</b><i class="me" hidden>أنت</i><i class="foe" hidden>خصمك</i>`;
      b.onclick = () => this.pick(id);
      return [id, b];
    }));
    $('match-maps').replaceChildren(...this.cards.values());
    this.mark();
    const done = new Promise((r) => { this.end = r; });
    if (role === 'robot') {
      this.go(VOTE);
      // كل روبوت له خرايط يحبها، والسريع يختار بدري
      const pool = robot?.maps.length && Math.random() < 0.7 ? robot.maps : MAPS.map((m) => m.id);
      this.limit = setTimeout(() => this.setFoe(pool[Math.floor(Math.random() * pool.length)]), (900 + Math.random() * 1800) * (robot?.tempo || 1));
    } else {
      this.wait(OPEN);
      if (this.foeHi) this.wait(SLOW);
      if (role === 'host') { if (this.foeOpen) this.go(VOTE); }
      else { const hi = () => this.game.send({ k: 'open' }); hi(); this.knock = setInterval(hi, 900); }
    }
    return done;
  }

  // ما وصل للتصويت: صاحب الغرفة يحسم باللي عنده، والضيف يكمل على خريطة صاحب الغرفة
  wait(ms) {
    clearTimeout(this.limit);
    this.limit = setTimeout(async () => {
      if (this.role === 'host') { this.decide(); return; }
      const end = this.end; this.phase = 'done'; for (const b of this.cards.values()) b.disabled = true;
      $('match-title').textContent = 'خصمك يختار الخريطة'; $('match-time').textContent = '';
      await wait(900); if (this.end === end) this.finish(null);
    }, ms);
  }

  net(m) {
    if (!this.foeHi) { this.foeHi = true; if (this.phase === 'open' && this.role !== 'robot') this.wait(SLOW); }
    if (m.k === 'open') { this.foeOpen = true; if (this.role === 'host') { if (this.phase === 'open') this.go(VOTE); else if (this.phase === 'vote') this.game.send({ k: 'go', ms: this.left() }); } }
    else if (m.k === 'go') { if (this.role === 'guest' && this.phase === 'open') this.go(Math.min(VOTE, Number(m.ms) || VOTE)); }
    else if (m.k === 'pick') { if (known(m.map)) this.setFoe(m.map); }
    else if (m.k === 'done') { if (this.role === 'guest' && ['open', 'vote'].includes(this.phase) && known(m.map)) this.show(m.map, m.how, known(m.mine) ? m.mine : null, known(m.yours) ? m.yours : null); }
  }

  left() { return Math.max(0, this.until - performance.now()); }

  go(ms) {
    clearInterval(this.knock); clearTimeout(this.limit);
    this.phase = 'vote'; this.until = performance.now() + ms;
    if (this.role === 'host') this.game.send({ k: 'go', ms });
    let last = 0;
    const tick = () => {
      const s = Math.ceil(this.left() / 1000);
      if (s !== last) { last = s; $('match-time').textContent = String(s); if (s) this.game.tick(); }
      const over = performance.now() - this.until;
      if (this.role === 'guest') { if (over > LATE) this.finish(null); }
      else if (over > (this.role === 'host' ? GRACE : 0)) this.decide();
    };
    this.clock = setInterval(tick, 100); tick();
    if (this.role === 'host' && this.mine) this.game.send({ k: 'pick', map: this.mine });
    this.agree();
  }

  pick(id) {
    if (!['open', 'vote'].includes(this.phase) || this.mine === id) return;
    this.mine = id; this.game.tick(); this.mark();
    if (this.role !== 'robot') this.game.send({ k: 'pick', map: id });
    else if (this.kind && id !== this.foe) { clearTimeout(this.limit); this.limit = setTimeout(() => this.setFoe(this.mine), 800 + Math.random() * 1200); }
    this.agree();
  }

  setFoe(id) { if (this.phase === 'done') return; this.foe = id; this.mark(); this.agree(); }
  agree() { if (this.phase === 'vote' && this.role !== 'guest' && this.mine && this.mine === this.foe) this.decide(); }

  mark() {
    for (const [id, b] of this.cards) {
      b.setAttribute('aria-pressed', id === this.mine);
      b.querySelector('.me').hidden = id !== this.mine; b.querySelector('.foe').hidden = id !== this.foe;
    }
  }

  decide() {
    if (!['open', 'vote'].includes(this.phase)) return;
    const { map, how } = settle(this.mine, this.foe);
    if (this.role === 'host') this.game.send({ k: 'done', map, how, mine: this.mine, yours: this.foe });
    this.show(map, how, this.foe, this.mine);
  }

  // النتيجة: إذا اختلفوا يتنقل الضوء بين الخريطتين ويوقف على وحدة
  async show(map, how, foe, mine) {
    clearInterval(this.clock); clearInterval(this.knock); clearTimeout(this.limit);
    this.phase = 'done'; this.foe = foe; this.mine = mine; this.mark();
    const end = this.end, live = () => this.end === end;
    for (const b of this.cards.values()) b.disabled = true;
    const light = (id) => { for (const [k, b] of this.cards) b.classList.toggle('on', k === id); };
    if (how === 'split') {
      $('match-title').textContent = 'اختلفتوا، والقرعة تحسم'; $('match-time').textContent = '';
      const other = map === mine ? foe : mine;
      for (let i = 5; i >= 0; i--) { light(i % 2 ? other : map); this.game.tick(); await wait(130 + (5 - i) * 35); if (!live()) return; }
    }
    light(map); $('match').classList.add('voted'); this.game.chime();
    $('match-title').textContent = how === 'same' ? `اتفقتوا على ${nameOf(map)}` : how === 'none' ? `ما أحد صوّت، والقرعة اختارت ${nameOf(map)}` : `بتلعبون على ${nameOf(map)}`;
    $('match-time').textContent = '';
    await wait(1300);
    if (live()) this.finish(map);
  }

  finish(map) { const end = this.end; this.end = null; clearInterval(this.clock); clearInterval(this.knock); clearTimeout(this.limit); this.phase = 'done'; end?.(map); }
}
