// Pas Böceği: döşemeye gömülü altın devrenin üstünde gezer, ısırdığı yeri iletmeyen pasa çevirir.
// Kabuğu suya ve ateşe dayanır; devreden sökülüp çarpılınca kırılır. DOM'suzdur, node ile test edilir.
import { M } from './sim.js';
import { P, glow, hex, h2, bayer, pick, ramp } from './art.js';

const RUST = ramp('1c0a08 3c160c 66260f 94401a c2652a e09a4c'), BELLY = ramp('17100e 33241c 54402e 7a6244 a08a62');
const el = (u, v, cu, cv, ru, rv) => ((u - cu) / ru) ** 2 + ((v - cv) / rv) ** 2;
// u ileri, v yukarı. Bölge: 1 kabuk, 2 göğüs, 3 baş
const CELLS = [];
for (let v = -6; v <= 6; v++) for (let u = -9; u <= 9; u++) {
  const p = el(u, v, -2, 0, 7.4, 5.6) < 1 ? 1 : el(u, v, 4.6, 0, 3, 4.3) < 1 ? 2 : el(u, v, 7.6, 0, 2, 2.6) < 1 ? 3 : 0; if (p) CELLS.push({ u, v, p });
}
const has = new Set(CELLS.map(c => c.u + ',' + c.v)); for (const c of CELLS) c.e = !has.has(c.u + ',' + (c.v - 1)) || !has.has((c.u - 1) + ',' + c.v) ? -1 : !has.has(c.u + ',' + (c.v + 1)) ? 1 : 0;
// kabuktaki devre deseni
const TRACE = new Set(['-6,2', '-5,2', '-4,3', '-3,3', '-2,3', '-1,2', '0,2', '-6,-2', '-5,-2', '-4,-3', '-3,-3', '-2,-3', '-1,-2', '0,-2']);
export const BITES = 7, CRACK = 2.6;

export class Bocek {
  // path[x]: devrenin o sütundaki satırı; x0..x1 kesintisiz parça
  constructor(sim, { path, x0, x1, floor, x }) {
    this.sim = sim; this.path = path; this.x0 = x0 + 10; this.x1 = x1 - 10; this.floor = floor; this.hx = Math.max(this.x0, Math.min(this.x1, x)); this.grip = 34; this.eat = []; this.t = (x * 7) | 0; this.seen = 0;
    this.spawn(260 + sim.rnd() * 420);
  }
  spawn(rest) { this.state = 'uyku'; this.rest = rest; this.x = this.hx; this.y = this.path[Math.round(this.x)] || this.floor + 14; this.face = this.sim.rnd() < 0.5 ? -1 : 1; this.vx = this.vy = 0; this.n = 0; this.bites = 0; this.tug = 0; this.cold = 0; this.rot = 0; this.held = false; this.out = true; this.goal = this.x; this.ph = 0; }
  get alive() { return this.state !== 'yok'; }
  get awake() { return this.alive && this.state !== 'uyku'; }
  get clings() { return this.state === 'uyku' || this.state === 'gez' || this.state === 'kemir'; }
  get box() { return { x0: this.x - 8, x1: this.x + 8, y0: this.y - 6, y1: this.y + 6 }; }
  near(x, y, m = 0) { const b = this.box; return x > b.x0 - m && x < b.x1 + m && y > b.y0 - m && y < b.y1 + m; }
  hit(x, y) { const s = this.sim; x = Math.round(x); y = Math.round(y); for (let v = -4; v <= 4; v += 2) for (let u = -6; u <= 6; u += 2) if (s.solid(x + u, y + v)) return true; return false; }

  grab() { this.state = 'tut'; this.n = 0; this.out = false; this.tug = 0; this.popped = true; }
  fling(vx, vy) { this.state = 'uc'; this.n = 0; this.soft = !vx && !vy; this.vx = vx; this.vy = vy; this.out = !this.hit(this.x, this.y); }
  // Elektrik ya da yakın patlama: devreden fırlar, sırtüstü düşer.
  pop(vx = 0) { if (!this.alive) return; this.state = 'uc'; this.n = 0; this.out = false; this.vx = vx || (this.sim.rnd() - 0.5) * 1.6; this.vy = -3.3; this.popped = true; this.soft = true; }
  freeze() { if (this.alive) this.cold = 260; }
  knock(x, y, r) {
    if (!this.alive) return; const d = Math.hypot(this.x - x, this.y - y); if (d > r * 2.2) return;
    if (d < r * (this.state === 'ters' || this.cold ? 1.5 : 0.9)) return this.die(); this.pop(Math.sign(this.x - x) * 1.8);
  }
  // Yuttuğu altını geri verir: ısırdığı yerler yeniden iletir.
  mend() {
    const s = this.sim; let n = 0; for (const i of this.eat) if (s.mat[i] === M.RUST) { const x = i % s.W, y = (i / s.W) | 0; s.put(x, y, s.orig[i], s.origCol[i]); n++; if (s.rnd() < 0.3) s.emit(x, y, (s.rnd() - 0.5) * 0.8, -0.4 - s.rnd(), M.EMBER, glow(P.gold[4 + (s.rnd() * 2 | 0)]), 50, 2); }
    this.eat = []; return n;
  }
  die() {
    if (!this.alive) return; const s = this.sim, cl = this.clings;
    for (const c of CELLS) s.emit(Math.round(this.x + c.u), Math.round(this.y - c.v), (s.rnd() - 0.5) * 3.2, -s.rnd() * 2.4, M.RUBBLE, pick(RUST, 0.35 + c.v * 0.06 + s.rnd() * 0.3, c.u + 9, c.v + 9), 300, cl ? 1 : 0);
    this.fixed = this.mend(); this.state = 'yok'; this.rest = 2600; this.died = true; this.held = false; this.tug = 0;
  }

