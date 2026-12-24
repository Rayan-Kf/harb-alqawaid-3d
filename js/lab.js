// ميدان التجربة: للأدمن بس، وضد البوت بس. تتحكم في البوت والفلوس والوقت والشكل، وترجّع أي شي تدمّر.
// الجولة هنا ما تنحسب أبداً (S.tested)، فما فيها نقاط ولا عملات ولا مهام.
import * as THREE from 'three';
import { GAME_RULES as R, TYPE_INFO, TYPES } from './rules.js';
import { tentPos } from './layout.js';
import { GameState, LAUNCHER_OF } from './state.js';
import { KINDS, ITEMS, cleanLook } from './base.js';
import { starHeight } from './tents.js';
import { MAPS } from './maps.js';
import { canTest, testEnd, mode } from './admin.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const TABS = [['fire', 'هجوم البوت'], ['help', 'المساعدات'], ['match', 'الجولة'], ['look', 'الأشكال']];
const FLAGS = {
  sleep: ['البوت نايم', 'ما يسوي شي إلا اللي تأمره فيه'], foeGuard: ['دفاع البوت شغال', 'يصد صواريخك وطياراتك'], myGuard: ['دفاعي الآلي شغال', 'طفّه إذا تبي الضربة توصلك'],
  free: ['فلوس وذخيرة مفتوحة', 'كل شي مجاني والمخازن ما تخلص'], fast: ['بناء وتجهيز فوري', 'المنصات والمطار والطيارة جاهزة على طول'], god: ['قائدي ما يموت', 'تنضرب الخيمة وتبقى واقفة'], reveal: ['اكشف قائد البوت', 'نجمة حمرا فوق خيمته'],
};
const SPEEDS = [[0, 'وقّف'], [0.3, 'بطيء'], [1, 'عادي'], [3, 'سريع']];

export class Lab {
  // full: ميدان التجربة، والبوت نايم وكل المساعدات شغالة. open: وضع الأدمن، جولة طبيعية بفلوس وبناء بلا حدود. وإلا جولة عادية تحولت لتجربة
  constructor(game, full, open) {
    this.game = game; this.on = { sleep: full, foeGuard: true, myGuard: true, free: full || !!open, fast: full || !!open, god: full, reveal: false }; this.speed = 1; this.frozen = full; this.look = null; this.foeLook = null; this.queue = []; this.tab ||= 'fire'; this.goal = 'any';
    const S = this.S = game.state, base = GameState.prototype; S.tested = true;
    S.autoEngage = (side) => { if (this.on[side === 'player' ? 'myGuard' : 'foeGuard']) base.autoEngage.call(S, side); };
    S.impact = (p) => {
      const t = p.owner === 'enemy' && p.target.kind === 'tent' && S.sides.player.tents[p.target.index], safe = this.on.god && t && !t.destroyed && S.sides.player.general === t.index;
      if (safe) t.hp = 99; base.impact.call(S, p); if (safe) { t.hp = t.maxHp; t.damaged = false; }
    };
    $('btn-lab').hidden = false; panel(full); this.render();
  }

  stop() { this.star?.removeFromParent(); $('btn-lab').hidden = true; panel(false); $('result-revive').hidden = true; this.game.speed = 1; this.game.lab = null; this.game.applyColors(); }
  say(text, tone = 'info') { this.game.hud.report(text, tone); }

  // قبل كل خطوة من الجولة
  step(dt) {
    const S = this.S, g = this.game; if (S.phase !== 'battle') return;
    if (this.frozen) S.matchSeconds += dt;
    const me = S.sides.player, foe = S.sides.enemy;
    if (this.on.free) { me.money = R.ECONOMY.CAP; for (const k of ['MISSILE', 'DRONE']) { me.mags[k].ammo = S.magCapacity('player', k); me.mags[k].restockLeft = 0; } }
    for (const sl of me.slots) sl.rebuilt = false; // تعيد البناء كم مرة تبي
    if (this.on.fast) {
      if (S.time < R.AIR.OPEN_AT) { S.matchSeconds += R.AIR.OPEN_AT - S.time; S.time = R.AIR.OPEN_AT; }
      for (const sl of me.slots) { sl.buildLeft = Math.min(sl.buildLeft, 0.01); sl.cooldown = Math.min(sl.cooldown, 0.4); if (sl.type === TYPES.AIR_DEFENSE && sl.status === 'active') sl.ready = S.batteryCapacity('player'); }
      me.air.buildLeft = Math.min(me.air.buildLeft, 0.01); me.air.left = Math.min(me.air.left, 0.01);
    }
    if (!this.on.sleep) g.bot?.update(dt); else if (!S.autoDefense && this.on.foeGuard) g.bot?.defend();
    this.queue = this.queue.filter((q) => { if ((q.at -= dt) > 0) return true; this.fire(q.kind, q.target, true); return false; });
    if (this.on.reveal !== !!this.star) this.mark();
    if (this.star) { const t = tentPos('enemy', foe.general); this.star.position.set(t.x, starHeight(g.looks[1].now.tent) + 0.4 + Math.sin(S.time * 2) * 0.3, t.z); this.star.rotation.y += dt * 2; }
  }

