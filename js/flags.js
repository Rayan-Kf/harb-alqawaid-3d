// أعلام اللاعبين جنب أسمائهم. السيرفر يرسل مع كل لاعب رقم علمه بس (بصمة قصيرة)، والرسمة نفسها نجيبها مرة وحدة
// ونحتفظ فيها، لأن القوائم تتحدث كل كم ثانية والرسمة ممكن تكون كبيرة. وإذا غيّر علمه تتغير البصمة فنجيب الجديد.
import { cleanFlag, flagPicture, loadFonts } from './flag.js';

const BATCH = 12; // كم علم في الطلب الواحد، والسيرفر ما يعطي أكثر منها

export class Flags {
  // call: ينادي السيرفر، changed: وصلت أعلام جديدة فأعد رسم القوائم
  constructor(call, changed) { this.call = call; this.changed = changed; this.art = new Map(); this.pics = new Map(); this.want = new Set(); this.miss = new Map(); }

  // p: { flag: البصمة, color }. ترجع لوحة صغيرة فيها العلم، ولين يوصل نحط لونه
  badge(p, cls = 'flag-pic') {
    const id = p.flag, f = id ? this.art.get(id) : null, key = `${id}|${p.color}`;
    if (id && !f && !(this.miss.get(id) > performance.now())) this.ask(id);
    if (f && !this.pics.has(key)) this.pics.set(key, flagPicture(f, p.color || 'white', '', 2));
    const pic = this.pics.get(key); if (!pic) return flagPicture(null, p.color || 'white', cls, 1);
    const c = document.createElement('canvas'); c.width = pic.width; c.height = pic.height; c.className = cls; c.getContext('2d').drawImage(pic, 0, 0); return c;
  }

  ask(id) { this.want.add(id); this.timer ||= setTimeout(() => this.load(), 40); }

  async load() {
    const ids = [...this.want].slice(0, BATCH); this.want = new Set([...this.want].slice(BATCH));
    const r = await this.call('flags', { p_ids: ids }); let got = 0;
    for (const id of ids) {
      if (r.error || !r[id]) { this.miss.set(id, performance.now() + 30000); continue; } // نعيد المحاولة بعد شوي
      try { const f = cleanFlag(JSON.parse(r[id])); this.art.set(id, f); got++; loadFonts(f)?.then(() => { for (const k of this.pics.keys()) if (k.startsWith(`${id}|`)) this.pics.delete(k); this.changed(); }); } catch { this.miss.set(id, Infinity); }
    }
    this.timer = this.want.size ? setTimeout(() => this.load(), 40) : null; if (got) this.changed();
  }
}
