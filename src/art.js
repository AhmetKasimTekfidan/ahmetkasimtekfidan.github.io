// Piksel sanatı araçları: tonlu paletler, Bayer dokusu ve gotik mimari çizicileri.
// Çiziciler "put(x, y, renk)" alır; böylece hem dünyaya hem dokuya çizebilirler.

export const rgba = (r, g, b, a = 255) => ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;
export const hex = (s, a = 255) => { const n = parseInt(s, 16); return rgba(n >> 16, (n >> 8) & 255, n & 255, a); };
export const ramp = s => s.split(' ').map(x => hex(x));
export const glow = c => ((c & 0xffffff) | (128 << 24)) >>> 0;      // alfa 128: kendi ışığı olan piksel

export const P = {
  stone: ramp('120f12 1d181b 2c2526 40362f 5a4b3f 7a6652 9d876a c2ad89'),
  cold: ramp('0b0d12 12161d 1a2028 252d35 343f46 48555a 647271'),
  wall: ramp('08090d 0d0f14 14171d 1c2127 272d33 353c40'),
  rock: ramp('0a090c 131116 1e1a1f 2c2629 3d3535 524740 6b5d50'),
  coal: ramp('050507 0a0a0f 111119 1b1c27 2c3040 4d566a'),
  gold: ramp('241408 4a2c0d 7d4e14 b27a20 dba83a f2d272 fff3bf'),
  dimgold: ramp('0f0a08 1d130b 30200f 493114 66471c 866328'),
  wood: ramp('140c0a 24160f 382216 50331f 6b482b 8a6340'),
  bone: ramp('2a231f 4d4237 7a6b56 a89878 d3c5a0 efe6c8'),
  blood: ramp('16040a 34070e 5c0d14 8c161c b8262a dc4a40'),
  moss: ramp('0c120c 16200f 243214 37481b 4f6126'),
  water: ramp('081418 0e2429 163a40 225a5e 39807c 6fb3a4'),
};

export const h2 = (x, y, s = 0) => {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1274126177) | 0;
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const sm = t => t * t * (3 - 2 * t);
export const vn = (x, y, sc, s = 0) => {
  x /= sc; y /= sc;
  const x0 = Math.floor(x), y0 = Math.floor(y), u = sm(x - x0), v = sm(y - y0);
  const a = h2(x0, y0, s), b = h2(x0 + 1, y0, s), c = h2(x0, y0 + 1, s), d = h2(x0 + 1, y0 + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
};
export const fbm = (x, y, sc, s = 0) => vn(x, y, sc, s) * 0.55 + vn(x, y, sc / 2, s + 7) * 0.3 + vn(x, y, sc / 4, s + 13) * 0.15;

const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export const bayer = (x, y) => (B4[((y & 3) << 2) | (x & 3)] + 0.5) / 16;
export const pick = (r, v, x, y, amp = 0.55) => {
  const i = Math.round(v * (r.length - 1) + (bayer(x, y) - 0.5) * amp);
  return r[i < 0 ? 0 : i >= r.length ? r.length - 1 : i];
};

export class Surf {
  constructor(w, h) { this.w = w; this.h = h; this.d = new Uint32Array(w * h); this.put = this.put.bind(this); }
  put(x, y, c) { x |= 0; y |= 0; if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = c; }
}

// ---- duvarlar -------------------------------------------------------------
export function ashlar(put, x0, y0, x1, y1, r, { bw = 22, bh = 11, seed = 1, base = 0.42, vary = 0.2, fade } = {}) {
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const row = Math.floor(y / bh), sx = x + (row & 1) * (bw >> 1) + ((h2(row, 0, seed) * 6) | 0);
    const c = Math.floor(sx / bw), lx = sx - c * bw, ly = y - row * bh;
    let v = base + (h2(c, row, seed) - 0.5) * vary;
    if (ly === 0 || lx === 0) v -= 0.28;
    else if (ly === 1 || lx === 1) v += 0.13;
    else if (ly === bh - 1 || lx === bw - 1) v -= 0.1;
    v += (fbm(x, y, 26, seed + 3) - 0.5) * 0.35;
    const cr = Math.abs(vn(x, y, 17, seed + 9) - 0.5);
    if (cr < 0.014 && h2(c, row, seed + 5) > 0.6) v -= 0.3;
    if (h2(x, y, seed + 11) > 0.985) v -= 0.14;
    if (fade) v *= fade(x, y);
    put(x, y, pick(r, v, x, y));
  }
}
export const rockShade = (x, y, seed) => {
  const a = fbm(x, y, 22, seed), b = fbm(x + 2, y + 3, 22, seed);
  const f = vn(x, y, 9, seed + 4), g = vn(x + 1, y + 2, 9, seed + 4);
  return 0.4 + (a - b) * 2.4 + (f - g) * 1.1 + (a - 0.5) * 0.4;
};
export function rock(put, x0, y0, x1, y1, r, { seed = 1, gain = 1, bias = 0 } = {}) {
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) put(x, y, pick(r, (rockShade(x, y, seed) + bias) * gain, x, y, 0.4));
}

