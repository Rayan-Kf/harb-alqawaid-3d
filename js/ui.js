// الواجهة: الشريط العلوي، الهجوم، الرادار، القاعدة، القمر الصناعي، التجهيز والنتيجة.
import { tr } from './i18n.js';
import { navy } from './navy.js';
import { cleanLook, robotLook } from './base.js';
import { heatChip, pipTone, showHeat } from './heat.js';
import { renderEarned } from './missions.js';
import { MAPS, ANY, cleanMap, mapArt } from './maps.js';
import { RANKS, insignia, cleanPoints, epaulette, rankIndex, rankProgress } from './ranks.js';
import { cleanFace } from './gear.js';
import { cleanFlag, cleanLine, isCustom, flagPicture, MAX_WIN } from './flag.js';
import { GAME_RULES as R, TYPES, TYPE_INFO, FLAG_COLORS, fmtTime } from './rules.js';
import { ICONS } from './rules.js';
import { CAMERA_MODES } from './camera.js';
import { baseCenter, dist2D, slotPos } from './layout.js';
import { cleanMinutes } from './state.js';

const $ = (id) => document.getElementById(id);
// التخزين المحلي ممكن يكون مقفل في بعض المتصفحات، فنحميه
export const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* تجاهل */ } },
};
// الجوال يبدأ بجودة منخفضة عشان ما يثقل ولا يسخن
export const defaultQuality = () => (window.matchMedia('(pointer: coarse)').matches ? 'low' : 'high');
// شاشة كاملة: مباشرة إذا المتصفح يسمح، وإلا نشرح طريقة الآيفون
export const fullscreen = {
  on() { return document.fullscreenElement || document.webkitFullscreenElement; },
  async toggle() {
    const d = document, el = d.documentElement;
    try {
      if (this.on()) { await (d.exitFullscreen || d.webkitExitFullscreen).call(d); return; }
      const fn = el.requestFullscreen || el.webkitRequestFullscreen;
      if (!fn) throw new Error('unsupported');
      await fn.call(el);
      if (window.matchMedia('(pointer: coarse)').matches) screen.orientation?.lock?.('landscape').catch(() => {});
    } catch { dispatchEvent(new Event('fs-guide')); }
  },
  init() {
    if (navigator.standalone) for (const b of document.querySelectorAll('.fs-btn:not(.msg-btn)')) b.classList.add('hidden');
    for (const b of document.querySelectorAll('.fs-btn:not(.msg-btn)')) b.onclick = () => this.toggle();
    const setFeed = (off) => {
      $('hud').classList.toggle('no-feed', off); $('btn-feed').classList.toggle('muted', off); store.set('7rb.feed', off ? 'off' : 'on');
      $('btn-feed').querySelector('span').textContent = off ? 'إظهار الرسائل' : 'إخفاء الرسائل';
    };
    $('btn-feed').onclick = () => setFeed(!$('hud').classList.contains('no-feed'));
    setFeed(store.get('7rb.feed') === 'off');
    // أيقونة الشاشة الرئيسية للآيفون لازم تكون PNG، فنرسمها من نفس الشعار
    const img = new Image();
    img.onload = () => { const c = document.createElement('canvas'); c.width = c.height = 180; c.getContext('2d').drawImage(img, 0, 0, 180, 180); const l = document.createElement('link'); l.rel = 'apple-touch-icon'; l.href = c.toDataURL('image/png'); document.head.appendChild(l); };
    img.src = 'icon.svg';
  },
};
// المساحة الآمنة بعيد عن النوتش وحواف الجوال
function area() {
  const c = getComputedStyle($('safe')), n = (k) => parseFloat(c[k]) || 0;
  return { w: window.innerWidth - n('paddingLeft') - n('paddingRight'), h: window.innerHeight - n('paddingTop') - n('paddingBottom') };
}
// حجم القوائم: تبدأ بالمقاس المناسب للشاشة، وما تكبر لين تتراكب
export const uiScale = {
  want: Number(store.get('7rb.ui')) || 0, value: 1,
  port() { return window.innerWidth < 700 && window.innerHeight > window.innerWidth; },
  fit() { const a = area(); return this.port() ? Math.min(1, a.w / 380) : Math.min(1, a.w / 1100, a.h / 620); },
  min() { return this.port() ? 0.7 : Math.max(0.35, Math.min(0.6, this.fit() - 0.15)); },
  max() { return this.port() ? 1.2 : Math.min(1.5, Math.max(this.fit(), Math.floor(area().w / 100) / 10)); },
  apply() {
    this.value = Math.min(this.max(), Math.max(this.min(), this.want || this.fit()));
    document.documentElement.style.setProperty('--ui', this.value);
    $('topbar').style.zoom = this.port() && this.value > 1 ? 1 / this.value : ''; // الجوال بالطول: الشريط اللي فوق ما يكبر، عشان زر الإيقاف ما يطلع برا الشاشة
    $('hud').classList.toggle('port', this.port());
    $('hud').classList.toggle('short', !this.port() && area().h / this.value < 560);
    $('hud').classList.toggle('compact', !this.port() && window.innerWidth / this.value < 1200);
    $('popover').classList.add('hidden');
    for (const e of document.querySelectorAll('.ui-val')) e.textContent = `${Math.round(this.value * 100)}%`;
    for (const e of document.querySelectorAll('.ui-minus')) e.disabled = this.value <= this.min() + 0.001;
    for (const e of document.querySelectorAll('.ui-plus')) e.disabled = this.value >= this.max();
  },
  step(d) { this.want = Math.round((this.value + d * 0.1) * 10) / 10; this.apply(); this.want = this.value; store.set('7rb.ui', this.value); },
  init() {
    fullscreen.init();
    for (const e of document.querySelectorAll('.ui-minus')) e.onclick = () => this.step(-1);
    for (const e of document.querySelectorAll('.ui-plus')) e.onclick = () => this.step(1);
    // تبويبات الجوال: الضغط على المفتوح يسكّره عشان تشوف الساحة
    const tabs = [...document.querySelectorAll('#tabs button')];
    const open = (t) => { $('hud').dataset.tab = t; $('popover').classList.add('hidden'); for (const b of tabs) b.classList.toggle('on', b.dataset.tab === t); };
    for (const b of tabs) b.onclick = () => open($('hud').dataset.tab === b.dataset.tab ? '' : b.dataset.tab);
    open('attack');
    window.addEventListener('resize', () => this.apply());
    this.apply();
  },
};
const h = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };
// الاسم يكتبه لاعب ثاني، فما ينعرض إلا كنص
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const parse = (s) => { try { return JSON.parse(s); } catch { return null; } };
const cleanName = (s) => String(s ?? '').replace(/[\u0000-\u001f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16);
const KIND_NAME = { MISSILE: 'صاروخ بالستي', DRONE: 'مسيّرة', JET: 'طائرة', BOMB: 'قنبلة' };
// شكل كل تهديد على الرادار من فوق، ومقدمته لفوق
const BLIPS = {
  MISSILE: new Path2D('M0-19C3-15 4-11 4-6V8L10 16V19L4 16V19H-4V16L-10 19V16L-4 8V-6C-4-11-3-15 0-19Z'),
  DRONE: new Path2D('M0-14 17 11 5 9V15H-5V9L-17 11Z'),
  JET: new Path2D('M0-18 3-6 17 6V9L4 6 8 15H-8L-4 6-17 9V6L-3-6Z'),
};
// لون كل نوع: على الرادار وفي قائمة التهديدات. قبل تطوير الرادار ما ينعرف النوع، فلونه رمادي
const THREAT = { MISSILE: '#ff5040', DRONE: '#ffd23f', JET: '#d48cff' }, UNKNOWN = '#cfd8d2';
const KIND_SHORT = { MISSILE: 'صاروخ', DRONE: 'مسيّرة', JET: 'طائرة', BOMB: 'قنبلة' };
const UPG = {
  RADAR: { name: 'الرادار' },
  BATTERY_CAPACITY: { name: 'صواريخ اعتراض أكثر' },
  BATTERY_RELOAD: { name: 'تعبئة الدفاع أسرع' },
  LAUNCH_SPEED: { name: 'إطلاق أسرع' },
  MAG_MISSILE: { name: 'مخزن الصواريخ' },
  MAG_DRONE: { name: 'مخزن المسيّرات' },
};
const FORM = R.TENTS > 3 ? '7rb.formation2' : '7rb.formation'; // تشكيلة 2 ضد 2 لحالها
export const TENT_NAMES = Array.from({ length: R.TENTS }, (_, i) => `خيمة ${i + 1}`);

export class HUD {
  constructor(game) {
    this.g = game;
    this.lastText = 0;
    this.radarSweep = 0;
    this.radarHit = []; this.aimMarks = []; // aimMarks: وين رميت بالعين
    this.buildStatic();
  }

  get S() { return this.g.state; }

  // ---------- بناء العناصر الثابتة ----------
  buildStatic() {
    // الأسلحة
    const wrap = $('weapons');
    wrap.innerHTML = '';
    this.wEls = {};
    for (const kind of ['MISSILE', 'DRONE']) {
      const el = h('div', 'weapon');
      el.innerHTML = `
        <div class="w-head"><span>${kind === 'MISSILE' ? `${ICONS.missile} صواريخ بالستية` : `${ICONS.drone} مسيّرات انتحارية`}</span><span class="w-count"></span></div>
        <div class="ammo ${kind === 'DRONE' ? 'drone' : ''}"></div>
        <div class="w-meta"><span class="w-a"></span><span class="w-b"></span></div>
        <div class="w-actions">
          <button class="btn danger w-fire">إطلاق<div class="cool"></div></button>
          <button class="btn w-restock">تعبئة</button>
        </div>`;
      el.querySelector('.w-fire').onclick = () => this.g.openSatellite(kind);
      el.querySelector('.w-restock').onclick = () => this.g.act({ type: 'RESTOCK', kind });
      wrap.appendChild(el);
      this.wEls[kind] = el;
    }
    // الطائرة: سطر واحد يتغير زره حسب حالة المطار
    const jet = h('div', 'weapon jet');
    jet.innerHTML = `<div class="j-info"><span class="j-name">${ICONS.jet} طائرة حربية</span><span class="j-state"></span></div><button class="btn"></button>`;
    jet.querySelector('button').onclick = (e) => {
      const a = this.S.sides.player.air;
      if (this.S.rushInfo('player', 'air')) { e.stopPropagation(); this.openRush('air', e.currentTarget); }
      else if (a.status === 'none' || a.status === 'ruins') this.g.act({ type: 'AIRFIELD' });
      else if (a.jet === 'lost') this.g.act({ type: 'BUY_JET' });
      else this.g.openSatellite('JET');
    };
    wrap.appendChild(jet);
    this.jetEl = { state: jet.querySelector('.j-state'), btn: jet.querySelector('button') };
    // أوضاع الكاميرا
    const setMute = (on) => {
      this.g.audio.setMuted(on); store.set('7rb.mute', on ? 'on' : 'off');
      const b = $('btn-mute');
      b.classList.toggle('muted', on); b.querySelector('span').textContent = on ? 'تشغيل الصوت' : 'كتم الصوت';
    };
    this.setMute = setMute;
    $('btn-mute').onclick = () => setMute(!this.g.audio.muted);
    setMute(store.get('7rb.mute') === 'on');
    // مستوى الصوت: من 0 إلى 100، ورفعه يلغي الكتم
    const setVol = (v) => {
      v = Math.max(0, Math.min(100, v));
      this.g.audio.setVolume(v / 100); store.set('7rb.vol', v);
      for (const e of document.querySelectorAll('.vol-val')) e.textContent = `${v}%`;
      for (const e of document.querySelectorAll('.vol-range')) { e.value = v; e.style.setProperty('--v', `${v}%`); }
    };
    for (const e of document.querySelectorAll('.vol-range')) {
      e.oninput = () => { setVol(+e.value); if (+e.value > 0 && this.g.audio.muted) setMute(false); };
      // نغمة قصيرة إذا ترك الشريط، عشان يسمع المستوى الجديد
      e.onchange = () => { if (!this.g.paused) { this.g.audio.unlock(); this.g.audio.lock(); } };
    }
    const saved = store.get('7rb.vol');
    setVol(saved === null || !Number.isFinite(+saved) ? 80 : +saved);
    const nav = $('cam-modes');
    nav.innerHTML = '';
    this.camBtns = {};
    for (const m of CAMERA_MODES) {
      const b = h('button', '', `<span class="k">${m.id}</span>${m.icon}`);
      b.dataset.name = m.name;
      b.onclick = () => this.g.setCameraMode(m.key);
      nav.appendChild(b);
      this.camBtns[m.key] = b;
    }
    // الرادار: الضغط على نقطة تهديد يطلق صاروخ اعتراض
    const radar = $('radar');
    this.rctx = radar.getContext('2d');
    radar.onclick = (e) => {
      const r = radar.getBoundingClientRect();
      const x = (e.clientX - r.left) * (radar.width / r.width), y = (e.clientY - r.top) * (radar.height / r.height);
      if (!this.S.hasRadar('player')) { // بدون رادار: المكان نفسه هو الهدف
        const k = this.aimScale(radar.width), at = { x: (x - radar.width / 2) / k, f: -(y - radar.height / 2) / k }; if (this.S.phase === 'battle' && this.g.act({ type: 'AIM', ...at }).ok) this.aimMarks.push({ ...at, at: performance.now() / 1000 });
        return;
      }
      let best = null, bd = Math.max(30, 24 * radar.width / r.width); // الإصبع في الجوال يحتاج مساحة أكبر
      for (const hit of this.radarHit) { const d = Math.hypot(hit.x - x, hit.y - y); if (d < bd) { bd = d; best = hit; } }
      if (best) this.g.act({ type: 'INTERCEPT', targetId: best.id });
    };
    document.addEventListener('click', (e) => {
      const pop = $('popover');
      if (!pop.classList.contains('hidden') && !pop.contains(e.target) && !e.target.closest('.slot')) pop.classList.add('hidden');
    });
    // تشويش صورة القمر الصناعي
    const nz = $('sat-noise');
    this.noiseCtx = nz.getContext('2d');
    this.noiseImg = this.noiseCtx.createImageData(256, 256);
  }

  // أعلام الطرفين وأسماؤهم في الشريط العلوي
  setSides(me, foe) { for (const [k, p] of [['ours', me], ['theirs', foe]]) { $(`flag-${k}`).replaceChildren(flagPicture(p.flag, p.color, 'flag-pic', 2)); $(`name-${k}`).textContent = p.name; } }

  setCamMode(key) { for (const [k, b] of Object.entries(this.camBtns)) b.classList.toggle('active', k === key); }

  // ---------- الأخبار ----------
  report(text, tone = 'info') {
    text = navy(text);
    const feed = $('feed');
    const m = h('div', `msg ${tone}`, text);
    feed.prepend(m);
    while (feed.children.length > ($('hud').classList.contains('port') ? 2 : 3)) feed.lastChild.remove();
    setTimeout(() => m.classList.add('fade'), 4200);
    setTimeout(() => m.remove(), 4800);
  }

  // جيم جديد: ولا شيء من الجيم اللي قبله يبقى على الشاشة
  fresh() {
    $('feed').replaceChildren(); this.g.closeSatellite(); this.closePopover(); $('confirm').classList.add('hidden');
    this.radarHit = []; this.aimMarks = []; this.lastText = 0;
  }

  // ---------- التحديث كل إطار ----------
  update(dt, now) {
    this.drawRadar(dt);
    if (now - this.lastText < 0.1) return;
    this.lastText = now; showHeat(this.g);
    const S = this.S, me = S.sides.player, foe = S.sides.enemy;

    // الشريط العلوي
    $('money').textContent = this.g.lab?.on.free ? '∞' : Math.floor(me.money);
    const rate = S.incomeRate();
    $('income').textContent = `دخلك ${rate} كل ثانية`;
    const left = S.phase === 'battle' ? S.timeLeft() : S.matchSeconds;
    const tEl = $('timer');
    tEl.textContent = fmtTime(left);
    tEl.classList.toggle('warn', left <= 180 && left > 30);
    tEl.classList.toggle('crit', left <= 30 && S.phase === 'battle');
    $('phase-label').textContent = S.time >= S.doubleAt ? 'الدخل مضاعف' : `يتضاعف بعد ${fmtTime(Math.max(0, S.doubleAt - S.time))}`;
    const mo = Math.round(me.morale), mt = Math.round(foe.morale);
    $('morale-ours-v').textContent = mo + '%';
    $('morale-theirs-v').textContent = mt + '%';

    this.updateWeapons();
    this.updateDefense();
    this.updateBase();
    if (!$('popover').classList.contains('hidden') && this.popSlot !== undefined) this.renderPopover(this.popSlot);
    if (!$('popover').classList.contains('hidden') && this.popRush !== undefined) this.renderRush();
  }

  updateWeapons() {
    const S = this.S, me = S.sides.player;
    for (const kind of ['MISSILE', 'DRONE']) {
      const el = this.wEls[kind];
      const m = me.mags[kind];
      const cap = S.magCapacity('player', kind);
      const ammoEl = el.querySelector('.ammo');
      if (ammoEl.childElementCount !== cap) { ammoEl.innerHTML = ''; for (let i = 0; i < cap; i++) ammoEl.appendChild(h('i')); }
      [...ammoEl.children].forEach((c, i) => { const next = m.restockLeft > 0 && i === m.ammo; c.classList.toggle('full', i < m.ammo); c.classList.toggle('next', next); if (next) c.style.setProperty('--f', `${Math.round((1 - (m.restockLeft - (m.loading - 1) * m.each) / m.each) * 100)}%`); });
      el.querySelector('.w-count').textContent = `${m.ammo}/${cap}`;
      const c = S.canLaunch('player', kind);
      const fire = el.querySelector('.w-fire');
      fire.disabled = S.phase !== 'battle' || !c.ok;
      const pads = S.activeOf('player', kind === 'MISSILE' ? TYPES.MISSILE_LAUNCHER : TYPES.DRONE_PAD);
      const cd = S.launchCooldown('player', kind);
      const minCd = pads.length ? Math.min(...pads.map((p) => p.cooldown)) : 0;
      el.querySelector('.cool').style.transform = `scaleX(${pads.length && minCd > 0 ? minCd / cd : 0})`;
      const a = el.querySelector('.w-a'), b = el.querySelector('.w-b');
      if (m.restockLeft > 0) { a.innerHTML = `<span class="restocking">يتعبّى… ${m.restockLeft.toFixed(1)}ث</span>`; }
      else if (!pads.length) a.textContent = 'ما عندك منصة شغالة';
      else if (minCd > 0) a.textContent = `جاهز بعد ${minCd.toFixed(1)}ث`;
      else a.textContent = `${pads.length} منصة جاهزة`;
      b.textContent = `طيران ${R.WEAPONS[kind].flight}ث`;
      const rs = el.querySelector('.w-restock');
      const price = S.refillPrice('player', kind);
      rs.textContent = m.restockLeft > 0 ? 'يتعبّى…' : `تعبئة ${price}⚡`;
      rs.disabled = S.phase !== 'battle' || m.restockLeft > 0 || m.ammo >= cap || me.money < price;
    }
    this.updateJet();
    this.renderUpgrades('attack-upgrades', ['MAG_MISSILE', 'MAG_DRONE', 'LAUNCH_SPEED']);
  }

  updateJet() {
    const S = this.S, me = S.sides.player, a = me.air, A = R.AIR;
    const rush = S.rushInfo('player', 'air'), doing = a.status === 'building' ? 'المطار ينبني' : a.jet === 'repair' ? 'تتصلح' : 'توصل بعد';
    let state, label, price = 0, on = S.phase === 'battle', fire = false;
    if (a.status === 'none' || a.status === 'ruins') {
      const wait = A.OPEN_AT - S.time;
      price = a.status === 'ruins' ? A.REBUILD : A.PRICE;
      state = a.status === 'ruins' ? 'المطار مدمّر' : wait > 0 ? `المطار بعد ${fmtTime(wait)}` : 'تحتاج مطار';
      label = `${a.status === 'ruins' ? 'أعد بناءه' : 'بناء'} ${price}⚡`;
      if (wait > 0) on = false;
    } else if (rush && !rush.rushed) { state = `${doing} ${Math.ceil(rush.left)}ث`; price = rush.price; label = `سرّع ${price}⚡`; }
    else if (rush) { state = `${doing} ${Math.ceil(rush.left)}ث، مسرّع`; label = 'إطلاق'; on = false; }
    else if (a.jet === 'lost') { price = A.NEW_JET; state = 'الطائرة سقطت'; label = `اشترِ بدالها ${price}⚡`; }
    else {
      price = A.SORTIE; label = `إطلاق ${price}⚡`; fire = true;
      const left = Math.ceil(a.left);
      state = { ready: 'جاهزة', flying: 'بالجو', prep: `تتجهز ${left}ث`, repair: `تتصلح ${left}ث`, buying: `توصل بعد ${left}ث` }[a.jet];
      if (a.jet !== 'ready') on = false;
    }
    const { btn } = this.jetEl; state = navy(state); label = navy(label);
    if (this.jetEl.state.textContent !== state) this.jetEl.state.textContent = state;
    if (btn.textContent !== label) btn.textContent = label;
    btn.classList.toggle('danger', fire);
    btn.title = a.status === 'none' || a.status === 'ruins' ? navy(`المطار خلف القاعدة، بناؤه ياخذ ${A.BUILD} ثانية`) : fire ? 'القنبلة تهد أقوى خيمة محصّنة من ضربة وحدة' : '';
    btn.disabled = !on || me.money < price;
  }

  renderUpgrades(id, list) {
    const S = this.S, me = S.sides.player;
    const box = $(id);
    if (!box._rows) {
      box.innerHTML = '';
      box._rows = list.map((what) => {
        const row = h('div', 'upg');
        const label = h('span');
        const btn = h('button', 'btn small');
        const max = h('span', '', 'أعلى مستوى');
        btn.onclick = () => this.g.act({ type: 'UPGRADE', what });
        row.append(label, btn, max);
        box.appendChild(row);
        return { what, label, btn, max };
      });
    }
    for (const r of box._rows) {
      const info = S.upgradeInfo('player', r.what);
      const text = `${UPG[r.what].name}: <b>${this.upgradeLevelText(r.what)}</b>`;
      if (r.label.innerHTML !== text) r.label.innerHTML = text;
      r.btn.classList.toggle('hidden', !info);
      r.max.classList.toggle('hidden', !!info);
      if (info) {
        const t = `ترقية ${info.price}⚡`;
        if (r.btn.textContent !== t) r.btn.textContent = t;
        r.btn.disabled = me.money < info.price || S.phase !== 'battle';
      }
    }
  }

  upgradeLevelText(what) {
    const S = this.S, s = S.sides.player;
    switch (what) {
      case 'RADAR': return `مستوى ${s.radarLevel + 1}`;
      case 'BATTERY_CAPACITY': return `${S.batteryCapacity('player')} لكل بطارية`;
      case 'BATTERY_RELOAD': return `كل ${S.batteryReloadTime('player')}ث`;
      case 'LAUNCH_SPEED': return s.launchSpeed ? 'مطوّر' : 'عادي';
      case 'MAG_MISSILE': return `${S.magCapacity('player', 'MISSILE')} صواريخ`;
      case 'MAG_DRONE': return `${S.magCapacity('player', 'DRONE')} مسيّرات`;
    }
    return '';
  }

  updateDefense() {
    const S = this.S;
    const badge = $('auto-badge');
    badge.textContent = S.autoDefense ? 'آلي + يدوي' : 'يدوي';
    badge.classList.toggle('off', !S.autoDefense);
    const range = S.radarRange('player');
    const info = S.radarInfo('player');
    const hasRadar = S.activeOf('player', TYPES.RADAR).length > 0;
    $('radar-range').textContent = hasRadar ? `المدى ${range} كم · مستوى ${S.sides.player.radarLevel + 1}` : '⚠ بدون رادار: اضغط قدّام الهدف';

    // قائمة التهديدات: كل تهديد له صف ثابت، عشان زر الاعتراض ما يتبدّل وأنت تضغطه
    const list = $('threat-list');
    if (!this.threatRows) { this.threatRows = new Map(); list.innerHTML = ''; this.noThreat = h('div', 'no-threat', 'ما فيه تهديدات على الرادار'); list.appendChild(this.noThreat); }
    const threats = hasRadar ? S.threatsFor('player').sort((a, b) => a.id - b.id).slice(0, 6) : [];
    const ids = new Set(threats.map((p) => p.id));
    for (const [id, row] of this.threatRows) if (!ids.has(id)) { row.el.remove(); this.threatRows.delete(id); }
    for (const p of threats) {
      let row = this.threatRows.get(p.id);
      if (!row) {
        const el = h('div', 'threat');
        const label = h('span', 't-label');
        const btn = h('button', 'btn small danger');
        btn.onclick = () => this.g.act({ type: 'INTERCEPT', targetId: p.id });
        el.append(label, btn);
        list.appendChild(el);
        row = { el, label, btn };
        this.threatRows.set(p.id, row);
      }
      const d = Math.round(dist2D(p.pos, baseCenter('player')));
      const name = info >= 1 ? KIND_SHORT[p.kind] : 'مجهول ؟';
      const tgt = p.leaveAt ? ' راجعة' : info >= 2 ? ` → ${p.target.kind === 'air' ? navy('المطار') : p.target.kind === 'tent' ? TENT_NAMES[p.target.index] : 'خانة ' + (p.target.index + 1)}` : '';
      const text = `${info >= 1 ? ICONS[p.kind.toLowerCase()] : '<b>●</b>'} ${name}${tgt} · ${d} كم`;
      if (row.text !== text) row.label.innerHTML = row.text = text;
      const color = info >= 1 ? THREAT[p.kind] : UNKNOWN; if (row.color !== color) row.el.style.setProperty('--tc', row.color = color);
      row.el.classList.toggle('engaged', p.engaged > 0);
      const far = p.kind === 'JET' && !p.inReach, bt = far ? 'بعيدة' : p.engaged > 0 ? 'اعتراض إضافي' : 'اعتراض';
      row.btn.disabled = far;
      if (row.btn.textContent !== bt) row.btn.textContent = bt;
    }
    this.noThreat.classList.toggle('hidden', threats.length > 0); const calm = hasRadar ? 'ما فيه تهديدات على الرادار' : 'الأهداف ما تطلع هنا، شفها بعينك في السما'; if (this.noThreat.textContent !== calm) this.noThreat.textContent = calm;
    document.querySelector('#tabs [data-tab=defense]')?.classList.toggle('alert', threats.length > 0);
    // البطاريات
    const bats = S.sides.player.slots.filter((s) => s.type === TYPES.AIR_DEFENSE && s.status !== 'empty');
    const cap = S.batteryCapacity('player');
    const bk = bats.map((b) => `${b.index}:${b.status}:${b.ready}:${Object.values(pipTone(b, cap))}`).join('|') + cap;
    const bEl = $('batteries');
    if (bEl.dataset.key !== bk) {
      bEl.dataset.key = bk;
      bEl.innerHTML = '';
      if (!bats.length) bEl.appendChild(h('div', 'no-threat', 'ما عندك بطارية دفاع جوي'));
      for (const b of bats) {
        const row = h('div', 'battery');
        row.appendChild(h('span', '', `بطارية خانة ${b.index + 1}`));
        if (b.status === 'active') {
          const pips = h('span', 'pips');
          const { n, tone } = pipTone(b, cap);
          for (let i = 0; i < cap; i++) pips.appendChild(h('i', `${i < b.ready ? 'on' : ''} ${i < n ? tone : ''}`));
          row.append(heatChip(b), pips);
        } else row.appendChild(h('span', '', b.status === 'building' ? 'تنبني' : 'مدمّرة'));
        bEl.appendChild(row);
      }
    }
    this.renderUpgrades('defense-upgrades', ['RADAR', 'BATTERY_CAPACITY', 'BATTERY_RELOAD']);
    this.fitRadar(bats.length);
  }

  // الرادار ياخذ المساحة الباقية في اللوحة عشان ما تحتاج تمرير. ما يتغير حجمه مع التهديدات عشان ما يتحرك تحت يدك
  fitRadar(batteries) {
    const key = `${$('hud').className}|${$('hud').offsetWidth}|${$('hud').offsetHeight}|${batteries}`;
    if (key === this.radarKey || uiScale.port()) return;
    this.radarKey = key;
    const panel = $('defense-panel'), end = $('defense-upgrades'), css = getComputedStyle(panel);
    const pad = parseFloat(css.paddingBottom) + 2, room = $('hud').offsetHeight - 168;
    const rest = end.offsetTop + end.offsetHeight + pad - $('radar').offsetHeight - $('threat-list').offsetHeight + 30;
    const inner = panel.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight);
    panel.style.setProperty('--radar', `${Math.floor(Math.max(110, Math.min(230, inner, room - rest)))}px`);
  }

  updateBase() {
    const S = this.S, me = S.sides.player;
    const sEl = $('slots');
    if (!this.slotEls) {
      sEl.innerHTML = '';
      this.slotEls = me.slots.map((_, i) => {
        const el = h('div', 'slot');
        const icon = h('div', 's-icon'), name = h('div', 's-name'), status = h('div', 's-status');
        const hp = h('div', 'hp'), bar = h('div', 'bar');
        for (let k = 0; k < R.PLATFORM_HP; k++) hp.appendChild(h('i'));
        el.append(icon, name, status, hp, bar);
        el.title = `خانة ${i + 1}`;
        el.onclick = (e) => { e.stopPropagation(); this.openSlot(i, el); };
        sEl.appendChild(el);
        return { el, icon, name, status, hp, bar };
      });
    }
    me.slots.forEach((s, i) => {
      const v = this.slotEls[i];
      const info = s.type ? TYPE_INFO[s.type] : null;
      let icon = ICONS.plus, name = 'فاضية', status = 'ابنِ هنا';
      if (s.status === 'locked') { icon = ICONS.lock; name = 'مقفلة'; status = `توسيع ${R.COSTS.EXPAND}⚡`; }
      else if (s.status === 'active') { icon = info.icon; name = info.short; status = 'شغالة'; }
      else if (s.status === 'building') { icon = ICONS.build; name = info.short; const r = S.rushInfo('player', i); status = r.rushed ? `مسرّع ${Math.ceil(r.left)}ث` : `${Math.ceil(r.left)}ث · سرّع؟`; }
      else if (s.status === 'ruins') { icon = ICONS.ruin; name = info.short; status = s.rebuilt ? 'ركام نهائي' : `إعادة بناء ${R.COSTS.REBUILD}⚡`; }
      const cls = `slot ${s.status}`;
      if (v.el.className !== cls) v.el.className = cls;
      if (v.iconKey !== icon) { v.iconKey = icon; v.icon.innerHTML = icon; }
      if (v.name.textContent !== name) v.name.textContent = name;
      if (v.status.textContent !== status) v.status.textContent = status;
      const showHp = s.status === 'active' || s.status === 'building';
      v.hp.classList.toggle('hidden', !showHp);
      [...v.hp.children].forEach((pip, k) => pip.classList.toggle('lost', k >= s.hp));
      v.bar.classList.toggle('hidden', s.status !== 'building');
      if (s.status === 'building') v.bar.style.width = `${(1 - s.buildLeft / R.BUILD_SECONDS) * 100}%`;
    });

    const tEl = $('tents');
    if (!this.tentEls) {
      tEl.innerHTML = '';
      this.tentEls = me.tents.map((_, i) => {
        const el = h('div', 'tent');
        const name = h('div', 't-name', TENT_NAMES[i]), info = h('div', 't-info');
        const btn = h('button', 'btn small');
        btn.onclick = (e) => { e.stopPropagation(); this.g.act({ type: 'FORTIFY', tent: i }); };
        el.append(name, info, btn);
        tEl.appendChild(el);
        return { el, info, btn };
      });
    }
    me.tents.forEach((t, i) => {
      const v = this.tentEls[i];
      const cls = `tent ${i === me.general ? 'general' : ''} ${t.destroyed ? 'destroyed' : ''}`;
      if (v.el.className !== cls) v.el.className = cls;
      let info;
      if (t.destroyed) info = 'مدمّرة';
      else if (t.damaged) info = `انضربت · يتحمل ${t.hp}`;
      else info = `${t.level ? `<span class="shield">🛡${t.level}</span> ` : ''}يتحمل ${t.hp}`;
      if (v.info.innerHTML !== info) v.info.innerHTML = info;
      const canFort = !t.destroyed && !t.damaged && t.level < 2;
      v.btn.classList.toggle('hidden', !canFort);
      if (canFort) {
        const price = R.COSTS.FORTIFY[t.level];
        const blocked = t.level === 0 && S.fortifiedCount('player') >= R.MAX_FORTIFIED_TENTS;
        const text = blocked ? (R.MAX_FORTIFIED_TENTS > 2 ? 'وصلت 3 خيام' : 'وصلت خيمتين') : `تحصين ${price}⚡`;
        if (v.btn.textContent !== text) v.btn.textContent = text;
        v.btn.disabled = blocked || me.money < price || S.phase !== 'battle';
      }
    });
  }

  // ---------- قائمة البناء ----------
  openSlot(i, anchor) {
    const S = this.S, s = S.sides.player.slots[i];
    if (s.status === 'locked') { this.g.act({ type: 'EXPAND' }); return; }
    if (s.status === 'building') { this.openRush(i, anchor); return; }
    if (s.status === 'active') {
      this.report(`${TYPE_INFO[s.type].name} في الخانة ${i + 1}. التطويرات في لوحة الهجوم والدفاع.`, 'info');
      return;
    }
    if (s.status === 'ruins' && s.rebuilt) { this.report('هالخانة انبنت مرة من قبل، وتظل ركام لين آخر الجولة', 'warn'); return; }
    this.popSlot = i; this.popRush = undefined;
    const pop = $('popover');
    pop.innerHTML = '';
    pop.appendChild(h('h5', '', `${s.status === 'ruins' ? 'إعادة بناء' : 'بناء'} في الخانة ${i + 1} · ${S.buildPrice(s)}⚡`));
    this.popBtns = Object.keys(TYPE_INFO).map((t) => {
      const b = h('button', 'btn opt');
      const label = h('span', '', `${TYPE_INFO[t].icon} ${TYPE_INFO[t].name}`), count = h('span');
      b.append(label, count);
      b.onclick = (e) => {
        e.stopPropagation();
        if (this.g.act({ type: 'BUILD', slot: i, platform: t }).ok) this.closePopover();
      };
      pop.appendChild(b);
      return { t, b, count };
    });
    this.popNote = h('p', 'note');
    pop.appendChild(this.popNote);
    this.placePopover(anchor);
    this.renderPopover(i);
  }

  // تبغى تسرّع؟ تدفع السعر مرة ثانية. what: رقم خانة أو 'air'
  openRush(what, anchor) {
    const r = this.S.rushInfo('player', what), pop = $('popover');
    if (!r) return;
    if (r.rushed) { this.report(`${r.name}: سرّعته خلاص، والتسريع مرة وحدة لكل عملية`, 'warn'); return; }
    this.popSlot = undefined; this.popRush = what; pop.innerHTML = '';
    pop.appendChild(h('h5', '', navy(`تبغى تسرّع ${r.name}؟`)));
    this.rushBtn = h('button', 'btn primary opt', `سرّع بـ ${r.price}⚡`);
    this.rushBtn.onclick = (e) => { e.stopPropagation(); if (this.g.act({ type: 'RUSH', what }).ok) this.closePopover(); };
    this.popNote = h('p', 'note'); pop.append(this.rushBtn, this.popNote);
    this.placePopover(anchor); this.renderRush();
  }

  renderRush() {
    const r = this.S.rushInfo('player', this.popRush), money = this.S.sides.player.money;
    if (!r || r.rushed) { this.closePopover(); return; }
    const poor = money < r.price, note = poor ? `فلوسك ${Math.floor(money)}⚡، تحتاج ${r.price}⚡` : `يخلص بعد ${Math.ceil(r.after)}ث بدل ${Math.ceil(r.left)}ث. مرة وحدة لكل عملية.`;
    this.rushBtn.disabled = poor || this.S.phase !== 'battle';
    if (this.popNote.textContent !== note) this.popNote.textContent = note;
  }

  placePopover(anchor) {
    const pop = $('popover');
    pop.classList.remove('hidden');
    const r = anchor.getBoundingClientRect(), o = $('hud').getBoundingClientRect(), z = uiScale.value;
    pop.style.left = `${Math.max(8, Math.min(o.width / z - 230, (r.left - o.left + r.width / 2) / z - 110))}px`;
    const top = (r.top - o.top) / z, above = top - 14 > pop.offsetHeight;
    pop.style.top = `${above ? top - 10 : (r.bottom - o.top) / z + 8}px`;
    pop.style.transform = above ? 'translateY(-100%)' : 'none';
  }

  closePopover() { $('popover').classList.add('hidden'); this.popSlot = this.popRush = undefined; }

  renderPopover(i) {
    const S = this.S, me = S.sides.player, s = me.slots[i];
    if (!(s.status === 'empty' || (s.status === 'ruins' && !s.rebuilt))) { this.closePopover(); return; }
    const price = S.buildPrice(s), poor = me.money < price;
    for (const pb of this.popBtns) {
      const n = S.countType('player', pb.t);
      const c = `${n}/${R.MAX_PER_TYPE}`;
      if (pb.count.textContent !== c) pb.count.textContent = c;
      pb.b.disabled = n >= R.MAX_PER_TYPE || poor || S.phase !== 'battle';
    }
    const note = poor
      ? `فلوسك ${Math.floor(me.money)}⚡، تحتاج ${price}⚡ عشان تبني`
      : `البناء ياخذ ${R.BUILD_SECONDS} ثانية، والمنصة ما تشتغل لين يخلص.${s.status === 'ruins' ? ' وهذي آخر مرة تنبني فيها هالخانة.' : ''}`;
    if (this.popNote.textContent !== note) this.popNote.textContent = note;
  }

  // ---------- الرادار ----------
  // الشاشة بدون رادار مقرّبة على مدى الدفاع، عشان الضغطة تكون أدق
  aimScale(W) { return (W / 2 - 8) / (R.AIM.REACH + 6); }

  // بدون رادار: دوائر المسافة وقاعدتك وعلامات ضغطاتك، ولا هدف واحد
  drawAim() {
    const ctx = this.rctx, W = ctx.canvas.width, c = W / 2, Rpx = c - 8, k = this.aimScale(W), now = performance.now() / 1000;
    ctx.clearRect(0, 0, W, W); ctx.save(); ctx.beginPath(); ctx.arc(c, c, Rpx, 0, 7); ctx.clip(); ctx.fillStyle = '#07110b'; ctx.fillRect(0, 0, W, W);
    ctx.fillStyle = 'rgba(150,255,170,.07)'; for (let i = 0; i < 60; i++) ctx.fillRect(Math.random() * W, Math.random() * W, 4, 2); // تشويش خفيف
    ctx.strokeStyle = 'rgba(110,220,130,.2)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(c - Rpx, c); ctx.lineTo(c + Rpx, c); ctx.moveTo(c, c - Rpx); ctx.lineTo(c, c + Rpx); ctx.stroke();
    ctx.font = '600 17px Changa, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const km of [40, 80, 120]) { ctx.beginPath(); ctx.arc(c, c, km * k, 0, 7); ctx.stroke(); ctx.fillStyle = 'rgba(150,235,165,.6)'; ctx.fillText(km, c + km * k * 0.707, c + km * k * 0.707); }
    ctx.fillStyle = 'rgba(255,110,92,.9)'; ctx.font = '700 22px Changa, sans-serif'; ctx.fillText(tr('▲ العدو'), c, 30);
    ctx.strokeStyle = 'rgba(78,164,255,.8)'; ctx.lineWidth = 2; ctx.strokeRect(c - 42 * k, c - 18 * k, 84 * k, 46 * k);
    for (const b of this.S.activeOf('player', TYPES.AIR_DEFENSE)) { const p = slotPos('player', b.index); ctx.fillStyle = b.ready ? '#4ea4ff' : '#4a5a66'; ctx.beginPath(); ctx.arc(c + p.x * k, c + (p.z - 130) * k, 6, 0, 7); ctx.fill(); }
    this.aimMarks = this.aimMarks.filter((m) => now - m.at < 4);
    for (const m of this.aimMarks) { const a = Math.min(1, 4 - (now - m.at)), x = c + m.x * k, y = c - m.f * k, r = 11 + Math.max(0, 1 - (now - m.at) * 3) * 16; ctx.globalAlpha = a; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.moveTo(x - 17, y); ctx.lineTo(x - 5, y); ctx.moveTo(x + 5, y); ctx.lineTo(x + 17, y); ctx.moveTo(x, y - 17); ctx.lineTo(x, y - 5); ctx.moveTo(x, y + 5); ctx.lineTo(x, y + 17); ctx.stroke(); }
    ctx.globalAlpha = 1; ctx.restore(); ctx.strokeStyle = 'rgba(255,181,71,.75)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(c, c, Rpx, 0, 7); ctx.stroke();
  }

  drawRadar(dt) {
    if (!this.S.hasRadar('player')) { this.radarHit = []; this.drawAim(); return; }
    const S = this.S, ctx = this.rctx;
    const W = ctx.canvas.width, cx = W / 2, cy = W / 2, Rpx = W / 2 - 8;
    const scale = Rpx / 280;
    this.radarSweep = (this.radarSweep + dt * Math.PI) % (Math.PI * 2);
    ctx.clearRect(0, 0, W, W);
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, Rpx, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = '#06140b'; ctx.fillRect(0, 0, W, W);
    const range = S.radarRange('player');
    ctx.fillStyle = 'rgba(70,170,90,0.10)';
    ctx.beginPath(); ctx.arc(cx, cy, range * scale, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(110,220,130,0.18)'; ctx.lineWidth = 1.5;
    for (let r = 50; r <= 250; r += 50) { ctx.beginPath(); ctx.arc(cx, cy, r * scale, 0, Math.PI * 2); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(cx - Rpx, cy); ctx.lineTo(cx + Rpx, cy); ctx.moveTo(cx, cy - Rpx); ctx.lineTo(cx, cy + Rpx); ctx.stroke();
    // المسيّرة تنكشف على مدى أقل
    ctx.setLineDash([6, 6]); ctx.strokeStyle = 'rgba(255,181,71,0.35)';
    ctx.beginPath(); ctx.arc(cx, cy, range * R.RADAR.DRONE_FACTOR * scale, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(140,255,160,0.55)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cy, range * scale, 0, Math.PI * 2); ctx.stroke();
    // شعاع المسح
    const a = this.radarSweep;
    const grad = ctx.createConicGradient ? ctx.createConicGradient(a - 0.9, cx, cy) : null;
    if (grad) {
      grad.addColorStop(0, 'rgba(120,255,140,0)'); grad.addColorStop(0.14, 'rgba(120,255,140,0.28)'); grad.addColorStop(0.145, 'rgba(120,255,140,0)');
      ctx.fillStyle = grad; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, Rpx, a - 0.9, a); ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(150,255,170,0.7)'; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * Rpx, cy + Math.sin(a) * Rpx); ctx.stroke();
    // القواعد
    const toScreen = (p) => ({ x: cx + p.x * scale, y: cy + (p.z - 130) * scale });
    const eb = toScreen({ x: 0, z: -130 });
    ctx.fillStyle = 'rgba(255,90,74,0.85)'; ctx.fillRect(eb.x - 7, eb.y - 7, 14, 14);
    ctx.fillStyle = '#4ea4ff'; ctx.beginPath(); ctx.arc(cx, cy, 6, 0, Math.PI * 2); ctx.fill();
    // أسلحتي بالجو (خافتة)
    for (const p of S.projectiles) {
      if (p.owner !== 'player' || p.state !== 'flying') continue;
      const s = toScreen(p.pos);
      ctx.fillStyle = 'rgba(120,180,255,0.55)'; ctx.beginPath(); ctx.arc(s.x, s.y, 3.5, 0, Math.PI * 2); ctx.fill();
    }
    for (const itc of S.interceptors) {
      if (itc.owner !== 'player') continue;
      const s = toScreen(itc.pos);
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(s.x, s.y, 2.5, 0, Math.PI * 2); ctx.fill();
    }
    // التهديدات
    const info = S.radarInfo('player');
    this.radarHit = [];
    const t = performance.now() / 1000;
    // فيه طائرة جاية؟ نرسم المدى اللي يوصلها منه الدفاع
    if (info >= 1 && S.threatsFor('player').some((p) => p.kind === 'JET')) { ctx.setLineDash([3, 5]); ctx.globalAlpha = 0.6; ctx.strokeStyle = THREAT.JET; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, S.jetRange('player') * scale, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1; }
    for (const p of S.threatsFor('player')) {
      const s = toScreen(p.pos);
      this.radarHit.push({ id: p.id, x: s.x, y: s.y });
      const pulse = 0.6 + Math.sin(t * 8) * 0.4;
      if (info >= 2) {
        const tg = toScreen(p.to);
        ctx.globalAlpha = 0.5; ctx.strokeStyle = THREAT[p.kind]; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(tg.x, tg.y); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
      }
      ctx.save(); ctx.translate(s.x, s.y);
      if (info === 0) {
        ctx.globalAlpha = 0.5 + pulse * 0.5; ctx.fillStyle = UNKNOWN; ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#10160f'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('?', 0, 1);
      } else {
        ctx.rotate(Math.atan2(p.pos.z - p.prev.z, p.pos.x - p.prev.x) + Math.PI / 2);
        ctx.globalAlpha = 0.6 + pulse * 0.4; ctx.fillStyle = THREAT[p.kind]; ctx.fill(BLIPS[p.kind]);
      }
      ctx.globalAlpha = 1;
      if (p.engaged > 0) { ctx.strokeStyle = '#4ea4ff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 21, 0, Math.PI * 2); ctx.stroke(); }
      ctx.restore();
    }
    ctx.restore();
    ctx.strokeStyle = 'rgba(140,220,150,0.6)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cy, Rpx, 0, Math.PI * 2); ctx.stroke();
  }

  // ---------- القمر الصناعي ----------
  drawNoise() {
    const d = this.noiseImg.data;
    for (let i = 0; i < d.length; i += 4) { const v = Math.random() * 255; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; }
    this.noiseCtx.putImageData(this.noiseImg, 0, 0);
  }
}

// ---------- شاشة التجهيز ----------
export class SetupScreen {
  constructor(onReady, audio, online) {
    this.onReady = onReady;
    this.audio = audio;
    this.online = online; // { host(), join(code), leave(), back(), roomChanged(), ... }
    const saved = JSON.parse(store.get(FORM) || 'null');
    this.platforms = saved?.platforms || ['MISSILE_LAUNCHER', 'DRONE_PAD', 'RADAR', 'AIR_DEFENSE'];
    this.general = saved?.general < R.TENTS ? saved.general : 1;
    this.difficulty = store.get('7rb.difficulty') || 'field';
    this.quality = store.get('7rb.quality') || defaultQuality();
    this.mode = 'bot';
    this.room = { state: 'idle' };
    this.waiting = false;
    this.name = cleanName(store.get('7rb.name'));
    $('setup-back').onclick = () => this.online.back();
    this.color = this.savedColor();
    this.peer = null; // الخصم في الغرفة: { name, color, flag, win }
    this.setLook({ flag: parse(store.get('7rb.flagart')), win: store.get('7rb.win') });
    const nameEl = $('setup-name');
    nameEl.value = this.name;
    nameEl.oninput = () => {
      this.name = cleanName(nameEl.value); store.set('7rb.name', this.name); this.renderPlayers(); this.renderTent();
      clearTimeout(this.nameTimer); this.nameTimer = setTimeout(() => this.online.meChanged(), 300);
    };
    $('setup-auto').checked = store.get('7rb.auto') !== 'off';
    this.randomAuto = store.get('7rb.randomAuto') !== 'off'; // اختياره في اللعب العشوائي
    this.minutes = this.savedMinutes(); this.map = cleanMap(store.get('7rb.map'));
    const mins = $('setup-minutes');
    mins.min = R.MIN_MINUTES; mins.max = R.MAX_MINUTES;
    mins.oninput = () => { this.minutes = cleanMinutes(mins.value); this.showMinutes(); };
    mins.onchange = () => { store.set('7rb.minutes', this.minutes); if (this.mode === 'online' && this.room.role === 'host') this.online.roomChanged(); };
    $('setup-auto').onchange = () => { if (this.mode === 'online' && this.room.role === 'host') this.online.roomChanged(); };
    $('setup-ready').onclick = () => this.ready();
    $('btn-audio-test').onclick = () => { this.audio.unlock(); game.hud.setMute(false); this.audio.testChime(); };
    $('room-host').onclick = () => { this.audio.unlock(); this.online.host(); };
    $('room-join').onclick = () => {
      const code = $('room-code').value.trim().replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
      if (!/^\d{5}$/.test(code)) { this.setRoom({ state: 'error', text: 'الكود لازم يكون 5 أرقام' }); return; }
      this.audio.unlock();
      this.online.join(code);
    };
    $('room-leave').onclick = () => { this.online.leave(); this.setRoom({ state: 'idle' }); };
    this.render();
  }

  // العلم المرسوم ورسالة الفوز
  setLook({ flag, win }) { this.flag = cleanFlag(flag); if (!isCustom(this.flag.bg)) this.flag.bg = this.savedColor(); this.win = cleanLine(win, MAX_WIN); }
  saveLook() {
    if (!isCustom(this.flag.bg)) this.flag.bg = this.savedColor();
    store.set('7rb.flagart', JSON.stringify(this.flag)); store.set('7rb.win', this.win);
    this.online.meChanged(); this.online.colorsChanged(); this.renderPlayers();
  }

  savedColor() { const c = store.get('7rb.flag'); return FLAG_COLORS.some((f) => f.id === c) ? c : 'blue'; }
  peerName() { return this.foe()?.name || (this.random ? 'خصمك' : 'صديقك'); }
  // لون الخصم: صديقك واللي اختاره، أو البوت بلون غير لونك
  foe() { return this.mode === 'online' ? this.peer : this.rival; }
  foeColor() { return this.foe() ? this.foe().color : this.color === 'red' ? 'blue' : 'red'; }
  foeBase() { const f = this.foe(); return f?.base || (f?.robot ? robotLook(f.name) : cleanLook()); }
  colorHex(id) { return FLAG_COLORS.find((f) => f.id === id).hex; }

  setPeer(m) {
    if (!FLAG_COLORS.some((f) => f.id === m.color)) return;
    this.peer = { name: cleanName(m.name), color: m.color, flag: cleanFlag(m.flag), win: cleanLine(m.win, MAX_WIN), points: m.points == null ? null : cleanPoints(m.points), rukn: m.rukn > 0 ? 1 : 0, face: cleanFace(m.face), base: cleanLook(m.base) };
    this.online.colorsChanged();
    this.render();
  }

  setFriendReady(on) { this.room.friendReady = on; this.render(); }

  pickColor(id) {
    this.color = id; store.set('7rb.flag', id); this.flag.bg = id;
    this.saveLook(); this.online.colorPicked(id); this.render();
  }

  // اسم الحساب. بدون حساب يكتبه بيده
  // «الملازم ريان». بدون حساب ما فيه رتبة فيطلع الاسم بس
  title(name, points) { return name && points != null ? `ال${RANKS[rankIndex(points)].name} ${name}` : name || ''; }
  myTitle() { return this.title(this.name, this.online.myPoints()); }
  foeTitle() { const f = this.foe(); return (f && this.title(f.name, f.robot ? null : f.points)) || 'العدو'; }
  renderTent() { const t = this.myTitle(); $('my-tent').textContent = t ? `خيمة ${t}` : 'خيمتك'; }

  setAccountName(name) {
    $('setup-me').classList.toggle('hidden', !!name);
    if (name) { this.name = cleanName(name); store.set('7rb.name', this.name); $('setup-name').value = this.name; }
    this.online.meChanged(); this.renderPlayers(); this.renderTent();
  }

  renderFlags() {
    for (const box of [$('account-flag')]) {
      if (!box.childElementCount) for (const f of FLAG_COLORS) {
        const b = h('button', 'flag');
        b.type = 'button'; b.style.setProperty('--c', `#${f.hex.toString(16).padStart(6, '0')}`); b.setAttribute('role', 'radio');
        b.onclick = () => this.pickColor(f.id);
        box.appendChild(b);
      }
      [...box.children].forEach((b, i) => {
        const f = FLAG_COLORS[i]; // نفس اللون للاثنين عادي
        b.disabled = this.waiting;
        b.setAttribute('aria-checked', String(this.flag.bg === f.id));
        b.title = f.name; b.setAttribute('aria-label', f.name);
      });
    }
    $('setup-name').disabled = this.waiting;
  }

  render() {
    this.renderFlags(); this.renderTent();
    const online = this.mode === 'online';
    const random = this.mode === 'random';
    $('setup-title').textContent = online ? 'مع صديق' : random ? 'لعب عشوائي' : 'ضد البوت';
    $('random-wrap').classList.toggle('hidden', !random);
    $('random-auto').replaceChildren(...[[true, 'دفاع آلي', 'يصد لحاله، وتصد معه'], [false, 'بدون دفاع آلي', 'كل واحد يصد بنفسه']].map(([v, name, sub]) => {
      const b = h('button', v === this.randomAuto ? 'on' : '', `${name}<small>${sub}</small>`); b.setAttribute('aria-pressed', v === this.randomAuto);
      b.onclick = () => { this.randomAuto = v; store.set('7rb.randomAuto', v ? 'on' : 'off'); this.render(); };
      return b;
    })); $('rules-wrap').classList.toggle('hidden', random);
    $('online-panel').classList.toggle('hidden', !online);
    $('diff-wrap').classList.toggle('hidden', this.mode !== 'bot');
    this.renderRoom();

    const slots = $('setup-slots');
    slots.innerHTML = '';
    this.platforms.forEach((t, i) => {
      const el = h('div', 'ss');
      el.innerHTML = `<div class="ss-n">خانة ${i + 1}</div><div class="ss-cur">${TYPE_INFO[t].icon}</div><div class="ss-name">${TYPE_INFO[t].short}</div>`;
      const opts = h('div', 'ss-opts');
      for (const k of Object.keys(TYPE_INFO)) {
        const b = h('button', k === t ? 'on' : '', TYPE_INFO[k].icon);
        b.title = TYPE_INFO[k].name;
        b.onclick = () => { if (this.waiting) return; this.platforms[i] = k; this.render(); };
        opts.appendChild(b);
      }
      el.appendChild(opts);
      slots.appendChild(el);
    });
    const tents = $('setup-tents');
    tents.innerHTML = '';
    TENT_NAMES.forEach((n, i) => {
      const b = h('button', i === this.general ? 'on' : '', `${n}${i === this.general ? ' ★' : ''}`);
      b.onclick = () => { if (this.waiting) return; this.general = i; this.render(); };
      tents.appendChild(b);
    });
    const diff = $('setup-difficulty');
    diff.innerHTML = '';
    for (const [k, v] of Object.entries(R.BOT)) {
      const pts = k === 'training' ? 'بدون نقاط' : k === 'field' ? 'نص النقاط' : 'نقاط كاملة';
      const b = h('button', k === this.difficulty ? 'on' : '', `${v.name}<small>${pts}</small>`);
      b.onclick = () => { this.difficulty = k; this.render(); };
      diff.appendChild(b);
    }
    $('setup-minutes').disabled = this.waiting || (online && this.room.role === 'guest' && this.room.state === 'connected');
    this.showMinutes(); this.renderMaps(online && this.room.role === 'guest' && this.room.state === 'connected');
    const q = $('setup-quality');
    q.innerHTML = '';
    for (const [k, v] of [['high', 'عالية'], ['medium', 'متوسطة'], ['low', 'منخفضة']]) {
      const b = h('button', k === this.quality ? 'on' : '', v);
      b.onclick = () => { this.quality = k; store.set('7rb.quality', k); this.online.qualityChanged(k); this.render(); };
      q.appendChild(b);
    }
    const readyBtn = $('setup-ready');
    readyBtn.disabled = online && this.room.state !== 'connected';
    readyBtn.textContent = this.waiting ? 'إلغاء الجاهزية' : random ? 'ابحث عن خصم' : 'جاهز';
    readyBtn.classList.toggle('primary', !this.waiting);
    $('setup-error').textContent = this.validate() || '';
  }

  renderRoom() {
    const r = this.room;
    const st = $('room-status');
    const guestLocked = this.mode === 'online' && r.role === 'guest' && r.state === 'connected';
    $('setup-auto').disabled = guestLocked || this.waiting;
    const inRoom = ['connecting', 'waiting', 'connected', 'joining'].includes(r.state);
    $('room-actions').classList.toggle('hidden', inRoom);
    $('room-leave').classList.toggle('hidden', !inRoom);
    $('setup-back').classList.toggle('hidden', this.mode === 'online' && inRoom);
    const local = r.kind === 'local' ? '<br><small>⚠ السيرفر لسه ما انربط: الغرفة تشتغل بين تبويبين في نفس المتصفح بس</small>' : '';
    let html = '', cls = 'room-status';
    switch (r.state) {
      case 'idle': html = 'افتح غرفة وأرسل الكود لصديقك، أو اكتب الكود اللي أرسله لك'; break;
      case 'connecting': html = 'نجهّز الغرفة…'; break;
      case 'waiting': html = `كود الغرفة: <b class="code">${r.code}</b><br>أرسله لصديقك، وبانتظاره يدخل…${local}`; break;
      case 'joining': html = `ندوّر على الغرفة ${r.code}…`; break;
      case 'connected': html = `✅ ${r.role === 'host' ? `${esc(this.peerName())} دخل الغرفة` : this.peer?.name ? `دخلت غرفة ${esc(this.peer.name)}` : 'دخلت الغرفة'} <b class="code">${r.code}</b>${r.role === 'guest' ? '<br><small>صاحب الغرفة هو اللي يحدد مدة الجولة والدفاع الآلي</small>' : ''}${local}`; cls += ' ok'; break;
      case 'error': html = `⚠ ${r.text}`; cls += ' err'; break;
    }
    if (r.text && r.state !== 'error') html += `<br><small>${r.text}</small>`;
    st.className = cls;
    st.innerHTML = html;
    this.renderPlayers();
    this.online.roomRendered();
  }

  // اللاعبين في الغرفة: صاحبها أول، ويقدر يطلّع الثاني
  renderPlayers() {
    const box = $('room-players'), r = this.room, on = r.state === 'waiting' || r.state === 'connected';
    box.classList.toggle('hidden', !on);
    $('online-panel').classList.toggle('in-room', on);
    box.innerHTML = '';
    if (!on) return;
    const list = [{ name: this.name || 'أنت', me: true, points: this.online.myPoints(), color: this.color, flag: this.flag, ready: this.waiting, host: r.role === 'host' }];
    if (r.state === 'connected') list.push({ name: this.peerName(), points: this.peer?.points, color: this.peer?.color, flag: this.peer?.flag, ready: r.friendReady, host: r.role !== 'host' });
    list.sort((a, b) => b.host - a.host);
    for (const p of list) {
      const li = h('li'), name = h('b'), tag = h('span', p.ready ? 'ok' : '');
      name.textContent = p.name;
      tag.textContent = p.ready ? 'جاهز' : [p.me && p.name !== 'أنت' ? 'أنت' : '', p.host ? 'صاحب الغرفة' : ''].filter(Boolean).join('، ');
      li.append(flagPicture(p.flag, p.color || 'white'), name, ...(p.points == null ? [] : [insignia(p.points)]), tag);
      if (!p.me && r.role === 'host') {
        const b = h('button', 'btn small', 'إخراج');
        b.setAttribute('aria-label', `إخراج ${p.name} من الغرفة`);
        b.onclick = () => this.online.kick();
        li.append(b);
      }
      box.append(li);
    }
    if (r.state === 'waiting') box.append(h('li', 'empty', 'بانتظار لاعب ثاني'));
  }

  setRoom(room) {
    this.room = { ...this.room, ...room };
    if (room.state !== 'connected' && this.peer) { this.peer = null; this.color = this.savedColor(); if (this.room.role === 'guest') this.minutes = this.savedMinutes(); this.online.colorsChanged(); }
    if (room.state === 'error' || room.state === 'idle') { this.waiting = false; this.room = { state: room.state, text: room.text }; }
    this.render();
  }
  savedMinutes() { return cleanMinutes(store.get('7rb.minutes')); }
  showMinutes() {
    const m = this.minutes, e = $('setup-minutes');
    e.value = m; e.style.setProperty('--v', `${((m - R.MIN_MINUTES) / (R.MAX_MINUTES - R.MIN_MINUTES)) * 100}%`);
    $('minutes-val').textContent = m === 1 ? 'دقيقة' : m === 2 ? 'دقيقتين' : `${m} ${m <= 10 ? 'دقايق' : 'دقيقة'}`;
    e.setAttribute('aria-valuetext', $('minutes-val').textContent);
  }
  // الضيف: إعدادات الجولة يحددها صاحب الغرفة
  // العشوائي: قواعده ثابتة للكل، وما تغيّر إعداداتك المحفوظة
  playMinutes() { return this.random ? R.DEFAULT_MINUTES : this.minutes; }
  setRoomRules(m) { if (this.random) return; $('setup-auto').checked = !!m.autoDefense; this.minutes = cleanMinutes(m.minutes); this.roomMap = cleanMap(m.map); this.render(); }
  setMap(id) { this.map = cleanMap(id); store.set('7rb.map', this.map); if (this.mode === 'online' && this.room.role === 'host') this.online.roomChanged(); this.render(); }
  renderMaps(locked) {
    $('setup-maps').replaceChildren(...[...MAPS, { id: ANY, name: 'عشوائي' }].map(({ id, name }) => {
      const on = id === (locked && this.roomMap || this.map), b = h('button', on ? 'on' : '', `${mapArt(id)}<b>${name}</b>`); b.type = 'button'; b.setAttribute('aria-pressed', on); b.disabled = locked || this.waiting; b.onclick = () => this.setMap(id); return b;
    }));
  }
  autoValue() { return this.random ? this.randomAuto : $('setup-auto').checked; }

  validate() {
    const c = {};
    for (const t of this.platforms) { c[t] = (c[t] || 0) + 1; if (c[t] > R.MAX_PER_TYPE) return `أقصى شي منصتين من نوع ${TYPE_INFO[t].short}`; }
    return null;
  }

  open(mode) { this.mode = mode; this.random = false; this.rival = null; this.room = { state: 'idle' }; this.show(); }

  show() {
    this.waiting = false;
    $('setup').classList.remove('hidden');
    this.render();
  }

  hide() { this.waiting = false; $('setup').classList.add('hidden'); }

  ready() {
    if (this.waiting) { this.waiting = false; this.online.unready(); this.render(); return; }
    const err = this.validate();
    if (err) { $('setup-error').textContent = err; this.audio.deny(); return; }
    if (this.mode === 'online' && this.room.state !== 'connected') { $('setup-error').textContent = 'لازم صديقك يدخل الغرفة أول'; this.audio.deny(); return; }
    this.audio.unlock();
    const autoDef = this.mode === 'random' ? this.randomAuto : $('setup-auto').checked;
    store.set('7rb.difficulty', this.difficulty);
    store.set('7rb.quality', this.quality);
    if (this.mode !== 'random' && !(this.mode === 'online' && (this.random || this.room.role === 'guest'))) store.set('7rb.auto', autoDef ? 'on' : 'off');
    if ($('setup-save').checked) store.set(FORM, JSON.stringify({ platforms: this.platforms, general: this.general }));
    const startsNow = this.onReady({ mode: this.mode, platforms: [...this.platforms], general: this.general, difficulty: this.difficulty, autoDefense: autoDef, minutes: this.minutes, quality: this.quality });
    if (startsNow) this.hide();
    else { this.waiting = true; this.render(); }
  }
}

// أونلاين: onLeave يطلعك من الغرفة، وonAgain يرجعك لها مع صديقك إذا لسه موجود
export function showResult({ title, cls, reason, vs, words, stats, onAgain, onLeave, online, random, friendHere, friend }) {
  $('result').classList.remove('hidden');
  const t = $('result-title'); t.textContent = title; t.className = cls;
  $('result-reason').textContent = reason;
  // الاثنين وأعلامهم
  const pair = $('result-vs'); pair.classList.toggle('hidden', !vs);
  if (vs) pair.replaceChildren(...vs.map((p) => { const f = h('figure'), b = h('b'); b.textContent = p.name; f.append(flagPicture(p.flag, p.color, 'flag-pic', 2), b); return f; }));
  // رسالة اللي فاز عليك وتحتها اسمه
  const box = $('result-words'); box.classList.toggle('hidden', !words);
  if (words) { box.querySelector('blockquote').textContent = words.text; box.querySelector('figcaption').replaceChildren(flagPicture(words.flag, words.color), h('b')); box.querySelector('b').textContent = words.name; }
  const st = $('result-stats'); st.innerHTML = '';
  for (const [label, val] of stats) st.appendChild(h('div', 'stat', `<b>${val}</b><span>${label}</span>`));
  const close = (fn) => () => { $('result').classList.add('hidden'); fn(); };
  $('result-again').textContent = random ? 'خصم جديد' : online ? 'العودة إلى الغرفة' : 'جولة جديدة';
  $('result-again').onclick = close(onAgain);
  $('result-leave').onclick = close(onLeave);
  $('result-leave').textContent = 'العودة إلى القائمة الرئيسية';
  $('result-rank').classList.add('hidden'); $('result-coins').classList.add('hidden');
  $('result-again').classList.remove('hidden'); $('result-note').classList.add('hidden');
  if (online && !random && !friendHere) friendLeftResult(friend);
}

// صديقك طلع وأنت في شاشة النتيجة، فما بقى إلا الخروج من الغرفة
export function friendLeftResult(name = 'صديقك') { $('result-again').classList.add('hidden'); $('result-note').textContent = `${name} طلع من الغرفة`; $('result-note').classList.remove('hidden'); }

// النقاط اللي كسبتها والرتبة، وإذا ترقيت
export function showGain({ before, gain, coins, done }, seconds = 99) {
  renderEarned($('result-coins'), { coins, done });
  const box = $('result-rank'), i = rankIndex(before + gain), up = i > rankIndex(before), next = RANKS[i + 1], [title, note] = [box.querySelector('b'), box.querySelector('div').lastElementChild];
  box.classList.remove('hidden'); box.classList.toggle('up', up);
  box.querySelector('.badge-slot').replaceChildren(epaulette(i));
  title.textContent = up ? `ترقيت إلى ${RANKS[i].name}` : RANKS[i].name;
  note.textContent = `${gain ? `+${gain} نقطة` : seconds < 30 ? 'بدون نقاط، لأن الجولة أقل من 30 ثانية' : 'بدون نقاط هالمرة'}${next ? `، باقي ${(next.at - before - gain).toLocaleString('en-US')} على ${next.name}` : ''}`;
  const bar = box.querySelector('u');
  bar.style.transition = 'none'; bar.style.width = `${(up ? 0 : rankProgress(before)) * 100}%`; bar.getBoundingClientRect();
  bar.style.transition = ''; bar.style.width = `${rankProgress(before + gain) * 100}%`;
  return up;
}

export { KIND_NAME, KIND_SHORT };
