// أصوات الأسلحة: كل سلاح في المتجر له صوته. js/synth.js يصنعها في خيط لحاله، وبس أصوات الأسلحة الموجودة في الجولة.
// إذا الصوت ما جهز بعد، audio.js يشغّل الصوت البسيط القديم بداله. والمتجر يطلب صوت القطعة اللي تنضغط قبل الباقي.
import { GEN } from './models.js';

const bank = new Map(); // الاسم → الصوت الجاهز، ويبقى محفوظ لين تقفل اللعبة
let queue = [], wish = [],  busy = false, dead = false, worker = null, out = null;

// واحد ورا واحد، والأهم أول: الإطلاق والتصدي، ثم الانفجارات، ثم الطائرات لأنها تطلع بعد دقيقة
function next() {
  const id = [...wish, ...queue].find((k) => !bank.has(k)); if (busy || dead || !id) return;
  try {
    if (!worker) {
      worker = new Worker(new URL('./synth.js', import.meta.url));
      worker.onerror = () => { dead = true; };
      worker.onmessage = ({ data: { id: k, x } }) => { busy = false; const b = out.createBuffer(1, x.length, 24000); b.getChannelData(0).set(x); bank.set(k, b); for (const f of waits.get(k) || []) f(b); waits.delete(k); next(); };
    }
    busy = true; worker.postMessage(id);
  } catch { dead = true; }
}

// يجهّز أصوات أسلحة الطرفين. ينادى كل ثانية وقت الجولة، وإذا كلها جاهزة ما يسوي شي
export function warm(ctx) {
  out = ctx; const two = [GEN.player, GEN.enemy];
  queue = [...two.flatMap((g) => [`ml${g.MISSILE_LAUNCHER}`, `dp${g.DRONE_PAD}`, `ad${g.AIR_DEFENSE}`]), 'hit-ml', 'hit-dp', 'air', ...two.flatMap((g) => [`dp${g.DRONE_PAD}-fly`, `jet${g.JET}`, `jet${g.JET}-pass`]), 'hit-bomb'];
  next();
}
// المتجر: جهّز أصوات القسم المفتوح، واللي ينضغط يصير أول واحد
const waits = new Map();
export function prepare(ctx, ids) { out = ctx; wish = ids; next(); }
export function want(ctx, id) { out = ctx; if (bank.has(id)) return Promise.resolve(bank.get(id)); wish = [id, ...wish.filter((k) => k !== id)]; return new Promise((ok) => { waits.set(id, [...(waits.get(id) || []), ok]); next(); }); }
export const sound = (id) => bank.get(id) || null;
export const gen = (side, what) => GEN[side]?.[what] || 0;
export const loaded = () => [...bank.keys()];