// ---- gotik biçimler -------------------------------------------------------
// Sivri kemer; pozitif = içeride. y, kemer üzengi çizgisine göre (yukarı negatif).
export const sdArch = (x, y, hw) => y >= 0 ? hw - Math.abs(x) : 2 * hw - Math.hypot(Math.abs(x) + hw, y);
export const archRise = hw => hw * 1.732;

const MOULD = [0.95, 0.55, 0.3, 0.75, 0.5, 0.2, 0.6, 0.35, 0.12];
export function arch(put, cx, base, hw, h, r, { frame = 8, inside = null, dim = 1 } = {}) {
  const spring = base - h + archRise(hw), top = Math.floor(base - h - frame - 6);
  for (let y = top; y < base; y++) for (let x = Math.floor(cx - hw - frame); x <= cx + hw + frame; x++) {
    const d = sdArch(x - cx, y - spring, hw);
    if (d > 0) { if (inside) inside(x, y, d, spring); continue; }
    if (d < -frame) continue;
    const i = Math.min(MOULD.length - 1, Math.floor((-d / frame) * MOULD.length));
    let v = MOULD[i] + (x < cx ? 0.12 : -0.14);
    if (y >= spring && Math.floor(y - spring) % 13 === 0) v -= 0.25;
    put(x, y, pick(r, v * dim, x, y));
  }
  // tepe yaprağı
  for (let k = 0; k < 6; k++) for (let j = -((6 - k) >> 1); j <= (6 - k) >> 1; j++)
    put(cx + j, Math.floor(base - h - frame - k), pick(r, (0.9 - k * 0.06 + (j < 0 ? 0.1 : -0.15)) * dim, cx + j, k));
}

const JEWEL = ['1c4a66 2b7389 5fb0b0', '6a1420 a3202a d9533f', '8a5a16 cf952c f6d978', '233a2a 3d6b45 86a963', '3a2350 6a3f7d a874a8'].map(ramp);
export function stainedGlass(put, cx, base, hw, h, seed = 1, lit = 1) {
  const spring = base - h + archRise(hw), rx = cx, ry = Math.floor(spring - hw * 0.45), rr = hw * 0.52;
  const lights = hw > 26 ? 4 : hw > 14 ? 3 : 2, lw = (hw * 2) / lights;
  return (x, y, d) => {
    const dx = x - rx, dy = y - ry, q = Math.hypot(dx, dy);
    let bar = d < 1.6, g;
    if (q < rr + 1.5) {
      const th = Math.atan2(dy, dx) + Math.PI, petal = Math.floor(th / (Math.PI / 4)), tp = Math.abs((th / (Math.PI / 4)) % 1 - 0.5);
      bar = bar || q > rr - 0.8 || Math.abs(q - rr * 0.36) < 0.9 || (q > rr * 0.36 && tp > 0.44);
      g = JEWEL[q < rr * 0.36 ? 2 : (petal + seed) % 2 ? 1 : 0];
      const v = 0.55 + 0.45 * Math.sin(q * 0.9);
      if (!bar) return put(x, y, glow(dimc(g[Math.min(2, (v * 2.4) | 0)], lit)));
    } else {
      const u = x - (cx - hw), li = Math.floor(u / lw), lu = u - li * lw - lw / 2, sy = y - (spring + 4);
      const sd = sdArch(lu, sy, lw / 2 - 1);
      bar = bar || sd < 0.8;
      if (sd < 0.8 && sy < 0 && !(d < 1.6)) {
        const w = vn(x, y, 5, seed); if (sd < -1.5) { return put(x, y, glow(dimc(JEWEL[(seed + li) % 5][w > 0.5 ? 1 : 0], lit * 0.8))); }
      }
      const a = (x + y * 0.5) % 11, b = (x - y * 0.5 + 1100) % 11;
      if (!bar && (a < 1 || b < 1)) return put(x, y, P.wall[0]);
      const cell = Math.floor((x + y * 0.5) / 11) * 31 + Math.floor((x - y * 0.5 + 1100) / 11);
      // Her ışıklıkta soyut, haleli bir figür
      const fy = (y - spring) / (base - spring), fig = Math.abs(lu) < lw * (0.1 + 0.2 * Math.min(1, Math.max(0, fy - 0.12) * 1.8)) && fy > 0.16 && fy < 0.86;
      const hd = Math.hypot(lu, y - (spring + (base - spring) * 0.17));
      if (hd < lw * 0.13) g = P.bone.slice(3, 6);
      else if (hd < lw * 0.24) g = JEWEL[2];
      else if (fig) g = JEWEL[(li + seed) % 2 ? 1 : 0];
      else g = JEWEL[[0, 0, 3, 4, 0, 1][Math.floor(h2(cell, 3, seed) * 6)]];
      if (!bar) return put(x, y, glow(dimc(g[Math.min(2, Math.floor((0.25 + vn(x, y, 7, seed) * 0.6 + (fig ? 0.12 : 0)) * 3))], lit)));
    }
    put(x, y, P.wall[1]);
  };
}
export const dimc = (c, k) => rgba(Math.min(255, (c & 255) * k), Math.min(255, ((c >> 8) & 255) * k), Math.min(255, ((c >> 16) & 255) * k), c >>> 24);