  bite() {
    const s = this.sim, X = Math.round(this.x + this.face * 9), Y = this.path[X]; let n = 0; if (!Y) return 0;
    this.eat = this.eat.filter(i => s.mat[i] === M.RUST);
    for (let y = Y - 5; y <= Y + 6; y++) for (let x = X - 1; x <= X + 1; x++) { if (!s.inside(x, y)) continue; const i = y * s.W + x; if (s.mat[i] !== M.GOLD) continue; s.put(x, y, M.RUST, pick(RUST, 0.45 + h2(x, y) * 0.35, x, y)); s.bruise(x, y); this.eat.push(i); n++; }
    for (let q = 0; q < 5 && n; q++) s.emit(X, Y, (s.rnd() - 0.5) * 1.8, -s.rnd() * 1.4, M.EMBER, glow(P.gold[4 + (s.rnd() * 2 | 0)]), 16, 1);
    this.bites++; return n;
  }

  step() {
    const s = this.sim; this.t++; this.woke = this.bit = this.died = this.cracked = false; if (this.seen > 0) this.seen--; if (this.cold > 0) this.cold--;
    if (!this.alive) { if (--this.rest <= 0) this.spawn(500 + s.rnd() * 500); return; }
    this.n++; if (this.held) return;
    if (this.clings) {
      const X = Math.round(this.x), Y = Math.round(this.y);
      for (let u = -6; u <= 6; u += 3) for (let v = -2; v <= 2; v++) if (s.inside(X + u, Y + v) && s.charge[(Y + v) * s.W + X + u]) return this.pop();
      if (this.tug > 0) { if (this.pt === this.tug) this.tug = 0; this.pt = this.tug; if (this.tug) { if (this.state === 'uyku') { this.state = 'gez'; this.woke = true; this.n = 0; this.goal = this.x; } return; } }      // çekilirken tutunur
      if (this.state === 'uyku') { if (--this.rest <= 0) { this.state = 'gez'; this.n = 0; this.woke = true; this.bites = 0; this.aim(); } return; }
      if (this.cold) return;
      if (this.state === 'gez') {
        const d = this.goal - this.x; if (this.n < 50) return;                            // yarıktan çıkış
        if (Math.abs(d) < 0.6) { this.state = 'kemir'; this.n = 0; return; }
        this.face = Math.sign(d); this.x += this.face * 0.42; this.ph += 0.42; const T = this.path[Math.round(this.x)]; if (T) this.y += Math.sign(T + 0.5 - this.y) * Math.min(0.5, Math.abs(T + 0.5 - this.y));
      } else if (this.n >= 80) { this.bit = this.bite() > 0; if (this.bites >= BITES) { this.state = 'uyku'; this.rest = 1300 + s.rnd() * 900; this.hx = this.x; } else { this.state = 'gez'; this.n = 50; this.aim(); } }
      return;
    }
    if (this.state === 'uc') return this.fly();
    // sırtüstü: karnı açıkta
    const b = this.box; let fire = 0; for (let y = Math.round(b.y0) - 1; y <= b.y1 + 1; y++) for (let x = Math.round(b.x0); x <= b.x1; x++) { if (!s.inside(x, y)) continue; const i = y * s.W + x; if (s.mat[i] === M.FIRE || s.mat[i] === M.LAVA) fire++; }
    for (let k = 0; k < s.pn; k++) if (!s.pfx[k] && (s.pm[k] === M.FIRE || s.pm[k] === M.LAVA) && this.near(s.px[k], s.py[k])) fire++;
    if (fire > 3) return this.die();
    if (!this.hit(this.x, this.y + 1)) { this.state = 'uc'; this.vx = this.vy = 0; this.soft = true; return; }
    if (this.n > 300 && !this.cold) this.dig();
  }
  aim() { const d = 16 + this.sim.rnd() * 26; let g = this.x + this.face * d; if (g < this.x0 || g > this.x1) { this.face *= -1; g = this.x + this.face * d; } this.goal = Math.max(this.x0, Math.min(this.x1, g)); }
  // Döner, zemine gömülüp devreye geri iner; devrenin dışına düştüyse yuvasında yeniden belirir.
  dig() { const X = Math.round(this.x), T = this.path[X]; if (T && X >= this.x0 && X <= this.x1 && T - this.y < 40 && T > this.y) { this.y = T + 0.5; this.state = 'gez'; this.n = 0; this.aim(); } else { this.state = 'yok'; this.rest = 500; this.mend(); } }

