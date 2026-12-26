// Cüruf Golemi: gövdesi erimiş metaldir. Su ve buz değdiği hücreyi taşlaştırır; yalnızca taş hücre patlayıp kırılır.
// Uyandırılmadıkça lavda uyur. DOM'suzdur, node ile test edilir.
import { M, KIND } from './sim.js';
import { P, glow, hex, h2, vn, bayer, pick, ramp } from './art.js';

const GONE = 0, HOT = 1, STONE = 2, BW = 60, BH = 62;
const CRUST = ramp('1a0a08 2e120c 4a1c10 6e2a14 9a3c18'), FLOW = ['c03a14', 'f06a1c', 'ffa030', 'ffd050', 'fff0a0'].map(c => glow(hex(c)));
const ell = (u, v, cu, cv, ru, rv) => ((u - cu) / ru) ** 2 + ((v - cv) / rv) ** 2 < 1;
const cap = (u, v, ax, ay, bx, by, r) => { const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((u - ax) * dx + (v - ay) * dy) / (dx * dx + dy * dy))); return Math.hypot(u - ax - dx * t, v - ay - dy * t) < r; };
// u ileri, v yukarı. Bölge: 1 gövde, 2 baş (pota), 3 ön kol, 4 arka kol, 5 ön bacak, 6 arka bacak
function part(u, v) {
  const n = (vn(u + 90, v + 40, 5, 3) - 0.5) * 2.4; u += n * 0.6; v += n * 0.5;
  if (v > 46 && v < 59 && Math.abs(u - 5) < 5 + (v - 46) * 0.36) return 2;
  if (cap(u, v, 18, 38, 23, 20, 5.2) || ell(u, v, 23, 14, 6.6, 7)) return 3;
  if (cap(u, v, -17, 38, -22, 22, 5) || ell(u, v, -22, 15, 6, 6.6)) return 4;
  if (ell(u, v, 0, 33, 18, 15) || ell(u, v, 14, 39, 9, 8) || ell(u, v, -13, 40, 10, 8)) return 1;
  if (v >= 0 && v < 24 && Math.abs(u - 9) < 5.6 + Math.max(0, 5 - v) * 0.5) return 5;
  if (v >= 0 && v < 24 && Math.abs(u + 9) < 5.4 + Math.max(0, 5 - v) * 0.5) return 6;
  return 0;
}

export class Golem {
  constructor(sim, { x, floor, x0, x1, k = 1 }) {
    this.sim = sim; this.k = k; this.floor = floor; this.home = this.x = x; this.y = floor - 1; this.w = Math.round(BW * k); this.h = Math.round(BH * k);
    this.x0 = x0; this.x1 = x1; this.cells = []; this.map = new Int16Array(this.w * this.h).fill(-1);
    for (let j = 0; j < this.h; j++) for (let i = 0; i < this.w; i++) { const u = (i - this.w / 2 + 0.5) / k, v = (j + 0.5) / k, p = part(u, v); if (!p) continue; this.map[j * this.w + i] = this.cells.length; this.cells.push({ i, j, p, u, v, core: ell(u, v, 3, 34, 5, 5), eye: p === 2 && v > 49.5 && v < 52.5 && (Math.abs(u - 4) < 1.6 || Math.abs(u - 9) < 1.4), lip: p === 2 && v > 56 }); }
    this.edge = this.cells.map(c => this.cell(c.i - 1, c.j) < 0 || this.cell(c.i, c.j + 1) < 0 ? 1 : this.cell(c.i + 1, c.j) < 0 || this.cell(c.i, c.j - 1) < 0 ? -1 : 0);
    this.t = 0; this.reset();
  }
  reset() { this.st = new Uint8Array(this.cells.length).fill(HOT); this.left = this.cells.length; this.stone = 0; this.core = this.cells.filter(c => c.core).length; this.state = 'uyku'; this.n = 0; this.face = 1; this.x = this.home; this.sink = 0.56; this.ph = 0; this.vx = 0; this.chill = 0; this.seen = 0; this.cool = 200; this.flinch = 0; this.quiet = 0; }
  cell(i, j) { return i < 0 || j < 0 || i >= this.w || j >= this.h ? -1 : this.map[j * this.w + i]; }
  get alive() { return this.state !== 'yok'; }
  get awake() { return this.alive && this.state !== 'uyku'; }
  get drop() { return Math.round(this.sink * this.h); }
  get box() { return { x0: this.x - this.w * 0.42, x1: this.x + this.w * 0.42, y0: this.y - this.h + this.drop, y1: this.y }; }
  get open() { return this.left < this.cells.length * 0.8; }                            // çekirdek ancak kabuk kırılınca açığa çıkar
  get hp() { return Math.max(0, (this.left / this.cells.length - 0.5) * 2); }
  near(x, y, m = 0) { const b = this.box; return x > b.x0 - m && x < b.x1 + m && y > b.y0 - m && y < b.y1 + m; }
  // Dünya noktasından gövde hücresine
  local(x, y) { return this.cell(Math.floor((x - this.x) * this.face + this.w / 2), Math.floor(this.y - y + this.drop)); }
  pos(c) { return [Math.round(this.x + (c.i - this.w / 2 + 0.5) * this.face), Math.round(this.y - c.j + this.drop)]; }

