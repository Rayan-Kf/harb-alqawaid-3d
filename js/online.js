// غرفة الأصدقاء: اللي يفتح الغرفة (المضيف) يدير الجولة، والضيف يرسل أوامره ويستقبل حالة اللعبة.
import { createTransport } from './transport.js';
import { DirectLink } from './direct.js';

const HEARTBEAT = 1500;
const LOST_AFTER = 9000;

export function newRoomCode() {
  return String(Math.floor(10000 + Math.random() * 90000));
}

export class OnlineSession {
  constructor(role, code, { onMessage, onPeer, onLost, link }) {
    this.role = role;
    this.code = code;
    this.onMessage = onMessage;
    this.onPeer = onPeer;
    this.onLost = onLost;
    this.peer = false;
    this.lastSeen = 0;
    this.closed = false;
    this.gone = new Set(); // أجهزة طلعت أو طلّعها صاحب الغرفة، فنتجاهل بقايا رسائلها
    this.id = Math.random().toString(36).slice(2, 10);
    this.link = new DirectLink(role === 'host', (m) => this.raw(m), (m) => this.handle(m), link);
  }

  async start() {
    this.transport = createTransport(this.code);
    this.transport.onMessage((m) => this.receive(m));
    await this.transport.connect();
    this.timer = setInterval(() => this.tick(), HEARTBEAT);
    this.send('hello');
    return this.transport.kind;
  }

  send(t, data = {}) {
    if (this.closed || !this.transport) return;
    this.link.send({ t, from: this.role, sid: this.id, ...data });
  }

  // عن طريق السيرفر على طول
  raw(m) { if (!this.closed && this.transport) this.transport.send({ from: this.role, sid: this.id, ...m }); }

  receive(m) {
    if (!m || m.from === this.role || this.closed || this.gone.has(m.sid)) return;
    // نرتبط بأول طرف ثاني يرد علينا، وأي جهاز ثالث نتجاهله
    if (this.peerId && m.sid !== this.peerId) { if (m.t === 'hello') this.raw({ t: 'full', to: m.sid }); return; }
    if (m.t === 'full' && m.to === this.id) { this.onMessage('full', m); return; }
    if (!this.peerId) {
      if (m.t === 'bye') return;
      this.peerId = m.sid;
      this.peer = this.link.peer = true;
      if (m.t === 'hello') this.send('hello');
      this.onPeer(true);
    }
    if (m.t === 'rtc') { this.lastSeen = performance.now(); this.link.signal(m); return; }
    this.link.arrive(m, false);
  }

  // رسالة من الخصم، من السيرفر أو من الاتصال المباشر
  handle(m) {
    if (this.closed || this.gone.has(m.sid)) return;
    this.lastSeen = performance.now();
    if (m.t === 'ping' || m.t === 'hello') return;
    if (m.t === 'bye') { this.gone.add(m.sid); this.lose(); return; }
    this.onMessage(m.t, m);
  }

  tick() {
    if (this.link.on) { this.lastSeen = performance.now(); return; } // المباشر له نبضه
    this.send('ping');
    if (this.peer && performance.now() - this.lastSeen > LOST_AFTER) this.lose();
  }

  lose() {
    if (!this.peer) return;
    this.peer = false;
    this.onLost();
  }

  // صاحب الغرفة: الغرفة تفضى وتنتظر لاعب ثاني بنفس الكود
  reopen() { this.peerId = null; this.peer = this.link.peer = false; this.link.reset(); }

  kick() {
    if (!this.peerId) return;
    this.send('kick', { to: this.peerId });
    this.gone.add(this.peerId);
    this.reopen();
  }

  close() {
    if (this.closed) return;
    this.send('bye');
    this.closed = true; if (note) note.hidden = true;
    clearInterval(this.timer);
    setTimeout(() => this.link.close(), 200);
    setTimeout(() => this.transport && this.transport.close(), 300);
  }
}

// ---------- تحويل حالة اللعبة بين المضيف والضيف ----------
// الضيف يشوف نفسه 'player' وقاعدته تحت، فنقلب الطرفين ونعكس محور z.
const mz = (v) => (v ? { x: v.x, y: v.y, z: -v.z } : v);
const swap = (s) => (s === 'player' ? 'enemy' : s === 'enemy' ? 'player' : s);

function mirrorProj(p) {
  if (!p) return p;
  const q = { ...p, owner: swap(p.owner), from: mz(p.from), to: mz(p.to), pos: mz(p.pos), prev: mz(p.prev) };
  if (p.path) q.path = p.path.map((w) => ({ ...w, z: -w.z }));
  if (p.crash) q.crash = { ...p.crash, vz: -p.crash.vz };
  return q;
}
function mirrorItc(i) {
  if (!i) return i;
  return { ...i, owner: swap(i.owner), from: mz(i.from), pos: mz(i.pos), prev: mz(i.prev), offset: mz(i.offset), lastTarget: mz(i.lastTarget), spot: mz(i.spot) };
}

const copy = (o) => JSON.parse(JSON.stringify(o));

// المعلومات اللي ينفع الخصم يشوفها (مثل صورة القمر الصناعي): بدون تطويرات ولا تحصين ولا مكان القائد
function publicSide(s) {
  return {
    morale: s.morale, expanded: s.expanded, air: { status: s.air.status, hp: s.air.hp, buildLeft: s.air.buildLeft, uid: s.air.uid, jet: s.air.jet },
    slots: s.slots.map((sl) => ({ index: sl.index, type: sl.type, status: sl.status, hp: sl.hp, buildLeft: sl.buildLeft, uid: sl.uid, rebuilt: sl.rebuilt })),
    tents: s.tents.map((t) => ({ index: t.index, destroyed: t.destroyed, damaged: t.damaged })),
    stats: { hits: s.stats.hits, intercepts: s.stats.intercepts, launched: s.stats.launched },
  };
}

