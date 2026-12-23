import { GameState } from '../js/state.js';
import { NetworkSyncManager } from '../js/network.js';
import { StrategicBotAI } from '../js/bot.js';

function runMatch(seed, auto, dA, dB) {
  const S = new GameState({ seed, autoDefense: auto });
  const net = new NetworkSyncManager(S);
  const a = new StrategicBotAI(S, net, { side: 'player', difficulty: dA, seed: seed * 3 + 1 });
  const b = new StrategicBotAI(S, net, { side: 'enemy', difficulty: dB, seed: seed * 7 + 2 });
  a.setup(); b.setup();
  S.startBattle();
  const dt = 1 / 30;
  let launches = { player: 0, enemy: 0 }, hits = 0, ic = 0;
  const jet = { sorties: 0, bombs: 0, hurt: 0, shot: 0, kill: 0, fields: 0 };
  while (S.phase === 'battle') {
    a.update(dt); b.update(dt); S.update(dt);
    for (const e of S.drainEvents()) {
      if (e.type === 'launch') { launches[e.proj.owner]++; if (e.proj.kind === 'JET') jet.sorties++; }
      if (e.type === 'bomb') jet.bombs++;
      if (e.type === 'jet_hurt') jet.hurt++;
      if (e.type === 'air_start') jet.fields++;
      if (e.type === 'intercept_hit' && e.proj.kind === 'JET') jet.shot++;
      if (e.type === 'impact' && e.proj.kind === 'BOMB' && e.result === 'general') jet.kill++;
      if (e.type === 'impact' && e.result !== 'ruins' && e.result !== 'late') hits++;
      if (e.type === 'intercept_hit') ic++;
    }
  }
  return { winner: S.winner, reason: S.endReason, time: S.time, launches, hits, ic, jet,
    morale: [S.sides.player.morale, S.sides.enemy.morale].map(Math.round),
    styles: [a.style, b.style], spent: [S.sides.player.stats.spent, S.sides.enemy.stats.spent] };
}

for (const auto of [true, false]) {
  for (const [dA, dB] of [['field', 'field'], ['elite', 'training'], ['elite', 'field']]) {
    const N = 40; const agg = { general: 0, morale: 0, draw: 0, time: 0, launches: 0, hits: 0, ic: 0, wins: { player: 0, enemy: 0, null: 0 }, jet: {} };
    for (let i = 1; i <= N; i++) {
      const r = runMatch(i * 101, auto, dA, dB);
      agg[r.reason]++; agg.time += r.time; agg.launches += r.launches.player + r.launches.enemy; agg.hits += r.hits; agg.ic += r.ic; agg.wins[r.winner]++;
      for (const k in r.jet) agg.jet[k] = (agg.jet[k] || 0) + r.jet[k];
    }
    console.log(`auto=${auto} ${dA} vs ${dB}: general=${agg.general} morale=${agg.morale} draw=${agg.draw} avgTime=${(agg.time / N).toFixed(0)}s launches/match=${(agg.launches / N).toFixed(1)} hits=${(agg.hits / N).toFixed(1)} intercepts=${(agg.ic / N).toFixed(1)} wins P/E/draw=${agg.wins.player}/${agg.wins.enemy}/${agg.wins.null} | jet/match ${Object.entries(agg.jet).map(([k, v]) => `${k} ${(v / N).toFixed(1)}`).join(', ')}`);
  }
}
const one = runMatch(5, true, 'field', 'field');
console.log(JSON.stringify(one));