export function column(put, x, y0, y1, w, r, dim = 1) {
  const hw = w / 2;
  for (let y = y0; y < y1; y++) {
    const t = y - y0, b = y1 - 1 - y;
    let e = 0;
    if (t < 3) e = 4; else if (t < 9) e = 4 - Math.floor((t - 3) / 1.6); else if (t < 11) e = 1;
    if (b < 3) e = 4; else if (b < 7) e = 3; else if (b < 9) e = 1; else if (b < 11) e = 2;
    const capped = t < 11 || b < 11;
    for (let dx = Math.floor(-hw - e); dx < hw + e; dx++) {
      const u = (dx + 0.5) / (hw + e);
      let v = 0.72 - (u + 1) * 0.26;
      if (!capped) { const f = ((dx + hw) / w) * 3; v += Math.sin((f % 1) * Math.PI) * 0.28 - 0.18; if (f % 1 < 0.34 / hw) v -= 0.25; }
      else if (t === 0 || t === 3 || b === 2 || b === 6 || b === 10) v += 0.2; else if (t === 2 || t === 10 || b === 0) v -= 0.25;
      else if (t > 3 && t < 9) v += (Math.sin(dx * 1.3) * 0.18);
      v += (vn(x + dx, y, 13, 5) - 0.5) * 0.2;
      put(x + dx, y, pick(r, v * dim, x + dx, y));
    }
  }
}

// Kefenli heykel: kukuleta, birleşik eller, kumaş kıvrımları.
export function statue(put, cx, base, h, r, { seed = 1, dim = 1, halo = null } = {}) {
  const hw = h * 0.2;
  if (halo) sunburst(put, cx, Math.floor(base - h * 0.86), Math.max(5, h * 0.15), halo, dim);
  for (let y = Math.floor(base - h); y < base; y++) {
    const t = (y - (base - h)) / h;
    let w;
    if (t < 0.2) w = hw * 0.5 * Math.pow(t / 0.2, 0.7);
    else if (t < 0.3) w = hw * (0.5 + 0.42 * sm((t - 0.2) / 0.1));
    else if (t < 0.55) w = hw * (0.92 - 0.1 * ((t - 0.3) / 0.25));
    else w = hw * (0.82 + 0.4 * Math.pow((t - 0.55) / 0.45, 1.4));
    for (let x = Math.floor(cx - w); x <= cx + w; x++) {
      const u = (x - cx) / Math.max(1, w);
      let v = 0.62 - u * 0.3;
      if (t > 0.3) v += Math.sin((x - cx) * (5.2 / hw) + Math.sin(y * 0.07 + seed) * 1.6) * 0.17 * Math.min(1, (t - 0.3) * 4);
      const fx = (x - cx) / (hw * 0.32), fy = (t - 0.145) / 0.062;
      if (fx * fx + fy * fy < 1) v = 0.04;
      else if (fx * fx + fy * fy < 1.7 && t < 0.24) v += 0.18;
      const ax = Math.abs(x - cx), ay = (t - 0.36) * h;                 // kollar ve eller
      if (t > 0.34 && t < 0.52) { const l = Math.abs(ay - (hw * 0.75 - ax * 0.75)); if (l < 1.3) v += 0.2; else if (l < 2.6) v -= 0.18; }
      if (ax < 1.6 && t > 0.37 && t < 0.46) v = 0.95;
      if (Math.abs(u) > 0.93) v -= 0.22;
      put(x, y, pick(r, v * dim, x, y));
    }
  }
}

