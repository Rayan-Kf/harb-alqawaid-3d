// صفحة الأدمن: مفاتيح تشغّل وتقفل أشياء في اللعبة عند كل اللاعبين.
// السيرفر هو اللي يقرر مين الأدمن (عمود admin في جدول اللاعبين) ويتأكد في كل ضغطة، فإظهار الصفحة لحاله ما يعطي أحد صلاحية.
import { errorText } from './account.js';

const $ = (id) => document.getElementById(id);
const SWITCHES = [
  ['walls', 'الأسوار الجديدة', 'البوابات والأبراج والسور الملكي. إذا قفلتها ترجع الأسوار لشكلها الأول، والملكي يختفي من المتجر.'],
  ['tents', 'تطوير الخيام والقصر', 'السرادق والمقر المصفّح والقلعة والقصر. إذا قفلتها ترجع الخيام العادية عند الكل، ويختفي قسم المقر من المتجر.'],
];

export class Admin {
  constructor(account, audio, test, lab) {
    this.account = account; this.audio = audio; this.boxes = {};
    $('lab-open').onclick = () => { if (this.allowed) lab(); };
    for (const b of document.querySelectorAll('[data-end]')) b.onclick = () => { if (this.allowed) test(b.dataset.end === 'win'); };
    $('admin-list').replaceChildren(...SWITCHES.map(([key, name, about]) => {
      const row = document.createElement('div'), label = document.createElement('label'), box = document.createElement('input'), knob = document.createElement('span'), title = document.createElement('b'), state = document.createElement('small'), note = document.createElement('p');
      row.className = 'admin-row'; label.className = 'toggle'; box.type = 'checkbox'; box.id = `admin-${key}`; title.textContent = name; state.className = 'admin-state'; note.className = 'note'; note.textContent = about;
      label.append(box, knob, title, state); row.append(label, note); this.boxes[key] = { box, state };
      box.onchange = () => this.flip(key, box.checked); return row;
    }));
  }

  get allowed() { return this.account.state === 'ready' && this.account.me.admin === true; }

  async flip(key, on) {
    if (this.busy) return; this.busy = key; this.want = on; $('admin-error').textContent = ''; this.render();
    const r = await this.account.setSwitch(key, on); this.busy = null;
    if (r.error) { $('admin-error').textContent = errorText(r.error); this.audio.deny(); } else this.audio.click();
    this.render();
  }

  render() {
    const ok = this.allowed; for (const e of document.querySelectorAll('.admin-only')) e.hidden = !ok; if (!ok) return;
    for (const [key, { box, state }] of Object.entries(this.boxes)) {
      const mine = this.busy === key, on = mine ? this.want : this.account.switches?.[key] !== false;
      box.checked = on; box.disabled = !!this.busy; state.textContent = mine ? 'لحظة…' : on ? 'شغّالة عند الكل' : 'مقفلة عند الكل'; state.classList.toggle('on', on && !mine);
    }
  }
}

// شف النهاية على طول: من صفحة الأدمن تبدأ جولة ضد البوت وتنهيها، ومن داخل الجولة تنهيها مكانها.
// ما تشتغل في جولة ضد لاعب حقيقي، وما تنحسب فيها نقاط ولا عملات ولا مهام.
export const canTest = (game) => game.mode === 'bot' && !game.random && !game.training && !game.ended;
export function testEnd(game, won) {
  const end = () => {
    const S = game.state, side = won ? 'enemy' : 'player'; if (S.phase !== 'battle' || !canTest(game)) return false;
    const tent = S.sides[side].general; game.setMenu(false); S.tested = true; S.sides[side].tents[tent].destroyed = true; S.finish(won ? 'player' : 'enemy', 'general', { tent }); return true;
  };
  if (end()) return;
  clearInterval(testEnd.timer); game.openSetup('bot'); game.setupScreen.ready(); let left = 300;
  testEnd.timer = setInterval(() => { if (end() || --left < 0 || !document.getElementById('home').classList.contains('hidden')) clearInterval(testEnd.timer); }, 100);
}
