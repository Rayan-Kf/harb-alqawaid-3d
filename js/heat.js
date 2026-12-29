// سخونة بطارية الدفاع: كل صاروخ اعتراض يسخنها، وإذا سخنت تعبّي أبطأ. وإذا ارتاحت تبرد.
// الحساب في state.js، وهنا الحدود والعرض. ما تشتغل إلا إذا الأدمن شغّل مفتاح heat.
import { slotPos } from './layout.js';

const H = { WARM: 5, HOT: 10, MAX: 13, SLOW: [1, 1.6, 2.5], REST: 4, COOL: 0.7 }; // REST: كم ثانية بدون صد قبل ما تبدأ تبرد. COOL: كم درجة تنزل في الثانية

export const heatStage = (sl) => (sl.type !== 'AIR_DEFENSE' || sl.status !== 'active' || !sl.heat ? 0 : sl.heat >= H.HOT ? 2 : sl.heat >= H.WARM ? 1 : 0);
export const slowBy = (sl) => H.SLOW[heatStage(sl)];
export function heatUp(sl) { sl.heat = Math.min(H.MAX, (sl.heat || 0) + 1); sl.rest = 0; }
export function coolDown(sl, dt) { if (!sl.heat) return; sl.rest = (sl.rest || 0) + dt; if (sl.rest > H.REST) sl.heat = Math.max(0, sl.heat - H.COOL * dt); }

// ---------- العرض ----------
const el = (tag, cls, text) => { const e = document.createElement(tag); e.className = cls; if (text) e.textContent = text; return e; };
export const heatChip = (sl) => { return heatStage(sl) === 2 ? el('em', 'heat', 'حامية') : ''; };

// نقاط البطارية تتلون حبة حبة مع السخونة: أصفر، وبعد النص برتقالي، والحامية كلها أحمر. المليانة جاهزة، والمفرّغة تنتظر التعبئة
export function pipTone(sl, cap) { const k = Math.min(1, (sl.status === 'active' && sl.heat || 0) / H.HOT); return { n: Math.ceil(k * cap - 0.01), tone: k >= 1 ? 't3' : k >= 0.5 ? 't2' : 't1' }; }

// كل عُشر ثانية: بخار يطلع من بطاريتك الحامية، وتنبيه لك. حرارة بطارية العدو سر، ما تطلع لك
export function showHeat(game) {
  const S = game.state; if (S.phase !== 'battle') return;
  for (const sl of S.sides.player.slots) {
    const k = heatStage(sl);
    if (k === 2) { const p = slotPos('player', sl.index), r = () => (Math.random() - 0.5) * 3; game.effects.smoke.emit({ x: p.x + r(), y: 4, z: p.z + r(), vx: 0.8, vy: 3 + Math.random() * 2, vz: 0.2, life: 2.2, size: 0.8, sizeEnd: 4.5, color: [0.62, 0.62, 0.62], colorEnd: [0.8, 0.8, 0.8], alpha: 0.42 }); }
    if (k === 2 && sl.told !== 2) game.hud.report(`🔥 بطارية خانة ${sl.index + 1} حامية من كثر الصد، وتعبّي أبطأ. خلها ترتاح شوي`, 'warn');
    if (k !== 1 || sl.told !== 2) sl.told = k; // ما نعيد التنبيه إلا إذا بردت
  }
}
