// الخرايط: أسماؤها، ورسمة صغيرة لكل وحدة في شاشة التجهيز. الفرق بالشكل والجو بس، والمسافات والقوانين نفسها في الكل.
export const MAPS = [
  { id: 'desert', name: 'الصحراء' },
  { id: 'city', name: 'المدينة' },
  { id: 'snow', name: 'الثلج' },
  { id: 'island', name: 'الجزيرة' },
  { id: 'sea', name: 'البحر' },
];
export const ANY = 'any';
export const cleanMap = (id) => (id === ANY || MAPS.some((m) => m.id === id) ? id : 'desert');
// العشوائي: تمر على كل الخرايط قبل ما تتكرر وحدة، وما تجيك نفس الخريطة مرتين ورا بعض
const BAG = '7rb.maps';
function draw() {
  let left = [], last = null; try { [left, last] = JSON.parse(localStorage.getItem(BAG)) || [[], null]; } catch { /* بدون تخزين */ }
  left = (Array.isArray(left) ? left : []).filter((id) => MAPS.some((m) => m.id === id)); if (!left.length) left = MAPS.map((m) => m.id);
  const pool = left.filter((id) => id !== last), id = (pool.length ? pool : left)[Math.floor(Math.random() * (pool.length || left.length))];
  try { localStorage.setItem(BAG, JSON.stringify([left.filter((x) => x !== id), id])); } catch { /* بدون تخزين */ }
  return id;
}
export const pickMap = (id) => (MAPS.some((m) => m.id === id) ? id : draw());