  mark() { if (this.star) { this.star.removeFromParent(); this.star = null; return; } this.star = new THREE.Mesh(new THREE.OctahedronGeometry(0.8), new THREE.MeshStandardMaterial({ color: 0xff5a44, emissive: 0xff3a24, emissiveIntensity: 1.1 })); this.game.scene.add(this.star); }

  goals() {
    const me = this.S.sides.player, out = [['any', 'عشوائي'], ['boss', 'خيمة القائد']];
    me.tents.forEach((t, i) => out.push([`tent${i}`, `خيمة ${i + 1}`])); me.slots.forEach((s, i) => { if (s.type) out.push([`slot${i}`, `${TYPE_INFO[s.type].short}، خانة ${i + 1}`]); });
    if (me.air.status !== 'none') out.push(['air', 'المطار']); return out;
  }

  // الهدف المختار. وإذا كان مدمّر نرجّعه أول عشان تنشاف الضربة
  target() {
    const S = this.S, me = S.sides.player; let g = this.goal;
    if (g === 'any') { const live = this.goals().map(([id]) => id).filter((id) => !['any', 'boss'].includes(id) && S.validTarget('enemy', this.parse(id))); g = live[Math.floor(Math.random() * live.length)] || 'boss'; }
    const t = g === 'boss' ? { kind: 'tent', index: me.general } : this.parse(g);
    if (!S.validTarget('enemy', t)) this.restore('player', t); return t;
  }
  parse(id) { return id === 'air' ? { kind: 'air', index: 0 } : { kind: id.slice(0, 4), index: Number(id.slice(4)) }; }

  // البوت يطلق سلاح عليك: نجهّز له المنصة أو المطار إذا ما عنده
  fire(kind, target = this.target(), quiet) {
    const S = this.S, foe = S.sides.enemy; if (S.phase !== 'battle') return;
    if (kind === 'JET') {
      const a = foe.air; if (a.jet === 'flying') { if (!quiet) this.say('طيارة البوت بالجو. استنّها ترجع', 'warn'); return; }
      if (a.status !== 'active') Object.assign(a, { status: 'active', hp: R.AIR.HP, buildLeft: 0, uid: S.nextId++ }); a.jet = 'ready'; a.left = 0; foe.money = Math.max(foe.money, R.AIR.SORTIE);
    } else {
      const type = LAUNCHER_OF[kind]; let pad = S.activeOf('enemy', type)[0];
      if (!pad) { const i = [foe.slots.find((s) => s.type === type), foe.slots.find((s) => s.status === 'empty'), foe.slots.find((s) => s.status === 'ruins'), foe.slots[0]].find(Boolean).index; S.placePlatform('enemy', i, type); pad = foe.slots[i]; }
      pad.cooldown = 0; foe.mags[kind].restockLeft = 0; foe.mags[kind].ammo = Math.max(1, foe.mags[kind].ammo);
    }
    if (!S.validTarget('enemy', target)) this.restore('player', target);
    const r = S.apply('enemy', { type: 'LAUNCH', kind, target }); if (!r.ok) this.say(r.reason, 'warn');
  }
  // كل الأسلحة على هدف واحد، وتوصل قريب من بعض
  storm() { const target = this.target(); for (const [at, kind] of [[0, 'DRONE'], [0.6, 'DRONE'], [1.2, 'DRONE'], [2, 'JET'], [7.4, 'MISSILE'], [8, 'MISSILE']]) this.queue.push({ at, kind, target }); this.say('هجوم كامل من البوت', 'warn'); }

