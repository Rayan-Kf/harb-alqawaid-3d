// شكل القاعدة: أرضية وسور ومقر وعتاد ودهان وإضاءة ومرافق. كلها شكل بس، وما تغيّر أي قانون في اللعب.
// نفس الأرقام والأسعار في supabase/accounts.sql، والسيرفر هو اللي يبيع. والمجسمات في mil.js وarms.js.
import * as THREE from 'three';
import { Builder, GEN } from './models.js';
import { makeHouse, ruinHouse } from './tents.js';
import { FLOORS, WALLS, MARKS, LIGHTS, GLOWS } from './mil.js';
import './camp.js'; // يضيف باقي الأشكال على نفس القوائم
import { setLook } from './clear.js';
import { materials, paint, dataTex, normalTex, tileNoise, clothMat } from './textures.js';

// القسم الثالث: التبويب اللي يجمع أكثر من نوع
export const KINDS = [['wall', 'السور'], ['tent', 'المقر'], ['ad', 'الدفاع الجوي', 'الأسلحة'], ['rd', 'الرادار', 'الأسلحة'], ['dp', 'المسيّرات', 'الأسلحة'], ['ml', 'الصواريخ', 'الأسلحة'], ['jet', 'الطيارات'], ['air', 'المطار'], ['mark', 'المرافق'], ['floor', 'الأرضية'], ['paint', 'الدهان'], ['light', 'الإضاءة']];
export const ITEMS = [
  { id: 'wall0', kind: 'wall', name: 'أكياس رمل', price: 0 },
  { id: 'wall1', kind: 'wall', name: 'سواتر ميدانية', price: 2500 },
  { id: 'wall4', kind: 'wall', name: 'سلك شبكي مزدوج', price: 3500 },
  { id: 'wall5', kind: 'wall', name: 'ساتر ترابي', price: 4500 },
  { id: 'wall2', kind: 'wall', name: 'جدار خرساني', price: 6000 },
  { id: 'wall6', kind: 'wall', name: 'سور حاويات', price: 8000 },
  { id: 'wall7', kind: 'wall', name: 'سور فولاذي', price: 10000 },
  { id: 'wall3', kind: 'wall', name: 'جدار محصّن', price: 12000 },
  { id: 'wall8', kind: 'wall', name: 'جدار بنقاط حراسة', price: 18000 },
  { id: 'tent0', kind: 'tent', name: 'خيمة عسكرية', price: 0 },
  { id: 'tent4', kind: 'tent', name: 'صيوان صغير', price: 2000 },
  { id: 'tent1', kind: 'tent', name: 'مقر مموّه', price: 3000 },
  { id: 'tent8', kind: 'tent', name: 'خيمة هوائية', price: 5000 },
  { id: 'tent7', kind: 'tent', name: 'بيت شعر', price: 6000 },
  { id: 'tent2', kind: 'tent', name: 'ملجأ قيادة', price: 8000 },
  { id: 'tent9', kind: 'tent', name: 'قبة عمليات', price: 10000 },
  { id: 'tent5', kind: 'tent', name: 'صيوان القائد', price: 12000 },
  { id: 'tent3', kind: 'tent', name: 'ملجأ بطابقين', price: 15000 },
  { id: 'tent6', kind: 'tent', name: 'الصيوان الكبير', price: 25000 },
  { id: 'ad0', kind: 'ad', name: 'الجيل الأول', price: 0 },
  { id: 'ad1', kind: 'ad', name: 'الجيل الجديد', price: 2500 },
  { id: 'ad2', kind: 'ad', name: 'شاحنة ثقيلة', price: 5000 },
  { id: 'ad3', kind: 'ad', name: 'مجنزرة مصفّحة', price: 8000 },
  { id: 'rd0', kind: 'rd', name: 'الجيل الأول', price: 0 },
  { id: 'rd1', kind: 'rd', name: 'الجيل الجديد', price: 2500 },
  { id: 'rd2', kind: 'rd', name: 'شاحنة ثقيلة', price: 5000 },
  { id: 'rd3', kind: 'rd', name: 'مجنزرة مصفّحة', price: 8000 },
  { id: 'dp0', kind: 'dp', name: 'الجيل الأول', price: 0 },
  { id: 'dp1', kind: 'dp', name: 'الجيل الجديد', price: 2500 },
  { id: 'dp2', kind: 'dp', name: 'شاحنة ثقيلة', price: 5000 },
  { id: 'dp3', kind: 'dp', name: 'مجنزرة مصفّحة', price: 8000 },
  { id: 'ml0', kind: 'ml', name: 'الجيل الأول', price: 0 },
  { id: 'ml1', kind: 'ml', name: 'الجيل الجديد', price: 2500 },
  { id: 'ml2', kind: 'ml', name: 'شاحنة ثقيلة', price: 5000 },
  { id: 'ml3', kind: 'ml', name: 'مجنزرة مصفّحة', price: 8000 },
  { id: 'jet0', kind: 'jet', name: 'الطيارة الأساسية', price: 0 },
  { id: 'jet1', kind: 'jet', name: 'إف-15', price: 10000 },
  { id: 'jet3', kind: 'jet', name: 'تايفون', price: 13000 },
  { id: 'jet2', kind: 'jet', name: 'إف-35', price: 17000 },
  { id: 'jet4', kind: 'jet', name: 'إف-22', price: 21000 },
  { id: 'jet5', kind: 'jet', name: 'قاذفة شبحية', price: 28000 },
  { id: 'air0', kind: 'air', name: 'المطار الأساسي', price: 0 },
  { id: 'air1', kind: 'air', name: 'قاعدة جوية', price: 10000 },
  { id: 'air2', kind: 'air', name: 'مطار حربي كبير', price: 25000 },
  { id: 'mark0', kind: 'mark', name: 'بدون', price: 0 },
  { id: 'mark1', kind: 'mark', name: 'مدرعات وشاحنات', price: 2500 },
  { id: 'mark2', kind: 'mark', name: 'دبابات ووقود', price: 6000 },
  { id: 'mark3', kind: 'mark', name: 'هليكوبتر وهناجر', price: 15000 },
  { id: 'floor0', kind: 'floor', name: 'خرسانة', price: 0 },
  { id: 'floor4', kind: 'floor', name: 'حصى', price: 1500 },
  { id: 'floor1', kind: 'floor', name: 'أرض ترابية', price: 2500 },
  { id: 'floor5', kind: 'floor', name: 'ألواح حديد', price: 4000 },
  { id: 'floor2', kind: 'floor', name: 'بلاطات خرسانة', price: 6000 },
  { id: 'floor6', kind: 'floor', name: 'بلاط سداسي', price: 8000 },
  { id: 'floor3', kind: 'floor', name: 'أسفلت بخطوط', price: 12000 },
  { id: 'floor7', kind: 'floor', name: 'مدرج عسكري', price: 14000 },
  { id: 'paint0', kind: 'paint', name: 'الدهان الأساسي', price: 0 },
  { id: 'paint1', kind: 'paint', name: 'غابات', price: 2000 },
  { id: 'paint2', kind: 'paint', name: 'قطبي', price: 4000 },
  { id: 'paint3', kind: 'paint', name: 'أسود ليلي', price: 7000 },
  { id: 'paint4', kind: 'paint', name: 'تمويه رقمي', price: 15000 },
  { id: 'light0', kind: 'light', name: 'عادية', price: 0 },
  { id: 'light1', kind: 'light', name: 'أبراج إنارة', price: 2500 },
  { id: 'light2', kind: 'light', name: 'كشافات السور', price: 6000 },
  { id: 'light3', kind: 'light', name: 'لمبات بلون علمك', price: 9000 },
];
const BY = new Map(ITEMS.map((i) => [i.id, i]));
export const itemOf = (id) => BY.get(id);
export const cleanLook = (l) => Object.fromEntries(KINDS.map(([k]) => [k, BY.get(l?.[k])?.kind === k ? l[k] : `${k}0`]));
// مفاتيح الأدمن: السيرفر يرسلها، وتنحفظ عشان ما يتغير الشكل أول ما تفتح اللعبة
let live = {}; try { live = JSON.parse(localStorage.getItem('7rb.switches') || '{}') || {}; } catch { /* بدون تخزين */ }
// الأدمن يشوف المقفول وهو يجرّب ضد البوت، والباقين ما يتغير عندهم شي
let open = () => false; export const unlock = (f) => { open = f; };
export const isLive = (k) => open() || live[k] !== false;
export function setLive(s) { if (!s || typeof s !== 'object') return; live = Object.fromEntries(Object.entries(s).map(([k, v]) => [k, v !== false])); try { localStorage.setItem('7rb.switches', JSON.stringify(live)); } catch { /* بدون تخزين */ } }
// القسم مفتوح في المتجر؟ واللي ينشاف في الساحة: المقفول يرجع لشكله الأول
const LOCK = { wall: 'walls', tent: 'tents' };
export const kindOpen = (k) => !LOCK[k] || isLive(LOCK[k]);
export const onSale = (i) => kindOpen(i.kind);
export const seen = (l) => { l = cleanLook(l); for (const k in LOCK) if (!kindOpen(k)) l[k] = `${k}0`; return l; };
// روبوتات العشوائي لها قواعد مرتبة بعد، وكل واحد له شكل ثابت
export const robotLook = (name) => { let h = 7; for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0; return cleanLook(Object.fromEntries(KINDS.map(([k], n) => [k, `${k}${(h >>> (n * 4)) % 3}`]))); };

