// الاتصال المباشر بين الجهازين (WebRTC). السيرفر يعرّفهم على بعض وقت الانتظار، وبعدها رسائل الجولة تمشي بينهم على طول.
// إذا ما ضبط خلال ثواني، أو انقطع وسط الجولة، يرجع كل شي على السيرفر بدون ما يضيع أمر.
const ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
const TRY = 5000, BEAT = 700, DEAD = 2200, AGAIN = 20000, TRIES = 3, KEEP = 8000, HOLD = 1000, ANSWER = 1500;
const now = () => performance.now();

export class DirectLink {
  // out: يرسل عن طريق السيرفر. take: رسالة وصلت من الخصم. rules: { allowed, busy, report }
  constructor(host, out, take, rules) {
    this.host = host; this.out = out; this.take = take; this.rules = rules;
    this.timer = setInterval(() => this.watch(), BEAT);
    this.reset();
  }

  // خصم جديد أو الغرفة فضت
  reset() {
    this.drop(); clearTimeout(this.wait); clearTimeout(this.gap);
    this.id = 0; this.tries = 0; this.last = -Infinity; this.sent = []; this.held = null; this.said = 0;
    this.n = this.n || 0; this.got = null; this.seen = new Set(); this.early = new Map();
  }

  get on() { return this.state === 'on'; }

  // ---------- الإرسال ----------
  send(m) {
    m.n = ++this.n;
    if (this.held) { if (m.t === 'bye' || m.t === 'kick') this.out(m); else this.held.push(m); return; }
    if (!this.on) { this.out(m); return; }
    const t = now(); this.sent.push({ t, m }); while (this.sent[0].t < t - KEEP) this.sent.shift();
    try { this.dc.send(JSON.stringify(m)); } catch { this.fall(); }
    if (m.t === 'bye' || m.t === 'kick') this.out(m); // يوصل لو القناة انقفلت قبله
  }

  // ---------- الاستقبال: كل رسالة لها رقم، فما تتكرر ولا تتقدم على اللي قبلها ----------
  arrive(m, direct) {
    if (direct) this.heard = now();
    if (m.n == null) { this.take(m); return; }
    if (this.seen.has(m.n)) return;
    // القناة المباشرة أسرع: ممكن رسالة قديمة لسا جاية من السيرفر
    if (direct && this.got != null && m.n > this.got + 1) {
      this.early.set(m.n, m);
      if (!this.gap) this.gap = setTimeout(() => this.flush(true), HOLD);
      return;
    }
    this.pass(m); this.flush(false);
  }

  pass(m) {
    this.seen.add(m.n); if (this.seen.size > 400) this.seen.delete(this.seen.values().next().value);
    this.got = Math.max(this.got ?? 0, m.n); this.take(m);
  }

  flush(all) {
    for (const n of [...this.early.keys()].sort((a, b) => a - b)) {
      if (!all && n > this.got + 1) return;
      const m = this.early.get(n); this.early.delete(n);
      if (m && !this.seen.has(n)) this.pass(m);
    }
    clearTimeout(this.gap); this.gap = null;
  }

  // ---------- التعارف ----------
  open(id) {
    this.id = id; this.state = 'trying'; this.since = now(); this.ice = []; this.bag = [];
    const pc = this.pc = new RTCPeerConnection({ iceServers: ICE });
    pc.onicecandidate = (e) => {
      if (!e.candidate || pc !== this.pc) return;
      if (!this.bag.length) setTimeout(() => { if (pc === this.pc) this.out({ t: 'rtc', k: 'ice', id, c: this.bag.splice(0) }); }, 250);
      this.bag.push(e.candidate.toJSON());
    };
    pc.onconnectionstatechange = () => { if (pc === this.pc && pc.connectionState === 'failed') this.fall(); };
    return pc;
  }

  use(dc) {
    this.dc = dc;
    dc.onopen = () => { if (dc !== this.dc || this.state !== 'trying') return; this.state = 'on'; this.heard = now(); this.sent = []; };
    dc.onmessage = (e) => { if (dc !== this.dc) return; if (e.data === '.') this.heard = now(); else this.arrive(JSON.parse(e.data), true); };
    dc.onclose = () => { if (dc === this.dc) this.fall(); };
  }

  async start() {
    this.tries++; this.last = now();
    try {
      const pc = this.open(Math.max(this.id, this.said) + 1); this.use(pc.createDataChannel('game'));
      await pc.setLocalDescription(await pc.createOffer());
      if (pc === this.pc) this.out({ t: 'rtc', k: 'offer', id: this.id, d: pc.localDescription.toJSON() });
    } catch { this.drop(); }
  }

