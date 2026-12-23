// الأسوار بشكلها الأول. تطلع بس لما يقفل الأدمن الأسوار الجديدة
import * as THREE from 'three';
import { materials } from './textures.js';
import { gold, stone, steel } from './base.js';

// ---------- السور: نفس خط أكياس الرمل، والمدخل يبقى مفتوح ----------
const SIDES = [[-51, -35, -9, -35], [9, -35, 51, -35], [-51, 35, 51, 35], [-51, -35, -51, 35], [51, -35, 51, 35]];
const along = (step, fn) => { for (const [x1, z1, x2, z2] of SIDES) { const L = Math.hypot(x2 - x1, z2 - z1), n = Math.round(L / step), ry = -Math.atan2(z2 - z1, x2 - x1); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; fn(x1 + (x2 - x1) * t, z1 + (z2 - z1) * t, ry, L / n, i, n); } } };
const CORNERS = [[-51, -35], [51, -35], [-51, 35], [51, 35], [-9, -35], [9, -35]];
export const OLD_WALLS = {
  wall1(b, M) {
    along(2.6, (x, z, ry, w) => { b.box(w - 0.08, 2.7, 0.34, M.concrete, x, 1.55, z, { ry, r: 0.05, uv: 0.1 }); b.box(w - 0.08, 0.55, 1.15, M.concrete, x, 0.42, z, { ry, r: 0.08, uv: 0.1 }); b.box(w * 0.5, 0.1, 0.36, M.scaffold, x, 2.35, z, { ry, r: 0 }); });
  },
  wall2(b, M, L) {
    const S = steel();
    along(4.2, (x, z, ry, w, i) => {
      b.box(w, 2.5, 0.22, S, x, 1.5, z, { ry, r: 0, uv: 0.16 }); b.box(w, 0.16, 0.5, M.dark, x, 2.8, z, { ry, r: 0 }); b.box(w, 0.4, 0.7, M.concrete, x, 0.35, z, { ry, r: 0 }); b.box(w - 0.6, 0.12, 0.26, L.team, x, 2.28, z, { ry, r: 0 });
      const c = Math.cos(ry) * w / 2, s = -Math.sin(ry) * w / 2; b.box(0.4, 3.0, 0.56, M.dark, x - c, 1.6, z - s, { ry, r: 0 }); if (i % 2) b.box(0.3, 0.16, 0.3, L.lamp, x - c, 3.18, z - s, { ry, r: 0 });
    });
  },
  wall3(b, M, L) {
    const K = stone(), G = gold();
    along(2.9, (x, z, ry, w) => { b.box(w + 0.02, 2.9, 1.3, K, x, 1.7, z, { ry, r: 0, uv: 0.2 }); b.box(w * 0.56, 0.85, 1.34, K, x, 3.55, z, { ry, r: 0, uv: 0.2 }); b.box(w + 0.02, 0.2, 1.52, K, x, 3.1, z, { ry, r: 0, uv: 0.2 }); });
    for (const [n, [x, z]] of CORNERS.entries()) { const gate = n > 3, r = gate ? 1.5 : 2.5, h = gate ? 5.4 : 6.2; b.cyl(r, r * 1.08, h, K, x, h / 2, z, { seg: 20, uv: 0.2 }); b.cyl(r * 1.2, r * 1.05, 0.7, K, x, h + 0.2, z, { seg: 20, uv: 0.2 }); for (let i = 0; i < (gate ? 6 : 9); i++) { const a = (i / (gate ? 6 : 9)) * 6.283; b.box(0.62, 0.8, 0.5, K, x + Math.cos(a) * r * 1.05, h + 0.9, z + Math.sin(a) * r * 1.05, { ry: -a + Math.PI / 2, r: 0 }); } b.cyl(r * 1.09, r * 1.09, 0.22, G, x, h - 0.7, z, { seg: 20 }); if (gate) { b.add(new THREE.SphereGeometry(0.75, 20, 14), G, { x, y: h + 1.35, z }); } else { b.box(0.9, 1.5, 0.1, L.team, x, h * 0.55, z - r * 1.05, { r: 0 }); } }
  },
};

