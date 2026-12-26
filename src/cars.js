// The Gaca ve O Gaca: takımın gerçek araçlarının piksel karşılıkları.
// Fizik DOM'suzdur ve node ile test edilir. Yerel eksen: lx ileri (+), ly yukarı (+), tekerlek tabanı ly = 0.
import { M, KIND, STATIC, POWDER, LIQUID } from './sim.js';
import { P, pick, glow, hex, ramp, h2 } from './art.js';

const WR = 7;                                        // tekerlek yarıçapı
const SPEC = {
  gaca: { name: 'The Gaca', half: 34, h: 30, wheels: [-21, 21], acc: 0.075, max: 2.3 },
  ogaca: { name: 'O Gaca', half: 30, h: 42, wheels: [-20, 20], acc: 0.05, max: 1.5, auto: 0.7 },
};
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

export class Car {
  constructor(sim, { kind, x, floor, x0, x1 }) {
    const q = SPEC[kind];
    this.sim = sim; this.kind = kind; this.q = q; this.name = q.name;
    this.floor = floor; this.x0 = x0 + q.half; this.x1 = x1 - q.half;
    this.x = clamp(x, this.x0, Math.max(this.x0, this.x1)); this.face = 1; this.v = 0; this.roll = 0;
    this.w = q.wheels.map(() => ({ y: floor - 1, vy: 0, on: true }));
    this.bob = 0; this.vb = 0; this.turbo = 0; this.rider = false; this.t = 0;
    this.dir = 1; this.wait = 0; this.sees = 99; this.dots = []; this.scan = 0;
  }
  get y() { return (this.w[0].y + this.w[1].y) / 2; }
  get ground() { return this.w[0].on || this.w[1].on; }
  get tilt() { return (this.w[1].y - this.w[0].y) / (this.q.wheels[1] - this.q.wheels[0]); }
  get box() { const { half, h } = this.q; return { x0: this.x - half, x1: this.x + half, y0: this.y - h, y1: Math.min(this.y, this.floor - 1) }; }
  near(x, y, m = 6) { const b = this.box; return x > b.x0 - m && x < b.x1 + m && y > b.y0 - 8 && y < this.y + 8; }

  // Tekerleğin altındaki zemin: en fazla 6 hücre yukarıdan taranır.
  under(x, y) {
    const s = this.sim, top = Math.round(y) - 6; let best = top + 80;
    for (let i = -2; i <= 2; i++) for (let j = top; j < best; j++) if (s.solid(Math.round(x) + i, j)) { best = j; break; }
    return best - 1;
  }

  // Burnun önündeki sütunu boşalt: toz savrulur, hızlıysa ahşap kırılır. Geçilemiyorsa false.
  plow(nx, dir) {
    const s = this.sim, X = Math.round(nx + dir * this.q.half), Y = Math.round(this.y), top = Y - this.q.h + 5;
    let wall = false;
    for (let j = top; j <= Y; j++) {
      if (!s.inside(X, j)) continue;
      const i = j * s.W + X, m = s.mat[i], k = KIND[m];
      if (k === POWDER && Y - j > 1) {
        s.emit(X + dir, j, dir * (0.5 + Math.abs(this.v) * 0.7 + s.rnd() * 0.5), -0.5 - s.rnd() * 0.9, m, s.col[i], 300);
        s.put(X, j, M.AIR, 0); s.bruise(X, j); this.v *= 0.997;
      } else if (k === STATIC && Y - j > 5) { if (m === M.CARD) return false; wall = true; }
    }
    if (!wall) return true;
    if (Math.abs(this.v) < 0.8) return false;
    for (let d = 0; d < 16; d++) for (let j = top; j < Math.min(Y, this.floor - 1); j++) {      // çarp ve dağıt
      const x = X + dir * d; if (!s.inside(x, j)) continue;
      const i = j * s.W + x, m = s.mat[i]; if (KIND[m] !== STATIC || m === M.CARD) continue;
      if (s.rnd() < 0.45) s.emit(x, j, dir * (0.6 + s.rnd() * 2), -0.6 - s.rnd() * 2, M.RUBBLE, s.col[i], 300);
      s.put(x, j, M.AIR, 0); s.bruise(x, j);
    }
    this.v *= 0.55; this.vb += 0.8; this.hit = true;
    return true;
  }