  wake() { if (this.state === 'uyku') { this.state = 'kalk'; this.n = 0; this.rose = true; } this.quiet = 0; }

  // Noktanın çevresindeki kızgın hücreleri taşlaştır.
  quench(x, y, r) {
    const li = Math.floor((x - this.x) * this.face + this.w / 2), lj = Math.floor(this.y - y + this.drop); let n = 0;
    for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { if (a * a + b * b > r * r + 1) continue; const k = this.cell(li + a, lj + b); if (k >= 0 && this.st[k] === HOT && (this.open || !this.cells[k].core)) { this.st[k] = STONE; this.stone++; n++; } }
    if (n) { this.wake(); if (this.sim.rnd() < 0.3) this.sim.emit(Math.round(x), Math.round(y), (this.sim.rnd() - 0.5) * 0.6, -0.8, M.STEAM, P.cold[6], 40, 2); }
    return n;
  }
  frost(x, y, r) { const n = this.quench(x, y, r); if (n || this.near(x, y, r)) { this.chill = 320; this.wake(); } return n; }

  // Patlama: yalnızca taş hücreleri koparır. Kopan sayıyı döner.
  knock(x, y, r) {
    if (!this.alive || !this.near(x, y, r * 1.3)) return 0;
    const s = this.sim, R = r * 0.82 * Math.max(0.7, this.k); let n = 0, hot = 0; this.wake();
    this.cells.forEach((c, k) => {
      if (this.st[k] === GONE) return; const [px, py] = this.pos(c), d = Math.hypot(px - x, py - y); if (d > R) return;
      if (this.st[k] === HOT) { hot++; if (s.rnd() < 0.05) s.emit(px, py, (px - x) * 0.12, -1 - s.rnd() * 1.5, M.EMBER, FLOW[1 + (s.rnd() * 3 | 0)], 40, 1); return; }
      this.st[k] = GONE; this.left--; this.stone--; if (c.core) this.core--; n++;
      if (s.rnd() < 0.5) s.emit(px, py, (px - x) * 0.14 + (s.rnd() - 0.5), (py - y) * 0.1 - 1 - s.rnd() * 1.6, M.RUBBLE, pick(P.cold, 0.5, c.i, c.j), 400);
    });
    this.soft = hot > n * 2; if (n > 20) { this.flinch = 34; if (this.state === 'at' || this.state === 'vur') { this.state = 'yuru'; this.cool = 90; } }
    if (this.left < this.cells.length * 0.5 || this.core <= 0) this.die();
    return n;
  }
  die() {
    if (!this.alive) return; const s = this.sim;
    this.cells.forEach((c, k) => { if (this.st[k] === GONE) return; const [px, py] = this.pos(c); if (py < this.floor && s.rnd() < 0.6) s.emit(px, py, (s.rnd() - 0.5) * 2.6, -s.rnd() * 2.4, this.st[k] === HOT && s.rnd() < 0.12 ? M.LAVA : M.RUBBLE, this.st[k] === HOT ? undefined : pick(P.cold, 0.5, c.i, c.j), 500); });
    this.state = 'yok'; this.died = true; this.st.fill(GONE); this.left = 0;
  }

  feel() {
    const s = this.sim, b = this.box, X0 = b.x0 - 6, X1 = b.x1 + 6, r = this.k > 0.8 ? 3 : 2;
    for (let k = 0; k < s.pn; k++) { if (s.pfx[k] || (s.pm[k] !== M.WATER && s.pm[k] !== M.ICE)) continue; const x = s.px[k], y = s.py[k]; if (x < X0 || x > X1 || y < b.y0 || y >= this.floor) continue; const c = this.local(x, y); if (c < 0 || this.st[c] === GONE) continue; if (s.pm[k] === M.ICE) this.chill = Math.max(this.chill, 160); this.quench(x, y, r); s.pl[k] = 1; }
    for (let y = Math.max(0, Math.round(b.y0)); y < this.floor; y++) for (let x = Math.max(0, Math.round(X0)); x <= Math.min(s.W - 1, X1); x++) { const i = y * s.W + x, m = s.mat[i]; if (m !== M.WATER && m !== M.ICE) continue; const c = this.local(x, y); if (c < 0 || this.st[c] === GONE) continue; this.quench(x, y, r); s.put(x, y, M.STEAM, undefined, 50); s.bruise(x, y); }
  }
  get inLava() { return this.sim.at(Math.round(this.x), this.floor + 1) === M.LAVA || this.sim.at(Math.round(this.x), this.floor + 3) === M.LAVA; }

