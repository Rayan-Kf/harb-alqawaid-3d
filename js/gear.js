// قبعات ولحى ونظارات، وشكل اللاعب اللي يصممه. الشكل ينحفظ كسبع أرقام: بشرة، قبعة، لونها، لحية، لون الشعر، نظارة، زي.
import { S, P, INK } from './cadre.js';

const SKIN = [['#f0c9a4', '#cf9f77'], ['#e0ad80', '#bf8a5e'], ['#dba475', '#bd8256'], ['#b9804f', '#8f5d36'], ['#7d5233', '#5b3820']];
const HAIR = ['#1b1512', '#2b1c12', '#5a3a20', '#8b867d', '#d9d5cc'];
const UNIFORM = [['#b9a572', '#8a7a4c', '#a08d5c'], ['#6f7a48', '#4b5430', '#5c663a'], ['#44566f', '#2c3a4e', '#38485e'], ['#3c3f42', '#25282a', '#303336'], ['#d5d9da', '#a3aaad', '#bfc5c7'], ['#9b7b54', '#6c5436', '#83663f']];
const CLOTH = ['#5c6136', '#a08d5c', '#38485e', '#303336', '#c3cacc'], CHECK = ['#b3261e', '#1d1d1d'];
const HATS = [['beret', ['#2f5a2b', '#7c2520', '#2f4f7a', '#2a2c2e', '#a08d5c']], ['cap', []], ['field', CLOTH], ['helmet', CLOTH], ['shemagh', CHECK], ['hair', []]];
// at: مكان الرقم. names: أسماء الخيارات. colors: ألوانها
export const PARTS = {
  skin: { at: 0, colors: SKIN.map((c) => c[0]) }, hat: { at: 1, names: ['بيريه', 'كاب ضابط', 'كاب ميداني', 'خوذة', 'شماغ', 'بدون قبعة'] }, hatColor: { at: 2 },
  beard: { at: 3, names: ['بدون', 'خفيفة', 'شنب', 'لحية', 'لحية وشنب'] }, hair: { at: 4, colors: HAIR }, glasses: { at: 5, names: ['بدون', 'شمسية', 'نظر'] }, uniform: { at: 6, names: ['رملي', 'زيتي', 'كحلي', 'أسود', 'ثلجي', 'بني'] },
};
export const hatColors = (face) => HATS[face[1]][1], isCheck = (face) => HATS[face[1]][0] === 'shemagh';
const PLAIN = '2000100', MAX = [5, 6, 5, 5, 5, 3, 6];
export const cleanFace = (f) => (typeof f === 'string' && /^\d{7}$/.test(f) && MAX.every((m, i) => +f[i] < m) ? f : PLAIN);

// من سبع أرقام إلى ألوان وقطع يفهمها الرسم
export function wear(code) {
  const f = [...cleanFace(code)].map(Number), [skin, shade] = SKIN[f[0]], [cloth, dark, pants] = UNIFORM[f[6]], [hat, colors] = HATS[f[1]], color = colors[f[2]] || colors[0], b = f[3];
  return { skin, shade, cloth, dark, pants, hat: hat === 'beret' ? color : hat, face: { hair: HAIR[f[4]], hatColor: color, cheeks: b === 0 || b === 2, stubble: b === 1, mustache: b === 2 || b === 4, beard: b >= 3, glasses: [null, 'sun', 'clear'][f[5]] } };
}

export const drape = (id, line) => P('M-60-420C-92-360-96-300-84-246-60-232-40-250-30-286L30-286C40-250 60-232 84-246 96-300 92-360 60-420Z', `url(#sh${id})`, line);

