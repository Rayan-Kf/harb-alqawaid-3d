// شاشة 2 ضد 2: يشتغل بس إذا الصفحة مفتوحة على القاعدة الكبيرة. يركّب فوق اللعبة العادية بدون ما يغيّر ملفاتها.
import * as THREE from 'three';
import { GAME_RULES as R, TYPE_INFO } from './rules.js';
import { DuoState, DuoBot, OldDuoBot, DUO_RULES as D, SIGNALS } from './duo.js';
import { NetworkSyncManager } from './network.js';
import { leaveDuo } from './layout.js';
import { drawFlag, cleanFlag } from './flag.js';
import { starHeight } from './tents.js';
import { TENT_NAMES, esc } from './ui.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
// روبوتات التجربة، ومكتوب عليها إنها روبوت
const CREW = { mate: { name: 'روبوت سند', bg: 'green' }, foes: [{ name: 'روبوت رعد', bg: 'red' }, { name: 'روبوت برق', bg: 'orange' }] };
const setText = (e, t) => { if (e.textContent !== t) e.textContent = t; };

export function install(g) {
  const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'css/team.css'; document.head.append(css); document.body.classList.add('duo');
  const mateName = () => g.crew?.mate.name || CREW.mate.name, wrap = (o, k, fn) => { const old = o[k].bind(o); o[k] = (...a) => fn(old, ...a); };

  // ---------- الجولة ----------
  wrap(g, 'newMatch', (old) => { old(); g.state = new DuoState({ seed: Math.floor(Math.random() * 1e9) }); g.net = new NetworkSyncManager(g.state); clearStars(); });
  g.begin = (cfg) => {
    g.audio.unlock(); g.applyQuality(cfg.quality); g.useMap(g.setupScreen.map); g.crew = CREW;
    const S = g.state; S.autoDefense = cfg.autoDefense; S.setMinutes(cfg.minutes); S.tested = true; g.difficulty = cfg.difficulty; // تجربة مع روبوتات: ما تنحسب
    const r = g.net.dispatch('player', { type: 'SETUP', platforms: cfg.platforms, general: cfg.general }, 0); if (!r.ok) { g.hud.report(r.reason, 'bad'); return; }
    const seed = () => Math.floor(Math.random() * 1e9), bots = [['player', 1], ['enemy', 0], ['enemy', 1]].map(([side, who]) => new (g.account.switches?.mind === true ? DuoBot : OldDuoBot)(S, g.net, { side, who, difficulty: cfg.difficulty, seed: seed() })); for (const b of bots) b.setup();
    g.bot = { mate: bots[0], says: bots[1].says, update: (dt) => { for (const b of bots) b.update(dt); } };
    g.applyColors(); g.menuButton('إيقاف مؤقت'); $('hud').classList.remove('hidden'); g.director.playIntro(4);
    g.countdown(['3', '2', '1', 'ابدأ!'], () => { S.startBattle(); g.hud.report(`بدأت المعركة. معك ${mateName()}، والدفاع ${S.autoDefense ? 'آلي ويدوي' : 'يدوي بس'}.`, 'info'); });
  };
  wrap(g, 'applyColors', (old) => { old(); g.grounds[0].setFlag2((c) => drawFlag(c, cleanFlag(CREW.mate), CREW.mate.bg)); g.grounds[1].setFlag2((c) => drawFlag(c, cleanFlag(CREW.foes[1]), CREW.foes[1].bg)); });
  // الرئيسية بقاعدتها العادية، فنرجع لها بصفحة جديدة
  g.goHome = () => leaveDuo();

  // ---------- التجهيز ----------
  const U = g.setupScreen; for (const t of ['MISSILE_LAUNCHER', 'AIR_DEFENSE', 'DRONE_PAD', 'RADAR']) if (U.platforms.length < R.START_PLATFORMS && U.platforms.filter((x) => x === t).length < 2) U.platforms.push(t);
  U.platforms.length = R.START_PLATFORMS;
  U.validate = () => { for (const t of U.platforms) if (U.platforms.filter((x) => x === t).length > R.MAX_PER_TYPE / 2) return `أقصى شي 3 منصات من نوع ${TYPE_INFO[t].short}`; return null; };
  const h4 = $('setup-slots').previousElementSibling; h4.firstChild.textContent = 'منصاتك الست '; h4.querySelector('small').textContent = 'أقصى شي 3 من نفس النوع';
  wrap(U, 'render', (old) => { old(); $('setup-title').textContent = '2 ضد 2'; });
  $('base-panel').querySelectorAll('.row-title small')[1].textContent = 'تقدر تحصّن 3 خيام، والتحصين ما ينشاف';

  // ---------- لوحة الخوي ----------
  const box = el('div', 'panel'), chip = el('button', 'mate-chip'), dot = el('i'), nm = el('b'), cash = el('span', 'mate-cash'), more = el('div', 'mate-more'), save = el('button', 'btn primary mate-save'), down = el('div', 'panel');
  box.id = 'mate'; chip.append(dot, nm, cash, el('u', '', '▾')); chip.setAttribute('aria-expanded', 'false'); save.onclick = () => g.act({ type: 'REVIVE' });
  const give = el('div', 'mate-row'), say = el('div', 'mate-say'); give.append(el('span', '', 'أرسل فلوس'));
  const gives = D.GIVE.map((n) => { const b = el('button', 'btn small', `${n}⚡`); b.onclick = () => g.act({ type: 'GIVE', amount: n }); give.append(b); return [n, b]; });
  SIGNALS.forEach((t, id) => { const b = el('button', 'btn small', t); b.onclick = () => { g.act({ type: 'PING', id }); open(false); }; say.append(b); });
  const open = (on) => { more.classList.toggle('open', on); chip.setAttribute('aria-expanded', on); }; chip.onclick = () => open(!more.classList.contains('open'));
  document.addEventListener('pointerdown', (e) => { if (!box.contains(e.target)) open(false); });
  more.append(give, say); box.append(chip, save, more);
  down.id = 'im-down'; const dt1 = el('b'), dt2 = el('p'), pick = el('div', 'down-tents'); const picks = TENT_NAMES.map((n, i) => { const b = el('button', 'btn small', n); b.onclick = () => g.act({ type: 'TENT', tent: i }); pick.append(b); return b; }); down.append(dt1, dt2, pick);
  $('hud').append(box, down);

  const panel = () => {
    const S = g.state, s = S.sides.player, me = s.heads[S.view.player], w = 1 - S.view.player, mate = s.heads[w];
    setText(nm, mateName()); box.dataset.is = mate.status; setText(cash, mate.status === 'dead' ? 'مات' : mate.status === 'hurt' ? 'مصاب' : `${Math.floor(mate.money)}⚡`);
    const can = mate.status === 'hurt' && s.revives > 0 && me.status === 'up'; save.hidden = mate.status !== 'hurt' || (!can && !mate.healing); save.disabled = mate.healing > 0;
    setText(save, mate.healing > 0 ? `ينتعش… ${Math.ceil(mate.healing)}ث` : `أنعش خويك · ${Math.ceil(mate.left)}ث`);
    for (const [n, b] of gives) b.disabled = me.status !== 'up' || mate.status === 'dead' || me.money < n || S.phase !== 'battle';
    const hide = me.status === 'up' || S.phase !== 'battle'; if (down.hidden && !hide) open(false); down.hidden = hide; if (hide) return;
    const dead = me.status === 'dead'; setText(dt1, dead ? 'قائدك مات' : 'قائدك مصاب'); setText(dt2, dead ? `${mateName()} يكمّل عنكم. تقدر تتفرج وترسل له رسايل` : me.healing > 0 ? `ترجع بعد ${Math.ceil(me.healing)}ث. وين تبي ترجع؟` : `${mateName()} عنده ${Math.ceil(me.left)}ث عشان ينعشك. وين تبي ترجع؟`);
    pick.hidden = dead; const ok = S.freeTents('player', S.view.player); picks.forEach((b, i) => { b.hidden = !ok.includes(i); b.classList.toggle('primary', me.tent === i); });
  };
  const H = g.hud;
  wrap(H, 'update', (old, dt, now) => { const tick = now - H.lastText >= 0.1; old(dt, now); if (tick) panel(); });
  wrap(H, 'fresh', (old) => { old(); open(false); });
  // سطر الطائرات: يعرض الأقرب للإطلاق، وكم وحدة جاهزة
  const jn = H.jetEl.btn.parentElement.querySelector('.j-name'), icon = jn.querySelector('svg')?.outerHTML || '';
  wrap(H, 'updateJet', (old) => {
    const S = g.state, a = S.sides.player.air, rank = (j, left) => (j === 'ready' ? 0 : j === 'lost' ? 500 : j === 'flying' ? 300 : 100 + left), n = a.status === 'active' && rank(a.b.jet, a.b.left) < rank(a.jet, a.left) ? 1 : 0;
    S.jet('player', n, old); const t = a.status === 'active' ? `الطائرات ${(a.jet === 'ready') + (a.b.jet === 'ready')}/2` : 'طائرتين حربية'; if (jn.dataset.t !== t) { jn.dataset.t = t; jn.innerHTML = `${icon} ${t}`; }
  });

  // ---------- الأخبار ----------
  wrap(g, 'onEvent', (old, e) => {
    const mine = e.side === 'player', me = g.state.view.player, him = mine && e.who !== me, foe = () => g.crew?.foes[e.who]?.name || 'قائد العدو';
    switch (e.type) {
      case 'head_hurt':
        if (!mine) H.report(`🎯 أصبتوا ${esc(foe())}! عنده إنعاش واحد`, 'good');
        else { g.audio.siren(); H.report(him ? `🚑 ${esc(mateName())} مصاب! أنعشه خلال دقيقة` : '🚑 قائدك مصاب! انتظر خويك ينعشك', 'bad'); } return;
      case 'head_dead': H.report(mine ? (him ? `☠ ${esc(mateName())} مات، وفلوسه صارت عندك. كمّل لحالك` : '☠ قائدك مات، وخويك يكمّل') : `🎯 ${esc(foe())} مات! باقي واحد`, mine ? 'bad' : 'good'); return;
      case 'revive': H.report(mine ? (him ? `🚑 تنعش ${esc(mateName())}، يرجع بعد ${D.REVIVE}ث` : `🚑 خويك ينعشك، ترجع بعد ${D.REVIVE}ث`) : `⚠ ${esc(foe())} ينتعش الحين`, mine ? 'good' : 'warn'); return;
      case 'head_up': if (mine) { g.audio.buildDone(); H.report(him ? `✅ ${esc(mateName())} رجع للمعركة` : '✅ رجعت! خيمتك تغيّرت', 'good'); } else H.report(`⚠ ${esc(foe())} رجع، وغيّر خيمته`, 'warn'); return;
      case 'give': if (mine) { g.audio.cash(); H.report(him ? `💰 ${esc(mateName())} أرسل لك ${e.amount}⚡` : `💰 أرسلت ${e.amount}⚡ لـ${esc(mateName())}`, 'good'); } return;
      case 'ping': if (mine) { H.report(`💬 ${him ? esc(mateName()) : 'أنت'}: ${SIGNALS[e.id]}`, 'info'); if (him) g.audio.lock(); else g.bot?.mate?.hear(e.id); } return;
      case 'quit_ask': if (mine) H.report(him ? `🏳 ${esc(mateName())} يبي يستسلم` : '🏳 ينتظر موافقة خويك', 'warn'); return;
    }
    old(e);
  });

  // ---------- الطائرة الثانية ----------
  wrap(g, 'syncAir', (old, side, a, dt) => {
    old(side, a, dt); const m = g.airVis[side].model, j = m?.parts.jet2; if (!j) return;
    const on = a.status === 'active' && ['ready', 'prep', 'repair'].includes(a.b.jet); j.visible = on; if (!on) return;
    const out = side === 'player' ? 1 : -1; j.rotation.y = Math.PI / 2 + 0.5 * out; j.userData.bomb.visible = a.b.jet === 'ready';
  });

  // ---------- نجمة على خيمتك وخيمة خويك ----------
  let stars = []; const clearStars = () => { for (const s of stars) s.removeFromParent(); stars = []; };
  for (const v of g.tentVis.player) v.star = null;
  wrap(g, 'syncTent', (old, side, i, t) => { const v = g.tentVis[side][i]; v.star = { rotation: {}, position: {} }; old(side, i, t); v.star = null; });
  wrap(g, 'syncVisuals', (old, dt) => {
    old(dt); const S = g.state, s = S.sides.player; if (!s.ready) return;
    if (!stars.length) stars = [0xffd34a, 0x6fd8ff].map((c) => { const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.8), new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.9 })); g.scene.add(m); return m; });
    [S.view.player, 1 - S.view.player].forEach((w, n) => { const h = s.heads[w], m = stars[n], v = g.tentVis.player[h.tent]; m.visible = !!v && h.status === 'up'; if (!m.visible) return; m.position.copy(v.root.position); m.position.y += starHeight(g.looks[0].now.tent) + Math.sin(g.t * 2 + n) * 0.3; m.rotation.y = g.t * 1.8; });
  });

  g.newMatch(); g.home.hide(); $('home').classList.add('hidden'); g.openSetup('bot'); $('setup-back').onclick = () => leaveDuo();
}
