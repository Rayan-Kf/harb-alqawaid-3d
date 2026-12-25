// يجرّب روبوتات العشوائي ضد البوت العادي: node tools/personas.mjs [عدد الجولات] [المستوى] [مستوى البوت]
import { GameState } from '../js/state.js';
import { NetworkSyncManager } from '../js/network.js';
import { StrategicBotAI } from '../js/bot.js';
import { PersonaBot, PERSONAS } from '../js/personas.js';
const N = Number(process.argv[2] || 100), D = process.argv[3] || 'field', F = process.argv[4] || D;
for (const auto of [true, false]) for (const name of Object.keys(PERSONAS)) {
  const a = { win: 0, time: 0, M: 0, D: 0, J: 0, rad: 0, ad: 0, tent: 0, guns: 0, air: 0, first: 0, up: 0, fort: 0, burst: 0 };
  for (let i = 1; i <= N; i++) {
    const S = new GameState({ seed: i * 101, autoDefense: auto }), net = new NetworkSyncManager(S), me = i % 2 ? 'enemy' : 'player', op = i % 2 ? 'player' : 'enemy';
    const b = new PersonaBot(S, net, { side: me, difficulty: D, seed: i * 7 + 2, persona: name }), f = new StrategicBotAI(S, net, { side: op, difficulty: F, seed: i * 3 + 1 });
    f.setup(); b.setup(); S.startBattle(); let first = 0;
    while (S.phase === 'battle') { b.update(1 / 30); f.update(1 / 30); S.update(1 / 30);
      for (const e of S.drainEvents()) if (e.type === 'launch' && e.proj.owner === me) { const p = e.proj; first ||= S.time; a[p.kind[0]]++; const t = p.target, ty = t.kind === 'slot' ? S.sides[op].slots[t.index].type : t.kind; a[{ RADAR: 'rad', AIR_DEFENSE: 'ad', tent: 'tent', air: 'air' }[ty] || 'guns']++; } else if (e.side === me && e.type === 'upgrade') a.up++; else if (e.side === me && e.type === 'fortify') a.fort++; }
    a.win += S.winner === me; a.time += S.time; a.first += first;
  }
  const m = a.time / 60, all = a.M + a.D + a.J, pc = (x) => `${Math.round(100 * x / all)}%`.padStart(4);
  console.log(`${auto ? 'آلي ' : 'يدوي'} فوز ${String(Math.round(100 * a.win / N)).padStart(3)}% مدة ${Math.round(a.time / N)} أول ${Math.round(a.first / N)} /دقيقة M ${(a.M / m).toFixed(1)} D ${(a.D / m).toFixed(1)} J ${(a.J / m).toFixed(2)} | رادار ${pc(a.rad)} دفاع ${pc(a.ad)} إطلاق ${pc(a.guns)} مطار ${pc(a.air)} خيام ${pc(a.tent)} | تطوير ${(a.up / N).toFixed(1)} تحصين ${(a.fort / N).toFixed(1)}  ${name}`);
}
