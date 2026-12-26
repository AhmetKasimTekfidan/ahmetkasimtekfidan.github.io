// Lambacı: yüzü madenci lambası olan kukuletalı. Yürür, uçar, büyü yapar.
import { M, KIND } from './sim.js';
import { P, pick, glow, hex, h2 } from './art.js';

const HW = 3, HH = 24;
const HOOD = [
  '.......kk....', '......kddk...', '.....kdmdk...', '.....kdmdk...', '....kdmmdk...', '....kdmldk...', '...kdmmldk...',
  '...kdmllmdk..', '..kdmmGGGGk..', '..kdmGbbbbGk.', '..kdmGbYWYGk.', '..kdmGbWWWGk.', '..kdmGbYWYGk.', '..kddGbbbbGk.', '...kdmGGGGk..', '...kddmmdk...',
];
const HC = { k: hex('08070a'), d: hex('241519'), m: hex('47252a'), l: hex('6d3a38'), G: hex('b9822f'), b: hex('5a3510'), Y: glow(hex('ffc861')), W: glow(hex('fff6d8')) };

export class Player {
  constructor(sim, x, y) {
    this.sim = sim; this.x = x; this.y = y; this.vx = 0; this.vy = 0; this.face = 1;
    this.ground = false; this.fuel = 1; this.ph = 0; this.cast = 0; this.aim = 0; this.moved = 0; this.t = 0;
    this.cape = Array.from({ length: 7 }, (_, i) => ({ x: x - i, y: y - 18 + i * 2, ox: x - i, oy: y - 18 + i * 2 }));
  }
  get box() { return { x0: this.x - HW - 1, x1: this.x + HW + 1, y0: this.y - HH - 8, y1: this.y }; }

  blocked(x, y) {
    x = Math.round(x); y = Math.round(y);
    for (let j = 0; j < HH; j++) for (let i = -HW; i <= HW; i++) if (this.sim.solid(x + i, y - j)) return true;
    return false;
  }
  place(x, y0, y1) {                                   // görünür alanda boş yer bul
    for (let y = y0 + HH + 8; y < y1; y += 4) for (let d = 0; d < this.sim.W; d += 6) for (const s of [-1, 1]) {
      const X = Math.round(x + d * s);
      if (X < 26 || X > this.sim.W - 26 || this.blocked(X, y)) continue;
      this.x = X; this.y = y; this.vx = 0; this.vy = 0;
      for (const c of this.cape) { c.x = c.ox = X; c.y = c.oy = y - 14; }
      return true;
    }
    return false;
  }

  step(k) {
    const s = this.sim; this.t++;
    if (this.blocked(this.x, this.y)) {                // gömüldüyse: kumu savur, taştan yukarı çık
      const X = Math.round(this.x), Y = Math.round(this.y);
      for (let j = 0; j < HH; j++) for (let i = -HW; i <= HW; i++) {
        const x = X + i, y = Y - j; if (!s.inside(x, y)) continue; const n = y * s.W + x;
        if (KIND[s.mat[n]] === 2) { s.emit(x, y, (i || 1) * 0.35, -1 - Math.random(), s.mat[n], s.col[n], 300); s.put(x, y, M.AIR, 0); }
      }
      for (let u = 0; u < 60 && this.blocked(this.x, this.y); u++) this.y--;
    }
    const wet = KIND[s.at(Math.round(this.x), Math.round(this.y) - 10)] === 3;
    const dir = (k.right ? 1 : 0) - (k.left ? 1 : 0);
    if (dir) { this.face = dir; this.moved = this.t; }
    this.vx += dir * (this.ground ? 0.3 : 0.17); this.vx *= this.ground && !dir ? 0.72 : 0.9;
    this.vx = Math.max(-1.9, Math.min(1.9, this.vx));
    if (k.up) {
      this.moved = this.t;
      if (this.ground) { this.vy = -2.9; this.ground = false; }
      else if (this.fuel > 0 || wet) {
        this.vy -= 0.31; this.fuel -= 0.009;
        if (this.t % 2) s.emit(Math.round(this.x + (Math.random() - 0.5) * 6), Math.round(this.y), (Math.random() - 0.5) * 0.7, 1.4 + Math.random(), M.EMBER, glow(P.gold[3 + (Math.random() * 3 | 0)]), 14 + Math.random() * 16, 1);
      }
    }
    if (k.down) this.vy += 0.12;
    this.vy += wet ? 0.05 : 0.17; if (wet) { this.vy *= 0.9; this.vx *= 0.93; }
    this.vy = Math.max(-2.6, Math.min(4.4, this.vy));
    // yatay
    let r = Math.abs(this.vx); const sx = Math.sign(this.vx);
    while (r > 0) {
      const d = Math.min(1, r) * sx; r -= 1; let ok = false;
      for (let up = 0; up <= (this.ground ? 5 : 2); up++) if (!this.blocked(this.x + d, this.y - up)) { this.x += d; this.y -= up; ok = true; break; }
      if (!ok) { this.vx = 0; break; }
    }
    // dikey
    const was = this.ground; this.ground = false; r = Math.abs(this.vy); const sy = Math.sign(this.vy);
    while (r > 0) {
      const d = Math.min(1, r) * sy; r -= 1;
      if (this.blocked(this.x, this.y + d)) { if (sy > 0) { this.ground = true; this.y = Math.round(this.y); } this.vy = 0; break; }
      this.y += d;
    }
    if (was && !this.ground && this.vy >= 0 && this.vy < 0.5) for (let q = 1; q <= 4; q++) if (this.blocked(this.x, this.y + q)) { this.y += q - 1; this.ground = true; this.vy = 0; break; }
    if (this.ground) this.fuel = Math.min(1, this.fuel + 0.05); else if (!k.up) this.fuel = Math.min(1, this.fuel + 0.004);
    this.ph += this.ground ? Math.abs(this.vx) * 0.17 : 0.05;
    if (this.cast > 0) this.cast--;
    // pelerin (verlet)
    const c = this.cape, ax = this.x - this.face * 2, ay = this.y - 17;
    for (let i = 0; i < c.length; i++) {
      const p = c[i]; if (!i) { p.x = ax; p.y = ay; continue; }
      const vx = (p.x - p.ox) * 0.9, vy = (p.y - p.oy) * 0.9; p.ox = p.x; p.oy = p.y;
      p.x += vx - this.face * 0.05 + Math.sin(this.t * 0.07 + i) * 0.03; p.y += vy + 0.16;
      const q = c[i - 1], dx = p.x - q.x, dy = p.y - q.y, l = Math.hypot(dx, dy) || 1; p.x = q.x + dx / l * 2.5; p.y = q.y + dy / l * 2.5;
      if (p.y > this.y - 1) p.y = this.y - 1;
    }
  }