  async signal(m) {
    if (m.k === 'down') { this.peerDown(m); return; }
    try {
      if (m.k === 'offer') {
        if (this.host || !this.rules.allowed()) return;
        this.drop(); const pc = this.open(m.id); pc.ondatachannel = (e) => { if (pc === this.pc) this.use(e.channel); };
        await pc.setRemoteDescription(m.d); await this.addIce(pc);
        await pc.setLocalDescription(await pc.createAnswer());
        if (pc === this.pc) this.out({ t: 'rtc', k: 'answer', id: m.id, d: pc.localDescription.toJSON() });
      } else if (m.id !== this.id || !this.pc) { /* محاولة قديمة */
      } else if (m.k === 'answer') { const pc = this.pc; await pc.setRemoteDescription(m.d); await this.addIce(pc);
      } else if (m.k === 'ice') { this.ice.push(...m.c); await this.addIce(this.pc); }
    } catch { if (this.state === 'trying') this.drop(); }
  }

  async addIce(pc) {
    if (!pc.remoteDescription) return;
    for (const c of this.ice.splice(0)) await pc.addIceCandidate(c).catch(() => {});
  }

  // ---------- الرجوع للسيرفر ----------
  drop() {
    const { pc, dc } = this; this.pc = this.dc = null; this.state = 'off';
    if (dc) dc.onopen = dc.onmessage = dc.onclose = null;
    if (pc) try { pc.close(); } catch { /* تجاهل */ }
  }

  // نقول للخصم آخر رسالة وصلتنا منه، وننتظر منه نفس الشي عشان نعيد اللي ضاع بالترتيب
  fall() {
    if (!this.on) { this.drop(); return; }
    this.flush(true); this.drop(); this.fell = true; this.held = [];
    this.tellDown(this.id);
    this.wait = setTimeout(() => this.resend(-1), ANSWER);
  }

  tellDown(id) { this.said = id; this.out({ t: 'rtc', k: 'down', id, got: this.got ?? 0 }); }

  peerDown(m) {
    if (m.id < this.id) return;
    if (this.on) this.fall(); else if (this.state === 'trying') this.drop();
    if (this.said !== m.id) this.tellDown(m.id);
    if (this.held) this.resend(m.got);
  }

  resend(got) {
    clearTimeout(this.wait);
    const lost = this.sent.map((x) => x.m).filter((m) => (got < 0 ? m.t !== 'snap' : m.n > got)), held = this.held || [];
    this.sent = []; this.held = null;
    // صور الجولة المتأخرة تنضم في وحدة: آخر حالة، ومعها كل الأحداث اللي فاتت
    const all = [...lost, ...held].filter((m) => m.t !== 'ping'), snaps = all.filter((m) => m.t === 'snap'), end = snaps.at(-1);
    if (end) end.ev = snaps.flatMap((m) => m.ev);
    for (const m of all) if (m.t !== 'snap' || m === end) this.out(m);
  }

  // ---------- المراقبة ----------
  watch() {
    const t = now(), late = t - (this.beat || t) > BEAT * 2.5, busy = this.rules.busy(); this.beat = t;
    if (this.host) this.count(busy);
    if (this.on) {
      if (late) this.heard = Math.max(this.heard, t - BEAT); // جهازنا هو اللي علّق، مو الاتصال
      if (t - this.heard > DEAD || (!busy && !this.rules.allowed())) { this.fall(); return; }
      try { this.dc.send('.'); } catch { this.fall(); }
    } else if (this.state === 'trying') { if (t - this.since > TRY) this.drop(); }
    else if (this.host && this.peer && (!busy || this.fell) && !this.held && this.tries < TRIES && t - this.last > AGAIN && window.RTCPeerConnection && this.rules.allowed()) this.start();
  }

  // عدّاد الأدمن: الجولة كانت مباشرة، أو بدأت مباشرة وانقطعت، أو عن طريق السيرفر
  count(busy) {
    if (busy && !this.busy) { this.began = this.on; this.fell = false; }
    if (!busy && this.busy) this.rules.report(!this.began ? 'server' : this.fell ? 'drop' : 'direct');
    this.busy = busy;
  }

  close() { if (this.host && this.busy) this.count(false); clearInterval(this.timer); this.peer = false; clearTimeout(this.wait); clearTimeout(this.gap); this.drop(); }
}
