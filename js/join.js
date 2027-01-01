// نافذة الحساب: حساب جديد باسم ورمز سري، أو دخول من جهاز ثاني، أو برمز الاسترجاع إذا نسي رقمه.
// اللاعب الجديد يلعب أول، وتطلع له بعد أول جولة، ويقدر يقول «بعدين».
import { store } from './ui.js';
import { errorText } from './account.js';

const $ = (id) => document.getElementById(id);
// الجوال العربي يكتب أرقام عربية، والسيرفر يبي إنجليزية
const latin = (s) => s.replace(/[٠-٩۰-۹]/g, (d) => d.charCodeAt(0) & 15);
// الرمز: من 4 إلى 8 خانات، أرقام وحروف إنجليزية، والحرف الكبير مثل الصغير
const clean = (s) => latin(s).replace(/[^0-9a-z]/gi, '').toLowerCase().slice(0, 8);
const typed = (input, error) => { input.oninput = () => { const v = latin(input.value); input.value = clean(v); error.textContent = /[^0-9a-z]/i.test(v) ? 'الرمز بالإنجليزي بس: حروف وأرقام' : ''; }; };
// كم جولة لعب ضد البوت بدون حساب في هالجهاز
export const FREE_BOT = 2, botPlays = () => +store.get('7rb.botplays') || 0, countBot = () => store.set('7rb.botplays', `${botPlays() + 1}`);
const MODES = {
  limit: ['عجبتك؟ سجّل وكمّل', 'خلصت جولتينك التجريبية. اسم ورمز سري، وتلعب ضد البوت بلا حدود. بدون إيميل ولا رقم جوال.', 'سجّل والعب'],
  won: ['جولة حلوة! احفظ تقدمك', 'اسم ورمز سري، وتبدأ تجمع نقاط ورتب. بدون إيميل ولا رقم جوال.', 'احفظ وكمّل'],
  new: ['سوّ حسابك', 'اسم ورمز سري، وتبدأ تجمع نقاط ورتب. بدون إيميل ولا رقم جوال.', 'سوّ حساب'],
  set: ['حط رمز لحسابك', 'بدون رمز ممكن يضيع حسابك ونقاطك إذا غيّرت جهازك أو تغيّر رابط اللعبة. ياخذ 10 ثواني.', 'احفظ الرمز'],
  must: ['لازم تحط رمز أول', 'ما تقدر تلعب لين تحط رمز سري لحسابك. ياخذ 10 ثواني، وبعدها تدخل الجولة على طول.', 'احفظ والعب'],
  back: ['رجع لك حسابك', 'الرمز المؤقت خلص. حط رمز سري جديد تحفظه عندك.', 'احفظ الرمز'],
  login: ['هلا فيك من جديد', 'اكتب اسمك ورمزك السري، وترجع لك نقاطك وقاعدتك.', 'ادخل'],
  code: ['ادخل برمز الاسترجاع', 'الرمز الطويل اللي حفظته من «حسابي». بعد ما تدخل حط رمز سري جديد.', 'ادخل'],
};

