// حساب اللاعب والأصدقاء والدعوات. الحساب مربوط بالجهاز بمفتاح سري محفوظ في المتصفح،
// والسيرفر ما يحفظ إلا بصمته. الدوال نفسها في supabase/accounts.sql
import { ONLINE, hasServer } from './config.js';
import { store } from './ui.js';

const ERRORS = {
  name_taken: 'الاسم مستعمل. جرّب اسم ثاني',
  name_short: 'الاسم قصير. اكتب حرفين على الأقل',
  name_long: 'الاسم طويل. أقصى شي 16 حرف',
  name_bad: 'الاسم فيه رموز ما تنفع. استخدم حروف وأرقام',
  slow_down: 'انفتحت حسابات كثيرة من نفس الشبكة. جرّب بعد ساعة',
  no_account: 'ما لقينا حساب بهالرمز',
  key_bad: 'الرمز ناقص أو غلط. لازم يكون 20 خانة',
  pin_form: 'الرمز من 4 إلى 8 خانات، أرقام وحروف إنجليزية بس',
  pin_weak: 'هالرمز سهل ينحزر. اختر غيره',
  pin_bad: 'الاسم أو الرمز السري غلط',
  locked: 'محاولات كثيرة غلط. انتظر ربع ساعة وجرّب',
  not_friends: 'لازم يقبل صداقتك أول',
  not_found: 'هاللاعب ما عاد موجود',
  too_many: 'عندك طلبات كثيرة ما انقبلت. ألغِ بعضها أول',
  no_coins: 'عملاتك ما تكفي',
  no_item: 'هالقطعة ما هي عندك',
  have_item: 'هالقطعة عندك من قبل',
  closed: 'هالقطعة مقفلة الحين',
  not_admin: 'هالصفحة للأدمن بس',
  down: 'تعذّر الاتصال بالسيرفر. تأكد من النت وجرّب مرة ثانية',
};
export const errorText = (e) => ERRORS[e] || 'صار خطأ. جرّب مرة ثانية';
const EMPTY = { friends: [], requests: [], sent: [], invites: [], invited: [] };
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export class Account {
  constructor({ status, onChange }) {
    this.status = status; this.onChange = onChange;
    this.key = store.get('7rb.key') || null;
    this.me = null; this.down = false;
    Object.assign(this, EMPTY);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.poll(); });
    if (!this.key) this.fetchSwitches();
    this.poll();
  }

  // مفاتيح الأدمن للي ما عنده حساب. صاحب الحساب تجيه مع كل مزامنة
  async fetchSwitches() { const r = await this.call('switches', {}); if (!r.error && !this.me) { this.switches = r; this.onChange(); } }
  // الاتصال المباشر بين الجهازين: مقفل، أو للأصدقاء بس، أو للكل حتى العشوائي. الأدمن يختار، والتغيير يمشي من الجولة الجاية
  get direct() { const s = this.switches || {}; return s.direct !== true ? 'off' : s.direct_all === true ? 'all' : 'friends'; }
  async setDirect(to) {
    const now = this.direct, steps = to === 'off' ? [['direct', false]] : [['direct_all', to === 'all'], ['direct', true]]; let r = {};
    for (const [k, v] of steps) if (this.switches?.[k] !== v || now === 'off') { r = await this.setSwitch(k, v); if (r.error) break; }
    return r;
  }
  linkRules(busy, stranger) { return { busy, allowed: () => this.direct === 'all' || (this.direct === 'friends' && !stranger()), report: (how) => { if (this.key) this.call('link', { p_how: how }); } }; }
  setSwitch(name, on) { return this.act('admin_switch', { p_name: name, p_on: on }); }

  // none بدون حساب، loading نجيبه، ready جاهز، down السيرفر ما رد
  get state() { return !this.key ? 'none' : this.me ? 'ready' : this.down ? 'down' : 'loading'; }
  get code() { return this.key ? this.key.match(/.{4}/g).join('-') : ''; }

  async call(fn, args, key = this.key) {
    if (!hasServer()) return { error: 'down' };
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 10000);
    try {
      const res = await fetch(`${ONLINE.supabaseUrl}/rest/v1/rpc/game_${fn}`, {
        method: 'POST', signal: stop.signal, keepalive: fn === 'seat', // توصل حتى لو سكّر الصفحة
        headers: { apikey: ONLINE.supabaseKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_key: key, ...args }),
      });
      return res.ok ? await res.json() : { error: 'down' };
    } catch { return { error: 'down' }; } finally { clearTimeout(timer); }
  }

  async poll() {
    clearTimeout(this.timer);
    const turn = this.turn = (this.turn || 0) + 1;
    if (this.key) await this.sync();
    if (turn !== this.turn) return;
    this.timer = setTimeout(() => this.poll(), this.status() === 'battle' || document.hidden ? 20000 : 4000);
  }

  async sync() {
    const key = this.key, edit = this.edit || 0;
    const r = await this.call('sync', { p_status: this.status() });
    // تغيّر شي وإحنا ننتظر الرد، فالرد هذا قديم
    if (key !== this.key || edit !== (this.edit || 0)) return;
    if (r.error === 'no_account') { this.forget(); return; }
    this.down = !!r.error;
    if (!r.error) Object.assign(this, r);
    this.onChange();
  }

  // أمر يغيّر شي في السيرفر، وبعده نجيب الحالة الجديدة
  async act(fn, args) {
    this.edit = (this.edit || 0) + 1;
    const r = await this.call(fn, args);
    this.edit++;
    if (!r.error) await this.sync();
    return r;
  }

  newKey() { return [...crypto.getRandomValues(new Uint8Array(20))].map((b) => ALPHABET[b & 31]).join(''); }
  async register(name, color, pin) {
    const key = this.newKey();
    const r = await this.call('register', { p_name: name, p_color: color, p_pin: pin }, key);
    if (!r.error) await this.use(key);
    return r;
  }

  // جهاز ثاني: مفتاح جديد لهالجهاز، والسيرفر يربطه بالحساب إذا الاسم والرقم صح
  async login(name, pin) {
    const key = this.newKey(), r = await this.call('login', { p_name: name, p_pin: pin }, key);
    if (!r.error) await this.use(key);
    return r;
  }
  setPin(pin) { return this.act('set_pin', { p_pin: pin }); }

  // رمز الاسترجاع الطويل
  async loginCode(text) {
    const key = text.toUpperCase().replace(/[^A-Z2-7]/g, '');
    if (key.length !== 20) return { error: 'key_bad' };
    const r = await this.call('sync', { p_status: 'home' }, key);
    if (!r.error) await this.use(key);
    return r;
  }

  async use(key) { this.key = key; store.set('7rb.key', key); this.me = null; await this.poll(); }

  forget() {
    this.key = null; this.me = null;
    try { localStorage.removeItem('7rb.key'); } catch { /* بدون تخزين */ }
    Object.assign(this, EMPTY); this.onChange();
  }

  async remove() { const r = await this.call('delete_me', {}); if (!r.error) this.forget(); return r; }
  rename(name) { return this.act('update_me', { p_name: name }); }
  // العلم المرسوم ورسالة الفوز: ينحفظون في الجهاز، ونسخة في الحساب عشان يرجعون معك لو غيّرت جهازك
  saveLook(flag, win) { return this.call('save_look', { p_flag: JSON.stringify(flag), p_win: win }); }
  // نتيجة الجولة، والسيرفر يحسب النقاط. بدون حساب ما فيه نقاط
  async result(mode, outcome, seconds, stats) {
    if (!this.key || mode === 'training') return null;
    const r = await this.act('result', { p_mode: mode, p_outcome: outcome, p_seconds: Math.floor(seconds), p_stats: stats });
    return r.error ? null : r;
  }
  // شكل القاعدة: السيرفر هو اللي يبيع ويحسب
  buy(id) { return this.act('buy', { p_item: id }); }
  equip(id) { return this.act('equip', { p_item: id }); }
  look() { return this.call('look', {}); }
  setColor(color) { if (this.me && this.me.color !== color) this.act('update_me', { p_color: color }); }
  search(q) { return this.call('search', { p_query: q }); }
  addFriend(id) { return this.act('friend_add', { p_id: id }); }
  removeFriend(id) { return this.act('friend_remove', { p_id: id }); }
  invite(id, room) { return this.act('invite', { p_id: id, p_room: room }); }
  answer(id, yes) { this.invites = this.invites.filter((i) => i.id !== id); return this.act('invite_answer', { p_id: id, p_accept: yes }); }
  clearInvites() { if (this.me && this.invited.length) { this.invited = []; this.act('invite_clear', {}); } }
}