// ترجع true إذا القبعة من هنا، والبيريه وكاب الضابط يرسمهم cadre.js
export function gear({ head, defs, hat, face, fx, id, line }) {
  if (hat === 'shemagh') { const w = face.hatColor; defs.append(S('pattern', { id: `sh${id}`, width: 15, height: 15, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, S('rect', { width: 15, height: 15, fill: '#f4efe4' }), P('M0 0h7v7H0ZM8 8h6v6H8Z', w), P('M7 3h8M3 7v8', 'none', { stroke: w, 'stroke-width': 1.6 }))); }
  if (face.stubble) head.append(P(`M-56-366C-54-332-34-313 0-313S54-332 56-366C48-346 ${30 + fx}-342 ${fx}-342S-48-346-56-366Z`, face.hair, { opacity: 0.26 }));
  if (face.glasses === 'sun') head.append(...[-1, 1].map((s) => P(`M${s * 23 + fx - 17}-384q17-6 34 0 2 24-12 27h-10q-14-3-12-27Z`, '#15181a', { stroke: '#c9a24a', 'stroke-width': 3 })), P(`M${fx - 6}-383q6-4 12 0`, 'none', { stroke: '#c9a24a', 'stroke-width': 3.5 }), ...[-1, 1].map((s) => P(`M${s * 23 + fx - 9}-380l8 0-7 14Z`, '#fff', { opacity: 0.28 })));
  if (face.glasses === 'clear') head.append(...[-1, 1].map((s) => S('circle', { cx: s * 23 + fx, cy: -372, r: 18, fill: 'rgba(190,225,255,.16)', stroke: '#1d1a16', 'stroke-width': 4 })), P(`M${fx - 5}-374q5-4 10 0`, 'none', { stroke: '#1d1a16', 'stroke-width': 4 }));
  const star = (x, y) => [S('circle', { cx: x, cy: y, r: 11, fill: '#f0c453', stroke: INK, 'stroke-width': 3 }), P(`m${x} ${y - 7} 2 4.300 4.700.6-3.500 3.300.9 4.700-4.100-2.300-4.100 2.300.9-4.700-3.500-3.300 4.700-.6Z`, '#7d5a14')];
  if (hat === 'hair') head.append(P('M-59-388C-66-440-40-470 2-470 44-470 66-440 59-388 54-398 50-412 46-420 26-428 8-420-10-424-26-428-40-424-46-416-52-408-55-398-59-388Z', face.hair, line), P('M-34-450C-14-462 14-462 32-452', 'none', { stroke: '#fff', 'stroke-width': 5, opacity: 0.16, 'stroke-linecap': 'round' }));
  else if (hat === 'helmet') head.append(P('M-60-372C-60-352-44-318-14-312L-8-318C-34-326-50-352-52-378ZM60-372C60-352 44-318 14-312L8-318C34-326 50-352 52-378Z', '#2b2a22', { stroke: INK, 'stroke-width': 2 }), P('M-72-386C-78-446-44-478 0-478S78-446 72-386C52-398 24-402 0-402S-52-398-72-386Z', face.hatColor, line), P('M-50-440q14-14 30-6t24-4 10 14-30 10-36 0ZM16-462q22-2 34 14t6 22-24-6-16-30Z', 'rgba(20,24,10,.32)'), P('M-72-386C-52-398-24-402 0-402S52-398 72-386L70-378C50-390 24-394 0-394S-50-390-70-378Z', 'rgba(0,0,0,.35)', { stroke: INK, 'stroke-width': 2.5 }), ...star(0, -428));
  else if (hat === 'shemagh') head.append(P('M-62-372C-74-450-44-474 0-474S74-450 62-372C60-392 50-412 34-414 12-418-12-418-34-414-50-412-60-392-62-372Z', `url(#sh${id})`, line), P('M-60-428C-40-452-20-456 0-456S40-452 60-428L58-416C40-438 20-443 0-443S-40-438-58-416Z', '#1a1814', line), P('M-57-411C-38-432-18-436 0-436S38-432 57-411', 'none', { stroke: '#3a362c', 'stroke-width': 3 }));
  else if (hat === 'field') head.append(P('M-60-400C-62-440-54-462-46-466 -20-474 20-474 46-466 54-462 62-440 60-400 34-410-34-410-60-400Z', face.hatColor, line), P('M-46-466C-20-456 20-456 46-466', 'none', { stroke: INK, 'stroke-width': 2.5, opacity: 0.6 }), P(`M-54-404C-34-414 34-414 54-404 50-384 ${26 + fx}-380 ${fx}-380S-50-384-54-404Z`, face.hatColor, line), P(`M-54-404C-34-414 34-414 54-404 50-384 ${26 + fx}-380 ${fx}-380S-50-384-54-404Z`, 'rgba(0,0,0,.22)'), ...star(0, -436));
  else return false;
  return true;
}
