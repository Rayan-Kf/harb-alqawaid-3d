// جولة جديدة مع نفس الخصم بعد اللعب العشوائي: لازم الاثنين يضغطون، وإذا واحد طلع خلاص. الروبوت يوافق دايم.
import { Duel } from './duel.js';
import { Hooks } from './hooks.js';
import { Guard } from './guard.js';
import { Cup } from './cup.js';
const $ = (id) => document.getElementById(id);

export class Rematch {
  constructor(game) { this.game = game; this.guard = new Guard(game); this.duel = new Duel(game); this.hooks = new Hooks(game); this.cup = new Cup(game); this.reset(); $('result-rematch').onclick = () => this.ask(); }

  // جولة جديدة أو طلعت من الغرفة: ننسى اللي قبل
  reset() { clearTimeout(this.timer); this.mine = this.foe = this.gone = this.on = false; }

  name() { return this.game.setupScreen.peerName(); }
  robot() { return this.game.random === 'robot'; }

  // شاشة النتيجة طلعت
  show() {
    this.duel.show(); this.hooks.show(); this.guard.say();
    this.on = !!this.game.random && !this.cup.show();
    this.gone = this.gone || (this.on && !this.robot() && !this.game.session?.peer);
    this.draw();
  }

  ask() {
    if (!this.on || this.mine || this.gone) return;
    this.mine = true; this.draw(); this.game.audio.click();
    if (this.robot()) { this.timer = setTimeout(() => this.asked(), 600 + Math.random() * 900); return; }
    this.game.sendMe(); this.game.session?.send('again');
    this.ready();
  }

  // خصمك ضغط. ممكن يضغط قبل ما تطلع لك النتيجة، فنحفظها
  asked() { this.foe = true; this.draw(); if (this.on && !this.mine) this.game.audio.buildDone(); this.ready(); }
  left() { this.gone = true; this.draw(); }

  draw() {
    const b = $('result-rematch'), note = $('result-note'), show = this.on && !this.gone;
    b.classList.toggle('hidden', !show);
    $('result-again').classList.toggle('primary', !show);
    if (!this.on) return;
    b.disabled = this.mine; b.classList.toggle('rev', this.hooks.lost && !this.mine);
    b.textContent = this.mine ? `ننتظر ${this.name()}` : this.hooks.lost ? `خذ ثارك من ${this.name()}` : 'جولة جديدة مع نفس الخصم';
    const text = this.gone ? `${this.name()} طلع` : this.mine ? 'إذا وافق خصمك تبدأون على طول' : this.foe ? `${this.name()} يبي جولة جديدة معك` : '';
    note.textContent = text; note.classList.toggle('hidden', !text);
  }

  ready() {
    if (!this.on || !this.mine || !this.foe || this.gone) return;
    const g = this.game, U = g.setupScreen, robot = this.robot();
    this.reset(); $('result').classList.add('hidden');
    g.newMatch();
    if (!robot) U.setRoom({ state: 'connected', code: g.session.code, role: g.session.role, friendReady: false, text: '' });
    g.match.again(robot ? U.rival : U.peer);
  }
}
