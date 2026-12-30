// تقليد الرتبة: ثلاث شخصيات كرتون. ضابطين برتب أعلى يشيلون كتّافاتك القديمة ويركبون الجديدة، وأنت تدق التحية.
import { RANKS, epaulette } from './ranks.js';
import { gear, drape, wear as dress } from './gear.js';

export const MARCH = { grab: 2.35, off: 2.85, fetch: 3.55, on: 4.75, back: 5.5, salute: 6.5 };
const NS = 'http://www.w3.org/2000/svg';
const clamp = (v) => Math.max(0, Math.min(1, v)), ease = (a, b, t) => { const k = clamp((t - a) / (b - a)); return k * k * (3 - 2 * k); };
const snap = (a, b, t) => { const k = clamp((t - a) / (b - a)); return 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2; };
const mix = (a, b, k) => a + (b - a) * k, mix2 = (p, q, k) => [mix(p[0], q[0], k), mix(p[1], q[1], k)];
export const S = (tag, a = {}, ...kids) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); e.append(...kids); return e; };
export const P = (d, fill, more = {}) => S('path', { d, fill, ...more });
export const INK = '#2a2417', BROW = [-95, -386]; // مكان الرسغ وقت التحية

// ذراع بمفصل كوع: نعطيها الكتف واليد وهي تحسب الكوع
function arm(cloth, dark, skin) {
  const g = S('g'), line = S('path', { fill: 'none', stroke: INK, 'stroke-width': 37, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }), body = S('path', { fill: 'none', stroke: cloth, 'stroke-width': 31, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }), lit = S('path', { fill: 'none', stroke: 'rgba(255,245,205,.2)', 'stroke-width': 7, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
  // كف: راحة وأربع أصابع وإبهام، والأصابع باتجاه +x
  const hand = S('g', {}, S('rect', { x: -17, y: -17, width: 15, height: 34, rx: 5, fill: dark, stroke: INK, 'stroke-width': 3 }), P('M-6-13C4-17 13-15 22-13L36-11C41-10 41-5 36-5 41-4 41 2 35 2 39 3 38 8 33 8 35 10 33 14 28 13L12 15C2 17-6 14-6 11Z', skin, { stroke: INK, 'stroke-width': 3, 'stroke-linejoin': 'round' }), P('M22-5H35M21 2H34M20 8H31', 'none', { stroke: 'rgba(90,45,20,.5)', 'stroke-width': 2, 'stroke-linecap': 'round' }), P('M4-13C6-22 15-25 19-20 20-16 14-13 12-10Z', skin, { stroke: INK, 'stroke-width': 3, 'stroke-linejoin': 'round' }));
  g.append(line, body, lit, hand);
  return { g, set([sx, sy], [hx, hy], bend, turn, flip = 1, L = 72) {
    const dx = hx - sx, dy = hy - sy, d = Math.min(L * 2 - 0.5, Math.hypot(dx, dy) || 1), a = Math.atan2(dy, dx), h = Math.sqrt(Math.max(0, L * L - (d / 2) ** 2)) * bend, ex = sx + Math.cos(a) * d / 2 - Math.sin(a) * h, ey = sy + Math.sin(a) * d / 2 + Math.cos(a) * h, wx = sx + Math.cos(a) * d, wy = sy + Math.sin(a) * d;
    const path = `M${sx} ${sy}Q${ex} ${ey} ${ex + (wx - ex) * 0.12} ${ey + (wy - ey) * 0.12}L${wx} ${wy}`; line.setAttribute('d', path); body.setAttribute('d', path); lit.setAttribute('d', `M${sx - 3} ${sy - 7}Q${ex - 2} ${ey - 7} ${wx} ${wy - 7}`);
    hand.setAttribute('transform', `translate(${wx} ${wy}) rotate(${turn}) scale(1 ${flip})`);
  } };
}

// شخصية واقفة، وأصلها بين القدمين. look: لوين يناظر (-1 يسار، 1 يمين)
export function person({ skin, shade, cloth, dark, pants, hat, face, look = 0, tape = '' }) {
  const g = S('g'), id = Math.random().toString(36).slice(2, 7), line = { stroke: INK, 'stroke-width': 3.5, 'stroke-linejoin': 'round' };
  const defs = S('defs', {}, S('pattern', { id: `c${id}`, width: 74, height: 62, patternUnits: 'userSpaceOnUse' }, S('rect', { width: 74, height: 62, fill: cloth }), P('M4 10c10-9 24-4 30 1s-6 12-16 10S-2 17 4 10ZM44 34c9-6 24-3 26 5s-12 9-20 8-14-7-6-13ZM12 44c8-3 16 1 15 7s-12 8-18 4-4-9 3-11Z', dark, { opacity: 0.5 }), P('M44 6c8-3 15 1 14 6s-13 5-17 2-2-6 3-8ZM30 26c5-2 9 1 8 4s-9 4-11 1 0-4 3-5Z', '#d9c896', { opacity: 0.45 })));
  const legs = [-1, 1].map(() => { const l = S('path', { fill: 'none', stroke: INK, 'stroke-width': 45, 'stroke-linecap': 'butt' }), b = S('path', { fill: 'none', stroke: pants, 'stroke-width': 38 }), boot = S('g', {}, P('M-24-34H21V-14C31-12 40-7 40 0V7H-25Z', '#3a2f22', line), P('M-25 1H40V8H-25Z', '#1d1710'), P('M-20-27H18M-20-20H18', 'none', { stroke: '#6a583f', 'stroke-width': 3 })); return { l, b, boot, g: S('g', {}, l, b, boot) }; });
  const fx = look * 9;
  const torso = S('g', {}, P('M-62-292C-34-306 34-306 62-292 72-286 74-270 70-250L62-150H-62L-70-250C-74-270-72-286-62-292Z', `url(#c${id})`, line), P('M38-300C66-292 74-282 70-250L62-150H30C44-190 50-250 38-300Z', 'rgba(35,28,10,.2)'),
    P('M-20-303 0-270 20-303 12-311H-12Z', shade, line), P('M-12-312-30-300-16-270 0-284 16-270 30-300 12-312Z', cloth, line), S('path', { d: 'M0-280V-160', stroke: INK, 'stroke-width': 2.5, opacity: 0.55 }),
    ...[-1, 1].map((s) => S('g', { transform: `translate(${s * 35} -238)` }, S('rect', { x: -19, y: 0, width: 38, height: 34, rx: 4, fill: cloth, ...line, 'stroke-width': 3 }), P('M-19 4H19L0 15Z', dark, { ...line, 'stroke-width': 2.5 }))),
    S('rect', { x: -63, y: -166, width: 126, height: 22, fill: '#4a3c28', ...line }), S('rect', { x: -16, y: -169, width: 32, height: 28, rx: 4, fill: '#d6ab48', ...line, 'stroke-width': 3 }), P('m0-164 2.900 5.900 6.500.9-4.700 4.600 1.100 6.500L0-149l-5.800 2.900 1.100-6.500-4.700-4.600 6.500-.9Z', '#8a6417'));
  if (tape) torso.append(S('rect', { x: 14, y: -260, width: 44, height: 16, rx: 3, fill: '#2d3a22', stroke: INK, 'stroke-width': 2 }), S('text', { x: 36, y: -248, 'text-anchor': 'middle', 'font-size': 11, 'font-weight': 700, fill: '#f3e6bd', 'font-family': 'Changa, sans-serif', ...(tape.length > 7 && { textLength: 40, lengthAdjust: 'spacingAndGlyphs' }) }, tape));
  // الراس كبير شوي لأنه كرتون
  const eyes = [-1, 1].map((s) => S('g', { transform: `translate(${s * 23 + fx} -372)` }, S('ellipse', { rx: 12.5, ry: 15, fill: '#fffdf6', stroke: INK, 'stroke-width': 2.8 }), S('circle', { class: 'pupil', cx: look * 4.5, cy: 1.5, r: 7.4, fill: '#33200f' }), S('circle', { cx: look * 4.5 + 2.6, cy: -1.8, r: 2.5, fill: '#fff' })));
  const lids = [-1, 1].map((s) => P(`M${s * 23 + fx - 14}-372a14 16 0 0 1 28 0Z`, skin, { stroke: INK, 'stroke-width': 2.8 }));
  const brows = [-1, 1].map((s) => P(`M${s * 23 + fx - 14 * 1}-395q14-8 28 0`, 'none', { stroke: face.hair, 'stroke-width': face.brow || 7, 'stroke-linecap': 'round' }));
  const mouth = P('', '#7a2a1c', { stroke: INK, 'stroke-width': 3, 'stroke-linejoin': 'round' });
  const head = S('g', {}, S('rect', { x: -19, y: -330, width: 38, height: 34, fill: shade, ...line }), ...[-1, 1].map((s) => S('g', { transform: `translate(${s * 58 - fx * 0.3} -364)` }, S('ellipse', { rx: 12, ry: 16, fill: skin, ...line }), S('ellipse', { cx: s, rx: 5, ry: 8, fill: shade }))),
    P('M-58-392C-60-440-30-456 0-456S60-440 58-392C58-344 36-316 0-316S-58-344-58-392Z', skin, line), P('M30-452C54-440 60-420 58-392 58-344 36-316 0-316 34-330 46-372 30-452Z', shade, { opacity: 0.45 }));
  if (face.beard) head.append(P(`M-57-374C-56-332-34-311 0-311S56-332 57-374C49-352 ${36 + fx}-350 ${24 + fx}-353 ${10 + fx}-359 ${-10 + fx}-359 ${-24 + fx}-353 ${-36 + fx}-350-49-352-57-374Z`, face.hair, line));
  head.append(...eyes, ...lids, ...brows, S('ellipse', { cx: fx * 1.7, cy: -353, rx: 11, ry: 8.5, fill: shade, stroke: INK, 'stroke-width': 2.8 }), mouth);
  if (face.cheeks) head.append(...[-1, 1].map((s) => S('ellipse', { cx: s * 38 + fx, cy: -350, rx: 9, ry: 6, fill: '#e2744d', opacity: 0.38 })));
  if (face.mustache) head.append(P(`M${fx * 1.5}-345c-9-6-26-5-34 7 10 2 24 3 34-3 10 6 24 5 34 3-8-12-25-13-34-7Z`, face.hair, { ...line, 'stroke-width': 2.8 }));
  if (!gear({ head, defs, hat, face, fx, id, line })) { if (hat === 'cap') head.append(P('M-62-404C-58-420-40-424 0-424S58-420 62-404L60-392C30-402-30-402-60-392Z', '#5c1f1a', line), P('M-60-412C-84-436-72-462-34-468-12-474 12-474 34-468 72-462 84-436 60-412 30-424-30-424-60-412Z', '#8d8152', line), P('M20-471C72-466 84-436 60-412L44-417C62-436 52-458 20-471Z', 'rgba(35,28,10,.25)'), P(`M-56-396C-34-404 34-404 56-396 48-376 ${24 + fx}-374 ${fx}-374S-48-376-56-396Z`, '#17150f', line), P('M-40-391C-20-396 10-396 24-394', 'none', { stroke: '#fff', 'stroke-width': 3, opacity: 0.35, 'stroke-linecap': 'round' }), S('circle', { cx: fx * 0.6, cy: -432, r: 12, fill: '#f0c453', stroke: INK, 'stroke-width': 3 }), P(`m${fx * 0.6}-440 2.300 4.900 5.300.7-3.900 3.700 1 5.300-4.700-2.600-4.700 2.600 1-5.300-3.900-3.700 5.300-.7Z`, '#7d5a14'));
  else head.append(P(`M-61-398C-66-430-52-466-8-468 40-472 88-456 86-432 85-416 68-412 58-404 30-414-30-412-61-398Z`, hat, line), P('M30-468C70-464 88-450 86-432 85-416 68-412 58-404L40-409C70-420 66-450 30-468Z', 'rgba(0,0,0,.2)'), P('M-62-402C-34-414 34-414 60-406L60-394C32-402-32-402-61-390Z', '#1c1a12', line), S('circle', { cx: -26, cy: -430, r: 11, fill: '#f0c453', stroke: INK, 'stroke-width': 3 }), P('m-26-437 2 4.300 4.700.6-3.500 3.300.9 4.700-4.100-2.300-4.100 2.300.9-4.700-3.500-3.300 4.700-.6Z', '#7d5a14'));
  }
  const R = arm(cloth, dark, skin), L = arm(cloth, dark, skin), up = S('g', {}, torso, head);
  if (hat === 'shemagh') up.prepend(drape(id, line)); // طرف الشماغ ورا الكتوف
  g.append(defs, legs[0].g, legs[1].g, up);
  return { g, up, head, arms: [R, L], step(phase, amount) {
    legs.forEach((o, i) => { const s = i ? 1 : -1, sw = Math.sin(phase + i * Math.PI) * amount, x = s * 27 + sw * 34, y = -Math.max(0, Math.cos(phase + i * Math.PI)) * amount * 20, d = `M${s * 28}-158Q${s * 29 + sw * 10}-90 ${x} ${y - 26}`; o.l.setAttribute('d', d); o.b.setAttribute('d', d); o.boot.setAttribute('transform', `translate(${x} ${y - 8}) scale(${look < 0 || (!look && s < 0) ? -1 : 1} 1)`); });
    up.setAttribute('transform', `translate(0 ${-Math.abs(Math.sin(phase)) * amount * 8})`);
  }, face(blink, smile, turn = 0) {
    lids.forEach((e) => { e.style.display = blink ? '' : 'none'; }); eyes.forEach((e) => { e.style.display = blink ? 'none' : ''; e.querySelector('.pupil').setAttribute('cx', look * 4.5 + turn * 5); });
    const y = -334, w = 9 + smile * 11; mouth.setAttribute('d', smile > 0.45 && !face.mustache ? `M${fx * 1.4 - w} ${y - 3}Q${fx * 1.4} ${y + 2} ${fx * 1.4 + w} ${y - 3}Q${fx * 1.4 + w * 0.6} ${y + 13} ${fx * 1.4} ${y + 13}T${fx * 1.4 - w} ${y - 3}Z` : `M${fx * 1.4 - w} ${y}Q${fx * 1.4} ${y + 3 + smile * 7} ${fx * 1.4 + w} ${y}`); mouth.setAttribute('fill', smile > 0.45 && !face.mustache ? '#7a2a1c' : 'none'); brows.forEach((e) => e.setAttribute('transform', `translate(0 ${-smile * 4})`));
  } };
}

// كتّافة تنحط بأي مكان وزاوية
export function board(i) { const e = epaulette(i), g = S('g'); e.setAttribute('width', 34); e.setAttribute('height', 74.8); e.setAttribute('x', -17); e.setAttribute('y', -37.4); g.append(e); return { g, set([x, y], a, s = 1, o = 1) { g.setAttribute('transform', `translate(${x} ${y}) rotate(${a}) scale(${s})`); g.style.opacity = o; } }; }

export function makeCadre({ from, to, name, face }) {
  const svg = S('svg', { viewBox: '0 0 900 640', class: 'px-cadre', 'aria-hidden': 'true' }), FLOOR = 622, X = 450, top = RANKS.length - 1;
  const wear = { cloth: '#b9a572', dark: '#8a7a4c', pants: '#a08d5c' };
  const me = person({ ...dress(face), tape: name || '' });
  const men = [person({ ...wear, cloth: '#a3966a', dark: '#766b43', pants: '#8c8057', skin: '#c98f62', shade: '#a97049', hat: 'cap', face: { hair: '#6f6a62', mustache: true, brow: 8 }, look: 1 }), person({ ...wear, cloth: '#a3966a', dark: '#766b43', pants: '#8c8057', skin: '#e0ad80', shade: '#bf8a5e', hat: '#7c2520', face: { hair: '#3a2a1e', beard: true, brow: 8 }, look: -1 })];
  const shades = [0, 1, 2].map(() => S('ellipse', { rx: 86, ry: 13, fill: '#000', opacity: 0.38 }));
  const olds = [board(from), board(from)], news = [board(to), board(to)], ranks = men.map((_, i) => [board(Math.min(top, to + 1 + i)), board(Math.min(top, to + 1 + i))]);
  const myG = S('g', {}, me.g, me.arms[1].g, me.arms[0].g); 
  // ترتيب الطبقات: أنت، كتّافاتك، ثم الضباط وأيديهم فوقها
  svg.append(...shades, myG, olds[0].g, olds[1].g, news[0].g, news[1].g);
  men.forEach((m, i) => { const far = m.arms[1], near = m.arms[0]; m.root = S('g', {}, m.g, far.g, ranks[i][0].g, ranks[i][1].g, near.g); svg.append(m.root); });
  const M = MARCH, seat = [[X - 47, 322], [X + 47, 322]], tilt = [72, -72];

  return { el: svg, seat, draw(T, life = T) {
    const t = Math.max(0, T), breathe = Math.sin(life * 2.4) * 1.2, hit = Math.exp(-Math.max(0, t - M.on) * 9) * (t > M.on ? 1 : 0), stiff = snap(M.salute, M.salute + 0.24, t), sal = t < M.salute ? 0 : stiff;
    // أنت: واقف انتباه، ثم التحية
    const pop = snap(0, 0.55, t), sink = hit * 5; myG.setAttribute('transform', `translate(${X} ${FLOOR + (1 - pop) * 420 + sink}) scale(1 ${1 - hit * 0.02})`); shades[0].setAttribute('transform', `translate(${X} ${FLOOR + 4}) scale(${clamp(pop)})`);
    me.step(0, 0); me.face((life % 3.1) > 2.98 || hit > 0.5, t > M.on ? 0.3 + 0.7 * ease(M.on, M.on + 0.5, t) : 0.12, t > M.grab - 0.4 && t < M.on ? Math.sin(t * 1.7) : 0);
    me.up.setAttribute('transform', `translate(0 ${breathe * 0.6})`);
    me.arms[1].set([62, -276], [78, -146], -0.12, 88, -1); // اليسار نازلة على البنطلون
    const wind = ease(M.salute - 0.3, M.salute, t) * (1 - ease(M.salute, M.salute + 0.12, t));
    me.arms[0].set([-62, -276], mix2([-78 - wind * 10, -146 + wind * 5], BROW, sal), mix(0.12, -1, sal), mix(92, -20, sal), 1, mix(72, 86, sal));
    // الضباط: يمشون، يفكون القديمة، ياخذون الجديدة، يركبونها، ويرجعون خطوة
    men.forEach((m, i) => {
      const s = i ? 1 : -1, walk = ease(0.35, 2.05, t), out = ease(M.back, M.back + 0.65, t), far = 620, near = 226, x = X + s * (mix(far, near, walk) + out * 34), going = t > 0.35 && t < 2.05 ? 1 : 0, leaving = t > M.back && t < M.back + 0.65 ? 0.6 : 0, amount = going * Math.min(1, (2.05 - t) * 4) + leaving;
      m.root.setAttribute('transform', `translate(${x} ${FLOOR - 3}) scale(1.04)`); shades[i + 1].setAttribute('transform', `translate(${x} ${FLOOR + 4})`); m.step(t * 9.5, amount);
      m.face(((life + i * 1.3) % 3.7) > 3.58, t > M.on ? 0.42 : 0.1, 0); const bob = Math.abs(Math.sin(t * 9.5)) * amount * -8; ranks[i][0].set([-45, -297 + bob], 72, 0.78); ranks[i][1].set([45, -297 + bob], -72, 0.78);
      // إحداثيات داخل الضابط
      const loc = ([a, b]) => [(a - x) / 1.04, (b - FLOOR + 3) / 1.04], rest = [s * 74, -150], sh = [-s * 56, -274], shF = [s * 58, -276];
      const seatP = seat[i], lift = [X + s * 92, 246], hipP = [X + s * 150, 455], give = [X + s * 100, 232];
      let hand; // مسار اليد في المشهد
      const idle = [x - s * 60, 478];
      if (t < M.grab) hand = mix2(idle, seatP, ease(1.85, M.grab, t)); else if (t < M.off) hand = seatP; else if (t < M.off + 0.35) hand = mix2(seatP, lift, ease(M.off, M.off + 0.35, t)); else if (t < M.fetch) hand = mix2(lift, hipP, ease(M.off + 0.35, M.fetch, t)); else if (t < M.fetch + 0.5) hand = mix2(hipP, give, ease(M.fetch, M.fetch + 0.5, t)); else if (t < M.on) hand = mix2(give, seatP, ease(M.fetch + 0.62, M.on, t) ** 1.5); else hand = mix2([seatP[0], seatP[1] - Math.abs(Math.sin((t - M.on) * 11)) * 13 * (t < M.on + 0.57 ? 1 : 0)], idle, ease(M.back - 0.15, M.back + 0.4, t));
      const os = t < M.salute + 0.4 ? 0 : snap(M.salute + 0.4, M.salute + 0.64, t), g = loc([hand[0] + s * 33 * ease(1.85, M.grab, t) * (1 - ease(M.back - 0.15, M.back + 0.4, t)), hand[1] - 3]), wiggle = t > M.grab && t < M.off ? Math.sin(t * 40) * 5 : 0;
      // اليد القريبة تشتغل، والثانية جنبه وقت الشغل وترد التحية (يمين كل شخص على يسار الشاشة)
      const brow = BROW, LS = mix(72, 86, os);
      const nearAt = i === 0 ? g : mix2(g, brow, os), farAt = i === 0 ? mix2(rest, brow, os) : rest;
      if (i === 0) { m.arms[0].set(sh, nearAt, 0.55, mix(82, 12, ease(1.9, M.grab, t) * (1 - ease(M.back - 0.15, M.back + 0.4, t))) + wiggle, 1); m.arms[1].set(shF, farAt, mix(0.12, -1, os), mix(92, -20, os), 1, LS); }
      else { m.arms[0].set(sh, nearAt, mix(-0.55, -1, os), os > 0.02 ? mix(92, -20, os) : 180 - mix(82, 12, ease(1.9, M.grab, t) * (1 - ease(M.back - 0.15, M.back + 0.4, t))) + wiggle, os > 0.02 ? 1 : -1, LS); m.arms[1].set(shF, farAt, -0.12, 88, -1); }
      // الكتّافات: على كتفك، أو في اليد، أو طايحة
      const drop = Math.max(0, t - M.fetch + 0.12);
      if (t < M.off) olds[i].set([seatP[0], seatP[1] + (1 - pop) * 420 + breathe * 0.6], tilt[i] + wiggle * 0.6, 1); else if (!drop) olds[i].set(hand, mix(tilt[i], tilt[i] * 0.2 + s * 30, ease(M.off, M.fetch, t))); else olds[i].set([hipP[0] + s * drop * 90, hipP[1] - drop * 60 + drop * drop * 900], s * drop * 420, 1, 1 - ease(0.35, 0.55, drop));
      const fly = ease(M.fetch - 0.45, M.fetch + 0.5, t), src = [X, 90], a = fly < 1 ? mix2(src, give, fly) : t < M.on ? hand : [seatP[0], seatP[1] + sink + breathe * 0.6];
      news[i].set([a[0], a[1] - Math.sin(fly * Math.PI) * 26], fly < 1 ? mix(0, tilt[i] * 0.3 + s * 360, fly) : mix(tilt[i] * 0.3, tilt[i], ease(M.fetch + 0.62, M.on, t)), fly < 1 ? mix(2.1, 1.1, fly) : 1 + hit * 0.35, t < M.fetch - 0.45 ? 0 : 1);
    });
  } };
}