  step({ dir = 0, up = false } = {}) {
    const s = this.sim, q = this.q, boost = this.turbo > 0 ? 1.6 : 1; this.t++; if (this.turbo > 0) this.turbo--;
    this.hit = false;
    if (dir) {
      if (dir !== this.face && Math.abs(this.v) < 0.35) this.face = dir;
      this.v += dir * q.acc * boost * (this.ground ? 1 : 0.3) * (this.v * dir < 0 ? 1.8 : 1);
    } else this.v *= this.ground ? 0.95 : 0.995;
    this.v = clamp(this.v * 0.992, -q.max * boost, q.max * boost); if (Math.abs(this.v) < 0.02) this.v = 0;
    if (up && this.ground && this.t - (this.hop || -99) > 24) { this.hop = this.t; for (const w of this.w) { w.vy = -2.5; w.y -= 1; w.on = false; } }

    // yatay
    let r = Math.abs(this.v); const sx = Math.sign(this.v);
    while (r > 0) {
      const d = Math.min(1, r) * sx, nx = this.x + d; r -= 1;
      if (nx < this.x0 || nx > this.x1 || !this.plow(nx, sx)) { this.v *= -0.25; break; }
      this.x = nx; this.roll += d / WR;
    }
    // tekerlekler ayrı ayrı zemine oturur; gövde ikisinin arasında eğilir
    this.w.forEach((w, k) => {
      const wx = this.x + q.wheels[k], g = this.under(wx, w.y), was = w.on;
      if (w.y >= g) { const lift = Math.min(2, w.y - g); w.y -= lift; if (w.vy > 1.2) this.vb += w.vy * 0.5; w.vy = 0; w.on = true; if (lift > 0.5) this.vb -= lift * 0.12; }
      else {
        w.vy = Math.min(4, w.vy + 0.17); w.y += w.vy; w.on = false;
        if (w.y >= g) { w.y = g; if (w.vy > 1.2) this.vb += w.vy * 0.5; w.vy = 0; w.on = true; } else if (was && w.vy >= 0 && g - w.y < 3) { w.y = g; w.on = true; }
      }
      if (Math.abs(this.v) > 0.5) for (let j = 0; j < 4; j++) for (let i = -3; i <= 3; i++) {     // sıvı sıçrat
        const x = Math.round(wx) + i, y = Math.round(w.y) - j; if (!s.inside(x, y)) continue; const n = y * s.W + x;
        if (KIND[s.mat[n]] === LIQUID && s.rnd() < 0.12) { s.emit(x, y, -sx * s.rnd() * 1.6, -0.8 - s.rnd() * 1.6, s.mat[n], s.col[n], 200); s.put(x, y, M.AIR, 0); s.bruise(x, y); }
      }
      if (this.turbo < 280) for (let j = 0; j < 24; j++) { const x = Math.round(wx), y = Math.round(w.y) + j; if (s.inside(x, y) && s.charge[y * s.W + x]) { this.charge(); break; } }
    });
    const [a, b] = this.w; if (a.y > b.y + 16) a.y = b.y + 16; else if (b.y > a.y + 16) b.y = a.y + 16;
    this.vb += -this.bob * 0.14; this.vb *= 0.84; this.bob = clamp(this.bob + this.vb, -2, 3);
  }

  charge() { const fresh = this.turbo <= 0; this.turbo = 300; this.fresh ||= fresh; }
  knock(x, y, r) {
    const d = Math.hypot(this.x - x, this.y - 12 - y); if (d > r * 4) return;
    const k = 1 - d / (r * 4); this.v += Math.sign(this.x - x || 1) * 2.6 * k;
    this.w.forEach((w, i) => { const near = 1 - Math.min(1, Math.abs(this.x + this.q.wheels[i] - x) / (r * 5)); w.vy = -4.2 * k * (0.4 + near * 0.6); w.y -= 1; w.on = false; });
  }

