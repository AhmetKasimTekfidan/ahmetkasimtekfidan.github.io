// Kurum: yanan mumu söndürmeye gelen is yaratığı. Gövdesi gerçek kömür ve kül hücreleridir;
// su hücreleri koparır, ateş kızdırıp hızlandırır. DOM'suzdur, node ile test edilir.
import { M, KIND, STATIC, POWDER, LIQUID } from './sim.js';
import { P, glow, hex, h2, bayer, pick } from './art.js';

const BODY = [
  '..rr.........', '.rcckrr......', '.r.rccccr....', '...rcccccr...', '..rccccccck..', '..rccckkkkck.', '.rccckkEEkkk.', '.rcckkEEEEkk.',
  '.rccckkEEkkk.', 'rccccckmmkck.', 'rcccccccccck.', 'rccccckccccck', 'rcccckccccck.', '.rccckcccck..', '.kcckcccckk..', '..kc.kcc.k...',
];
const BH = BODY.length, LEG = 3, HW = 4, HH = 11, POLE = 33;
const COL = { r: P.rock[6], c: P.coal[3], k: P.coal[1], m: P.blood[2], E: glow(hex('ff8a2a')) };
const CELLS = []; BODY.forEach((r, j) => [...r].forEach((c, i) => { if (c !== '.') CELLS.push({ i: i - 6, j: BH - 1 - j + LEG, c }); }));
const REACH = 7;                                     // muma bu kadar yaklaşınca durur

// Mumun iki yanında, zemini kesintisiz yürünebilen en uzak saklanma yerleri.
export function lairs(sim, c, small) {
  const out = [], min = small ? 24 : 44, max = small ? 70 : 150;
  for (const d of [-1, 1]) {
    let far = 0;
    for (let q = 1; q <= max; q++) {
      const x = c.x + d * q; if (x < 8 || x > sim.W - 9 || KIND[sim.at(x, c.y)] !== STATIC) break;
      let bad = false; for (let j = 1; j < 16 && !bad; j++) { const m = sim.at(x, c.y - j), k = KIND[m]; if (m === M.CARD || k === LIQUID || (k === STATIC && j > 5)) bad = true; }
      if (bad) break; far = q;
    }
    if (far - 6 >= min) out.push(c.x + d * (far - 6));
  }
  return out;
}

export class Kurum {
  constructor(sim, { x, candle, seed = 1 }) {
    this.sim = sim; this.candle = candle; this.hx = this.x = x; this.y = candle.y - 1; this.vx = 0; this.vy = 0; this.face = candle.x > x ? 1 : -1;
    this.grip = 12; this.held = false; this.seed = seed; this.t = seed * 97; this.ph = 0; this.raise = 0; this.seen = 0; this.spawn(360 + sim.rnd() * 480);
  }
  spawn(rest) { this.on = new Uint8Array(CELLS.length).fill(1); this.left = CELLS.length; this.state = 'uyku'; this.rest = rest; this.hot = this.stun = this.slow = this.stuck = this.raise = 0; this.x = this.hx; this.y = this.candle.y - 1; this.vx = this.vy = 0; }
  get alive() { return this.state !== 'yok'; }
  get awake() { return this.state === 'yuru' || this.state === 'sondur' || this.state === 'don'; }
  get box() { return { x0: this.x - 6, x1: this.x + 6, y0: this.y - BH - LEG, y1: this.y }; }

  near(x, y, m) { const b = this.box; return x > b.x0 - m && x < b.x1 + m && y > b.y0 - m && y < b.y1 + m; }
  hit(x, y) { const s = this.sim; x = Math.round(x); y = Math.round(y); for (let j = 0; j < HH; j++) for (let i = -HW; i <= HW; i += 2) if (s.solid(x + i, y - j)) return true; return false; }