const once = {}, get = (k, fn) => (once[k] ||= fn()), std = (o) => new THREE.MeshStandardMaterial(o);
const glowTex = () => get('glow', () => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(0.3, 'rgba(255,255,255,.45)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); });
// تمويه رقمي: مربعات صغيرة بأربع ألوان، وفوقها غبار
function digital(seed, light = 1) {
  const n = 512, q = 8, a = tileNoise(n / q, 4, seed, 4), d = tileNoise(n, 5, seed + 3, 5), f = tileNoise(n, 60, seed + 5, 2), h = new Float32Array(n * n), C = [[196, 176, 134], [158, 134, 92], [112, 98, 68], [70, 66, 50]];
  const map = dataTex(n, (i, p, x, y) => { const v = a[(y / q | 0) * (n / q) + (x / q | 0)], c = C[v < 0.42 ? 0 : v < 0.52 ? 1 : v < 0.6 ? 2 : 3], l = (0.84 + (f[i] - 0.5) * 0.2 + (d[i] - 0.5) * 0.25) * light; for (let k = 0; k < 3; k++) p[k] = Math.min(255, c[k] * l); h[i] = f[i] * 0.4; }, true);
  return std({ map, normalMap: normalTex(n, h, 0.8), roughness: 0.8, metalness: 0.15 });
}

// ---------- الدهان ----------
const PAINTS = {
  paint1: () => [paint([0x55683a, 0x33452a, 0x5d4a30], 501, { dirt: 0.22 }), paint([0x55683a, 0x3a4a2e], 502, { dirt: 0.1, rough: 0.55, metal: 0.3 }), clothMat(0x4d5e36, 503)],
  paint2: () => [paint([0xe9edf0, 0xb4bec7, 0x8593a0], 511, { dirt: 0.08, rough: 0.6 }), paint([0xe6ebef, 0xa8b4c0], 512, { dirt: 0.05, rough: 0.5, metal: 0.3 }), clothMat(0xdfe4e8, 513)],
  paint3: () => [paint([0x24262a, 0x17181b, 0x33363c], 521, { dirt: 0.05, rough: 0.42, metal: 0.5 }), paint([0x1f2125, 0x2b2e33], 522, { dirt: 0.03, rough: 0.35, metal: 0.55 }), clothMat(0x26282c, 523)],
  paint4: () => [digital(541), digital(542, 1.12), clothMat(0x8a7d5c, 543)],
};
const MAPS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap'], KEEP = {};
function dye(side, id) {
  const M = materials(), into = [M.paint[side], M.jet[side], M.canvas[side]];
  KEEP[side] ||= into.map((m) => Object.fromEntries(MAPS.map((k) => [k, m[k]])));
  const from = id === 'paint0' ? KEEP[side] : get(id, PAINTS[id]);
  into.forEach((m, i) => { for (const k of MAPS) if (from[i][k]) m[k] = from[i][k]; });
}

const GENS = { ad: 'AIR_DEFENSE', rd: 'RADAR', dp: 'DRONE_PAD', ml: 'MISSILE_LAUNCHER', jet: 'JET', air: 'AIR' };
// قاعدة وحدة: نغيّر شكلها بأي وقت، والقطع القديمة تنرمى
export class BaseLook {
  constructor(ground, side) { this.ground = ground; this.side = side; this.now = {}; this.parts = {}; this.drape = std({ color: 0x2f74d8, roughness: 0.85, side: THREE.DoubleSide }); this.lamp = std({ color: 0x3a2a14, emissive: 0xffe2b0, emissiveIntensity: 2.2 }); this.neon = std({ color: 0x101010, emissive: 0x2f74d8, emissiveIntensity: 1.6 }); }

  apply(look, hex) {
    look = seen(look); setLook(this.side, look);
    const c = new THREE.Color(hex), peak = Math.max(c.r, c.g, c.b); this.drape.color.copy(c); if (peak < 0.12) c.setRGB(0.75, 0.82, 1); else c.multiplyScalar(Math.min(4, 1 / peak)); this.neon.emissive.copy(c);
    for (const [kind] of KINDS) {
      const id = look[kind]; if (this.now[kind] === id) continue; this.now[kind] = id;
      if (kind === 'floor') { this.ground.floor.material = id === 'floor0' ? materials().concrete : get(id, FLOORS[id]); continue; }
      if (kind === 'tent') { const old = this.house; this.house = makeHouse(id, this); this.dress(); old?.traverse((m) => m.geometry?.dispose()); continue; }
      if (kind === 'paint') { dye(this.side, id); continue; }
      if (GENS[kind]) { GEN[this.side][GENS[kind]] = +id.slice(-1); continue; } // main.js يعيد تركيب المنصات والمطار
      if (kind === 'wall') { const plain = id === 'wall0'; this.ground.bags.visible = this.ground.towers.visible = this.ground.blocks.visible = plain; }
      if (kind === 'mark') this.ground.clutter.visible = id === 'mark0';
      this.swap(kind, id, { wall: WALLS, light: LIGHTS, mark: MARKS }[kind][id]);
    }
    return this;
  }

  // الخيام في الساحة: كل وحدة مجموعة، وأول شي فيها الخيمة العادية
  hold(tents) { this.tents = tents; this.dress(); }
  ruin() { return this.house && ruinHouse(this.house); }
  dress() { for (const g of this.tents || []) { if (g.children[1]) g.remove(g.children[1]); g.children[0].visible = !this.house; if (this.house) g.add(this.house.clone()); } }

  swap(kind, id, build) {
    const old = this.parts[kind]; if (old) { this.ground.inner.remove(old); old.traverse((m) => { if (m.isMesh) m.geometry.dispose(); }); delete this.parts[kind]; }
    if (!build) return;
    const b = new Builder(), g = this.parts[kind] = new THREE.Group(); build(b, materials(), this, g); g.add(b.build()); this.ground.inner.add(g);
    if (kind === 'light') { g.traverse((m) => { m.castShadow = false; }); for (const [x, y, z, s] of GLOWS[id]()) { const f = new THREE.Sprite(get('halo', () => new THREE.SpriteMaterial({ map: glowTex(), color: 0xffe0b0, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }))); f.position.set(x, y, z); f.scale.setScalar(s); g.add(f); } }
  }

  // في مشهد الفوز ينرفع علم الفايز وسط الساحة
  hideMark(on) { if (this.parts.mark) this.parts.mark.visible = !on; }
}
