// سجل المواجهات: كم فزت على صديقك وكم فاز عليك. ينحسب بين الأصدقاء بس، والعدد عند السيرفر (game_duel)
const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

export const duelText = (f) => (f.won || f.lost ? `فزت عليه ${f.won}، وفاز عليك ${f.lost}` : '');

export class Duel {
  constructor(game) {
    this.game = game; const A = game.account, send = A.result.bind(A);
    A.result = (mode, outcome, seconds, stats) => { if (mode === 'human' && A.key) this.played(outcome, seconds); return send(mode, outcome, seconds, stats); };
  }
  // الخصم صديقي؟ الأسماء ما تتكرر بين الحسابات
  friend() { const name = this.game.setupScreen.peer?.name; return name ? this.game.account.friends.find((f) => f.name === name) : null; }

  played(outcome, seconds) {
    const f = this.friend(); this.last = null; if (!f) return;
    const tell = () => this.game.account.call('duel', { p_id: f.id, p_outcome: outcome, p_seconds: Math.floor(seconds) });
    // النت علّق؟ نحاول مرة ثانية، والسيرفر ما يحسب نفس الجولة مرتين
    this.last = tell().then((r) => (r.error === 'down' ? new Promise((ok) => setTimeout(ok, 1500)).then(tell) : r));
  }

  // شاشة النتيجة: السجل بين العلمين
  async show() {
    const asked = this.last; this.last = null; if (!asked) return;
    const r = await asked, box = $('result-vs'); if (r.error || r.won == null || box.childElementCount !== 2 || !(r.won || r.lost)) return;
    const s = el('div', 'duel'), n = el('div'); n.append(el('b', r.won > r.lost ? 'up' : '', r.won), el('i', '', '-'), el('b', r.lost > r.won ? 'up' : '', r.lost));
    s.append(n, el('span', '', 'سجلكم')); box.firstElementChild.after(s);
  }
}