  // n hücre kopar; kopan hücreler dünyaya kömür/kül olarak düşer.
  hurt(n, push = 0) {
    if (!this.alive) return;
    const s = this.sim;
    for (let q = 0; q < n && this.left > 0; q++) {
      let k = (s.rnd() * CELLS.length) | 0; while (!this.on[k]) k = (k + 1) % CELLS.length;
      this.shed(k, push);
    }
    if (this.left < CELLS.length * 0.45) this.die(push);
  }
  shed(k, push) {
    const s = this.sim, c = CELLS[k]; this.on[k] = 0; this.left--;
    s.emit(Math.round(this.x + c.i * this.face), Math.round(this.y - c.j), push + (s.rnd() - 0.5) * 1.4, -0.4 - s.rnd() * 1.2, c.c === 'r' ? M.ASH : M.COAL, c.c === 'E' ? P.coal[3] : COL[c.c], 400);
  }
  die(push = 0) {
    if (!this.alive) return;
    for (let k = 0; k < CELLS.length; k++) if (this.on[k]) this.shed(k, push);
    this.state = 'yok'; this.rest = 2400; this.raise = 0; this.seen = 0; this.died = true;
  }
  knock(x, y, r) {
    if (!this.alive) return; const d = Math.hypot(this.x - x, this.y - 7 - y), e = Math.sign(this.x - x) || 1; if (d > r * 3.5) return;
    if (d < r * 1.4) return this.die(e * 1.5);
    const k = 1 - d / (r * 3.5); this.vx += e * 2.4 * k; this.vy -= 2.6 * k; this.raise = 0; this.hurt((14 * k) | 0, e);
  }

  // Çekim: yakalanır, fırlatılınca çarptığı yerde dağılır.
  grab() { this.wake(); this.raise = 0; }
  fling(vx, vy) { this.vx = vx; this.vy = vy; this.ground = false; this.stun = 70; this.flung = 90; }
  smash() { const v = Math.hypot(this.vx, this.vy); if (this.flung > 0 && v > 2.6) { this.flung = 0; this.die(Math.sign(this.vx) * -0.6); } }

  freeze() { if (!this.alive) return; this.wake(); this.hot = 0; this.raise = 0; this.stun = Math.max(this.stun, 200); }

  // Çevredeki su, ateş, elektrik.
  feel() {
    const s = this.sim, b = this.box, X0 = Math.round(b.x0), X1 = Math.round(b.x1), Y0 = Math.round(b.y0), Y1 = Math.round(b.y1); let wet = 0, fire = 0, zap = 0;
    for (let y = Y0; y <= Y1 + 1; y++) for (let x = X0; x <= X1; x++) {
      if (!s.inside(x, y)) continue; const i = y * s.W + x, m = s.mat[i];
      if (m === M.WATER && wet < 6) { s.put(x, y, M.AIR, 0); s.bruise(x, y); wet++; } else if (m === M.FIRE || s.life[i] && KIND[m] === POWDER) fire++; else if (m === M.LAVA) return this.die();
      if (s.charge[i]) zap++;
    }
    for (let k = 0; k < s.pn; k++) if (!s.pfx[k] && s.px[k] > X0 && s.px[k] < X1 && s.py[k] > Y0 && s.py[k] < Y1) { if (s.pm[k] === M.WATER) { s.pl[k] = 1; wet++; } else if (s.pm[k] === M.FIRE) fire++; else if (s.pm[k] === M.LAVA) return this.die(); }
    if (wet) { if (this.hot) { this.hot = 0; for (let q = 0; q < 6; q++) s.pour(Math.round(this.x + (s.rnd() - 0.5) * 10), Math.round(this.y - 14 - s.rnd() * 4), M.STEAM); } this.slow = 40; this.raise = Math.max(0, this.raise - 6); this.wake(); this.hurt(Math.min(6, wet)); }
    else if (fire > 1) { this.hot = 260; this.wake(); }
    if (zap && !this.stun && this.alive) { this.stun = 110; this.raise = 0; this.wake(); this.hurt(10); }
  }
  wake() { if (this.state === 'uyku') { this.state = this.candle.lit ? 'yuru' : 'don'; this.stuck = 0; } }

