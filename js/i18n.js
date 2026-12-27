// الترجمة: الكود كله عربي، وهذا الملف يبدّل الكلام اللي يطلع على الشاشة قبل ما ينرسم.
// القاموس في lang/en.js: جملة كاملة، أو قالب فيه {} مكان الأرقام والأسماء. الكلام اللي ما له ترجمة يبقى عربي، وأسماء اللاعبين ما تنلمس.
const AR = /[\u0600-\u06ff]/, ATTRS = ['aria-label', 'title', 'placeholder'], NAMES = '.who b, #me-name, [data-name]';
export const lang = document.documentElement.lang === 'en' ? 'en' : 'ar';
let words = null, rules = [];
const memo = new Map(), missing = new Set();
const norm = (s) => s.replace(/\s+/g, ' ').trim();

// tr('باقي لك 5') يرجع الجملة بلغة اللاعب. تنفع للرسم على اللوحات بعد
export function tr(text) {
  if (!words || typeof text !== 'string' || !AR.test(text)) return text;
  const key = norm(text), old = memo.get(key); if (old !== undefined) return old;
  let out = words[key];
  if (out === undefined) for (const [re, to, order] of rules) {
    const m = re.exec(key); if (!m) continue;
    out = to.replace(/\{(\d)\}/g, (_, i) => tr(m[order[i]] ?? '')); break;
  }
  if (out === undefined) { missing.add(key); out = text; }
  if (memo.size > 3000) memo.clear(); memo.set(key, out); return out;
}
export function setLang(l) { try { localStorage.setItem('7rb.lang', l); } catch { /* بدون تخزين */ } location.reload(); }
export const untranslated = () => [...missing];

function node(n) {
  if (n.nodeType === 3) {
    const v = n.nodeValue; if (!AR.test(v) || n.parentElement?.closest('script, style')) return;
    const key = norm(v), out = n.parentElement?.closest(NAMES) ? words[key] ?? v : tr(v);
    if (out !== v) n.nodeValue = v.match(/^\s*/)[0] + out + v.match(/\s*$/)[0];
  } else if (n.nodeType === 1) {
    for (const a of ATTRS) { const v = n.getAttribute(a); if (v && AR.test(v)) { const out = tr(v); if (out !== v) n.setAttribute(a, out); } }
    for (const c of n.childNodes) node(c);
  }
}

export async function startLang() {
  if (lang !== 'en') return;
  const { EN } = await import('../lang/en.js'); words = {}; const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  for (const [ar, en] of Object.entries(EN)) {
    const k = norm(ar); if (!k.includes('{')) { words[k] = en; continue; }
    // {} أو {0} {1}: رقم الخانة، فيقدر الإنجليزي يغيّر ترتيبها
    const order = {}; let g = 0, auto = 0;
    const re = k.split(/(\{\d?\})/).map((p) => { const m = /^\{(\d?)\}$/.exec(p); if (!m) return esc(p); order[m[1] || auto++] = ++g; return '(.*?)'; }).join('');
    let j = 0; rules.push([new RegExp(`^${re}$`), en.replace(/\{\}/g, () => `{${j++}}`), order, k.replace(/\{\d?\}/g, '').length]);
  }
  rules.sort((a, b) => b[3] - a[3]); // الأطول كلاماً أول
  document.title = tr(document.title); const app = document.querySelector('meta[name="apple-mobile-web-app-title"]'); if (app) app.content = tr(app.content); node(document.body);
  new MutationObserver((list) => { for (const m of list) if (m.type === 'childList') m.addedNodes.forEach(node); else if (m.type === 'attributes') { const v = m.target.getAttribute(m.attributeName); if (v && AR.test(v)) { const o = tr(v); if (o !== v) m.target.setAttribute(m.attributeName, o); } } else node(m.target); })
    .observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  document.documentElement.classList.remove('wait');
}

// أزرار اللغة: في الإعدادات وفي شاشة الترحيب
document.addEventListener('click', (e) => { const l = e.target.closest?.('[data-lang]')?.dataset.lang; if (l && l !== lang) setLang(l); });
for (const b of document.querySelectorAll('.lang-pick [data-lang]')) b.classList.toggle('on', b.dataset.lang === lang);
