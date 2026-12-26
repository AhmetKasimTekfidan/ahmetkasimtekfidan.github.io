// Lidar: ışın yollar, çarptığı yeri nokta nokta işaretler. Nokta bulutu bir süre havada kalır.
import { M } from './sim.js';
import { glow, hex, bayer } from './art.js';

const RANGE = 220, LIFE = 420, CAP = 2600;
const NEAR = ['d8fff0', '9af0d4', '5fd4b8', '39a08c', '2a7a78', '24586a'].map(c => glow(hex(c)));     // uzaklığa göre renk
const CARD = glow(hex('f2d272')), TARGET = glow(hex('ff5a48'));

export class Lidar {
  constructor() { this.pts = new Map(); this.rays = []; }
  // aim null ise her yöne tarar. targets: {box}, marks: {x,y,r}. Işının değdikleri döner.
  cast(sim, ox, oy, aim, n, targets, marks, now, rnd = Math.random) {
    const found = new Set(), got = new Set();
    const inb = (b, x, y) => x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1, far = targets.filter(t => { if (!inb(t.box, ox, oy)) return true; found.add(t); return false; });      // üstüne dokunulan hedef taramayı kapatmasın
    for (let k = 0; k < n; k++) {
      const a = aim === null ? rnd() * Math.PI * 2 : aim + (rnd() + rnd() - 1) * 0.62, cx = Math.cos(a), cy = Math.sin(a); let d = 3;
      for (; d < RANGE; d++) {
        const x = Math.round(ox + cx * d), y = Math.round(oy + cy * d); if (y < 0) break;
        for (const m of marks) if (!m.found && Math.abs(x - m.x) <= m.r && Math.abs(y - m.y) <= m.r) got.add(m);
        let c = null;
        for (const t of far) if (inb(t.box, x, y)) { found.add(t); c = TARGET; break; }
        if (c === null && sim.solid(x, y)) c = sim.at(x, y) === M.CARD ? CARD : NEAR[Math.min(5, (d / RANGE * 6) | 0)];
        if (c !== null) { const e = c === CARD ? 1 : 0, X = Math.round(ox + cx * (d - e)), Y = Math.round(oy + cy * (d - e));      // kartın HTML gövdesinin altında kalmasın
          if (sim.inside(X, Y)) { const i = Y * sim.W + X; this.pts.delete(i); this.pts.set(i, { t: now, c }); } break; }
      }
      if (k % 3 === 0) this.rays.push({ ox, oy, cx, cy, d, t: now });
    }
    if (this.rays.length > 90) this.rays.splice(0, this.rays.length - 90);
    while (this.pts.size > CAP) this.pts.delete(this.pts.keys().next().value);
    return { found, got };
  }
  // Harita ekleme sırasında dizili: en eskiler başta.
  age(now) { while (this.rays.length && now - this.rays[0].t > 7) this.rays.shift(); for (const [i, p] of this.pts) { if (now - p.t < LIFE) break; this.pts.delete(i); } }
  draw(put, lum, W, now) {
    let n = 0;
    for (const r of this.rays) { const k = 1 - (now - r.t) / 8, s = (now * 5 + r.d) % 7; for (let d = 5 + s; d < r.d; d += 7) { const x = Math.round(r.ox + r.cx * d), y = Math.round(r.oy + r.cy * d); if (bayer(x, y) < k * (1 - d / RANGE * 0.6)) put(x, y, NEAR[Math.min(5, 1 + (d / RANGE * 5) | 0)]); } }
    for (const [i, p] of this.pts) { const x = i % W, y = (i / W) | 0, k = 1 - (now - p.t) / LIFE; if (bayer(x, y) > k * 1.6) continue; put(x, y, p.c); if ((n++ & 3) === 0) lum(x, y, 0.03 * k, 0.09 * k, 0.08 * k); }
  }
}