  step() {
    const s = this.sim, c = this.candle; this.t++; this.woke = this.snuffed = this.died = false; if (this.seen > 0) this.seen--;
    if (!this.alive) { if (--this.rest <= 0) this.spawn(600 + s.rnd() * 600); return; }
    this.feel(); if (!this.alive) return; if (this.held) { this.stun = Math.max(this.stun, 20); return; } if (this.flung > 0) this.flung--;
    if (this.hot > 0) { this.hot--; if (this.t % 5 === 0) s.emit(Math.round(this.x + (s.rnd() - 0.5) * 9), Math.round(this.y - 14), (s.rnd() - 0.5) * 0.5, -0.4, M.EMBER, glow(P.gold[4]), 40, 2); }
    if (this.slow > 0) this.slow--; if (this.stun > 0) this.stun--;
    let want = 0;
    if (this.state === 'uyku') {
      if (this.left < CELLS.length && this.t % 24 === 0) { const k = this.on.indexOf(0); this.on[k] = 1; this.left++; }     // uykuda yavaşça toparlanır
      if (c.lit && --this.rest <= 0) { this.state = 'yuru'; this.stuck = 0; this.woke = true; }
    }
    else if (!this.stun) {
      if (this.state === 'don') {
        if (c.lit && this.stuck < 1 && this.rest <= 0) this.state = 'yuru';
        want = Math.sign(this.hx - this.x); if (Math.abs(this.hx - this.x) < 3 || this.stuck > 500) { this.state = 'uyku'; this.rest = 1500 + s.rnd() * 900; this.hx = this.x; want = 0; }
      } else if (!c.lit) { this.state = 'don'; this.raise = 0; this.rest = 1; this.stuck = 0; }
      else {
        const dx = c.x - this.x;
        if (Math.abs(dx) > REACH + 3) { this.state = 'yuru'; this.raise = 0; want = Math.sign(dx); if (this.stuck > 420) { this.state = 'don'; this.rest = 1; this.stuck = 0; } }
        else { this.state = 'sondur'; this.face = Math.sign(dx) || this.face; if (this.ground) this.raise += this.hot ? 2 : 1; if (this.raise >= 110) { this.snuffed = true; this.raise = 0; this.state = 'don'; this.rest = 1; this.stuck = 0; } }
      }
    }
    if (want) this.face = want;
    const top = (this.hot ? 1.15 : 0.45) * (this.slow ? 0.45 : 1);
    this.move(want, top);
  }

  move(want, top) {
    if (this.hit(this.x, this.y)) for (let u = 0; u < 26 && this.hit(this.x, this.y); u++) this.y--;        // gömüldüyse yukarı çık
    if (this.ground) this.vx += (want * top - this.vx) * 0.25; else this.vx *= 0.99;
    const px = this.x; let r = Math.abs(this.vx); const sx = Math.sign(this.vx);
    while (r > 0) {
      const d = Math.min(1, r) * sx; r -= 1; let ok = false;
      if (this.x + d < 7 || this.x + d > this.sim.W - 8) { this.vx = 0; break; }
      if (this.ground && !this.drop(this.x + d * 5)) { this.vx = 0; break; }                                 // uçurumun kenarında dur
      for (let up = 0; up <= (this.ground ? 5 : 1); up++) if (!this.hit(this.x + d, this.y - up)) { this.x += d; this.y -= up; ok = true; break; }
      if (!ok && this.flung) this.smash(); if (!this.alive) return;
      if (!ok) { if (this.ground && want) { this.vy = -2.9; this.vx = want * 0.9; this.ground = false; } else this.vx = 0; break; }
    }
    if (want && Math.abs(this.x - px) < 0.1) this.stuck += 2; else if (this.stuck > 0 && this.ground) this.stuck--;
    this.ph += Math.abs(this.x - px) * 0.45;
    this.vy = Math.min(3.6, this.vy + 0.17); this.ground = false; r = Math.abs(this.vy); const sy = Math.sign(this.vy);
    while (r > 0) { const d = Math.min(1, r) * sy; r -= 1; if (this.hit(this.x, this.y + d)) { this.smash(); if (!this.alive) return; if (sy > 0) { this.ground = true; this.y = Math.round(this.y); } this.vy = 0; break; } this.y += d; }
    if (this.y > this.candle.y + 40) { this.state = 'yok'; this.rest = 900; }                                 // açıklıktan düştüyse yuvasında yeniden toplanır
  }
  drop(x) { const s = this.sim, Y = Math.round(this.y); x = Math.round(x); for (let j = -4; j < 14; j++) if (s.solid(x, Y + j)) return true; return false; }