  // prey: {x,y} oyuncu ya da null
  step(prey) {
    this.t++; this.woke = !!this.rose; this.rose = this.died = this.stomp = this.threw = this.trod = false; if (this.seen > 0) this.seen--; if (!this.alive) return;
    this.feel(); if (this.state === 'uyku') return;
    const s = this.sim, frac = this.stone / Math.max(1, this.left); this.n++; this.quiet++;
    if (this.chill > 0) this.chill--; if (this.flinch > 0) this.flinch--; if (this.cool > 0) this.cool--;
    // iç ısı kabuğu yeniden eritir; lavda çok daha hızlı
    const rate = this.chill ? 0.12 : this.inLava ? 5 : 1; let q = rate * this.cells.length / 1500; q = Math.floor(q) + (s.rnd() < q % 1 ? 1 : 0);
    for (let a = 0; a < q * 3; a++) { const k = (s.rnd() * this.cells.length) | 0; if (this.st[k] === STONE) { this.st[k] = HOT; this.stone--; } }
    const pace = (this.chill ? 0.35 : 1) * (1 - Math.min(1, frac * 1.15)) * (this.flinch ? 0 : 1);
    if (this.state === 'kalk') { this.sink = Math.max(0, 0.56 * (1 - this.n / 100)); if (this.n >= 100) { this.sink = 0; this.state = 'yuru'; } return; }
    if (this.quiet > 2400) { this.state = 'yat'; this.quiet = 0; }                       // uzun süre rahat bırakılırsa yatağına döner
    if (this.state === 'yat') { const d = this.home - this.x; if (Math.abs(d) > 2) return this.walk(Math.sign(d), Math.max(0.3, pace)); this.sink = Math.min(0.56, this.sink + 0.006); if (this.sink >= 0.56) this.reset(); return; }
    const dx = prey ? prey.x - this.x : 0, far = Math.abs(dx), wind = pace < 0.12 ? 0 : 1;
    if (this.state === 'vur') { if (!wind && s.rnd() < 0.5) this.n--; if (this.n === 46) this.stomp = true; if (this.n > 70) { this.state = 'yuru'; this.cool = 110; } return; }
    if (this.state === 'at') { if (!wind && s.rnd() < 0.5) this.n--; if (this.n === 52) { this.threw = true; if (prey) this.lob(prey); } if (this.n > 74) { this.state = 'yuru'; this.cool = 210; } return; }
    if (prey) {
      if (far > 5) this.face = Math.sign(dx);
      if (!this.cool && wind) { if (far < this.w * 0.75 && prey.y > this.y - this.h * 0.8) { this.state = 'vur'; this.n = 0; return; } if (far < 260) { this.state = 'at'; this.n = 0; return; } }
      if (far > this.w * 0.45) this.walk(Math.sign(dx), pace); else this.vx = 0;
    } else {
      if (this.x <= this.x0 + 1) this.face = 1; else if (this.x >= this.x1 - 1) this.face = -1;
      if (!this.cool && this.k < 0.95 && wind) { this.state = 'vur'; this.n = 0; this.cool = 400; return; }
      this.walk(this.face, pace);
    }
  }
  walk(dir, pace) { const nx = Math.max(this.x0, Math.min(this.x1, this.x + dir * 0.42 * pace * (0.6 + this.k * 0.4))); this.vx = nx - this.x; this.x = nx; this.face = dir || this.face; const a = Math.sin(this.ph); this.ph += Math.abs(this.vx) * 0.22 / this.k; this.trod = a * Math.sin(this.ph) < 0; }
  lob(p) {
    const s = this.sim, ox = this.x + this.face * this.w * 0.36, oy = this.y - this.h * 0.95, T = Math.max(34, Math.min(74, Math.hypot(p.x - ox, p.y - oy) / 2.6));
    for (let k = 0; k < 13; k++) s.emit(Math.round(ox + (s.rnd() - 0.5) * 5), Math.round(oy + (s.rnd() - 0.5) * 5), (p.x - ox) / T + (s.rnd() - 0.5) * 0.22, (p.y - 12 - oy) / T - 0.07 * T + (s.rnd() - 0.5) * 0.22, M.LAVA, undefined, 260);
  }

