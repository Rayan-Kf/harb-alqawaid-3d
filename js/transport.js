// طرق توصيل الرسائل بين اللاعبين.
// SupabaseTransport: عبر سيرفر Supabase (للعب الحقيقي بين جهازين).
// LocalTransport: بين تبويبين في نفس المتصفح (للتجربة قبل ما ينربط السيرفر).
import { ONLINE, hasServer } from './config.js';

class LocalTransport {
  constructor(code) {
    this.code = code;
    this.handlers = [];
    this.ch = new BroadcastChannel(`7rb-room-${code}`);
    this.ch.onmessage = (e) => this.handlers.forEach((h) => h(e.data));
  }
  async connect() { return true; }
  send(msg) { this.ch.postMessage(msg); }
  onMessage(fn) { this.handlers.push(fn); }
  close() { try { this.ch.close(); } catch { /* تجاهل */ } }
  get kind() { return 'local'; }
}

class SupabaseTransport {
  constructor(code) {
    this.code = code;
    this.handlers = [];
    if (!window.supabase) throw new Error('مكتبة Supabase ما انحملت');
    if (!SupabaseTransport.client) {
      SupabaseTransport.client = window.supabase.createClient(ONLINE.supabaseUrl, ONLINE.supabaseKey, {
        auth: { persistSession: false },
        realtime: { params: { eventsPerSecond: 20 } },
      });
    }
    this.client = SupabaseTransport.client;
  }
  // السيرفر أحياناً يتأخر أول مرة، فنحاول مرة ثانية قبل ما نقول للاعب ما رد
  async connect() {
    try { return await this.join(6000); } catch { if (this.left) throw new Error('تعذّر الاتصال'); this.drop(); }
    return this.join(10000);
  }
  join(limit) {
    return new Promise((resolve, reject) => {
      const ch = this.channel = this.client.channel(`room-${this.code}`, { config: { broadcast: { self: false, ack: false } } });
      ch.on('broadcast', { event: 'msg' }, ({ payload }) => { if (ch === this.channel) this.handlers.forEach((h) => h(payload)); });
      const timer = setTimeout(() => reject(new Error('السيرفر ما رد')), limit);
      ch.subscribe((status) => {
        if (status === 'SUBSCRIBED') { clearTimeout(timer); resolve(true); }
        else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') { clearTimeout(timer); reject(new Error('تعذّر الاتصال بالسيرفر')); }
      });
    });
  }
  send(msg) { if (this.channel) this.channel.send({ type: 'broadcast', event: 'msg', payload: msg }); }
  onMessage(fn) { this.handlers.push(fn); }
  drop() { if (this.channel) this.client.removeChannel(this.channel); this.channel = null; }
  close() { this.left = true; this.drop(); }
  get kind() { return 'server'; }
}

// للتجربة على جهاز المطوّر بس: ?relay=ws://localhost:8090
class RelayTransport {
  constructor(code, url) { this.code = code; this.url = url; this.handlers = []; }
  connect() {
    return new Promise((resolve, reject) => {
      this.ws = new WebSocket(`${this.url}?room=${this.code}`);
      this.ws.onopen = () => resolve(true);
      this.ws.onerror = () => reject(new Error('تعذّر الاتصال'));
      this.ws.onmessage = (e) => { const m = JSON.parse(e.data); this.handlers.forEach((h) => h(m)); };
    });
  }
  send(msg) { if (this.ws && this.ws.readyState === 1) this.ws.send(JSON.stringify(msg)); }
  onMessage(fn) { this.handlers.push(fn); }
  close() { if (this.ws) this.ws.close(); }
  get kind() { return 'relay'; }
}

export function createTransport(code) {
  let relay = null;
  try { relay = new URLSearchParams(location.search).get('relay'); } catch { /* تجاهل */ }
  if (relay && /^wss?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(relay)) return new RelayTransport(code, relay);
  return hasServer() ? new SupabaseTransport(code) : new LocalTransport(code);
}