export function sunburst(put, cx, cy, r, rp, dim = 1, rays = 16) {
  const R = Math.ceil(r * 1.9);
  for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
    const q = Math.hypot(dx, dy), th = Math.atan2(dy, dx) / (2 * Math.PI) * rays + rays;
    const k = Math.round(th), off = Math.abs(th - k), long = k % 2 ? 1.45 : 1.85;
    if (Math.abs(q - r) < Math.max(0.8, r * 0.07)) put(cx + dx, cy + dy, pick(rp, (0.8 - dx / r * 0.12 - dy / r * 0.12) * dim, dx, dy));
    else if (q > r && q < r * long && off * q < (1 - (q / r - 1) / (long - 1)) * r * 0.42 * 0.5) put(cx + dx, cy + dy, pick(rp, (0.75 - (q / r - 1) * 0.4 + (th > k ? -0.12 : 0.1)) * dim, dx, dy));
  }
}

export function roseWindow(put, cx, cy, r, stone, lit = 1) {
  for (let dy = -r - 5; dy <= r + 5; dy++) for (let dx = -r - 5; dx <= r + 5; dx++) {
    const q = Math.hypot(dx, dy); if (q > r + 5) continue;
    if (q > r) { put(cx + dx, cy + dy, pick(stone, MOULD[Math.min(8, Math.floor((q - r) * 1.6))] - dx / r * 0.12, dx, dy)); continue; }
    const th = (Math.atan2(dy, dx) / (2 * Math.PI) + 1) * 12, tp = Math.abs(th % 1 - 0.5), k = Math.floor(th) % 12;
    const ring = q / r, pet = Math.hypot((th % 1 - 0.5) * q * 0.52, q - r * 0.74);
    const bar = q > r - 1.3 || Math.abs(ring - 0.25) < 0.8 / r * 1.4 || (ring > 0.25 && ring < 0.62 && tp > 0.5 - 0.9 / Math.max(4, q * 0.5)) || Math.abs(pet - r * 0.16) < 0.9;
    if (bar) { put(cx + dx, cy + dy, pick(stone, 0.35 - dx / r * 0.15, dx, dy)); continue; }
    const g = JEWEL[ring < 0.25 ? 2 : pet < r * 0.16 ? (k % 2 ? 1 : 2) : ring < 0.62 ? (k % 2 ? 0 : 4) : 0];
    put(cx + dx, cy + dy, glow(dimc(g[Math.min(2, Math.floor(vn(dx + 99, dy + 99, 4, 3) * 3.2))], lit)));
  }
}

const SKULL = ['.#####.', '#######', '#..#..#', '#..#..#', '###.###', '.#####.', '.#.#.#.'];
export function skull(put, x, y, r, dim = 1) {
  SKULL.forEach((s, j) => { for (let i = 0; i < 7; i++) {
    if (s[i] === '#') put(x + i, y + j, pick(r, (0.8 - i * 0.05 - j * 0.05) * dim, x + i, y + j));
    else if (j > 1 && j < 6) put(x + i, y + j, P.wall[0]);
  } });
}
export function ossuary(put, x0, y0, x1, y1, r, dim = 1) {
  for (let y = y0, k = 0; y + 7 <= y1; y += 8, k++) for (let x = x0 + (k & 1) * 4; x + 7 <= x1; x += 8) skull(put, x, y, r, dim * (0.7 + h2(x, y) * 0.35));
}

