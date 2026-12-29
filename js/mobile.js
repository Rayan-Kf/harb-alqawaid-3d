// الجوال والآيباد: لف الشاشة بالعرض، وطريقة إضافة اللعبة للشاشة الرئيسية عشان تفتح كاملة
import { store, fullscreen } from './ui.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const UA = navigator.userAgent, mq = (q) => matchMedia(q).matches;
export const device = {
  touch: mq('(pointer: coarse)'), ios: /iPhone|iPad|iPod/.test(UA) || (/Mac/.test(UA) && navigator.maxTouchPoints > 1), android: /Android/.test(UA),
  // متصفح تيك توك وأخواته: ما يلف بالعرض ولا يضيف للشاشة الرئيسية
  inApp: /musical_ly|bytedance|tiktok|trill_|instagram|FBAN|FBAV|snapchat|twitter/i.test(UA),
  name: /iPhone|Android/.test(UA) ? 'جوالك' : 'جهازك',
  app: () => !!navigator.standalone || mq('(display-mode: standalone)') || (mq('(display-mode: fullscreen)') && !fullscreen.on()),
};
const I = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICON = {
  share: I('<path d="M12 15V3M8 6.5 12 3l4 3.5M7 10H5v11h14V10h-2"/>'), plus: I('<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8v8M8 12h8"/>'),
  ok: I('<path d="m5 12.5 4.5 4.5L19 7.5"/>'), open: I('<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M10 8.5v7l5.5-3.5z" fill="currentColor"/>'),
  more: I('<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3.6"/>'), dots: I('<path d="M12 5v.01M12 12v.01M12 19v.01" stroke-width="3.6"/>'), web: I('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>'),
};
// [الأيقونة، بالعربي، اسم الزر بالإنجليزي، ملاحظة]
const STEPS = {
  ios: [['share', 'اضغط زر المشاركة', 'Share', 'ما تشوفه؟ اضغط ⋯ أول'], ['plus', 'انزل واختر «إضافة إلى الشاشة الرئيسية»', 'Add to Home Screen'], ['ok', 'اضغط «إضافة»', 'Add'], ['open', 'افتح اللعبة من أيقونتها الجديدة', 'Open']],
  android: [['dots', 'اضغط النقاط الثلاث فوق', 'More'], ['plus', 'اختر «الإضافة إلى الشاشة الرئيسية»', 'Add to Home screen'], ['ok', 'اضغط «تثبيت»', 'Install'], ['open', 'افتح اللعبة من أيقونتها الجديدة', 'Open']],
  inApp: [['more', 'اضغط زر المشاركة أو النقاط ⋯', 'Share / More'], ['web', 'اختر «فتح في المتصفح»', 'Open in browser']],
};

let ask = null; addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); ask = e; });

function sheet(kind, { title, text, later, done, hasAccount }) {
  $('guide')?.remove(); const box = el('div', 'screen'), card = el('div', 'guide-card'), list = el('ol');
  box.id = 'guide'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', title);
  for (const [icon, ar, en, note] of STEPS[kind]) list.append(el('li', '', `<i>${ICON[icon]}</i><span><b>${ar}</b>${note ? `<small>${note}</small>` : ''}</span><em dir="ltr" lang="en">${en}</em>`));
  const close = () => { box.remove(); done?.(); }, foot = el('div', 'guide-foot'), no = el('button', 'btn big', later); no.onclick = close;
  if (kind === 'inApp') { const copy = el('button', 'btn primary big', 'انسخ الرابط'); copy.onclick = async () => { try { await navigator.clipboard.writeText(location.origin + location.pathname); copy.textContent = 'انتسخ، الصقه في المتصفح'; } catch { copy.textContent = location.host + location.pathname; } }; foot.append(copy); }
  if (kind === 'android' && ask) { const go = el('button', 'btn primary big', 'ثبّتها الحين'); go.onclick = async () => { const a = ask; ask = null; a.prompt(); await a.userChoice.catch(() => {}); close(); }; foot.append(go); }
  foot.append(no); const body = el('div', 'guide-text'); body.append(el('h3', '', title), el('p', '', text));
  if (hasAccount && kind === 'ios') body.append(el('p', 'guide-warn', 'تأكد إن حسابك له رقم سري من «الإعدادات»، وادخل فيه أول ما تفتح الأيقونة الجديدة.'));
  body.append(foot); card.append(body, list); box.append(card); document.body.append(box);
}
const how = (account, done) => sheet(device.android ? 'android' : 'ios', { title: 'العب بشاشة كاملة', text: `أضف اللعبة لشاشة ${device.name}، وتفتح مثل أي تطبيق بدون شريط المتصفح.`, later: 'بعدين', done, hasAccount: !!account?.key });

