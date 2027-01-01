// «رجّع حساب لاعب» في صفحة الأدمن: رمز مؤقت للي ضاع رمزه. السيرفر يتأكد إنه الأدمن، والرمز يطلع مرة وحدة بس.
import { errorText } from './account.js';

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
const ago = (s) => s == null ? 'ما دخل من زمان' : s < 3600 ? 'دخل قبل أقل من ساعة' : s < 86400 ? `دخل قبل ${Math.floor(s / 3600)} ساعة` : `دخل قبل ${Math.floor(s / 86400)} يوم`;

export function rescueRow(account, audio) {
  const row = el('div', 'admin-row rescue'), form = el('form', 'line'), input = el('input', 'input'), find = el('button', 'btn', 'دوّر'), list = el('div', 'rescue-list'), err = el('p', 'error');
  input.placeholder = 'اسم اللاعب'; input.maxLength = 24; input.autocomplete = 'off'; input.id = 'rescue-name'; input.setAttribute('aria-label', 'اسم اللاعب'); find.type = 'submit'; err.setAttribute('role', 'alert'); list.setAttribute('aria-live', 'polite');
  const ask = async (args) => { if (row.busy) return null; row.busy = true; err.textContent = ''; const r = await account.call('admin_rescue', args); row.busy = false; if (r.error) { err.textContent = errorText(r.error); audio.deny(); return null; } audio.click(); return r; };

  const search = async () => {
    const r = await ask({ p_query: input.value }); if (!r) return;
    list.replaceChildren(...(r.players.length ? r.players.map((p) => {
      const line = el('div', 'rescue-who'), who = el('div'), name = el('b', '', p.name), give = el('button', 'btn', 'رمز مؤقت'); name.dataset.name = '';
      who.append(name, el('small', '', `${ago(p.seen)}، ${p.pin ? 'عنده رمز' : 'بدون رمز'}`)); give.type = 'button'; give.onclick = () => sure(p); line.append(who, give); return line;
    }) : [el('p', 'note', 'ما لقينا لاعب بهالاسم')]));
  };
  // خطوة تأكيد: أي أحد يقدر يقول إنه صاحب الحساب
  const sure = (p) => {
    audio.click(); const card = el('div', 'rescue-card'), line = el('div', 'line'), yes = el('button', 'btn primary', 'إيه، سوّ الرمز'), no = el('button', 'btn', 'رجوع');
    yes.type = no.type = 'button'; no.onclick = search; yes.onclick = async () => { const r = await ask({ p_id: p.id }); if (r) done(r); }; line.append(yes, no);
    card.append(el('b', '', `رمز مؤقت لحساب ${p.name}؟`), el('p', 'note', 'تأكد إن اللي طلبه هو صاحب الحساب فعلاً. أول ما يدخل فيه ينلغي رمزه القديم.'), line); list.replaceChildren(card); yes.focus();
  };
  const done = (r) => {
    const card = el('div', 'rescue-card'), code = el('output', 'rescue-code', r.code), copy = el('button', 'btn primary', 'انسخ الرسالة كاملة'), line = el('div', 'line'), end = el('button', 'btn', 'خلصت'); code.dir = 'ltr'; code.dataset.name = '';
    const text = `هلا ${r.name}، هذا رمز مؤقت يرجّع لك حسابك في حرب القواعد:\n${r.code}\n\n1. افتح ${location.origin}${location.pathname}\n2. اضغط «سوّ حسابك» فوق، ثم «عندي حساب»\n3. اكتب اسمك «${r.name}» والرمز، وبعدها حط رمز جديد من عندك.\n\nيشتغل مرة وحدة ولمدة يوم.`;
    copy.type = end.type = 'button'; copy.onclick = async () => { try { await navigator.clipboard.writeText(text); copy.textContent = 'انتسخت'; audio.click(); } catch { err.textContent = 'ما قدرنا ننسخ. انسخ الرمز بيدك'; } };
    end.onclick = () => { audio.click(); input.value = ''; list.replaceChildren(); }; line.append(copy, end);
    card.append(el('b', '', `الرمز المؤقت لحساب ${r.name}`), code, el('p', 'note', 'يشتغل مرة وحدة ولمدة يوم. ما يطلع لك مرة ثانية، فأرسله له الحين.'), line); list.replaceChildren(card);
  };
  form.onsubmit = (e) => { e.preventDefault(); search(); }; form.append(input, find);
  row.append(el('b', '', 'رجّع حساب لاعب'), el('p', 'note', 'للي نسي رمزه وما يقدر يدخل. تعطيه رمز مؤقت ويحط بداله رمز جديد. نقاطه وعملاته وقاعدته تبقى مثل ما هي.'), form, list, err); return row;
}
