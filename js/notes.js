// سجل الإشعارات: دعوات اللعب، ومين قبل صداقتك، ومين رفض دعوتك. ينحفظ في الجهاز لحساب واحد، آخر 20.
// كل إشعار يروح بعد يوم، أو إذا ضغط «إزالة»
import { store } from './ui.js';

export const DAY = 864e5;
const KEY = '7rb.notes', MAX = 20, card = (p) => ({ id: p.id, name: p.name, color: p.color, flag: p.flag });
const TEXT = { invite: 'فاتتك دعوته للعب', joined: 'دعاك ولعبت معه', refused: 'رفضت دعوته', friend: 'صرتوا أصدقاء', declined: 'رفض دعوتك للعب' };

export class Notes {
  constructor() { this.me = null; this.list = []; this.sent = []; }
  load(me) {
    if (this.me === me) return;
    let d = null; try { d = JSON.parse(store.get(KEY)); } catch { /* أول مرة */ }
    if (d?.me !== me) d = { me, sent: [], list: [] };
    this.me = me; this.sent = d.sent || []; this.list = d.list || [];
  }
  save() { store.set(KEY, JSON.stringify({ me: this.me, sent: this.sent, list: this.list })); }
  add(n) { this.list = [{ at: Date.now(), ...n }, ...this.list].slice(0, MAX); this.dirty = true; }

  // كل مزامنة: وش تغير عن اللي قبلها
  track(A) {
    if (!A.me) { this.me = null; this.list = []; return; } this.load(A.me.id);
    this.live = new Set(A.invites.map((i) => `${i.id}:${i.at}`));
    for (const i of A.invites) if (!this.list.some((n) => n.key === `${i.id}:${i.at}`)) this.add({ k: 'invite', key: `${i.id}:${i.at}`, p: card(i), at: Date.parse(i.at) || Date.now() });
    for (const i of A.invited) if (i.declined && !this.list.some((n) => n.key === `d:${i.id}:${i.room}`)) { const f = A.friends.find((x) => x.id === i.id); if (f) this.add({ k: 'declined', key: `d:${i.id}:${i.room}`, p: card(f) }); }
    for (const id of this.sent) { const f = A.friends.find((x) => x.id === id); if (f) this.add({ k: 'friend', p: card(f) }); }
    const sent = A.sent.map((x) => x.id); if (sent.join() !== this.sent.join()) { this.sent = sent; this.dirty = true; }
    if (this.dirty) { this.dirty = false; this.save(); }
  }

  // رد على الدعوة: انضم أو رفض
  answered(i, yes) { const n = this.list.find((x) => x.key === `${i.id}:${i.at}`); if (n) { n.k = yes ? 'joined' : 'refused'; n.read = true; this.save(); } }
  // اللي راحت. الدعوة الشغالة تطلع لحالها فوق ومعها أزرارها
  past() { return this.list.filter((n) => !n.gone && Date.now() - n.at < DAY && !(n.k === 'invite' && this.live?.has(n.key))); }
  // يبقى مسجّل إنه انشال، عشان ما يرجع مع المزامنة الجاية
  remove(n) { n.gone = n.read = true; this.save(); }
  get unread() { return this.past().filter((n) => !n.read).length; }
  read() { if (!this.unread) return; for (const n of this.past()) n.read = true; this.save(); }
}

export const noteText = (n) => TEXT[n.k];
export function ago(at) {
  const m = Math.max(0, Math.floor((Date.now() - at) / 60000));
  return m < 1 ? 'الحين' : m < 60 ? `قبل ${m} د` : m < 1440 ? `قبل ${Math.floor(m / 60)} س` : `قبل ${Math.floor(m / 1440)} يوم`;
}