  get hand() { return { x: this.x + this.face * 5, y: this.y - 13 }; }
  get tip() {
    const h = this.hand; if (this.cast > 0) return { x: h.x + Math.cos(this.aim) * 15, y: h.y + Math.sin(this.aim) * 15 };
    return { x: h.x + this.face * 2 + Math.sin(this.ph * 2) * 0.6, y: h.y - 19 };
  }

  draw(put) {
    const X = Math.round(this.x), f = this.face, run = this.ground && Math.abs(this.vx) > 0.25;
    const bob = run ? Math.round(Math.abs(Math.sin(this.ph * 2)) * 1.4) : Math.round(Math.sin(this.t * 0.045) * 0.5 + 0.5), Y = Math.round(this.y) - bob;
    const k = HC.k;
    this.cape.forEach((p, i) => { if (!i) return; const w = 2 + i * 0.45; for (let j = -w; j <= w; j++) for (let q = 0; q < 3; q++) if (i < 6 || h2(j, i) > 0.4) put(Math.round(p.x + j * 0.8), Math.round(p.y) + q, pick(P.blood, 0.42 - i * 0.03 + Math.sin(j * 1.7 + i) * 0.18, j + 9, i)); });
    const leg = (o, c) => {                              // bacaklar
      const s = run ? Math.sin(this.ph * 2 + o) : this.ground ? (o ? 0.35 : -0.35) : (o ? 0.7 : -0.2), lift = run ? Math.max(0, Math.cos(this.ph * 2 + o)) * 3 : this.ground ? 0 : 2;
      for (let j = 0; j < 9; j++) { const t = j / 8, x = X + Math.round(s * 4.2 * t * f + (t > 0.3 && t < 0.8 ? f * lift * 0.35 : 0)), y = Math.round(this.y) - 9 + Math.round(j * (1 - lift * 0.09)); put(x - 1, y, k); put(x, y, c[1]); put(x + 1, y, c[0]); if (j > 6) { put(x + f * 2, y, j === 8 ? k : c[1]); } }
    };
    leg(Math.PI, [P.stone[1], P.stone[1]]); leg(0, [P.stone[2], P.stone[3]]);
    for (let j = 0; j < 15; j++) {                       // cübbe
      const w = 3.4 + j * 0.16 + (j > 10 ? Math.sin(this.ph * 2 + j) * 0.5 : 0);
      for (let i = -Math.ceil(w); i <= Math.ceil(w); i++) {
        const e = Math.abs(i) > w - 0.6; if (j === 14 && (i & 1)) continue;
        const v = 0.4 + i * f * 0.06 + Math.sin(i * 1.9 + this.ph * 0.6) * 0.14 - j * 0.008;
        put(X + i, Y - 21 + j, e ? k : j === 6 || j === 7 ? P.gold[j === 6 ? 3 : 1] : pick(P.stone, v, i + 9, j));
      }
      if (j > 7 && Math.abs(j - 11) < 4) put(X + f, Y - 21 + j, P.gold[2]);
    }
    HOOD.forEach((r, j) => { for (let i = 0; i < 13; i++) { const c = HC[r[i]]; if (c) put(X + (f > 0 ? i - 6 : 6 - i), Y - 34 + j, c); } });
    const h = this.hand, t = this.tip, dx = t.x - h.x, dy = t.y - h.y, L = Math.hypot(dx, dy) || 1;     // asa
    for (let q = -7; q <= L; q++) { const x = Math.round(h.x + dx / L * q), y = Math.round(h.y - bob + dy / L * q); put(x, y, P.wood[q % 5 ? 4 : 2]); put(x + 1, y, k); }
    for (let q = 0; q < 5; q++) { put(Math.round(X + f * (1 + q)), Y - 16 + Math.round(q * 0.7), P.stone[4]); put(Math.round(X + f * (1 + q)), Y - 15 + Math.round(q * 0.7), P.stone[2]); }
    const tx = Math.round(t.x), ty = Math.round(t.y) - bob;
    for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) { const q = Math.hypot(i, j); if (q > 2.2 && q < 3.3) put(tx + i, ty + j, P.gold[i + j < 0 ? 5 : 3]); else if (q >= 3.3 && q < 4.5 && (!i || !j)) put(tx + i, ty + j, P.gold[4]); else if (q < 1.5) put(tx + i, ty + j, glow(this.cast ? P.gold[6] : P.gold[5])); }
  }
}