export function line(put, x0, y0, x1, y1, c) {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let i = 0; i <= n; i++) put(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), c);
}
export function chain(put, x, y0, y1, r, dim = 1) {
  for (let y = y0; y < y1; y++) { const k = (y - y0) % 6; if (k < 4) { put(x - (k === 1 || k === 2 ? 1 : 0), y, pick(r, 0.7 * dim, x, y)); if (k === 1 || k === 2) put(x + 1, y, pick(r, 0.35 * dim, x, y)); } else put(x, y, pick(r, 0.45 * dim, x, y)); }
}
export function beam(put, x0, y0, x1, y1, r = P.wood, seed = 1) {
  const vert = y1 - y0 > x1 - x0;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const a = vert ? x - x0 : y - y0, n = vert ? x1 - x0 : y1 - y0, l = vert ? y : x;
    let v = 0.7 - (a / n) * 0.45 + (vn(vert ? x * 9 : x, vert ? y : y * 9, 11, seed) - 0.5) * 0.45;
    if (a === 0) v += 0.12; if (a === n - 1) v -= 0.2;
    if (h2(l >> 3, a, seed) > 0.93) v -= 0.25;
    put(x, y, pick(r, v, x, y, 0.4));
  }
}

// ---- uzak manzara ----------------------------------------------------------
function spire(s, cx, base, hw, h, r, seed, lit) {
  const sh = Math.floor(hw * 4.2), top = base - h;
  const tone = (x, v) => v + (x < cx ? 0.2 : -0.12);
  for (let y = top; y < base; y++) for (let x = cx - hw; x <= cx + hw; x++) {
    let v = tone(x, 0.42); const u = x - cx + hw;
    if (u < 2 || u > hw * 2 - 2) v += 0.14; if (u === 2) v -= 0.2;
    const c = (y - top) % 26; if (c === 0) v += 0.3; if (c === 1) v -= 0.2;
    s.put(x, y, pick(r, v + (vn(x, y, 6, seed) - 0.5) * 0.18, x, y));
  }
  for (let k = 0; top + 6 + k * 26 + 20 < base; k++) {                 // lanset pencereler
    const wy = top + 24 + k * 26, ww = Math.max(1, Math.floor(hw * 0.28));
    for (const o of hw > 7 ? [-hw * 0.45, hw * 0.45] : [0]) for (let y = wy - 15; y < wy; y++) for (let x = -ww; x <= ww; x++)
      if (sdArch(x, y - (wy - 15 + archRise(ww + 0.5)), ww + 0.5) > 0) s.put(Math.round(cx + o) + x, y, lit && h2(k, seed, 4) > 0.55 ? glow(P.gold[4 - (x > 0 ? 1 : 0)]) : r[0]);
  }
  for (let y = 0; y < sh; y++) {                                       // külah + kroşeler
    const w = hw * (1 - y / sh);
    for (let x = Math.floor(-w); x <= w; x++) s.put(cx + x, top - y, pick(r, tone(cx + x, 0.45) + (y % 9 === 0 ? 0.12 : 0), cx + x, y));
    if (y % 7 < 2) { s.put(Math.round(cx - w - 1), top - y, r[4] ?? r[3]); s.put(Math.round(cx + w + 1), top - y, r[2]); }
  }
  for (let k = 0; k < 7; k++) s.put(cx, top - sh - k, r[3]);
  s.put(cx - 1, top - sh - 4, r[3]); s.put(cx + 1, top - sh - 4, r[2]);
  if (hw > 6) for (const o of [-1, 1]) for (let y = 0; y < hw * 1.9; y++) { const w = 2 * (1 - y / (hw * 1.9)); for (let x = Math.floor(-w); x <= w; x++) s.put(cx + o * (hw - 1) + x, top - y, pick(r, 0.5 - o * 0.12, x, y)); }
}
export function cathedral(s, cx, base, k, r, lit = true) {
  const q = v => Math.round(v * k);
  for (const o of [-1, 1]) for (let i = 3; i >= 1; i--) {               // uçan payandalar
    const px = cx + o * q(52 + i * 26);
    spire(s, px, base, Math.max(2, q(5)), q(70 - i * 12), r, 20 + i, false);
    const x1 = cx + o * q(40 + (i - 1) * 26), y1 = base - q(104 - i * 14), y0 = base - q(70 - i * 12);
    for (let t = 0; t <= 1; t += 0.5 / q(30)) { const x = px + (x1 - px) * t, y = y0 + (y1 - y0) * (1 - (1 - t) * (1 - t)); for (let d = 0; d < Math.max(2, q(4)); d++) s.put(x, y + d, r[d ? 2 : 4] ?? r[3]); }
  }
  for (let y = 0; y < q(112); y++) for (let x = -q(46); x <= q(46); x++) s.put(cx + x, base - y, pick(r, 0.34 + (x < 0 ? 0.1 : -0.06) + (y % q(28) === 0 ? 0.2 : 0) + (vn(x + 99, y, 7, 2) - 0.5) * 0.15, x + 99, y));
  for (let y = 0; y < q(44); y++) { const w = q(46) * (1 - y / q(44)); for (let x = Math.floor(-w); x <= w; x++) s.put(cx + x, base - q(112) - y, pick(r, x < -w + 3 ? 0.75 : 0.34 + (x < 0 ? 0.08 : -0.08), x + 99, y)); }
  spire(s, cx - q(46), base, q(15), q(168), r, 3, lit); spire(s, cx + q(46), base, q(15), q(150), r, 4, lit);
  spire(s, cx, base - q(140), q(7), q(56), r, 6, false);
  roseWindow(s.put, cx, base - q(104), q(21), r, lit ? 1.15 : 0.5);
  for (const o of [-1, 0, 1]) {                                         // kapılar
    const hw = o ? q(8) : q(12), h = o ? q(38) : q(56);
    arch(s.put, cx + o * q(27), base, hw, h, r, { frame: Math.max(3, q(6)), inside: (x, y, d) => s.put(x, y, o === 0 && d > 2 ? glow(pick(P.gold, 0.18 + 0.4 * (y - base + h) / h, x, y)) : r[0]) });
  }
}
export function cypress(s, cx, base, h, r, seed) {
  for (let y = 0; y < h; y++) {
    const t = y / h, w = h * 0.1 * Math.sin(Math.min(1, t * 1.25 + 0.12) * Math.PI) ** 0.7 * (1.15 - t * 0.5) + (h2(y >> 1, seed) - 0.5) * 2.4;
    for (let x = Math.floor(-w); x <= w; x++) s.put(cx + x, base - y, pick(r, 0.3 - x / (w + 1) * 0.22 + (vn(x + cx, y, 3, seed) - 0.5) * 0.5, x + cx, y));
  }
}