  // Lidar: önündeki ilk engele uzaklık. others: {x0,x1,y0,y1} kutuları (oyuncu, öteki araç).
  look(dir, others = []) {
    const s = this.sim, X = Math.round(this.x + dir * this.q.half), Y = Math.round(this.y);
    for (let d = 1; d < 70; d++) {
      const x = X + dir * d; if (dir > 0 ? x > this.x1 + this.q.half : x < this.x0 - this.q.half) return d;
      for (const h of [4, 9, 16, 24]) { if (s.solid(x, Y - h) || s.at(x, Y - h) === M.FIRE || s.at(x, Y - h) === M.LAVA) return d; }
      for (const b of others) if (b && x > b.x0 && x < b.x1 && Y > b.y0 && Y - this.q.h < b.y1) return d;
    }
    return 70;
  }
  // Otonom sürüş: yol açıksa git, engelde dur, bekle, yol hâlâ kapalıysa dön.
  auto(others = []) {
    const d = this.sees = this.look(this.dir, others), gap = d - 12, want = clamp(gap / 34, 0, 1) * this.q.auto;
    if (gap <= 1) { if (++this.wait > 110) { this.wait = 0; this.dir *= -1; } } else this.wait = 0;
    const go = Math.abs(this.v) < want || this.v * this.dir < 0;
    if (Math.abs(this.v) < 0.35) this.face = this.dir;
    this.step({ dir: go && gap > 1 ? this.dir : 0 });
    if (gap <= 6) this.v *= 0.86;
    this.sweep(others);
  }
  sweep(others) {
    const s = this.sim, f = this.face, ox = this.x + f * 23, oy = this.y - 17;
    for (let n = 0; n < 3; n++) {
      this.scan += 0.23; const a = Math.sin(this.scan) * 0.85 - 0.12, cx = Math.cos(a) * f, cy = Math.sin(a);
      for (let d = 6; d < 90; d += 1) {
        const x = Math.round(ox + cx * d), y = Math.round(oy + cy * d);
        if (s.solid(x, y) || others.some(b => b && x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1)) { this.dots.push({ x: x - Math.round(cx), y: y - Math.round(cy), t: 26 }); break; }
      }
    }
    for (let i = this.dots.length - 1; i >= 0; i--) if (--this.dots[i].t <= 0) this.dots.splice(i, 1);
  }

