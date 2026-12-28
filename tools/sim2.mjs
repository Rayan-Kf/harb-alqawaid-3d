// محاكاة 2 ضد 2: أربع روبوتات، ونتأكد إن كل القوانين تشتغل والجولة ما تعلّق
globalThis.TEST_DUO = true;
const { DuoState, DuoBot } = await import('../js/duo.js'), { NetworkSyncManager } = await import('../js/network.js');
const run = (seed, auto, dA = 'field', dB = 'field') => {
  const S = new DuoState({ seed, autoDefense: auto }), net = new NetworkSyncManager(S), bots = [];
  for (const [side, d] of [['player', dA], ['enemy', dB]]) for (const who of [0, 1]) bots.push(new DuoBot(S, net, { side, who, difficulty: d, seed: seed * 7 + who * 13 + (side === 'enemy' ? 5 : 0) }));
  for (const b of bots) b.setup(); for (const s of ['player', 'enemy']) if (!S.sides[s].ready) throw Error('setup ' + JSON.stringify(net.log.filter((l) => !l.ok)));
  S.startBattle(); const n = {}; let both = 0;
  while (S.phase === 'battle') {
    for (const b of bots) b.update(1 / 30); S.update(1 / 30);
    for (const s of ['player', 'enemy']) { const D = S.sides[s], a = D.air; if (a.jet === 'flying' && a.b.jet === 'flying') both++; const f = S.projectiles.filter((p) => p.kind === 'JET' && p.owner === s).length; if ((a.jet === 'flying') + (a.b.jet === 'flying') !== f + S.projectiles.filter((p) => 0).length && !S.projectiles.some((p) => p.kind === 'JET' && p.state === 'crashing')) throw Error(`jets ${a.jet} ${a.b.jet} ${f}`); for (const h of D.heads) if (!(h.money >= 0 && h.money <= 999)) throw Error('money ' + h.money); if (D.heads.every((h) => h.status !== 'up') && S.phase === 'battle') throw Error('nobody up'); }
    for (const e of S.drainEvents()) n[e.type === 'launch' ? 'launch_' + e.proj.kind : e.type] = (n[e.type === 'launch' ? 'launch_' + e.proj.kind : e.type] || 0) + 1;
  }
  return { S, n, both };
};
for (const [auto, a, b] of [[true, 'field', 'field'], [false, 'field', 'field'], [true, 'elite', 'elite'], [false, 'elite', 'training']]) {
  const N = 40, why = {}, sum = {}, win = {}; let time = 0, both = 0;
  for (let i = 1; i <= N; i++) { const r = run(i * 101, auto, a, b); why[r.S.endReason] = (why[r.S.endReason] || 0) + 1; win[r.S.winner] = (win[r.S.winner] || 0) + 1; time += r.S.time; both += r.both > 0; for (const k in r.n) sum[k] = (sum[k] || 0) + r.n[k]; }
  console.log(auto ? 'آلي' : 'يدوي', a, b, JSON.stringify(why), JSON.stringify(win), Math.round(time / N) + 's', 'طيارتين معاً', both, Object.entries(sum).filter(([k]) => /launch_|head|revive|hit|impact|jet_/.test(k)).map(([k, v]) => `${k} ${(v / N).toFixed(1)}`).join(', '));
}