export function sky(w, h, sunX, sunY) {
  const s = new Surf(w, h), stops = ramp('07090f 0a1018 0e1a24 152a34 224046 3f5a56 74765c b08d56 d9b06a');
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const d = Math.hypot(x - sunX, (y - sunY) * 1.15), t = y / h;
    let v = 0.02 + t * 0.62 + Math.max(0, 1 - d / (w * 0.42)) ** 2 * 0.42;
    const c = fbm(x * 0.45, y * 1.7, 46, 8), band = Math.max(0, c - 0.5) * 2.2;
    v += band * (0.18 + t * 0.12) - Math.max(0, 0.45 - c) * 0.35;
    s.d[y * w + x] = glow(pick(stops, v, x, y, 1));
  }
  // tutulmuş güneş ve hale
  const R = Math.round(Math.min(w * 0.13, h * 0.24));
  sunburst((x, y, c) => s.put(x, y, glow(c)), sunX, sunY, Math.round(R * 1.18), ramp('5b4a34 7d6540 a5854c d0ab62 f0d592'), 1, 40);
  for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
    const q = Math.hypot(dx, dy); if (q > R) continue;
    const e = q / R, l = Math.max(0, e - 0.82) / 0.18;
    s.put(sunX + dx, sunY + dy, glow(l > 0 ? pick(ramp('4a1c16 8c3420 cf7a34 f6cf7c fff4cf'), l * (0.72 - dy / R * 0.35), dx + 99, dy + 99, 0.8) : pick(ramp('0c0d14 141722 1d2029'), 0.2 + fbm(dx + 300, dy + 300, 20, 2) * 0.8, dx + 99, dy + 99)));
  }
  for (let i = 0; i < w * 0.14; i++) { const x = (h2(i, 1, 77) * w) | 0, y = (h2(i, 2, 77) ** 2 * h * 0.55) | 0; if (Math.hypot(x - sunX, y - sunY) > R * 2.4) s.put(x, y, glow(P.bone[h2(i, 3) > 0.7 ? 4 : 2])); }
  return s;
}
export function farLayer(w, h) {
  const s = new Surf(w, h), r = ramp('10181f 17242c 20323a 2d454a 456260');
  for (let x = 0; x < w; x++) { const t = h - 40 - fbm(x, 0, 120, 4) * h * 0.22; for (let y = Math.floor(t); y < h; y++) s.put(x, y, glow(pick(r, 0.28 + (t - y) / h * 0.8 + (vn(x, y, 12, 1) - 0.5) * 0.2, x, y, 1))); }
  const g = new Surf(w, h); const k = Math.min(1.25, w / 520 + 0.25);
  cathedral(g, Math.round(w * (w < 300 ? 0.5 : 0.76)), h - 26, k, r);
  for (let i = 0; i < 7; i++) spire(g, Math.round(w * (0.04 + i * 0.075)), h - 24, 3 + (i % 3) * 2, 26 + ((h2(i, 9) * 46) | 0), r, i + 40, i % 2 === 0);
  g.d.forEach((c, i) => { if (c) s.d[i] = glow(c); });
  for (let y = h - 50; y < h; y++) for (let x = 0; x < w; x++) if (bayer(x, y) < (y - h + 50) / 50 * 0.8 * fbm(x, y, 40, 2) * 1.4) s.put(x, y, glow(r[2]));
  return s;
}
export function nearLayer(w, h) {
  const s = new Surf(w, h), r = ramp('07090c 0c1014 13191d 1c2528');
  for (let x = 0; x < w; x++) { const t = h - 34 - fbm(x, 3, 70, 12) * 30; for (let y = Math.floor(t); y < h; y++) s.put(x, y, glow(pick(r, 0.5 - (y - t) / 60, x, y))); }
  const g = new Surf(w, h);
  for (let i = 0; i < w / 34; i++) { const x = Math.round(i * 34 + h2(i, 5) * 22), dc = Math.abs(x / w - 0.76); if (w > 300 && dc < 0.13) continue; cypress(g, x, h - 36, 46 + h2(i, 6) * 58, r, i); }
  for (const f of [0.13, 0.4]) {                                         // yıkık revak
    const x = Math.round(w * f);
    for (let k = 0; k < 3; k++) arch(g.put, x + k * 34, h - 36, 11, 52 - k * 9, r, { frame: 5 });
  }
  g.d.forEach((c, i) => { if (c) s.d[i] = glow(c); });
  return s;
}

