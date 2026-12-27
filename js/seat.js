// حساب واحد يلعب من جهاز واحد في نفس الوقت، والسيرفر هو اللي يحكم. ومعه رسالة «اكتب اسمك» للي يلعب بدون حساب.
import { store } from './ui.js';
import { RANKS, epaulette } from './ranks.js';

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
  const hide = () => box.classList.add('hidden');
  $('ask-later').onclick = () => { store.set('7rb.asked', today()); hide(); game.audio.click(); };
  // لوحة الدخول بالرمز في صفحة الحساب
  $('ask-have').onclick = () => { store.set('7rb.asked', today()); hide(); game.audio.click(); game.home.go('account'); $('have-account').open = true; $('login-code').focus(); };
  function ask() {
    if (game.state.phase === 'battle') played++;
    if (!box.classList.contains('hidden')) { if (A.key) hide(); return; }
    const home = game.home.view === 'play' && !$('home').classList.contains('hidden');
    if (!A.key && played > 10 && home && !playing() && !$('guide') && !$('hello') && $('seat').classList.contains('hidden') && store.get('7rb.asked') !== today()) {
      played = 0; box.querySelector('input').value = store.get('7rb.name') || ''; box.classList.remove('hidden');
    }
  }
  setInterval(() => { check(); ask(); }, 1000);
}
