// نافذة الحساب: حساب جديد باسم ورقم سري، أو دخول من جهاز ثاني، أو برمز الاسترجاع إذا نسي رقمه.
// اللاعب الجديد يلعب أول، وتطلع له بعد أول جولة، ويقدر يقول «بعدين».
import { store } from './ui.js';
import { errorText } from './account.js';

const $ = (id) => document.getElementById(id);
// الجوال العربي يكتب أرقام عربية، والسيرفر يبي إنجليزية
export const digits = (s) => s.replace(/[٠-٩۰-۹]/g, (d) => d.charCodeAt(0) & 15).replace(/\D/g, '').slice(0, 4);
const MODES = {
  won: ['جولة حلوة! احفظ تقدمك', 'اسم ورقم سري، وتبدأ تجمع نقاط ورتب. بدون إيميل ولا رقم جوال.', 'احفظ وكمّل'],
  new: ['سوّ حسابك', 'اسم ورقم سري، وتبدأ تجمع نقاط ورتب. بدون إيميل ولا رقم جوال.', 'سوّ حساب'],
  login: ['هلا فيك من جديد', 'اكتب اسمك ورقمك السري، وترجع لك نقاطك وقاعدتك.', 'ادخل'],
  code: ['ادخل برمز الاسترجاع', 'الرمز الطويل اللي حفظته من «حسابي». بعد ما تدخل حط رقم سري جديد.', 'ادخل'],
};

export function initJoin(home) {
  const { account, act } = home, box = $('ask-name'), form = $('ask-form'), name = $('ask-user'), pin = $('ask-pin'), code = $('ask-code'), err = form.querySelector('.error'), go = form.querySelector('.btn');
  let mode = 'new', then = null, back = null;
  const show = (m) => {
    mode = m; const isNew = m === 'won' || m === 'new'; [$('ask-title').textContent, $('ask-text').textContent, go.textContent] = MODES[m]; err.textContent = '';
    for (const e of form.querySelectorAll('[data-in]')) e.hidden = !e.dataset.in.split(' ').includes(isNew ? 'new' : m);
    $('ask-have').textContent = isNew ? 'عندي حساب' : 'حساب جديد'; $('ask-gift').hidden = !isNew; $('ask-done').hidden = true; $('ask-main').hidden = false;
  };
  const focus = () => (mode === 'code' ? code : name.value ? pin : name).focus({ preventScroll: true });
  const close = () => { box.classList.add('hidden'); pin.value = code.value = ''; const f = then; then = null; back?.focus?.(); return f; };
  const open = (m = 'new', next = null) => { back = document.activeElement; then = next; name.value = store.get('7rb.name') || ''; show(m); box.classList.remove('hidden'); if (m !== 'won') focus(); };

  pin.oninput = () => { pin.value = digits(pin.value); err.textContent = ''; }; name.oninput = code.oninput = () => { err.textContent = ''; };
  $('ask-have').onclick = () => { act.audio.click(); show(mode === 'won' || mode === 'new' ? 'login' : 'new'); focus(); };
  $('ask-forgot').onclick = () => { act.audio.click(); show('code'); focus(); };
  $('ask-later').onclick = () => { store.set('7rb.asked', new Date().toDateString()); close(); act.audio.click(); };
  $('ask-ok').onclick = () => { act.audio.click(); close()?.(); };
  box.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') $('ask-later').click(); });

  form.onsubmit = async (e) => {
    e.preventDefault(); if (go.disabled) return;
    if (mode !== 'code' && pin.value.length !== 4) { err.textContent = errorText('pin_form'); pin.focus(); return; }
    go.disabled = true; err.textContent = ''; const isNew = mode === 'won' || mode === 'new', color = store.get('7rb.flag') || 'blue';
    const r = isNew ? await account.register(name.value, color, pin.value) : mode === 'login' ? await account.login(name.value, pin.value) : await account.loginCode(code.value);
    go.disabled = false; if (r.error) { err.textContent = errorText(r.error); return; }
    act.chime(); store.set('7rb.asked', '');
    if (isNew) { home.lookChanged(); $('ask-main').hidden = true; $('ask-done').hidden = false; $('ask-hi').textContent = account.me?.name || name.value.trim(); $('ask-won').textContent = `${r.gift || 0}`; $('ask-won').parentElement.hidden = !r.gift; $('ask-ok').focus({ preventScroll: true }); pin.value = ''; } else { const f = close(); home.keepLook(await account.look(), r.color || account.me?.color || color); f?.(); }
    home.render();
  };
  for (const b of document.querySelectorAll('[data-join]')) b.onclick = () => { act.audio.click(); open(b.dataset.join); };

  // تغيير الرقم من «حسابي»
  const input = $('pin-input'), bad = $('pin-error'), ok = $('pin-ok'), save = $('pin-form').querySelector('.btn');
  input.oninput = () => { input.value = digits(input.value); bad.textContent = ''; };
  $('pin-form').onsubmit = async (e) => {
    e.preventDefault(); if (save.disabled) return; save.disabled = true; bad.textContent = ok.textContent = '';
    const r = input.value.length === 4 ? await account.setPin(input.value) : { error: 'pin_form' }; save.disabled = false;
    if (r.error) { bad.textContent = errorText(r.error); return; } input.value = ''; ok.textContent = 'انحفظ رقمك السري'; setTimeout(() => { ok.textContent = ''; }, 3000); home.render();
  };
  return { open, get shown() { return !box.classList.contains('hidden'); }, close };
}
export function showPin(me) { const has = me.pin === true; $('pin-note').textContent = has ? 'تدخل حسابك من أي جهاز باسمك وهالرقم. لا تعطيه أحد.' : 'ما حطيت رقم سري للحين. حطه عشان تدخل حسابك من أي جهاز وما يضيع عليك.'; $('pin-form').querySelector('.btn').textContent = has ? 'غيّر الرقم' : 'احفظ الرقم'; }
