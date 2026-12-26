// Çekim: tozu, sıvıyı ve hafif yaratıkları imlecin çevresinde toplar, bırakınca fırlatır. Madde kaybolmaz.
// DOM'suzdur, node ile test edilir.
import { M, KIND, POWDER, LIQUID } from './sim.js';
import { glow, hex, P } from './art.js';

export const REACH = 26, MAXN = 170;
const VIO = ['f0e0ff', 'c49aff', '8a5cd0', '4c2f80'].map(c => glow(hex(c)));

export class Cekim {
  constructor() { this.on = false; this.x = this.y = this.vx = this.vy = 0; this.bits = []; this.bodies = []; this.t = 0; this.grip = new Map(); }
  get load() { return this.bits.length; }

  start(sim, x, y) {
    x = Math.round(x); y = Math.round(y); for (let q = 0; q < 24 && sim.solid(x, y); q++) y--;      // katının içindeyse yüzeye çık
    this.on = true; this.x = this.tx = x; this.y = this.ty = y; this.vx = this.vy = 0; this.t = 0; this.grip.clear();
  }
  // Her adımda çağrılır. bodies: { x, y, box, alive, grip, grab(), … }
  pull(sim, x, y, bodies = []) {
    if (!this.on) this.start(sim, x, y);
    this.t++; this.vx += ((x - this.tx) - this.vx) * 0.35; this.vy += ((y - this.ty) - this.vy) * 0.35; this.tx = x; this.ty = y;
    for (const [d, a] of [[x - this.x, 'x'], [y - this.y, 'y']]) for (let r = Math.min(7, Math.abs(d)); r > 0; r--) { const n = this[a] + Math.sign(d) * Math.min(1, r); if (sim.solid(Math.round(a === 'x' ? n : this.x), Math.round(a === 'y' ? n : this.y))) break; this[a] = n; }
    const cx = this.x, cy = this.y;
    for (let q = 0; q < 90 && this.bits.length < MAXN; q++) {                              // ızgaradan hücre sök
      const a = sim.rnd() * 6.2832, r = Math.sqrt(sim.rnd()) * REACH, X = Math.round(cx + Math.cos(a) * r), Y = Math.round(cy + Math.sin(a) * r); if (!sim.inside(X, Y)) continue;
      const i = Y * sim.W + X, m = sim.mat[i], k = KIND[m]; if (k !== POWDER && k !== LIQUID) continue;
      this.bits.push({ x: X, y: Y, vx: 0, vy: 0, m, c: sim.col[i] }); sim.put(X, Y, M.AIR, 0); sim.bruise(X, Y);
    }
    for (let k = 0; k < sim.pn && this.bits.length < MAXN; k++) {                          // havadaki parçacığı yakala
      if (sim.pfx[k] || sim.pl[k] <= 1 || KIND[sim.pm[k]] > LIQUID || Math.hypot(sim.px[k] - cx, sim.py[k] - cy) > REACH) continue;
      this.bits.push({ x: sim.px[k], y: sim.py[k], vx: sim.vx[k], vy: sim.vy[k], m: sim.pm[k], c: sim.pc[k] }); sim.pl[k] = 1;
    }
    for (const b of this.bits) { const dx = cx - b.x, dy = cy - b.y; b.vx = (b.vx + dx * 0.045 - dy * 0.03) * 0.86; b.vy = (b.vy + dy * 0.045 + dx * 0.03) * 0.86; b.x += b.vx; b.y += b.vy; }
    for (const b of bodies) {                                                             // yaratık: önce tutunduğu yerden sökülür
      if (this.bodies.includes(b) || !b.alive || this.bodies.length > 1) continue; const q = b.box, mx = (q.x0 + q.x1) / 2, my = (q.y0 + q.y1) / 2;
      if (Math.min(Math.hypot(mx - cx, my - cy), Math.hypot(mx - x, my - y)) > REACH) { this.grip.delete(b); continue; }
      const g = (this.grip.get(b) || 0) + 1; this.grip.set(b, g); b.tug = g; if (g >= b.grip) { b.grab(); b.held = true; this.bodies.push(b); }
    }
    this.bodies = this.bodies.filter(b => b.alive && b.held);
    for (const b of this.bodies) { const q = b.box, dx = cx - (q.x0 + q.x1) / 2, dy = cy - (q.y0 + q.y1) / 2; b.x += dx * 0.16; b.y += dy * 0.16 + Math.sin(this.t * 0.15) * 0.3; }
  }
  // İmleç hızla hareket ediyorsa o yöne, değilse verilen yöne (dx,dy birim vektör) fırlatır; yön yoksa bırakır.
  release(sim, dx = 0, dy = 0) {
    if (!this.on) return null; const f = Math.hypot(this.vx, this.vy); let ux = dx, uy = dy, v = dx || dy ? 5.6 : 0;
    if (f > 1.4) { ux = this.vx / f; uy = this.vy / f; v = Math.min(7, 3.4 + f * 0.5); }
    const X = Math.round(this.x), Y = Math.round(this.y);
    for (const b of this.bits) {
      let px = Math.round(b.x), py = Math.round(b.y); if (Math.hypot(px - X, py - Y) > 9 || !free(sim, X, Y, px, py)) { px = X; py = Y; }
      sim.emit(px, py, ux * v + (sim.rnd() - 0.5) * 0.9, uy * v - (v ? 0.7 : 0) + (sim.rnd() - 0.5) * 0.9, b.m, b.c, 600);
    }
    for (const b of this.bodies) { b.held = false; b.fling(ux * v, uy * v - (v ? 0.7 : 0)); }
    const out = { n: this.bits.length, bodies: this.bodies, v }; this.bits = []; this.bodies = []; this.on = false; this.grip.clear(); return out;
  }

  draw(put, lum, from) {
    if (!this.on) return; const { x, y, t } = this;
    if (from) { const n = Math.ceil(Math.hypot(x - from.x, y - from.y)); for (let q = 2; q < n; q++) if ((q + t) % 4 < 2) { const k = q / n, w = Math.sin(q * 0.35 - t * 0.4) * 2 * Math.sin(k * Math.PI); put(Math.round(from.x + (x - from.x) * k), Math.round(from.y + (y - from.y) * k + w), VIO[q % 9 ? 2 : 1]); } }
    for (let q = 0; q < 26; q++) { const u = (q * 0.618 + 1 - (t % 46) / 46) % 1, a = q * 2.4 + u * 3, r = 4 + u * (REACH - 4); put(Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r), VIO[u < 0.35 ? 1 : u < 0.7 ? 2 : 3]); }
    for (const b of this.bits) { const X = Math.round(b.x), Y = Math.round(b.y); put(X, Y, b.m === M.COAL ? P.coal[(X + Y) & 1 ? 5 : 4] : b.c); if (b.m === M.LAVA) lum(X, Y, 0.3, 0.12, 0.03); }
    put(Math.round(x), Math.round(y), VIO[0]); lum(x, y, 0.75, 0.5, 1.1);
  }
}
function free(sim, x0, y0, x1, y1) { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let q = 0; q <= n; q++) if (sim.solid(Math.round(x0 + (x1 - x0) * q / (n || 1)), Math.round(y0 + (y1 - y0) * q / (n || 1)))) return false; return true; }