  draw(put, lum, t) {
    const X = Math.round(this.x), f = this.face, tl = this.tilt, base = this.y + this.bob, on = this.rider || this.turbo > 0 || this.q.auto;
    const wheels = () => this.w.forEach((w, k) => wheel(put, X + this.q.wheels[k], Math.round(w.y) - WR, this.roll, this.kind));
    if (this.kind === 'gaca') wheels();                // gövdenin içinde; O Gaca'da şasinin dışında
    for (const [lx, ly, c] of SPRITE[this.kind]) put(X + f * lx, Math.round(base + tl * f * lx) - ly, c);
    if (this.kind === 'ogaca') wheels();
    const at = (lx, ly, c) => put(X + f * lx, Math.round(base + tl * f * lx) - ly, c);
    if (this.rider) { const [hx, hy] = this.kind === 'gaca' ? [-6, 20] : [-3, 29];
      if (this.kind === 'ogaca') for (let j = 0; j < 9; j++) for (let i = -3; i <= 2 + (j < 5 ? 2 : 0); i++) at(hx + i, 17 + j, i === -3 ? P.blood[1] : pick(P.stone, 0.35 + i * 0.05, i + 9, j));
      for (let j = -3; j <= 4; j++) for (let i = -3; i <= 3; i++) { const e = Math.hypot(i, j * 0.85); if (e < 3.5) at(hx + i, hy + j, e < 1.4 ? glow(hex('fff6d8')) : e < 2.2 ? glow(hex('ffc861')) : j > 1 || i < -1 ? P.blood[2] : P.gold[3]); } lum(X + f * hx, base - hy, 0.8, 0.6, 0.3); }
    const [nx, ny] = this.kind === 'gaca' ? [31, 9] : [28, 11];
    if (on) {                                          // farlar
      const c = this.turbo > 0 ? [0.5, 0.95, 1.3] : [1, 0.82, 0.5];
      for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) at(nx - i, ny + j, glow(hex(this.turbo > 0 ? 'b8f0ff' : 'fff0b8')));
      for (let d = 2; d < 74; d += 8) { const k = 0.95 * (1 - d / 78); lum(X + f * (nx + d), base - ny + d * 0.05, c[0] * k, c[1] * k, c[2] * k); }
      const bx = this.kind === 'gaca' ? -33 : -29; at(bx, 12, glow(hex('ff3a2a'))); at(bx, 13, glow(hex('c81e18'))); lum(X + f * bx, base - 12, 0.35, 0.06, 0.04);
    }
    if (this.q.auto) {
      const u = (t >> 2) % 6; for (let i = -2; i <= 2; i++) at(23 + i, 17, i + 2 === u ? glow(hex('d8fff0')) : glow(hex('2f9a86')));
      for (const d of this.dots) put(d.x, d.y, glow(hex(d.t > 18 ? '9affdc' : d.t > 9 ? '4fc7a4' : '22685a')));
    }
    if (this.turbo > 0) for (let i = 0; i < 5; i++) { const a = h2(i, t >> 1) * 2 - 1, b = h2(t >> 1, i); at(Math.round(a * this.q.half), Math.round(4 + b * (this.q.h - 8)), glow(hex(i & 1 ? 'b8f0ff' : '5fd0ff'))); }
  }
}

// ------------------------------------------------------------------- çizim
const RIM = { gaca: ramp('2a2a30 55565c 8d8f94 c9cbc8'), ogaca: ramp('33343a 74767a b4b6b4 ecebe2') };
function wheel(put, cx, cy, a, kind) {
  const n = 5, r = RIM[kind];
  for (let j = -WR; j <= WR; j++) for (let i = -WR; i <= WR; i++) {
    const d = Math.hypot(i, j); if (d > WR + 0.3) continue;
    let c;
    if (d > 4.7) c = d > 6.4 && h2(Math.round((Math.atan2(j, i) - a) * 4), 3) > 0.5 ? P.coal[1] : i + j < -5 ? P.coal[4] : P.coal[2];
    else if (d > 3.8) c = r[i + j < 0 ? 3 : 2];
    else if (d < 1.3) c = r[1];
    else { const q = ((Math.atan2(j, i) - a) / (Math.PI * 2) * n % 1 + 1) % 1; c = q < 0.42 ? r[j < 0 ? 3 : 2] : P.coal[0]; }
    put(cx + i, cy + j, c);
  }
}

const SPRITE = {};
const sheet = fn => { const m = new Map(); fn((x, y, c) => { x = Math.round(x); y = Math.round(y); if (c === null) m.delete(x * 1000 + y); else m.set(x * 1000 + y, [x, y, c]); }); return [...m.values()]; };
const bar = (put, x0, y0, x1, y1, r, w = 2) => {        // boru: üst kenarı ışıklı
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1), flat = Math.abs(x1 - x0) >= Math.abs(y1 - y0);
  for (let i = 0; i <= n; i++) for (let k = 0; k < w; k++) put(x0 + (x1 - x0) * i / n + (flat ? 0 : k), y0 + (y1 - y0) * i / n + (flat ? k : 0), r[flat ? (k === w - 1 ? 3 : 1) : (k ? 1 : 3)]);
};