export function initJoin(home) {
  const { account, act } = home, box = $('ask-name'), form = $('ask-form'), name = $('ask-user'), pin = $('ask-pin'), code = $('ask-code'), err = form.querySelector('.error'), go = form.querySelector('.btn');
  const fresh = (m) => m === 'won' || m === 'new' || m === 'limit'; let mode = 'new', then = null, back = null, must = false;
  const show = (m) => {
    const words = MODES[m]; must = m === 'must'; if (must || m === 'back') m = 'set';
    mode = m; const isNew = fresh(m); [$('ask-title').textContent, $('ask-text').textContent, go.textContent] = words; err.textContent = '';
    for (const e of form.querySelectorAll('[data-in]')) e.hidden = !e.dataset.in.split(' ').includes(isNew ? 'new' : m);
    $('ask-have').style.visibility = m === 'set' ? 'hidden' : ''; $('ask-have').textContent = isNew ? 'عندي حساب' : 'حساب جديد'; $('ask-gift').hidden = !isNew; $('ask-done').hidden = true; $('ask-main').hidden = false;
  };
  const focus = () => (mode === 'code' ? code : mode === 'set' || name.value ? pin : name).focus({ preventScroll: true });
  const close = () => { box.classList.add('hidden'); pin.value = code.value = ''; const f = then; then = null; back?.focus?.(); return f; };
  const open = (m = 'new', next = null) => { back = document.activeElement; then = next; name.value = store.get('7rb.name') || ''; show(m); box.classList.remove('hidden'); if (m !== 'won' && m !== 'set') focus(); };

  typed(pin, err); name.oninput = code.oninput = () => { err.textContent = ''; };
  $('ask-have').onclick = () => { act.audio.click(); show(fresh(mode) ? 'login' : 'new'); focus(); };
  $('ask-forgot').onclick = () => { act.audio.click(); show('code'); focus(); };
  $('ask-later').onclick = () => { if (mode !== 'set') store.set('7rb.asked', new Date().toDateString()); close(); act.audio.click(); };
  $('ask-ok').onclick = () => { act.audio.click(); close()?.(); };
  box.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') $('ask-later').click(); });

  form.onsubmit = async (e) => {
    e.preventDefault(); if (go.disabled) return;
    if (mode !== 'code' && pin.value.length < 4) { err.textContent = errorText('pin_form'); pin.focus(); return; }
    go.disabled = true; err.textContent = ''; const isNew = fresh(mode), limit = mode === 'limit', color = store.get('7rb.flag') || 'blue';
    const r = isNew ? await account.register(name.value, color, pin.value) : mode === 'set' ? await account.setPin(pin.value) : mode === 'login' ? await account.login(name.value, pin.value) : await account.loginCode(code.value);
    go.disabled = false; if (r.error === 'down' && (limit || must)) { close()?.(); return; } // السيرفر طايح؟ ما نوقفه عن البوت
    if (r.error) { err.textContent = errorText(r.error); return; }
    act.chime(); store.set('7rb.asked', '');
    if (mode === 'set') { close()?.(); home.render(); return; }
    if (mode === 'code') { home.keepLook(await account.look(), r.color || account.me?.color || color); home.render(); show('set'); focus(); return; }
    if (mode === 'login' && account.me?.pin === false) { home.keepLook(await account.look(), r.color || account.me.color || color); home.render(); pin.value = ''; show('back'); focus(); return; } // دخل برمز مؤقت
    if (isNew) { home.lookChanged(); $('ask-main').hidden = true; $('ask-done').hidden = false; $('ask-hi').textContent = account.me?.name || name.value.trim(); $('ask-won').textContent = `${r.gift || 0}`; $('ask-won').parentElement.hidden = !r.gift; $('ask-ok').focus({ preventScroll: true }); pin.value = ''; } else { const f = close(); home.keepLook(await account.look(), r.color || account.me?.color || color); f?.(); }
    home.render();
  };
  for (const b of document.querySelectorAll('[data-join]')) b.onclick = () => { act.audio.click(); open(b.dataset.join); };

  // تغيير الرقم من «حسابي»
  const input = $('pin-input'), bad = $('pin-error'), ok = $('pin-ok'), save = $('pin-form').querySelector('.btn');
  typed(input, bad);
  $('pin-form').onsubmit = async (e) => {
    e.preventDefault(); if (save.disabled) return; save.disabled = true; bad.textContent = ok.textContent = '';
    const r = input.value.length >= 4 ? await account.setPin(input.value) : { error: 'pin_form' }; save.disabled = false;
    if (r.error) { bad.textContent = errorText(r.error); return; } input.value = ''; ok.textContent = 'انحفظ رمزك السري'; setTimeout(() => { ok.textContent = ''; }, 3000); home.render();
  };
  return { open, get shown() { return !box.classList.contains('hidden'); }, close };
}
export function showPin(me) { const has = me.pin === true; $('pin-note').textContent = has ? 'تدخل حسابك من أي جهاز باسمك وهالرمز. لا تعطيه أحد.' : 'ما حطيت رمز سري للحين. حطه عشان تدخل حسابك من أي جهاز وما يضيع عليك.'; $('pin-form').querySelector('.btn').textContent = has ? 'غيّر الرمز' : 'احفظ الرمز'; }
