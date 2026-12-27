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
    this.closed = true;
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
  view.projectiles = snap.projectiles.map(mirrorProj);
  view.interceptors = snap.interceptors.map(mirrorItc);
}

export function mirrorEvent(e) {
  const out = { ...e };
  if ('side' in e) out.side = swap(e.side);
  if ('winner' in e) out.winner = swap(e.winner);
  if ('surrendered' in e) out.surrendered = swap(e.surrendered);
  if (e.proj) out.proj = mirrorProj(e.proj);
  if (e.itc) out.itc = mirrorItc(e.itc);
  return out;
}
