// Piksel simülasyonu: her hücre bir malzemedir (düşen kum hücresel otomatı).
// DOM'a dokunmaz; node ile test edilebilir.

export const M = {
  AIR: 0, STONE: 1, GOLD: 2, WOOD: 3, MOSS: 4, GLASS: 5, CARD: 6,
  SAND: 7, COAL: 8, ASH: 9, RUBBLE: 10, EMBER: 11,
  WATER: 12, OIL: 13, BLOOD: 14, LAVA: 15,
  FIRE: 16, SMOKE: 17, STEAM: 18, ICE: 19, RUST: 20,
};
const N = 21;
export const STATIC = 1, POWDER = 2, LIQUID = 3, GAS = 4;

export const KIND = new Uint8Array(N);
const DENS = new Uint8Array(N);
const FLAM = new Float32Array(N);   // tutuşma olasılığı
const HARD = new Float32Array(N);   // patlamaya direnç
const COND = new Uint8Array(N);     // iletken
const def = (m, kind, dens, flam = 0, hard = 0, cond = 0) => {
  KIND[m] = kind; DENS[m] = dens; FLAM[m] = flam; HARD[m] = hard; COND[m] = cond;
};
def(M.STONE, STATIC, 255, 0, 0.62);
def(M.GOLD, STATIC, 255, 0, 0.3, 1);
def(M.WOOD, STATIC, 255, 0.05, 0.15);
def(M.MOSS, STATIC, 255, 0.35, 0);
def(M.GLASS, STATIC, 255, 0, 0);
def(M.CARD, STATIC, 255, 0, 9);
def(M.ICE, STATIC, 255, 0, 0.08);
def(M.RUST, STATIC, 255, 0, 0.25);      // paslanmış devre: iletmez
def(M.SAND, POWDER, 150);
def(M.COAL, POWDER, 140, 0.03);
def(M.ASH, POWDER, 60);
def(M.RUBBLE, POWDER, 160);
def(M.EMBER, POWDER, 70);
def(M.WATER, LIQUID, 50, 0, 0, 1);
def(M.OIL, LIQUID, 40, 0.5);
def(M.BLOOD, LIQUID, 55, 0, 0, 1);
def(M.LAVA, LIQUID, 120);
def(M.FIRE, GAS, 1);
def(M.SMOKE, GAS, 2);
def(M.STEAM, GAS, 2);

const pack = (r, g, b) => ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
const DEFAULT_COL = new Uint32Array(N);
DEFAULT_COL[M.SAND] = pack(176, 142, 84);
DEFAULT_COL[M.COAL] = pack(26, 26, 32);
DEFAULT_COL[M.ASH] = pack(74, 70, 70);
DEFAULT_COL[M.RUBBLE] = pack(78, 68, 60);
DEFAULT_COL[M.EMBER] = pack(255, 140, 50);
DEFAULT_COL[M.WATER] = pack(38, 92, 104);
DEFAULT_COL[M.OIL] = pack(38, 30, 34);
DEFAULT_COL[M.BLOOD] = pack(134, 18, 24);
DEFAULT_COL[M.LAVA] = pack(255, 128, 28);
DEFAULT_COL[M.FIRE] = pack(255, 170, 60);
DEFAULT_COL[M.SMOKE] = pack(46, 42, 46);
DEFAULT_COL[M.STEAM] = pack(120, 134, 138);
DEFAULT_COL[M.ICE] = pack(150, 200, 214);
DEFAULT_COL[M.RUST] = pack(132, 58, 26);

const CS = 5;            // chunk 32x32
const MAXP = 4000;

export class Sim {
  constructor(W, H, seed = 0x9e3779b9) {
    this.W = W; this.H = H;
    const n = W * H;
    this.mat = new Uint8Array(n);
    this.col = new Uint32Array(n);
    this.life = new Uint8Array(n);
    this.stamp = new Uint8Array(n);
    this.charge = new Uint8Array(n);
    this.orig = new Uint8Array(n);
    this.origCol = new Uint32Array(n);
    this.CW = Math.ceil(W / 32); this.CH = Math.ceil(H / 32);
    this.act = new Uint8Array(this.CW * this.CH).fill(1);
    this.nxt = new Uint8Array(this.CW * this.CH);
    this.hurt = new Int32Array(this.CW * this.CH).fill(-1e9);
    this.t = 0;
    this.s = seed | 0 || 1;
    this.live = []; this.budget = 0;
    this.pn = 0;
    this.px = new Float32Array(MAXP); this.py = new Float32Array(MAXP);
    this.vx = new Float32Array(MAXP); this.vy = new Float32Array(MAXP);
    this.pm = new Uint8Array(MAXP); this.pc = new Uint32Array(MAXP);
    this.pl = new Int16Array(MAXP); this.pfx = new Uint8Array(MAXP);
    this.onBoom = null; this.onCardCharge = null;
  }