// The Gaca: beyaz kubbe gövde, burna inen koyu ön cam, siyah fitilli kapı, kırmızı kabin.
SPRITE.gaca = sheet(put => {
  const W = ramp('4d4a4c 77736f a19c92 c6c0b1 e2dccb f7f2e2'), pts = [[-34, 14], [-33, 20], [-31, 23], [-26, 26], [-16, 28.6], [-4, 29.4], [4, 28.4], [12, 25], [19, 20], [25, 14.5], [30, 9.5], [33, 6], [34, 4]];
  const top = x => { for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const [a, b] = pts[i - 1], [c, d] = pts[i]; return b + (d - b) * (x - a) / (c - a); } return 4; };
  const G = ramp('07090d 0e141c 18222e 2b3b4a 5b7686');
  for (let x = -34; x <= 34; x++) { const T = top(x); for (let y = 3; y <= T; y++) {
    const e = T - y; let c = pick(W, 0.42 + (y / 30) * 0.42 + (e < 1.5 ? 0.25 : 0) - (y < 5 ? 0.3 : 0) - (x < -31 ? 0.18 : 0), x + 40, y);
    if (x > 5 && x < 27 && e < 3.2) c = e < 1 ? G[4] : G[x % 9 < 2 ? 3 : 2];                 // ön cam
    if (y === 6 && x > -13 && x < 13) c = W[1];
    put(x, y, c);
  } }
  const win = (x, y) => x >= -21 && x <= 7 && y >= 15 && y <= Math.min(top(x) - 3.5, 15 + (x + 24) * 1.7, 15 + (9 - x) * 0.95);
  for (let x = -23; x <= 9; x++) for (let y = 13; y < 28; y++) if (win(x, y)) {
    const edge = !win(x + 1, y) || !win(x - 1, y) || !win(x, y + 1) || !win(x, y - 1);
    put(x, y, edge ? P.coal[1] : y < 18 && x > -16 && x < 0 ? P.blood[x % 4 ? 2 : 3] : G[(x + y) % 11 < 2 ? 3 : 1]);
  }
  const quarter = (x, y) => x >= 10 && y >= 14 && y <= 14 + (18 - x) * 0.9;
  for (let x = 10; x < 19; x++) for (let y = 14; y < 23; y++) if (quarter(x, y) && y < top(x) - 3.5) put(x, y, quarter(x + 1, y + 1) && x > 10 && y > 14 ? G[2] : P.coal[1]);
  for (let y = 7; y < 16; y++) { put(-20, y, P.coal[1]); put(8, y, P.coal[1]); } for (let x = -20; x <= 8; x++) put(x, 7, P.coal[1]);        // kapı fitili
  for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) put(-1 + i, 9 + j, i === 4 && j === 2 ? hex('2f8a4a') : (i + j) % 2 ? hex('c23a30') : hex('d9d4c6'));      // teknik kontrol çıkartması
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4 - (j === 0 ? 2 : 0); i++) put(7 + i, 16 + j, P.coal[j === 3 ? 4 : 1]);                                     // ayna
  ['.kkkkk.', 'kkwkwkk', '.kwkwk.', '..kwk..', '...k...'].forEach((r, j) => [...r].forEach((c, i) => { if (c !== '.') put(-31 + i, 18 - j, c === 'k' ? P.coal[1] : W[5]); }));   // kara elmas
  for (const cx of [-21, 21]) for (let x = -9; x <= 9; x++) for (let y = 0; y < 17; y++) { const d = Math.hypot(x, y - WR); if (d < 8.6) put(cx + x, y, d > 6.9 ? P.coal[0] : null); }
  for (let x = -11; x <= 11; x++) put(x, 3, P.coal[2]);
  put(27, 9, P.coal[3]); put(28, 9, P.coal[3]);
});