  draw(put, lum) {
    if (!this.alive) return;
    const X = Math.round(this.x), f = this.face, sleep = this.state === 'uyku', shown = !sleep || this.seen > 0;
    if (!shown) { if ((this.t + this.seed * 71) % 300 < 10) for (const c of CELLS) if (c.c === 'E' && c.i < 4) put(X + c.i * f, Math.round(this.y) - c.j + 2, glow(hex('a8481a'))); return; }
    const run = Math.abs(this.vx) > 0.1 && this.ground, bob = run ? Math.round(Math.abs(Math.sin(this.ph))) : Math.round(Math.sin(this.t * 0.06) * 0.5 + 0.5), jit = this.stun ? (this.t & 2) - 1 : 0, Y = Math.round(this.y) - bob + (sleep ? 2 : 0);
    if (!sleep) {
      for (const [o, q] of [[-3, 0], [2, Math.PI]]) { const a = run ? Math.sin(this.ph + q) * 2.2 : 0; for (let j = 0; j < 4; j++) { const x = X + Math.round((o + a * (1 - j / 4)) * f); put(x, Math.round(this.y) - j, P.coal[1]); put(x + 1, Math.round(this.y) - j, P.coal[3]); } put(X + Math.round((o + a + 1) * f), Math.round(this.y), P.coal[4]); }
      // mum söndürücü: uzun sap, ucunda pirinç külah
      const up = Math.min(1, this.raise / 34), hx = X + f * 5, hy = Y - 7, L = 14 + up * (POLE - 19), tx = this.raise ? hx + (this.candle.x - hx) * up : hx - f * 6, ty = this.raise ? hy - L - 4 * up : hy - 15;
      const n = Math.ceil(Math.hypot(tx - hx, ty - hy)); for (let q = -5; q <= n; q++) { const k = q / n, x = Math.round(hx + (tx - hx) * k), y = Math.round(hy + (ty - hy) * k); put(x, y, P.wood[4]); put(x + 1, y, P.wood[1]); }
      for (let j = 0; j < 6; j++) for (let i = -Math.ceil(j * 0.6); i <= Math.ceil(j * 0.6); i++) put(Math.round(tx) + i, Math.round(ty) - 5 + j + (this.raise > 60 ? 2 : 0), P.gold[i < 0 ? 5 : j === 5 ? 2 : 3]);
    }
    const heat = this.hot / 260, zap = this.stun > 70;
    CELLS.forEach((c, k) => {
      if (!this.on[k]) return; const x = X + c.i * f + jit, y = Y - c.j; let v = c.c === 'c' ? pick(P.coal, 0.7 - c.i * 0.055 + c.j * 0.012 + (h2(c.i, c.j) - 0.5) * 0.2, c.i + 9, c.j) : COL[c.c];
      if (c.c === 'E') v = this.stun ? glow(P.cold[6]) : sleep ? glow(hex('a8481a')) : this.hot ? glow(hex('fff0a0')) : v;
      else if (zap && bayer(x + this.t, y) > 0.7) v = glow(hex('b8f0ff'));
      else if (heat > 0 && h2(c.i, c.j, this.t >> 3) < heat * 0.55) v = glow(hex(h2(c.i, c.j, 3) > 0.5 ? 'f06a1c' : 'c03a14'));
      else if (this.seen > 0 && (c.c === 'r' || c.c === 'k') && bayer(x, y) < this.seen / 200) v = glow(hex('ff5a48'));
      put(x, y, v);
    });
    lum(X + 3 * f, Y - 9, 0.55 + heat * 0.7, 0.3 + heat * 0.3, 0.14 + heat * 0.06);
  }
}
export const KURUM_CELLS = CELLS.length;
