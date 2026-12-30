// شخصيات اللعبة بالكرتون: اللاعب بالشكل اللي صممه، والروبوتات كل واحد له وجه وقبعة. والركن يلبس الأحمر والحبل الذهبي فوق أي شكل.
import { person, board, S, INK } from './cadre.js';
import { wear } from './gear.js';

const W = { cloth: '#a3966a', dark: '#766b43', pants: '#8c8057' };
const LOOKS = {
  'البرق': { ...W, skin: '#dba475', shade: '#b97f52', hat: '#2f4f7a', face: { hair: '#2b1c12', brow: 6 } },
  'ظل الجبل': { ...W, skin: '#c08a5c', shade: '#9a6741', hat: '#24452a', face: { hair: '#1f1711', beard: true, brow: 8 } },
  'المدار': { ...W, skin: '#e0ad80', shade: '#bf8a5e', hat: 'cap', face: { hair: '#3a2a1e', mustache: true, brow: 8 } },
  'النمر': { ...W, skin: '#b9804f', shade: '#8f5d36', hat: '#7c2520', face: { hair: '#2a1c14', beard: true, mustache: true, brow: 11 } },
  'رعد': { ...W, cloth: '#8f865f', dark: '#5f5737', skin: '#c98f62', shade: '#a0683f', hat: 'cap', face: { hair: '#8b867d', beard: true, mustache: true, brow: 12 } },
  // باقي روبوتات العشوائي، بنفس أرقام شكل اللاعب
  'صقر الصحراء': '2401210', 'الذيب': '3323001', 'عاصفة 9': '1220110', 'سهيل': '0500323', 'الدرع': '2304101',
};
const R = [-78, -146], L = [78, -146], SHOULDER = [-62, -276], BROW = [-95, -386];

// who: اسم روبوت، أو سبع أرقام شكل اللاعب. rank: رقم الرتبة للكتّافات. salute: يدق التحية. box: وش يبان من الشخصية
export function officer(who, rank, { salute = false, smile = 0.15, look = 0, rukn = false, box = '-118 -486 236 330' } = {}) {
  const set = LOOKS[who], p = person({ ...(set && typeof set === 'object' ? set : wear(set || who)), look }), svg = S('svg', { viewBox: box, class: `off${rukn ? ' rukn' : ''}`, 'aria-hidden': 'true' }), pads = [board(rank), board(rank)];
  p.step(0, 0); p.face(false, smile, 0); p.arms[1].set([58, -276], L, -0.12, 88, -1);
  if (salute) p.arms[0].set(SHOULDER, BROW, -1, -20, 1, 86); else p.arms[0].set([-58, -276], R, 0.12, 92, 1);
  pads[0].set([-46, -297], 72, 0.8); pads[1].set([46, -297], -72, 0.8);
  svg.append(p.g, p.arms[1].g, ...(rukn ? [staff()] : []), pads[0].g, pads[1].g, p.arms[0].g); return svg;
}
// الراس والكتوف بس
export const bust = (who, rank, more) => officer(who, rank, { smile: 0.6, box: '-100 -488 200 214', ...more });

// لبس الركن: شارتين حمر على الياقة وحبل ذهبي على الصدر. والكتّافة الحمراء من CSS
function staff() {
  const line = { stroke: INK, 'stroke-width': 2.6, 'stroke-linejoin': 'round' };
  const tab = (s) => S('g', { transform: `translate(${s * 25} -281) rotate(${s * -24})` }, S('rect', { x: -8.5, y: -17, width: 17, height: 33, rx: 3, fill: '#c3291c', ...line }), S('path', { d: 'M0-12V6', stroke: '#ffd66b', 'stroke-width': 3 }), S('circle', { cy: 9.5, r: 3.6, fill: '#ffd66b' }));
  const cord = (d) => [[INK, 10], ['#e9b93c', 6], ['#fff0b8', 4]].map(([stroke, w], i) => S('path', { d, fill: 'none', stroke, 'stroke-width': w, 'stroke-linecap': i < 2 ? 'round' : 'butt', ...(i === 2 ? { 'stroke-dasharray': '2 6', opacity: 0.75 } : {}) }));
  return S('g', {}, ...cord('M58-284C70-236 40-214 4-222'), ...cord('M58-284C52-244 30-232 4-238'), S('circle', { cx: 3, cy: -230, r: 6, fill: '#e9b93c', ...line }), tab(-1), tab(1));
}