  rnd() {
    let s = this.s; s ^= s << 13; s ^= s >>> 17; s ^= s << 5; this.s = s;
    return (s >>> 0) / 4294967296;
  }

  inside(x, y) { return x >= 0 && y >= 0 && x < this.W && y < this.H; }
  at(x, y) { return this.inside(x, y) ? this.mat[y * this.W + x] : M.STONE; }
  solid(x, y) {
    if (x < 0 || x >= this.W || y >= this.H) return true;
    if (y < 0) return false;
    const k = KIND[this.mat[y * this.W + x]];
    return k === STATIC || k === POWDER;
  }

  wake(x, y) {
    const a = this.act, w = this.CW;
    const x0 = Math.max(0, x - 2) >> CS, x1 = Math.min(this.W - 1, x + 2) >> CS;
    const y0 = Math.max(0, y - 2) >> CS, y1 = Math.min(this.H - 1, y + 2) >> CS;
    a[y0 * w + x0] = 1; a[y0 * w + x1] = 1; a[y1 * w + x0] = 1; a[y1 * w + x1] = 1;
  }
  bruise(x, y) {
    const x0 = Math.max(0, x - 8) >> CS, x1 = Math.min(this.W - 1, x + 8) >> CS;
    const y0 = Math.max(0, y - 8) >> CS, y1 = Math.min(this.H - 1, y + 8) >> CS;
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) this.hurt[cy * this.CW + cx] = this.t;
  }

  color(m) {
    const c = DEFAULT_COL[m];
    const j = ((this.rnd() * 3) | 0) * 7 - 7;
    const f = v => Math.max(0, Math.min(255, v + j));
    return pack(f(c & 255), f((c >> 8) & 255), f((c >> 16) & 255));
  }

  put(x, y, m, c, life = 0) {
    if (!this.inside(x, y)) return;
    const i = y * this.W + x;
    this.mat[i] = m; this.col[i] = c === undefined ? this.color(m) : c; this.life[i] = life;
    this.wake(x, y);
  }
  // Oyuncunun/büyünün koyduğu malzeme: katıların üstüne yazmaz.
  pour(x, y, m) {
    if (!this.inside(x, y)) return false;
    const i = y * this.W + x, k = KIND[this.mat[i]];
    if (this.mat[i] !== M.AIR && k !== GAS) {
      if (m === M.FIRE) this.ignite(i, x, y);
      return false;
    }
    this.put(x, y, m, undefined, m === M.FIRE ? 20 + this.rnd() * 30 : k === GAS || KIND[m] === GAS ? 80 : 0);
    this.bruise(x, y);
    return true;
  }

  commit() { this.orig.set(this.mat); this.origCol.set(this.col); }

  move(i, j, x, y, nx, ny) {
    const { mat, col, life } = this;
    const m = mat[i], c = col[i], l = life[i];
    mat[i] = mat[j]; col[i] = col[j]; life[i] = life[j];
    mat[j] = m; col[j] = c; life[j] = l;
    this.stamp[j] = this.t & 255;
    if (mat[i]) this.stamp[i] = this.t & 255;
    this.wake(x, y); this.wake(nx, ny);
  }

  passes(m, n) {
    if (n === M.AIR) return true;
    const k = KIND[n];
    if (k === GAS) return KIND[m] !== GAS;
    return k === LIQUID && DENS[n] < DENS[m];
  }

  ignite(i, x, y) {
    const m = this.mat[i];
    if (!FLAM[m] || this.life[i]) return;
    if (m === M.OIL) { this.mat[i] = M.FIRE; this.life[i] = 40 + this.rnd() * 50; }
    else this.life[i] = m === M.WOOD ? 220 : m === M.COAL ? 250 : 40;
    this.wake(x, y); this.bruise(x, y);
  }

  step(y0, y1) {
    this.t++;
    const { W, H, CW, CH } = this;
    const cy0 = Math.max(0, y0 >> CS), cy1 = Math.min(CH - 1, y1 >> CS);
    const cur = this.act, nx = this.nxt;
    nx.set(cur); nx.fill(0, cy0 * CW, (cy1 + 1) * CW);
    this.act = nx; this.nxt = cur;
    const list = [];
    for (let cy = cy1; cy >= cy0; cy--) {
      list.length = 0;
      for (let cx = 0; cx < CW; cx++) if (cur[cy * CW + cx]) list.push(cx);
      if (!list.length) continue;
      const yTop = cy << CS;
      for (let y = Math.min(H - 1, yTop + 31); y >= yTop; y--) {
        const rev = this.rnd() < 0.5, n = list.length;
        for (let k = 0; k < n; k++) {
          const xs = list[rev ? n - 1 - k : k] << CS, xe = Math.min(W, xs + 32);
          if (rev) for (let x = xe - 1; x >= xs; x--) this.cell(x, y);
          else for (let x = xs; x < xe; x++) this.cell(x, y);
        }
      }
    }
    this.stepCharge();
    this.stepParticles();
  }

  cell(x, y) {
    const i = y * this.W + x, m = this.mat[i];
    if (m === M.AIR || this.stamp[i] === (this.t & 255)) return;
    const k = KIND[m];
    if (m === M.ICE) return this.melt(i, x, y);
    if (k === STATIC) { if (this.life[i]) this.burn(i, x, y, m); return; }
    if (k === POWDER) {
      if (this.life[i]) { this.burn(i, x, y, m); if (this.mat[i] !== m) return; }
      this.fall(i, x, y, m);
    } else if (k === LIQUID) this.flow(i, x, y, m);
    else this.rise(i, x, y, m);
  }

  // --- buz ----------------------------------------------------------------
  melt(i, x, y) {
    const { W, H, mat, life } = this;
    for (let k = 0; k < 4; k++) {
      const nx = x + (k === 0 ? 1 : k === 1 ? -1 : 0), ny = y + (k === 2 ? 1 : k === 3 ? -1 : 0); if (nx < 0 || nx >= W || ny < 0 || ny >= H) continue;
      const j = ny * W + nx, n = mat[j]; if (n !== M.FIRE && n !== M.LAVA && !(life[j] && KIND[n] < LIQUID && KIND[n])) continue;
      this.wake(x, y); if (this.rnd() < 0.7) { this.put(x, y, M.WATER); this.bruise(x, y); } return;
    }
  }
  // Yarıçaptaki suyu dondurur, ateşi söndürür, lavın kabuğunu soğutur. Donan hücre sayısını döner.
  freeze(cx, cy, r) {
    let n = 0; cx = Math.round(cx); cy = Math.round(cy);
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const x = cx + dx, y = cy + dy; if (dx * dx + dy * dy > r * r || !this.inside(x, y)) continue;
      const i = y * this.W + x, m = this.mat[i];
      if (m === M.WATER) { if (this.rnd() < 0.6) { this.put(x, y, M.ICE); this.bruise(x, y); n++; } }
      else if (m === M.FIRE) this.put(x, y, M.STEAM, undefined, 40);
      else if (m === M.LAVA) { if (this.rnd() < 0.05) { this.put(x, y, M.RUBBLE); this.bruise(x, y); n++; } }
      else if (this.life[i] && KIND[m] < LIQUID) this.life[i] = 0;
    }
    for (let k = 0; k < this.pn; k++) if (!this.pfx[k] && this.pm[k] === M.WATER && Math.hypot(this.px[k] - cx, this.py[k] - cy) < r + 1) { this.pm[k] = M.ICE; this.pc[k] = this.color(M.ICE); }      // havadaki damla da donar
    return n;
  }

  fall(i, x, y, m) {
    const { W, H, mat } = this;
    if (y + 1 >= H) return;
    if (this.passes(m, mat[i + W])) return this.move(i, i + W, x, y, x, y + 1);
    const d = this.rnd() < 0.5 ? -1 : 1;
    for (let k = 0; k < 2; k++) {
      const s = k ? -d : d, nx = x + s;
      if (nx < 0 || nx >= W) continue;
      if (this.passes(m, mat[i + W + s]) && this.passes(m, mat[i + s])) return this.move(i, i + W + s, x, y, nx, y + 1);
    }
  }

  flow(i, x, y, m) {
    const { W, H, mat } = this;
    if (m === M.LAVA) {
      if (this.react(i, x, y)) return;
      if (this.rnd() < 0.55) { this.wake(x, y); if (this.rnd() < 0.5) return; }
    }
    if (y + 1 < H) {
      if (this.passes(m, mat[i + W])) return this.move(i, i + W, x, y, x, y + 1);
      const d = this.rnd() < 0.5 ? -1 : 1;
      for (let k = 0; k < 2; k++) {
        const s = k ? -d : d, nx = x + s;
        if (nx >= 0 && nx < W && this.passes(m, mat[i + W + s])) return this.move(i, i + W + s, x, y, nx, y + 1);
      }
    }
    // yana yayılma
    const reach = m === M.LAVA ? 1 : m === M.OIL ? 3 : 6;
    const d = this.rnd() < 0.5 ? -1 : 1;
    for (let k = 0; k < 2; k++) {
      const s = k ? -d : d;
      let to = 0;
      for (let r = 1; r <= reach; r++) {
        const nx = x + s * r;
        if (nx < 0 || nx >= W || !this.passes(m, mat[i + s * r])) break;
        to = r;
        if (y + 1 < H && this.passes(m, mat[i + s * r + W])) break;
      }
      if (to) return this.move(i, i + s * to, x, y, x + s * to, y);
    }
  }

  react(i, x, y) {
    const { W, H, mat } = this;
    for (let k = 0; k < 4; k++) {
      const nx = x + (k === 0 ? 1 : k === 1 ? -1 : 0), ny = y + (k === 2 ? 1 : k === 3 ? -1 : 0);
      if (nx < 0 || nx >= W || ny < 0 || ny >= H) continue;
      const j = ny * W + nx, n = mat[j];
      if (n === M.WATER || n === M.BLOOD) {
        this.put(nx, ny, M.STEAM, undefined, 120);
        this.put(x, y, M.RUBBLE); this.bruise(x, y);
        return true;
      }
      if (n === M.ICE) { this.put(nx, ny, M.WATER); this.bruise(nx, ny); return false; }
      if (FLAM[n] && this.rnd() < FLAM[n]) this.ignite(j, nx, ny);
    }
    return false;
  }

  rise(i, x, y, m) {
    const { W, H, mat, life } = this;
    this.wake(x, y);
    if (m === M.FIRE) {
      const r = (this.rnd() * 4) | 0;
      const nx = x + (r === 0 ? 1 : r === 1 ? -1 : 0), ny = y + (r === 2 ? 1 : r === 3 ? -1 : 0);
      if (nx >= 0 && nx < W && ny >= 0 && ny < H) {
        const j = ny * W + nx, n = mat[j];
        if (FLAM[n]) { if (this.rnd() < FLAM[n]) this.ignite(j, nx, ny); }
        else if (n === M.WATER || n === M.BLOOD) {
          if (this.rnd() < 0.35) this.put(nx, ny, M.STEAM, undefined, 100);
          this.put(x, y, M.AIR, 0); return;
        }
      }
      if (life[i] <= 2) {
        if (this.rnd() < 0.25) this.put(x, y, M.SMOKE, undefined, 40 + this.rnd() * 60); else this.put(x, y, M.AIR, 0);
        return;
      }
      life[i] -= 1 + ((this.rnd() * 2) | 0);
      let clings = false;                              // yakıta tutunan alev yükselmez
      if (y + 1 < H && FLAM[mat[i + W]]) { clings = true; if (this.rnd() < FLAM[mat[i + W]]) this.ignite(i + W, x, y + 1); }
      if (x > 0 && FLAM[mat[i - 1]]) { clings = true; if (this.rnd() < FLAM[mat[i - 1]] * 0.5) this.ignite(i - 1, x - 1, y); }
      if (x + 1 < W && FLAM[mat[i + 1]]) { clings = true; if (this.rnd() < FLAM[mat[i + 1]] * 0.5) this.ignite(i + 1, x + 1, y); }
      if (clings && this.rnd() < 0.8) return;
      if (this.rnd() < 0.4) return;
    } else {
      if (life[i] <= 1) {
        if (m === M.STEAM && this.rnd() < 0.2) this.put(x, y, M.WATER); else this.put(x, y, M.AIR, 0);
        return;
      }
      if (this.rnd() < 0.6) life[i]--;
    }
    if (y === 0) { this.put(x, y, M.AIR, 0); return; }
    const s = ((this.rnd() * 3) | 0) - 1, nx = x + s;
    if (nx >= 0 && nx < W && mat[i - W + s] === M.AIR) return this.move(i, i - W + s, x, y, nx, y - 1);
    if (mat[i - W] === M.AIR) return this.move(i, i - W, x, y, x, y - 1);
    if (s && nx >= 0 && nx < W && mat[i + s] === M.AIR) this.move(i, i + s, x, y, nx, y);
  }

  burn(i, x, y, m) {
    const { W, H, mat, life } = this;
    this.wake(x, y); this.bruise(x, y);
    const r = (this.rnd() * 4) | 0;
    const nx = x + (r === 0 ? 1 : r === 1 ? -1 : 0), ny = y + (r === 2 ? 1 : r === 3 ? -1 : 0);
    if (nx >= 0 && nx < W && ny >= 0 && ny < H) {
      const j = ny * W + nx, n = mat[j];
      if (n === M.AIR) { if (this.rnd() < (m === M.EMBER ? 0.004 : 0.1)) this.put(nx, ny, M.FIRE, undefined, 14 + this.rnd() * 26); }
      else if (n === M.WATER || n === M.BLOOD) {
        life[i] = 0; this.put(nx, ny, M.STEAM, undefined, 90);
        if (m === M.EMBER) this.put(x, y, M.ASH);
        return;
      } else if (FLAM[n] && this.rnd() < FLAM[n] * 0.6) this.ignite(j, nx, ny);
    }
    if (this.rnd() < (m === M.COAL ? 0.12 : 0.5) && --life[i] === 0) {
      if (m === M.EMBER || m === M.COAL || (m === M.WOOD && this.rnd() < 0.3)) this.put(x, y, M.ASH);
      else this.put(x, y, M.AIR, 0);
    }
  }

  // --- elektrik -----------------------------------------------------------
  shock(x, y, r = 3) {
    this.budget = 9000;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const nx = x + dx, ny = y + dy;
      if (!this.inside(nx, ny)) continue;
      const i = ny * this.W + nx, m = this.mat[i];
      if (COND[m] && !this.charge[i]) { this.charge[i] = 16; this.live.push(i); }
      else if (m === M.CARD && this.onCardCharge) this.onCardCharge(nx, ny);
      else if (FLAM[m] && this.rnd() < 0.3) this.ignite(i, nx, ny);
    }
  }
  stepCharge() {
    if (!this.live.length) return;
    const { W, H, mat, charge } = this, next = [];
    for (const i of this.live) {
      if (charge[i] === 16 && this.budget > 0) {
        const x = i % W, y = (i / W) | 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx, ny = y + dy;
          if ((!dx && !dy) || nx < 0 || nx >= W || ny < 0 || ny >= H) continue;
          const j = ny * W + nx;
          if (COND[mat[j]] && !charge[j]) { charge[j] = 17; next.push(j); this.budget--; }
          else if (mat[j] === M.CARD && this.onCardCharge) this.onCardCharge(nx, ny);
        }
      }
      if (--charge[i] > 0) next.push(i);
    }
    this.live = next;
  }

  // --- patlama ------------------------------------------------------------
  boom(cx, cy, r, power = 1) {
    cx |= 0; cy |= 0;
    const { W } = this;
    for (let dy = -r - 3; dy <= r + 3; dy++) for (let dx = -r - 3; dx <= r + 3; dx++) {
      const x = cx + dx, y = cy + dy;
      if (!this.inside(x, y)) continue;
      const d = Math.hypot(dx, dy) / r, i = y * W + x, m = this.mat[i];
      if (m === M.AIR || m === M.CARD) {
        if (m === M.AIR && d < 0.6 && this.rnd() < 0.35) this.put(x, y, M.FIRE, undefined, 10 + this.rnd() * 25);
        continue;
      }
      const f = (1 - d) * power + (this.rnd() - 0.5) * 0.25;
      if (f > HARD[m] * 0.8) {
        const c = this.col[i];
        if (this.rnd() < 0.4) {
          const a = Math.atan2(dy, dx) + (this.rnd() - 0.5) * 0.6, v = 1.5 + this.rnd() * 3.5 * power;
          const as = m === M.STONE || m === M.GLASS || m === M.GOLD || m === M.WOOD || m === M.RUST ? M.RUBBLE : m === M.ICE ? M.WATER : m;
          this.emit(x, y, Math.cos(a) * v, Math.sin(a) * v - 1.2, as, c, 400, 0);
        }
        this.put(x, y, M.AIR, 0);
      } else if (KIND[m] === STATIC && d < 1.15) {
        const c = this.col[i];                       // is lekesi
        this.col[i] = pack((c & 255) * 0.55, ((c >> 8) & 255) * 0.5, ((c >> 16) & 255) * 0.5);
        if (FLAM[m]) this.ignite(i, x, y);
      }
      this.bruise(x, y);
    }
    if (this.onBoom) this.onBoom(cx, cy, r);
  }

  // --- serbest parçacıklar (ızgaradan kopan pikseller) ---------------------
  emit(x, y, vx, vy, m, c, life = 300, fx = 0) {
    if (this.pn >= MAXP) return;
    const k = this.pn++;
    this.px[k] = x + 0.5; this.py[k] = y + 0.5; this.vx[k] = vx; this.vy[k] = vy;
    this.pm[k] = m; this.pc[k] = c === undefined ? this.color(m) : c; this.pl[k] = life; this.pfx[k] = fx;
  }
  stepParticles() {
    const { px, py, vx, vy, pm, pc, pl, pfx, W } = this;
    for (let k = this.pn - 1; k >= 0; k--) {
      let dead = --pl[k] <= 0;
      const light = pfx[k] === 2;                     // köz: yükselir
      vy[k] += light ? -0.012 : 0.14;
      if (light) vx[k] = vx[k] * 0.97 + (this.rnd() - 0.5) * 0.12;
      const n = Math.max(1, Math.ceil(Math.max(Math.abs(vx[k]), Math.abs(vy[k]))));
      for (let s = 0; s < n && !dead; s++) {
        const ox = px[k] | 0, oy = Math.floor(py[k]);
        const nx = px[k] + vx[k] / n, ny = py[k] + vy[k] / n;
        const ix = Math.floor(nx), iy = Math.floor(ny);
        if (ix < 0 || ix >= W || iy >= this.H || iy < -200) { dead = true; break; }
        if (iy >= 0) {
          const j = iy * W + ix, m = this.mat[j];
          if (m !== M.AIR && KIND[m] !== GAS) {
            if (!pfx[k]) {
              if (pm[k] === M.FIRE || pm[k] === M.LAVA) { if (m === M.ICE) { this.put(ix, iy, M.WATER); this.bruise(ix, iy); } else this.ignite(j, ix, iy); }
              let q = oy;                               // yer doluysa yığının üstüne çık: madde kaybolmasın
              if (KIND[pm[k]] === POWDER || KIND[pm[k]] === LIQUID) while (q > oy - 14 && q > 0 && this.at(ox, q) !== M.AIR) q--;
              if (q >= 0 && this.at(ox, q) === M.AIR) {
                this.put(ox, q, pm[k], pc[k], pm[k] === M.FIRE ? 25 : pm[k] === M.EMBER ? 90 : 0);
                this.bruise(ox, q);
              }
            }
            dead = true; break;
          }
          if (m === M.FIRE && pm[k] === M.WATER && !pfx[k]) this.put(ix, iy, M.STEAM, undefined, 60);
        }
        px[k] = nx; py[k] = ny;
      }
      if (dead) {
        const l = --this.pn;
        px[k] = px[l]; py[k] = py[l]; vx[k] = vx[l]; vy[k] = vy[l];
        pm[k] = pm[l]; pc[k] = pc[l]; pl[k] = pl[l]; pfx[k] = pfx[l];
      }
    }
  }

  // Dünya zamanla kendini onarır; site kalıcı olarak yıkılamaz.
  heal(y0, y1, samples, quiet, avoid) {
    const { W, H, mat, orig } = this;
    y0 = Math.max(0, y0); y1 = Math.min(H, y1);
    let healed = 0; const boxes = (Array.isArray(avoid) ? avoid : [avoid]).filter(Boolean);      // içinde biri varken katı büyümesin
    for (let k = 0; k < samples; k++) {
      const x = (this.rnd() * W) | 0, y = y0 + ((this.rnd() * (y1 - y0)) | 0), i = y * W + x;
      if ((mat[i] === orig[i] && this.col[i] === this.origCol[i]) || mat[i] === M.CARD) continue;
      if (this.t - this.hurt[(y >> CS) * this.CW + (x >> CS)] < quiet) continue;
      if (mat[i] === M.ICE && this.t - this.hurt[(y >> CS) * this.CW + (x >> CS)] < 1300) continue;      // buz ~20 sn dayanır
      if (mat[i] === M.RUST && this.t - this.hurt[(y >> CS) * this.CW + (x >> CS)] < 2400) continue;      // pas ~40 sn kalır
      if (KIND[mat[i]] === LIQUID && mat[i] === orig[i]) continue;
      if (boxes.length && KIND[orig[i]] && KIND[orig[i]] <= POWDER && boxes.some(b => x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1)) continue;
      this.put(x, y, orig[i], this.origCol[i]);
      healed++;
    }
    return healed;
  }
}
