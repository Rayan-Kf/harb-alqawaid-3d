// الرتب: كل رتبة لها حد نقاط، وتطلع ككتّافة عليها نجوم وتاج وسيوف. اللاعب يترقى وما ينزل.
export const RANKS = [
  { name: 'ملازم', at: 0, marks: ['star'] },
  { name: 'ملازم أول', at: 200, marks: ['star', 'star'] },
  { name: 'نقيب', at: 500, marks: ['star', 'star', 'star'] },
  { name: 'رائد', at: 1000, marks: ['crown'] },
  { name: 'مقدم', at: 1700, marks: ['crown', 'star'] },
  { name: 'عقيد', at: 2600, marks: ['crown', 'star', 'star'] },
  { name: 'عميد', at: 3800, marks: ['crown', 'star', 'star', 'star'] },
  { name: 'لواء', at: 5300, marks: ['crown', 'swords'] },
  { name: 'فريق', at: 7200, marks: ['crown', 'star', 'swords'] },
  { name: 'فريق أول', at: 10000, marks: ['crown', 'star', 'star', 'swords'] },
];
export const cleanPoints = (n) => Math.max(0, Math.min(1e7, Math.floor(Number(n)) || 0));
export const rankIndex = (points) => RANKS.findLastIndex((r) => cleanPoints(points) >= r.at);
export const rankName = (points) => RANKS[rankIndex(points)].name;
// كم قطع من الطريق للرتبة الجاية، من 0 إلى 1
export function rankProgress(points) {
  const i = rankIndex(points), next = RANKS[i + 1];
  return next ? (cleanPoints(points) - RANKS[i].at) / (next.at - RANKS[i].at) : 1;
}

const SHAPES = {
  star: '<path d="M0-7 1.9-2.4 6.9-2.1 3.1 1.1 4.3 6 0 3.3-4.3 6-3.1 1.1-6.9-2.1-1.9-2.4Z"/>',
  crown: '<path d="M-8 5V-3L-4 0 0-7 4 0 8-3V5ZM-8 6.6H8V8.6H-8Z"/>',
  swords: '<path d="M-8.5-6.5-7-7.5 6 4.5 7.5 3 8.6 4.1 4.1 8.6 3 7.5 4.5 6ZM8.5-6.5 7-7.5-6 4.5-7.5 3-8.6 4.1-4.1 8.6-3 7.5-4.5 6Z"/>',
};
export function epaulette(i) {
  const marks = RANKS[i].marks, gap = 17, top = 46 - ((marks.length - 1) * gap) / 2;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 40 88'); svg.setAttribute('class', 'epaulette'); svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = `<path class="cloth" d="M3 14 20 2 37 14V86H3Z"/><path class="braid" d="M6 15.6 20 5.8 34 15.6V83H6Z"/><g class="marks">${marks.map((m, n) => `<g transform="translate(20 ${top + n * gap})">${SHAPES[m]}</g>`).join('')}</g>`;
  return svg;
}

// نفس الإشارة بدون الكتّافة، تطلع جنب الاسم
export function insignia(points) {
  const r = RANKS[rankIndex(points)], svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', `0 0 ${r.marks.length * 18} 18`); svg.setAttribute('class', 'insignia'); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', r.name);
  svg.style.aspectRatio = r.marks.length;
  svg.innerHTML = r.marks.map((m, n) => `<g transform="translate(${(r.marks.length - n) * 18 - 9} 9)">${SHAPES[m]}</g>`).join('');
  return svg;
}

// مسار الرتب في الصفحة الرئيسية
export function renderTrack(box, points) {
  const now = rankIndex(points);
  if (!box.childElementCount) RANKS.forEach((r, i) => {
    const li = document.createElement('li'), name = document.createElement('b'), need = document.createElement('span');
    name.textContent = r.name; need.textContent = r.at.toLocaleString('en-US');
    li.append(epaulette(i), name, need); box.append(li);
  });
  [...box.children].forEach((li, i) => {
    li.className = i < now ? 'done' : i === now ? 'now' : '';
    li.style.setProperty('--fill', i < now ? 1 : i === now ? rankProgress(points) : 0);
    if (i === now) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
  });
  if (box.dataset.at !== String(now) && box.clientWidth) {
    box.dataset.at = now;
    const li = box.children[now], b = box.getBoundingClientRect(), r = li.getBoundingClientRect();
    box.scrollLeft += r.left + r.width / 2 - b.left - b.width / 2;
  }
}
