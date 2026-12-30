// حساب واحد يلعب من جهاز واحد في نفس الوقت، والسيرفر هو اللي يحكم. ومعه رسالة «اكتب اسمك» للي يلعب بدون حساب.
import { store } from './ui.js';
import { RANKS, epaulette } from './ranks.js';
import { countBot } from './join.js';

const $ = (id) => document.getElementById(id);
const BEAT = 12000;

// رقم لكل صفحة مفتوحة، ويبقى لو حدّثها
function deviceId() {
  let id = null; try { id = sessionStorage.getItem('7rb.seat'); } catch { /* بدون تخزين */ }
  if (!id) { id = Math.random().toString(36).slice(2, 12) + Date.now().toString(36); try { sessionStorage.setItem('7rb.seat', id); } catch { /* تجاهل */ } }
  return id;
}

export function initSeat(game) {
  const A = game.account, dev = deviceId(), seat = (how) => A.call('seat', { p_dev: dev, p_how: how });
  let held = false, beat = -1e9, busy = false, played = 0;
  // يلعب أو يدوّر أو في غرفة. التدريب ما ينحسب، وصفحة النتيجة ما تحجز
  const playing = () => !!game.match?.on || (!game.ended && !game.training && (!!game.session || game.onlineStarted || game.state.phase === 'battle'));

  const out = (was) => {
    if (game.match?.on) { game.match.cancelSearch(); game.match.hide(); }
    game.setMenu(false); game.closeSatellite(); game.leaveRoom(); game.newMatch(); game.goHome(); game.audio.deny();
    $('seat-title').textContent = was ? 'طلّعناك، حسابك يلعب من جهاز ثاني' : 'حسابك يلعب الحين من جهاز ثاني';
    $('seat').classList.remove('hidden'); $('seat-ok').focus();
  };

  async function check() {
    if (busy || !A.key) return;
    const on = playing(), t = performance.now();
    if (!on) { if (held) { held = false; beat = -1e9; seat('leave'); } return; }
    if (t - beat < BEAT) return;
    beat = t; busy = true; const r = await seat('take'); busy = false;
    if (r.busy) { const was = held; held = false; beat = -1e9; if (playing()) out(was); } else if (!r.error) held = true; // بدون نت ما نمنعه
  }

  $('seat-ok').onclick = () => { $('seat').classList.add('hidden'); game.audio.click(); };
  $('seat-force').onclick = async () => { $('seat-force').disabled = true; await seat('force'); $('seat-force').disabled = false; $('seat').classList.add('hidden'); game.audio.click(); };
  addEventListener('pagehide', () => { if (held) { held = false; beat = -1e9; seat('leave'); } });

  // ---------- لعب بدون حساب: نعرض عليه يكتب اسمه إذا رجع للرئيسية، مرة في اليوم ----------
  const today = () => new Date().toDateString(), box = $('ask-name');
  $('ask-ranks').append(...[0, 2, 5, RANKS.length - 1].map(epaulette));
  let inBot = false, askPin = true;
  // وسط الجولة: تذكير فوق ما يوقف اللعب، مرة في كل جولة
  function remind() {
    remind.done = true; const box = remind.box = document.createElement('div'), text = document.createElement('p'), x = document.createElement('button'); box.className = 'notice'; box.setAttribute('role', 'status');
    text.textContent = 'حسابك بدون رمز سري، وممكن تضيع نقاطك. حطه بعد الجولة.'; x.className = 'x'; x.textContent = '✕'; x.setAttribute('aria-label', 'إغلاق'); x.onclick = () => box.remove(); box.append(text, x); document.body.append(box); setTimeout(() => box.remove(), 12000);
  }
  function ask() {
    const bot = game.mode === 'bot' && !game.random && !game.training && !game.lab && game.state.phase === 'battle';
    if (bot && !inBot && !A.key) countBot(); inBot = bot;
    // الجديد: التدريب والتعريف أول، وما نسأله إلا بعد أول جولة حقيقية
    if (store.get('7rb.fresh') === 'on' || game.training) { played = 0; return; }
    if (game.state.phase === 'battle') played++;
    if (game.state.phase === 'battle') { askPin = true; if (A.me?.pin === false && game.state.time > 25 && !remind.done) remind(); } else { remind.done = false; remind.box?.remove(); }
    if (!box.classList.contains('hidden')) return;
    const free = () => !playing() && !document.querySelector('.guide, .news') && !$('hello') && $('seat').classList.contains('hidden');
    const home = game.home.view === 'play' && !$('home').classList.contains('hidden');
    if (!A.key && played > 10 && home && free() && store.get('7rb.asked') !== today()) { played = 0; game.home.join.open('won'); }
    // مسجل من قبل وما عنده رمز: نطلب منه كل ما فتح اللعبة وبعد كل جولة، لين يحطه
    if (A.key && A.me?.pin === false && home && free() && askPin) { askPin = false; game.home.join.open('set'); }
  }
  setInterval(() => { check(); ask(); }, 1000);
}