  // يرجّع كل شي تدمّر أو تضرر، أو هدف واحد بس
  restore(side, only) {
    const S = this.S, s = S.sides[side], is = (kind, i) => !only || (only.kind === kind && (kind === 'air' || only.index === i));
    s.slots.forEach((sl, i) => { if (is('slot', i) && (sl.status === 'ruins' || (sl.status === 'active' && sl.hp < R.PLATFORM_HP))) { S.placePlatform(side, i, sl.type); sl.rebuilt = sl.destroyed = false; } });
    s.tents.forEach((t, i) => { if (is('tent', i)) { t.destroyed = t.damaged = false; t.hp = t.maxHp = R.TENT_HP[t.level]; S.sides[side === 'player' ? 'enemy' : 'player'].knowledge.tents[i] = null; } });
    const a = s.air; if (is('air') && (a.status === 'ruins' || (a.status === 'active' && (a.hp < R.AIR.HP || ['lost', 'repair', 'buying'].includes(a.jet))))) Object.assign(a, { status: 'active', hp: R.AIR.HP, buildLeft: 0, left: 0, uid: S.nextId++, jet: a.jet === 'flying' ? 'flying' : 'ready' });
    if (!only) s.morale = R.MORALE.START;
  }
  restoreAll() { for (const s of ['player', 'enemy']) this.restore(s); for (const m of this.game.effects.scorch) m.visible = false; }

  // بعد النتيجة: القاعدتين ترجع والجولة تكمل من مكانها
  revive() {
    const S = this.S, g = this.game; if (S.phase !== 'over') return;
    g.lastScene?.(); g.lastScene = null; g.slow = 1; S.projectiles = []; S.interceptors = []; this.queue = []; S.phase = 'battle'; S.winner = S.endReason = null; if (S.timeLeft() < 60) S.matchSeconds = S.time + R.DEFAULT_MINUTES * 60;
    this.restoreAll(); g.ended = false; g.effects.clear(); $('result').classList.add('hidden'); $('result-revive').hidden = true; $('hud').classList.remove('hidden'); g.director.script = null; g.director.setMode('mybase'); this.render(); this.say('رجعت القاعدتين وكملت الجولة', 'good');
  }

  setMap(id) { const g = this.game; for (const k of [...g.effects.emitters.keys()]) if (k.startsWith('map-')) g.effects.setEmitter(k, null); g.useMap(id); this.render(); }
  wear(kind, id) { const now = this.look || g0(this.game); this.look = cleanLook({ ...now, [kind]: id }); this.game.applyColors(); this.render(); }

  // ---------- اللوحة ----------
  render() {
    const g = this.game, box = $('lab-body'), chip = (text, on, fn, cls = '') => { const b = el('button', `chip ${cls}`, text); b.type = 'button'; if (on != null) b.setAttribute('aria-pressed', on); b.onclick = () => { g.audio.click(); fn(); }; return b; };
    const row = (title, ...kids) => { const r = el('div', 'lab-row'); if (title) r.append(el('h4', '', title)); const w = el('div', 'chips'); w.append(...kids); r.append(w); return r; };
    const flag = (k) => { const b = chip(FLAGS[k][0], this.on[k], () => { this.on[k] = !this.on[k]; this.render(); }, 'flag'); b.append(el('small', '', FLAGS[k][1])); b.dataset.flag = k; return b; };
    const pick = (list, value, fn, label) => { const s = el('select'); s.setAttribute('aria-label', label); for (const [v, t] of list) { const o = el('option', '', t); o.value = v; o.selected = v === value; s.append(o); } s.onchange = () => fn(s.value); return s; };
    $('lab-tabs').replaceChildren(...TABS.map(([id, name]) => chip(name, this.tab === id, () => { this.tab = id; this.render(); })));
    const V = {
      fire: () => { const goals = this.goals(); if (!goals.some(([id]) => id === this.goal)) this.goal = 'any'; return [
        row('وين يضرب؟', pick(goals, this.goal, (v) => { this.goal = v; }, 'هدف البوت')),
        row('خله يطلق', chip('صاروخ', null, () => this.fire('MISSILE'), 'go'), chip('مسيّرة', null, () => this.fire('DRONE'), 'go'), chip('طيارة', null, () => this.fire('JET'), 'go'), chip('هجوم كامل', null, () => this.storm(), 'go hot')),
        row('', flag('sleep'), flag('foeGuard'), flag('myGuard'))]; },
      help: () => [row('', flag('free'), flag('fast'), flag('god'), flag('reveal')), row('رجّع اللي تدمّر', chip('قاعدتي', null, () => { this.restore('player'); this.say('رجعت قاعدتك', 'good'); }, 'go'), chip('قاعدة البوت', null, () => { this.restore('enemy'); this.say('رجعت قاعدة البوت', 'good'); }, 'go'), chip('الثنتين', null, () => { this.restoreAll(); this.say('رجعت القاعدتين', 'good'); }, 'go'))],
      match: () => [row('سرعة اللعب', ...SPEEDS.map(([v, t]) => chip(t, this.speed === v, () => { this.speed = v; g.speed = v; this.render(); }))), row('وقت الجولة', chip('الوقت واقف', this.frozen, () => { this.frozen = !this.frozen; this.render(); })),
        row('الخريطة', ...MAPS.map((m) => chip(m.name, g.world.map === m.id, () => this.setMap(m.id)))), row('شف النهاية', chip('فوز', null, () => testEnd(g, 'win'), 'go'), chip('فوز بالمعنويات', null, () => testEnd(g, 'win', 'MORALE'), 'go'), chip('فوز بالركام', null, () => testEnd(g, 'win', 'RUINS'), 'go'), chip('هزيمة', null, () => testEnd(g, 'lose'), 'go hot'), chip('هزيمة بالمعنويات', null, () => testEnd(g, 'lose', 'MORALE'), 'go hot'), chip('هزيمة بالركام', null, () => testEnd(g, 'lose', 'RUINS'), 'go hot'), chip('تعادل', null, () => testEnd(g, 'draw')))],
      look: () => { const now = this.look || g0(g), both = !!this.foeLook; return [el('p', 'lab-note', 'جرّب أي شكل مجاناً. ما ينشرى، ويرجع شكلك أول ما تطلع من التجربة.'), ...KINDS.map(([k, name]) => { const r = row('', el('span', 'lab-kind', name), pick(ITEMS.filter((i) => i.kind === k).map((i) => [i.id, i.name]), now[k], (v) => { this.wear(k, v); if (both) { this.foeLook = this.look; g.applyColors(); } }, name)); return r; }), row('', chip('ركّب أقوى شكل', null, () => { this.look = cleanLook(Object.fromEntries(KINDS.map(([k]) => [k, ITEMS.filter((i) => i.kind === k).at(-1).id]))); if (both) this.foeLook = this.look; g.applyColors(); this.render(); }, 'go'), chip('نفسه على البوت', both, () => { this.foeLook = both ? null : cleanLook(now); g.applyColors(); this.render(); }))]; },
    }[this.tab](); const top = box.scrollTop; box.replaceChildren(...V); box.scrollTop = top;
  }
}
// اللوحة في الجوال تاخذ مكان القوائم تحت، فالساحة تبقى باينة فوق
function panel(open) { $('lab').hidden = !open; document.body.classList.toggle('lab-open', open); const c = window.game?.camera, W = innerWidth, H = innerHeight; if (!c) return; if (open && $('hud').classList.contains('port')) c.setViewOffset(W, H, 0, H * 0.24, W, H); else c.clearViewOffset(); }
const g0 = (g) => cleanLook((mode.live && mode.look) || g.account?.me?.base);