const windows = (x, y, w, h, on) => { let s = ''; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if ((i * 7 + j * 5 + x) % on === 0) s += `<path d="M${x + i * 7} ${y + j * 8}h3v4h-3z"/>`; return s; };
const ART = {
  desert: `<defs><linearGradient id="md" y2="1" x2="0"><stop stop-color="#50688a"/><stop offset=".6" stop-color="#d79a63"/><stop offset="1" stop-color="#f3c78c"/></linearGradient></defs><path fill="url(#md)" d="M0 0h160v90H0z"/><circle cx="116" cy="38" r="8" fill="#fff0c8"/><path fill="#8c5f42" d="M0 52 18 30l14 12 14-24 20 30 14-9 16 15H0zM160 50l-16-20-12 14-12-8-22 18h62z"/><path fill="#c08e5c" d="M0 56c40-8 70 4 104-2 24-4 40-2 56 0v36H0z"/><path fill="#a87648" d="M0 72c34-10 62 2 92 0 28-2 48-8 68-3v21H0z"/>`,
  city: `<defs><linearGradient id="mc" y2="1" x2="0"><stop stop-color="#0b1226"/><stop offset=".62" stop-color="#26304a"/><stop offset="1" stop-color="#7a4a2c"/></linearGradient></defs><path fill="url(#mc)" d="M0 0h160v90H0z"/><path fill="#dfe8ff" opacity=".13" d="M52 74 96 0h20zM112 74 62 0H46z"/><circle cx="126" cy="18" r="7" fill="#eaf0ff"/><path fill="#1c2436" d="M0 70V40h14v-8h12v14h10V26l10 5v14h10v25zM160 70V34l-10 5v-9h-14v18h-10v-6h-12v28z"/><path fill="#0d121e" d="M0 90V48h18v10l8-5v14h12V52h14v20h16v18zM160 90V44h-16v12l-9-6v18h-13V56h-13v18H94v16z"/><g fill="#ffc66b">${windows(3, 54, 2, 3, 3)}${windows(41, 57, 2, 3, 4)}${windows(147, 50, 2, 4, 3)}${windows(112, 61, 2, 2, 2)}</g><path fill="#ff8a3c" d="M76 76c-4-5 1-8 1-13 5 4 8 9 5 13z"/><path fill="#090c14" d="M0 76h160v14H0z"/>`,
  snow: `<defs><linearGradient id="ms" y2="1" x2="0"><stop stop-color="#5f86b5"/><stop offset="1" stop-color="#d5e0ea"/></linearGradient></defs><path fill="url(#ms)" d="M0 0h160v90H0z"/><circle cx="36" cy="20" r="7" fill="#fff3da"/><path fill="#5d6f86" d="M0 58 24 24l16 20 18-32 26 40 16-18 22 24 16-26 22 30v20H0z"/><path fill="#f3f8fd" d="M24 24l8 10-6 3-5-3-6 3zM58 12l12 19-7-2-6 6-5-5-6 3zM138 32l9 12-7-1-5 4-4-4zM100 34l7 8-6 1-6-1z"/><path fill="#e6eff7" d="M0 60c40-8 90 6 160-4v34H0z"/><path fill="#8fb9d0" d="M0 74c50-7 100 5 160-3v7c-60 7-110-4-160 3z"/><g fill="#24473a">${[[12, 72, 1], [28, 66, 0.8], [146, 68, 1], [130, 64, 0.75], [152, 82, 1.3]].map(([x, y, s]) => `<path d="M${x} ${y - 24 * s}l${7 * s} ${11 * s}h-${3 * s}l${6 * s} ${11 * s}h-${20 * s}l${6 * s}-${11 * s}h-${3 * s}z"/>`).join('')}</g><g fill="#fff">${[[20, 12], [48, 40], [76, 22], [90, 58], [112, 14], [122, 46], [70, 70], [150, 24], [8, 38], [104, 80]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.5"/>`).join('')}</g>`,
  island: `<defs><linearGradient id="mi" y2="1" x2="0"><stop stop-color="#2f78bd"/><stop offset="1" stop-color="#c4e2ec"/></linearGradient></defs><path fill="url(#mi)" d="M0 0h160v44H0z"/><path fill="#fff" opacity=".85" d="M92 18h34c2-6-6-9-10-6-3-7-14-6-15 1-6-2-10 2-9 5z"/><path fill="#147a92" d="M0 42h160v48H0z"/><path fill="#1fa3a6" d="M0 62c30-10 60-4 90-2s50 2 70-4v34H0z"/><path fill="#3f6a3a" d="M96 44c6-14 16-20 26-18s22 8 38 18z"/><path fill="#ecd6a2" d="M92 46c20-5 50-4 68-2v5c-26 2-50 2-68-3zM0 72c30-10 62-6 86 6 10 5 14 8 16 12H0z"/><path fill="#477a35" d="M0 76c22-7 44-4 60 5l8 9H0z"/><path fill="none" stroke="#7a5636" stroke-width="3.4" d="M34 78c2-16 6-26 14-36"/><path fill="#2c6a31" d="M48 42c-10-9-22-7-27 2 9-4 18-4 27-2zM48 42c-3-13 6-21 17-19-8 4-13 10-17 19zM48 42c10-7 22-2 25 8-8-6-16-8-25-8zM48 42c-8 2-14 10-12 19 3-8 7-13 12-19zM48 42c7 4 11 12 7 20-1-8-3-14-7-20z"/>`,
  sea: `<defs><linearGradient id="mw" y2="1" x2="0"><stop stop-color="#26304f"/><stop offset=".7" stop-color="#c4694a"/><stop offset="1" stop-color="#f6b163"/></linearGradient></defs><path fill="url(#mw)" d="M0 0h160v46H0z"/><circle cx="34" cy="38" r="8" fill="#ffe2a8"/><path fill="#10283c" d="M0 45h160v45H0z"/><path fill="#ffb765" opacity=".5" d="M20 48h28v1.5H20zM24 53h20v1.5H24zM14 59h34v1.8H14z"/><path fill="#3c4753" d="M84 38h70l-6 9H90zM118 38V27h4v-9h2v9h10v11z"/><path fill="#59646f" d="M8 60h128l16 6-14 16H22z"/><path fill="#7a858f" d="M8 60h128l16 6H12z"/><path stroke="#f1efe2" stroke-width="1.2" stroke-dasharray="6 4" d="M20 63h112"/><path fill="#454f5a" d="M92 61V46h5v-7h12v5h9v17z"/><path stroke="#454f5a" stroke-width="1.8" d="M103 40V26M98 31h10"/><path fill="#ffd9a0" d="M99 42h8v2h-8z"/><path fill="#aeb8c0" d="m44 62 14-4 3-4 2 4 8 2-8 2z"/><path fill="#dfe9ee" opacity=".7" d="M18 82c30-4 80-4 124 0v2H18z"/>`,
};
ART.any = `<path fill="#1b2419" d="M0 0h160v90H0z"/>${MAPS.map(({ id }, i) => `<svg x="${i * 32}" width="32" height="90" viewBox="${[100, 12, 38, 100, 88][i]} 0 32 90" preserveAspectRatio="xMidYMid slice">${ART[id]}</svg>`).join('')}<circle cx="80" cy="45" r="21" fill="#11170f" stroke="#8fd16a" stroke-width="3"/><text x="80" y="55" text-anchor="middle" font-size="29" font-weight="800" fill="#d8f5c6" font-family="Changa,sans-serif">؟</text>`;
export const mapArt = (id) => `<svg viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${ART[id]}</svg>`;