  fly() {
    const s = this.sim; this.vy = Math.min(6, this.vy + 0.14); this.rot += Math.abs(this.vx) * 0.09 + 0.05;
    if (!this.out) { this.x += this.vx; this.y += this.vy; if (!this.hit(this.x, this.y)) this.out = true; else if (this.n > 24) { for (let q = 0; q < 60 && this.hit(this.x, this.y); q++) this.y--; this.out = true; } return; }      // zeminin içinden dışarı
    const v = Math.hypot(this.vx, this.vy), n = Math.max(1, Math.ceil(v));
    for (let q = 0; q < n; q++) {
      const nx = this.x + this.vx / n, ny = this.y + this.vy / n;
      if (nx < 9 || nx > s.W - 10 || this.hit(nx, ny)) {
        if (!this.soft && v > (this.cold ? 1 : CRACK)) { this.cracked = true; return this.die(); }
        const side = nx < 9 || nx > s.W - 10 || this.hit(nx, this.y); if (side) { this.vx *= -0.4; if (this.hit(this.x, ny)) this.vy = 0; if (Math.abs(this.vy) > 0.2 || !this.hit(this.x, this.y + 1)) return; }
        else if (this.vy < 0) { this.vy = 0; return; }
        this.state = 'ters'; this.n = 0; this.vx = this.vy = 0; this.soft = false; this.rot = 0; return;
      }
      this.x = nx; this.y = ny;
    }
    if (this.y > this.floor + 60) { this.mend(); this.state = 'yok'; this.rest = 700; }
  }

  draw(put, lum) {
    if (!this.alive) return; const f = this.face, t = this.t, cl = this.clings, sleep = this.state === 'uyku', X = Math.round(this.x), Y = Math.round(this.y);
    if (sleep && !this.seen) { if ((t + X * 5) % 260 < 12) { put(X + 6 * f, Y - 1, RUST[5]); put(X + 6 * f, Y + 1, RUST[5]); } return; }
    const belly = this.state === 'ters', fade = this.state === 'gez' && this.n < 50 ? this.n / 50 : 1, jit = this.tug ? (t & 2) - 1 : 0, chew = this.state === 'kemir' ? Math.sin(t * 0.5) : 0.4;
    const spin = this.state === 'uc' ? Math.round(this.rot / 0.785) * 0.785 : this.state === 'tut' ? Math.round(Math.sin(t * 0.1) * 2) * 0.4 : 0, co = Math.cos(spin), si = Math.sin(spin);
    const at = (u, v, c) => { const a = u * co - v * si, b = u * si + v * co, x = Math.round(X + a * f) + jit, y = Math.round(Y - b); if (fade < 1 && bayer(x, y) > fade) return; put(x, y, c); if (spin && (Math.round(spin / 0.785) & 1)) put(x + 1, y, c); };
    // bacaklar
    const go = this.state === 'gez' && this.n > 50 ? 1 : 0, wig = !cl ? 1 : this.tug ? 0.6 : 0;
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { const base = -5 + k * 4.4, a = go ? Math.sin(this.ph * 1.5 + k * 2.1 + (s > 0 ? 0 : 3.1)) * 2 : wig ? Math.sin(t * 0.5 + k * 1.7 + s) * 2.2 * wig : 0; for (let q = 0; q < 5; q++) at(Math.round(base + (k - 1) * q * 0.5 + a * q / 4), s * (4 + q - (q === 4 ? 1 : 0)), q < 2 ? RUST[1] : RUST[q === 4 ? 4 : 2]); }
    for (const c of CELLS) {
      let v = 0.52 + c.v * 0.055 + (c.p === 1 ? -0.02 * (c.u + 2) : 0.05) + c.e * 0.3 + (h2(c.u, c.v) - 0.5) * 0.16, col;
      if (belly) col = pick(BELLY, v + ((c.u + 9) % 3 === 0 ? -0.22 : 0.06), c.u + 9, c.v + 9);
      else if (c.p === 1 && c.v === 0) col = RUST[0]; else if (c.p === 1 && TRACE.has(c.u + ',' + c.v)) col = this.state === 'kemir' && (c.u + (t >> 2) + 90) % 7 < 2 ? glow(P.gold[6]) : P.gold[4];
      else col = pick(RUST, v, c.u + 9, c.v + 9);
      if (this.cold && bayer(c.u + 9, c.v + 9) < 0.4) col = P.water[5]; if (this.seen > 0 && c.e && bayer(X + c.u, Y + c.v) < 0.8) col = glow(hex('ff5a48'));
      at(c.u, c.v, col);
    }
    for (const s of [-1, 1]) { at(8, s * 2, glow(hex(sleep ? '7a2a14' : 'ffd070'))); const o = 1 + chew; at(9, s * Math.round(1 + o), RUST[4]); at(10, s * Math.round(1 + o), RUST[5]); at(11, s * Math.round(o * 0.7 + 0.3), RUST[5]); }
    if (!sleep) lum(X + 8 * f, Y, 0.4, 0.24, 0.1);
    if (cl && !sleep) lum(X, Y, 0.55, 0.36, 0.2);
  }
}