// ---------- لف الجوال ----------
let skipped = false;
function turn() {
  const up = mq('(orientation: portrait)') && !/^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName || ''), want = device.touch && !device.inApp && up && !skipped, now = $('turn');
  if (!want) { if (!up) now?.remove(); return; } if (now) return;
  const box = el('div', 'screen'), stay = el('button', 'hello-skip', 'كمّل بالطول'); box.id = 'turn'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', `لف ${device.name} بالعرض`);
  box.append(el('i', 'turn-phone'), el('h2', '', `لف ${device.name} بالعرض`), el('p', '', 'اللعبة أحلى وأوضح والشاشة بالعرض'), el('small', '', 'ما لفّت الشاشة؟ افتح قفل الدوران من مركز التحكم'));
  if (!device.ios && document.documentElement.requestFullscreen) { const go = el('button', 'btn primary big', 'لفّها لي'); go.onclick = () => fullscreen.toggle(); box.append(go); }
  stay.onclick = () => { skipped = true; box.remove(); }; box.append(stay); document.body.append(box);
}

// ---------- شريط صغير في الرئيسية إذا الشاشة مو كاملة. الآيفون ما يكبّر من زر، فيشرح له الإضافة ----------
let hidden = false, account = null;
const isFull = () => !!fullscreen.on() || mq('(display-mode: fullscreen)') || mq('(display-mode: standalone)') || (!device.touch && innerHeight >= screen.height - 1 && innerWidth >= screen.width - 1);
function fullBar() {
  const want = !device.inApp && !device.app() && !isFull() && !(device.touch ? hidden : store.get('7rb.fullbar')), now = $('full-bar');
  if (!want) { now?.remove(); return; } if (now) return;
  const bar = el('div', '', `<i>${I('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>')}</i><span><b>العب بشاشة كاملة أحلى</b><small>${device.touch ? 'أضفها لشاشتك وتفتح بدون شريط المتصفح' : 'واضغط Esc عشان ترجع'}</small></span>`), go = el('button', 'btn primary', device.touch ? 'كيف؟' : 'كبّرها'), no = el('button', 'full-no', '✕');
  bar.id = 'full-bar'; no.setAttribute('aria-label', 'إخفاء'); go.onclick = () => (device.touch ? how(account) : fullscreen.toggle()); no.onclick = () => { if (device.touch) hidden = true; else store.set('7rb.fullbar', 'off'); bar.remove(); }; bar.append(go, no); $('home').append(bar);
}

export function initMobile(game) {
  account = game.account;
  for (const e of ['resize', 'fullscreenchange', 'webkitfullscreenchange']) addEventListener(e, fullBar); fullBar();
  const open = $('install-open'); if (open) { open.hidden = !device.touch || device.app(); open.onclick = () => how(game.account); }
  addEventListener('fs-guide', () => how(game.account));
  matchMedia('(orientation: portrait)').addEventListener('change', turn); turn();
}
// متصفح تيك توك: ينصحه يفتحها في المتصفح قبل أي شي. then يكمل بعدها
export function fromApp(then) {
  if (!device.touch || !device.inApp) { then(); return; }
  sheet('inApp', { title: 'افتحها في المتصفح', text: 'أنت داخل متصفح التطبيق، والشاشة فيه صغيرة وما تلف. افتح اللعبة في سفاري أو كروم أحسن لك.', later: 'كمّل هنا', done: then });
}
// بعد التدريب، أو أول ما يدخل واحد لعب من قبل: يشرح له مرة وحدة كيف يضيفها
export function offerInstall(account) {
  if (!device.touch || device.inApp || device.app() || !(account.key || ['trained', 'difficulty', 'formation'].some((k) => store.get('7rb.' + k))) || store.get('7rb.install') || $('guide') || $('hello')) return;
  how(account, () => store.set('7rb.install', 'on')); // ينحفظ إذا سكّرها هو، لأن الصفحة ممكن تتحدّث لحالها قبل ما يشوفها
}