// O Gaca: açık mavi boru kafes, beyaz tavan, siyah şasi, lidar, iki dizüstü bilgisayar.
SPRITE.ogaca = sheet(put => {
  const B = ramp('123b56 1f6a94 2f8fc0 66bfe6'), K = ramp('08080b 14151a 24262d 3d414b'), S = ramp('4c4f55 82868a b4b7b5 dcdcd4');
  bar(put, -28, 9, 27, 9, K, 3); bar(put, -24, 6, 12, 6, K, 2); for (const x of [-24, -8, 11]) bar(put, x, 6, x, 11, K, 2);
  for (let x = -16; x < 3; x++) for (let y = 8; y < 15; y++) put(x, y, S[y === 14 ? 3 : y === 8 ? 0 : (x + y * 2) % 4 ? 1 : 2]);                                     // baklavalı sac kutu
  for (let y = 15; y < 27; y++) for (let x = -11; x < -7; x++) put(x - (y > 20 ? 1 : 0), y, K[x === -8 ? 3 : 1]); for (let x = -11; x < 0; x++) for (let y = 15; y < 18; y++) put(x, y, K[y === 17 ? 3 : 1]);   // koltuk
  bar(put, -28, 14, -12, 14, B); bar(put, -28, 14, -28, 38, B); bar(put, 13, 10, 13, 38, B); bar(put, -10, 14, -10, 16, B);
  bar(put, 3, 19, 16, 22, B); bar(put, 13, 15, 22, 13, B); bar(put, 7, 38, 13, 32, B, 1); bar(put, -22, 38, -27, 32, B, 1);
  bar(put, -30, 37, 28, 38, B, 2); for (let x = -30; x <= 28; x++) { const y = Math.round(39 + (x + 30) / 58); put(x, y, S[3]); put(x, y + 1, S[x % 15 ? 2 : 1]); }
  for (const x of [4, 9]) for (let y = 0; y < 8; y++) for (let i = 0; i < 4; i++) put(x + i - y * 0.25, 22 + y + (x > 5 ? 1 : 0), i === 1 && y === 4 ? S[3] : K[i === 3 || y === 7 ? 3 : 1]);   // dizüstüler
  for (const [cx, d] of [[-20, 1], [17, 1]]) for (let y = 13; y < 21; y++) { put(cx + d, y, y & 1 ? P.blood[4] : P.blood[2]); put(cx + d + 1, y, y & 1 ? P.blood[5] : P.blood[3]); put(cx + d + 2, y, y & 1 ? P.blood[3] : P.blood[1]); }   // yaylar
  for (let y = 11; y < 19; y++) for (let i = 0; i < 4; i++) put(-26 + i, y - 1, y > 15 ? S[i === 0 ? 3 : 1] : K[i === 0 ? 3 : 1]);                                    // direksiyon motoru
  for (let y = 12; y < 20; y++) for (let i = -2; i <= 2; i++) put(23 + i, y, y < 14 ? S[i < 0 ? 3 : 1] : K[i === -2 ? 3 : 1]);                                         // lidar
  for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) put(20 + i, 34 + j, i === 4 ? P.blood[4] : K[j === 2 ? 3 : 1]); put(22, 37, K[2]);                             // kamera
  put(17, 36, P.gold[3]); put(17, 35, P.gold[4]); put(17, 34, P.gold[5]); put(18, 34, P.gold[4]);                                                                     // tavandaki uğur
  for (const [x, y] of [[3, 18], [4, 17], [5, 16], [6, 16], [7, 15], [8, 14], [9, 14], [10, 13]]) put(x, y, P.gold[4]);                                                // sarı kablo
  for (const x of [-27, 24]) for (let y = 41; y < 47; y++) put(x, y, K[y > 44 ? 0 : 3]);                                                                              // GPS antenleri
  for (let i = 0; i < 10; i++) for (let j = 0; j < 6; j++) put(6 + i, 42 + j, i === 0 || i === 9 || j === 0 || j === 5 ? P.blood[4] : (i + j) % 4 ? P.wood[4] : P.gold[3]);   // Takım Ruhu plaketi
  bar(put, 24, 5, 31, 4, K); bar(put, 25, 9, 27, 5, K); for (let x = 26; x < 31; x += 2) put(x, 5, S[3]);
});
