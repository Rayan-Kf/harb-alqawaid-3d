// الخرايط: أسماؤها، ورسمة صغيرة لكل وحدة في شاشة التجهيز. الفرق بالشكل والجو بس، والمسافات والقوانين نفسها في الكل.
export const MAPS = [
  { id: 'desert', name: 'الصحراء' },
  { id: 'city', name: 'المدينة' },
];
export const ANY = 'any';
export const cleanMap = (id) => (id === ANY || MAPS.some((m) => m.id === id) ? id : 'desert');
export const pickMap = (id) => (MAPS.some((m) => m.id === id) ? id : MAPS[Math.floor(Math.random() * MAPS.length)].id);

const windows = (x, y, w, h, on) => { let s = ''; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if ((i * 7 + j * 5 + x) % on === 0) s += `<path d="M${x + i * 7} ${y + j * 8}h3v4h-3z"/>`; return s; };
const ART = {
  desert: `<defs><linearGradient id="md" y2="1" x2="0"><stop stop-color="#50688a"/><stop offset=".6" stop-color="#d79a63"/><stop offset="1" stop-color="#f3c78c"/></linearGradient></defs><path fill="url(#md)" d="M0 0h160v90H0z"/><circle cx="116" cy="38" r="8" fill="#fff0c8"/><path fill="#8c5f42" d="M0 52 18 30l14 12 14-24 20 30 14-9 16 15H0zM160 50l-16-20-12 14-12-8-22 18h62z"/><path fill="#c08e5c" d="M0 56c40-8 70 4 104-2 24-4 40-2 56 0v36H0z"/><path fill="#a87648" d="M0 72c34-10 62 2 92 0 28-2 48-8 68-3v21H0z"/>`,
  city: `<defs><linearGradient id="mc" y2="1" x2="0"><stop stop-color="#0b1226"/><stop offset=".62" stop-color="#26304a"/><stop offset="1" stop-color="#7a4a2c"/></linearGradient></defs><path fill="url(#mc)" d="M0 0h160v90H0z"/><path fill="#dfe8ff" opacity=".13" d="M52 74 96 0h20zM112 74 62 0H46z"/><circle cx="126" cy="18" r="7" fill="#eaf0ff"/><path fill="#1c2436" d="M0 70V40h14v-8h12v14h10V26l10 5v14h10v25zM160 70V34l-10 5v-9h-14v18h-10v-6h-12v28z"/><path fill="#0d121e" d="M0 90V48h18v10l8-5v14h12V52h14v20h16v18zM160 90V44h-16v12l-9-6v18h-13V56h-13v18H94v16z"/><g fill="#ffc66b">${windows(3, 54, 2, 3, 3)}${windows(41, 57, 2, 3, 4)}${windows(147, 50, 2, 4, 3)}${windows(112, 61, 2, 2, 2)}</g><path fill="#ff8a3c" d="M76 76c-4-5 1-8 1-13 5 4 8 9 5 13z"/><path fill="#090c14" d="M0 76h160v14H0z"/>`,
};
ART.any = `<path fill="#1b2419" d="M0 0h160v90H0z"/><svg width="80" viewBox="40 0 80 90" preserveAspectRatio="xMidYMid slice" height="90">${ART.desert}</svg><svg x="80" width="80" height="90" viewBox="60 0 80 90" preserveAspectRatio="xMidYMid slice">${ART.city}</svg><circle cx="80" cy="45" r="21" fill="#11170f" stroke="#8fd16a" stroke-width="3"/><text x="80" y="55" text-anchor="middle" font-size="29" font-weight="800" fill="#d8f5c6" font-family="Changa,sans-serif">؟</text>`;
export const mapArt = (id) => `<svg viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${ART[id]}</svg>`;