// من صفحة الأدمن: جولة جاهزة بدون شاشة التجهيز
export function openLab(game) {
  if (!game.home.admin.allowed) return; const U = game.setupScreen;
  game.openSetup('bot'); U.hide(); game.newMatch(); game.random = null; game.lab = new Lab(game, true);
  game.begin({ platforms: [...U.platforms], general: U.general, difficulty: U.difficulty === 'training' ? 'field' : U.difficulty, autoDefense: true, minutes: R.DEFAULT_MINUTES, quality: U.quality }); game.lab?.render();
}

// وضع الأدمن شغال: أي جولة ضد البوت تبدأ بلا حدود وما تنحسب
export function autoLab(game) { if (game.lab || !mode.live || !canTest(game)) return; game.lab = new Lab(game, false, true); game.hud.report('وضع الأدمن: كل شي بلا حدود، والجولة ما تنحسب', 'info'); }

export function bindLab(game) {
  $('btn-lab').onclick = () => { panel($('lab').hidden); game.audio.click(); if (!$('lab').hidden) game.lab?.render(); };
  $('lab-close').onclick = () => panel(false);
  $('result-revive').onclick = () => game.lab?.revive();
  // إخفاء الأيقونات: ضغطة على الشاشة ترجعها، والسحب يحرك الكاميرا عادي
  const show = () => { document.body.classList.remove('bare'); }; let down = null;
  $('hide-icons').onclick = () => { if (!game.home.admin.allowed) return; game.setMenu(false); document.body.classList.add('bare'); const h = $('bare-hint'); h.getAnimations().forEach((a) => a.cancel()); h.animate([{ opacity: 1 }, { opacity: 1, offset: 0.7 }, { opacity: 0 }], { duration: 2600, fill: 'both' }); };
  addEventListener('pointerdown', (e) => { down = document.body.classList.contains('bare') ? [e.clientX, e.clientY, performance.now()] : null; }, true);
  addEventListener('pointerup', (e) => { if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 10 && performance.now() - down[2] < 450) show(); down = null; }, true);
  addEventListener('keydown', (e) => { if (e.key === 'Escape') show(); });
}