// ---- arayüz çerçevesi ------------------------------------------------------
export function frameURL(px, accent = P.gold) {
  const n = 30, s = new Surf(n, n), st = P.stone;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const e = Math.min(x, y, n - 1 - x, n - 1 - y), tl = Math.min(x, y) <= Math.min(n - 1 - x, n - 1 - y);
    if (e === 0) s.put(x, y, st[0]); else if (e === 1) s.put(x, y, st[tl ? 5 : 3]); else if (e === 2) s.put(x, y, st[tl ? 3 : 2]);
    else if (e === 3) s.put(x, y, st[0]); else if (e === 5) s.put(x, y, accent[tl ? 3 : 2]); else s.put(x, y, hex('0c0b0e'));
  }
  const corner = ['.sssssss..', 'sSggggGs..', 'sgGyyGgs..', 'sgyKKygs..', 'sgyKKygs.y', 'sgGyyGgsy.', 'sGggggGy..', 'ssssssyG..', '.....y..g.', '....y....g'];
  const cm = { s: st[1], S: st[6], g: accent[2], G: accent[3], y: accent[5], K: P.blood[3] };
  for (let y = 0; y < 10; y++) for (let x = 0; x < 10; x++) { const c = cm[corner[y][x]]; if (!c) continue; s.put(x, y, c); s.put(n - 1 - x, y, c); s.put(x, n - 1 - y, c); s.put(n - 1 - x, n - 1 - y, c); }
  return toURL(s, px);
}
export function toURL(s, px = 1) {
  const c = document.createElement('canvas'); c.width = s.w * px; c.height = s.h * px;
  const g = c.getContext('2d');
  for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
    const v = s.d[y * s.w + x]; if (!v) continue;
    g.fillStyle = `rgb(${v & 255},${(v >> 8) & 255},${(v >> 16) & 255})`; g.fillRect(x * px, y * px, px, px);
  }
  return c.toDataURL();
}
