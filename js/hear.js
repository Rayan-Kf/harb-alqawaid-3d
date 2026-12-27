// الأسلحة اللي تنسمع: سلاح العدو كل ما قرب من هدفه عندك، وأي سلاح قريب من الكاميرا.
// ترجع قائمة لمحرك الصوت: كل سلاح وقربه وسرعته واتجاهه يمين أو يسار.
export function hear(g, dt) {
  const S = g.state, HEAR = { MISSILE: 115, DRONE: 80, JET: 150, BOMB: 45 }, c = g.camera.position, old = g.heard || new Map(), out = [];
  g.heard = new Map();
  if (S.phase !== 'battle' || dt <= 0) return out;
  for (const p of S.projectiles) {
    if (p.state !== 'flying') continue;
    const cam = Math.hypot(p.pos.x - c.x, p.pos.y - c.y, p.pos.z - c.z);
    const goal = p.owner === 'enemy' ? Math.hypot(p.pos.x - p.to.x, p.pos.y - p.to.y, p.pos.z - p.to.z) : 1e9;
    const byBase = 1 - goal / HEAR[p.kind], byCam = (1 - cam / 95) * 0.9, d = byBase >= byCam ? goal : cam;
    const was = old.get(p.id), speed = was && was.base === (byBase >= byCam) ? (was.d - d) / dt : 0;
    g.heard.set(p.id, { d, base: byBase >= byCam });
    const near = Math.max(byBase, byCam);
    if (near <= 0) continue;
    g.audioDist(p.pos);
    out.push({ id: p.id, kind: p.kind, side: p.owner, near: Math.min(1, near), speed, pan: g.audio.pan });
  }
  return out;
}
