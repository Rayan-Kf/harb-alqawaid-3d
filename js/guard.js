// حماية الفوز المزوّر: نقول للسيرفر «بدأت جولة» وقت العد، ونرجّع رقمها مع النتيجة. السيرفر ما يحسب نتيجة لجولة ما بدأت.
const WHY = {
  no_foe: 'بدون نقاط، لأن خصمك ما عنده حساب أو قطع قبل البداية', no_round: 'بدون نقاط، لأن النت كان مقطوع وقت بداية الجولة',
  day_limit: 'وصلت حد النقاط لليوم. كمّل لعب، وترجع النقاط بكرة', clash: 'بدون نقاط، لأن نتيجتك تخالف نتيجة خصمك', too_fast: 'بدون نقاط، لأن الجولة قصيرة', too_old: 'بدون نقاط، لأن الجولة طوّلت كثير',
};
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));

export class Guard {
  constructor(game) {
    this.game = game; const A = game.account, send = A.result.bind(A), count = game.countdown.bind(game);
    game.countdown = (...a) => { this.open(); return count(...a); };
    A.result = (mode, outcome, seconds, stats) => {
      const asked = this.round; this.round = null;
      return (this.last = (async () => send(mode, outcome, seconds, { ...stats, round: (await asked) || undefined }))());
    };
  }

  open() {
    const g = this.game, A = g.account, mode = g.mode !== 'bot' ? 'human' : g.difficulty; this.round = this.last = null;
    if (!A.key || g.lab || !['human', 'elite', 'field'].includes(mode)) return;
    const ask = { p_mode: mode, p_room: mode === 'human' ? g.session?.code || null : null };
    this.round = (async () => { for (let i = 0; i < 5; i++) { const r = await A.call('round', ask); if (r.round) return r.round; if (r.error !== 'down') return null; await wait(1500 * (i + 1)); } return null; })();
  }

  // تحت الرتبة في شاشة النتيجة: ليش ما انحسبت النقاط
  async say() {
    const asked = this.last, text = WHY[(await asked)?.why]; if (!text || asked !== this.last) return;
    setTimeout(() => { document.querySelector('#result-rank div').lastElementChild.textContent = text; });
  }
}