// المضيف يرسل للضيف: حالة الضيف كاملة، وحالة المضيف العامة بس
export function makeSnapshot(S) {
  return {
    time: S.time, phase: S.phase, autoDefense: S.autoDefense, winner: S.winner, endReason: S.endReason,
    guest: copy(S.sides.enemy), host: publicSide(S.sides.player),
    projectiles: S.projectiles.map(copy), interceptors: S.interceptors.map(copy),
  };
}

const PUBLIC_EVENTS = new Set(['launch', 'bomb', 'jet_hurt', 'impact', 'intercept_launch', 'intercept_hit', 'intercept_miss', 'crash_ground', 'double_income', 'game_over', 'battle_start', 'expand', 'build_start', 'build_done']);
export function eventsForGuest(events) {
  return events.filter((e) => PUBLIC_EVENTS.has(e.type) || e.side === 'enemy').map(copy);
}

// اللقطة توصل متأخرة شوي، فلو حطينا مكان السلاح مثل ما وصل يرجع لورا وينط.
// نكمل من المكان اللي يشوفه الضيف، ونسجّل الفرق بالثواني (skew) عشان predict يسرّع أو يهدّي لين يتساوون
const JUMP = 2;
function blend(q, before) {
  const o = before.find((x) => x.id === q.id);
  if (!o || o.state !== q.state || o.dur !== q.dur || o.leaveAt !== q.leaveAt) return q;
  if (q.state === 'crashing') return { ...q, crash: o.crash, pos: o.pos, prev: o.prev };
  const skew = (q.t - o.t) * q.dur;
  return Math.abs(skew) > JUMP ? q : { ...q, t: o.t, pos: o.pos, prev: o.prev, skew };
}

// الضيف: يطبّق اللقطة على نسخته المحلية من حالة اللعبة
export function applySnapshot(view, snap) {
  view.time = snap.time;
  view.phase = snap.phase;
  view.autoDefense = snap.autoDefense;
  view.winner = swap(snap.winner);
  view.endReason = snap.endReason;
  Object.assign(view.sides.player, snap.guest);
  const foe = view.sides.enemy;
  foe.morale = snap.host.morale;
  foe.expanded = snap.host.expanded;
  if (snap.host.air) Object.assign(foe.air, snap.host.air);
  snap.host.slots.forEach((sl, i) => {
    Object.assign(foe.slots[i], sl);
    // عدد صواريخ اعتراض الخصم سر، فنرسم أنابيبه كلها مليانة
    foe.slots[i].ready = sl.type === 'AIR_DEFENSE' && sl.status === 'active' ? 8 : 0;
  });
  snap.host.tents.forEach((t, i) => Object.assign(foe.tents[i], t));
  Object.assign(foe.stats, snap.host.stats);
  foe.general = -1;
  view.projectiles = snap.projectiles.map((p) => blend(mirrorProj(p), view.projectiles));
  view.interceptors = snap.interceptors.map((i) => blend(mirrorItc(i), view.interceptors));
  view.quiet = 0;
}

export function mirrorEvent(e) {
  const out = { ...e };
  if ('side' in e) out.side = swap(e.side);
  if ('winner' in e) out.winner = swap(e.winner);
  if ('surrendered' in e) out.surrendered = swap(e.surrendered);
  if (e.spots) out.spots = [e.spots[1], e.spots[0]];
  if (e.proj) out.proj = mirrorProj(e.proj);
  if (e.itc) out.itc = mirrorItc(e.itc);
  return out;
}

// ---------- سرعة الجولة وقت التعليق ----------
// الجولة تمشي بالوقت الحقيقي حتى لو الجهاز يرسم ببطء، عشان بطء جهاز المضيف ما يبطّي الضيف
export function realStep(game, dt) {
  if (!['host', 'guest'].includes(game.mode) || !game.onlineStarted || game.state.phase !== 'battle') return dt;
  return Math.min(1, (performance.now() - (game.lastLogic || 0)) / 1000);
}

// الضيف: يكمل الحركة لحاله بين اللقطات. إذا طوّل المضيف نوقف وننتظره ونقول للاعب
const HOLD = 1.2, TELL = 1.6;
let note = null;
export function guestStep(S, dt) {
  S.quiet = S.phase === 'battle' ? (S.quiet || 0) + dt : 0;
  if (S.quiet < HOLD) S.predict(dt);
  const slow = S.quiet > TELL;
  if (slow && !note) { note = document.createElement('div'); note.id = 'net-wait'; note.setAttribute('role', 'status'); note.textContent = 'الاتصال ضعيف، ننتظر خصمك…'; document.getElementById('hud').append(note); }
  if (note) note.hidden = !slow;
}

// لو صاحب الغرفة غيّر التبويب، المتصفح يوقف الرسم ويبطّي المؤقتات، فنكمل منطق الجولة بمؤقت من Worker ما يبطى
export function keepHosting(game) {
  const step = () => {
    if (game.mode !== 'host' || !game.onlineStarted) return;
    const gap = (performance.now() - (game.lastLogic || 0)) / 1000;
    if (gap > 0.3) game.logicStep(Math.min(2, gap));
  };
  try {
    const url = URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 200)'], { type: 'text/javascript' }));
    game.beat = new Worker(url); game.beat.onmessage = step; game.beat.onerror = () => setInterval(step, 1000);
  } catch { setInterval(step, 1000); }
}