  draw(put, lum) {
    if (!this.alive) return;
    const { k, face, h } = this, drop = this.drop, walk = Math.abs(this.vx) > 0.03 && this.state !== 'vur' && this.state !== 'at', t = this.t, X = this.x, sleep = this.state === 'uyku';
    const jit = this.flinch ? (t & 2) - 1 : this.state === 'kalk' ? ((t >> 1) & 1) : 0, bob = walk ? Math.round(Math.abs(Math.sin(this.ph)) * 2 * k) : Math.round(Math.sin(t * 0.03) * 0.7 * k);
    const up = this.state === 'vur' ? (this.n < 40 ? this.n / 40 : this.n < 46 ? 1 - (this.n - 40) / 5 : 0) : this.state === 'at' ? (this.n < 46 ? this.n / 46 : Math.max(0, 1 - (this.n - 46) / 10)) : 0;
    const legA = walk ? Math.max(0, Math.sin(this.ph)) * 5 * k : 0, legB = walk ? Math.max(0, -Math.sin(this.ph)) * 5 * k : 0;
    const order = [4, 6, 5, 1, 2, 3], lay = this.lay ||= order.map(p => this.cells.map((c, i) => i).filter(i => this.cells[i].p === p));
    let hx = 0, hy = 0, hn = 0;
    for (const list of lay) for (const i of list) {
      const s = this.st[i]; if (s === GONE) continue; const c = this.cells[i]; let ox = 0, oy = -bob;
      let u = c.i - this.w / 2 + 0.5, w = c.j, arm = false;
      if (c.p === 5) { oy = -legA; ox = legA ? 1 : 0; } else if (c.p === 6) { oy = -legB; ox = legB ? 1 : 0; }
      else if ((c.p === 3 || (c.p === 4 && this.state === 'vur')) && up > 0) { const g = c.p === 3 ? 1 : -1, a = up * 2.7 * g, su = 17 * g * k, sv = 38 * k, du = u - su, dv = w - sv; u = su + du * Math.cos(a) - dv * Math.sin(a); w = sv + du * Math.sin(a) + dv * Math.cos(a); arm = true; }      // omuzdan döner
      const x = Math.round(X + (u + ox) * face) + jit, y = Math.round(this.y - w + drop + oy); if (y >= this.floor + (sleep || this.sink ? 1 : 0)) continue;
      const e = this.edge[i], back = c.p === 4 || c.p === 6 ? 0.16 : 0, v = 0.5 - c.u * 0.008 * face + (c.v - 30) * 0.007 + (vn(c.u + 50, c.v, 6, 5) - 0.5) * 0.5 - back + e * 0.22; let col;
      if (s === STONE) col = e < 0 ? P.cold[1] : this.chill && bayer(x, y) < 0.22 ? P.water[5] : pick(P.stone, v + 0.12, c.i, c.j);
      else {
        const crack = Math.abs(vn(c.u + 20, c.v + 70, 8, 9) - 0.5), pulse = Math.sin(t * 0.05 + c.v * 0.12) * 0.015, wide = sleep ? 0.022 : 0.05 + pulse;
        if (c.lip) col = FLOW[1 + ((h2(c.i, c.j, t >> 3) * 3.4) | 0)]; else if (crack < wide) { col = FLOW[Math.min(4, ((1 - crack / wide) * 3.6) | 0)]; if ((i & 7) === 0) lum(x, y, 0.16, 0.065, 0.015); }
        else col = e < 0 ? CRUST[0] : pick(CRUST, v + 0.05, c.i, c.j);
      }
      if (c.eye) { col = sleep ? P.coal[0] : this.flinch ? P.coal[0] : glow(hex('fff6d8')); if (!sleep) { hx += x; hy += y; hn++; } }
      if (c.core && (this.seen > 0 || (s === HOT && !sleep))) { const d = Math.hypot(c.u - 3, c.v - 34); col = this.seen > 0 ? (d > 3.8 || bayer(x, y) < 0.4 ? glow(hex('ff5a48')) : col) : d < 2.6 + Math.sin(t * 0.1) ? FLOW[4] : FLOW[2]; }
      put(x, y, col); if (arm) put(x + face, y, col);                                   // dönünce delik kalmasın
    }
    if (hn) lum(hx / hn, hy / hn, 0.9, 0.6, 0.25);
    const heat = 1 - this.stone / Math.max(1, this.left); if (!sleep) for (const q of [0.35, 0.6, 0.85]) lum(X, this.y - h * q + drop, 0.75 * heat, 0.3 * heat, 0.07 * heat);
    if (this.awake && this.state !== 'kalk') {                                             // can çubuğu
      const w = Math.round(38 * k), x0 = Math.round(X) - w, y = Math.round(this.y - h - 9), fill = Math.round(w * 2 * this.hp);
      for (let i = -2; i <= w * 2 + 1; i++) for (let j = -1; j <= 3; j++) { const rim = i < 0 || i >= w * 2 || j < 0 || j > 2; put(x0 + i, y + j, rim ? P.gold[i === -2 || i === w * 2 + 1 ? 5 : 2] : i < fill ? glow(P.blood[j === 0 ? 5 : 4]) : P.coal[1]); }
    }
  }
}
