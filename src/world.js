// Dünya kurucusu: sayfa düzenini (bölümler + kartlar) okuyup çevresine mimariyi örer.
import { Sim, M } from './sim.js';
import * as A from './art.js';
const { P, pick, h2, vn, fbm } = A;

const AMBIENT = {
  kapi: [0.92, 0.9, 0.92], hakkimda: [0.62, 0.64, 0.74], projeler: [0.62, 0.58, 0.6],
  oduller: [0.74, 0.62, 0.48], sertifikalar: [0.5, 0.68, 0.7], iletisim: [0.66, 0.44, 0.37],
};

export function buildWorld({ W, H, px = 2, sections, cards, title, font }) {
  const sim = new Sim(W, H);
  const bg = new Uint32Array(W * H);
  const lights = [], candles = [], censers = [], sources = [], lamps = [], cars = [], marks = [], nests = []; let golem = null;
  const small = W < 330;
  const B = (x, y, c) => { x |= 0; y |= 0; if (x >= 0 && y >= 0 && x < W && y < H) bg[y * W + x] = c; };
  const F = m => (x, y, c) => { x |= 0; y |= 0; if (x >= 0 && y >= 0 && x < W && y < H) { const i = y * W + x; sim.mat[i] = m; sim.col[i] = c; } };
  const stone = F(M.STONE), wood = F(M.WOOD), gold = F(M.GOLD);
  const light = (x, y, r, g, b, k = 1) => lights.push({ x, y, r: r * k, g: g * k, b: b * k });
  const hits = (x0, y0, x1, y1, m = 0) => cards.some(c => x1 + m > c.x0 && x0 - m < c.x1 && y1 + m > c.y0 && y0 - m < c.y1);
  const freeX = (y0, y1, w, prefer, pad = 6) => {
    for (let d = 0; d < W; d += 5) for (const s of [-1, 1]) {
      const x = Math.round(prefer + d * s);
      if (x - w / 2 > 22 && x + w / 2 < W - 22 && !hits(x - w / 2, y0, x + w / 2, y1, pad)) return x;
    }
    return null;
  };

  sections.forEach((s, i) => {
    s.T = i === 0 ? 40 : i === sections.length - 1 ? Math.max(34, Math.round(84 / px)) : 24;      // son zemin büyü çubuğunun üstünde kalsın
    s.floor = s.bot - s.T;
    const ow = small ? 30 : 58, ox = Math.round(W * (i % 2 ? 0.2 : 0.8));
    s.open = i < sections.length - 1 ? [ox - ow / 2, ox + ow / 2] : null;
    s.dir = i % 2 ? 1 : -1;                       // açıklığın karşı yanı
  });

  // ---- arka duvarlar -------------------------------------------------------
  const nave = s => {
    const { top, bot, floor } = s;
    A.ashlar(B, 0, top, W, bot, P.wall, { bw: 30, bh: 14, seed: 4, base: 0.55, vary: 0.25 });
    const n = Math.max(1, Math.round(W / 150)), bay = W / n;
    for (let y0 = top; y0 < floor - 90; y0 += 300) {
      const base = Math.min(floor - 44, y0 + 250), h = base - y0 - 46;
      if (h < 90) break;
      for (let i = 0; i < n; i++) {
        const cx = Math.round(bay * (i + 0.5)), hw = Math.min(34, Math.round(bay * 0.25));
        A.arch(B, cx, base, hw, h, P.cold, { frame: 11, dim: 0.75, inside: A.stainedGlass(B, cx, base, hw, h, i + 1, 0.95) });
        for (let k = 0; k < 4; k++) light(cx, base - h * (0.2 + k * 0.2), ...[[0.35, 0.75, 0.85], [0.85, 0.35, 0.28], [0.9, 0.62, 0.3]][(i + k) % 3], 0.95);
        // pencereden yere düşen renk
        for (let y = base + 12; y < Math.min(floor, base + 40); y++) for (let x = cx - hw; x < cx + hw; x++) if (A.bayer(x, y) < 0.24 * (1 - (y - base) / 40)) B(x, y, P.cold[4]);
      }
    }
    for (let i = 0; i <= n; i++) A.column(B, Math.round(bay * i), top, floor, 20, P.cold, 0.72);
    A.ossuary(B, 0, floor - 26, W, floor - 1, P.bone, 0.5);
  };

  const pcb = (put, x0, y0, x1, y1, n, r, seed, onVia) => {        // devre yolları
    for (let k = 0; k < n; k++) {
      let x = Math.round(x0 + h2(k, 1, seed) * (x1 - x0)), y = Math.round(y0 + h2(k, 2, seed) * (y1 - y0)), dir = Math.floor(h2(k, 3, seed) * 4) * 2;
      const via = () => { for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) { const q = Math.hypot(i, j); if (q > 1.3 && q < 3.3) put(x + i, y + j, r[i + j < 0 ? 5 : 3]); else if (q <= 1.3) put(x + i, y + j, P.wall[0]); } if (onVia) onVia(x, y); };
      via();
      const legs = 3 + Math.floor(h2(k, 4, seed) * 4);
      for (let l = 0; l < legs; l++) {
        const len = 10 + h2(k, l + 10, seed) * 44, dx = [1, 1, 0, -1, -1, -1, 0, 1][dir], dy = [0, 1, 1, 1, 0, -1, -1, -1][dir];
        for (let j = 0; j < len; j++) {
          const nx = x + dx, ny = y + dy; if (nx < x0 || nx >= x1 || ny < y0 || ny >= y1) break;
          x = nx; y = ny; put(x, y, r[4]); put(x + (dy ? 1 : 0), y + (dy ? 0 : 1), r[2]);
        }
        dir = (dir + (h2(k, l + 30, seed) < 0.5 ? 1 : 7)) % 8;
      }
      via();
    }
  };

  const mine = s => {
    const { top, bot, floor } = s;
    A.rock(B, 0, top, W, bot, P.rock, { seed: 21, gain: 0.62, bias: -0.04 });
    for (let y = top; y < bot; y++) for (let x = 0; x < W; x++) {            // kömür damarları
      const b = (y - x * 0.22 + fbm(x, y, 60, 5) * 60) % 118;
      if (b > 0 && b < 26 + vn(x, y, 20, 6) * 16) { const sp = h2(x, y, 3) > 0.988; B(x, y, sp ? P.coal[5] : pick(P.coal, A.rockShade(x, y, 40) * 0.72, x, y)); }
    }
    pcb(B, 20, top + 16, W - 20, floor - 20, Math.round(W * (bot - top) / 9000), P.dimgold, 61);
  };

  const retablo = s => {
    const { top, bot, floor } = s;
    A.ashlar(B, 0, top, W, bot, P.wall, { bw: 26, bh: 12, seed: 14, base: 0.4 });
    const n = Math.max(2, Math.round((W - 40) / 92)), cw = (W - 40) / n, rh = 138;
    for (let y0 = top + 26, r = 0; y0 + 60 < floor; y0 += rh, r++) {
      const base = Math.min(floor - 8, y0 + rh - 12), h = base - y0 - 18;
      for (let i = 0; i < n; i++) {
        const cx = Math.round(20 + cw * (i + 0.5)), hw = Math.round(cw * 0.27);
        A.arch(B, cx, base, hw, h, P.dimgold, { frame: 8, inside: (x, y, d) => B(x, y, pick(P.blood, 0.12 + (d < 4 ? 0.1 : 0) + vn(x, y, 8, i) * 0.1, x, y)) });
        if (h > 56) A.statue(B, cx, base - 2, h * 0.72, (i + r) % 2 ? P.dimgold : P.stone, { seed: i + r * 7, dim: 0.72, halo: P.dimgold });
      }
      for (let i = 0; i <= n; i++) A.column(B, Math.round(20 + cw * i), y0 - 2, base, 11, P.dimgold, 0.95);
      for (let x = 12; x < W - 12; x++) for (let j = 0; j < 9; j++) B(x, y0 - 11 + j, pick(P.dimgold, [0.9, 0.5, 0.2, 0.7, 0.75, 0.6, 0.35, 0.15, 0.6][j] + (j > 2 && j < 7 ? Math.sin(x * 0.55) * 0.25 : 0), x, j));
    }
    A.sunburst(B, W >> 1, top + 24, small ? 14 : 24, P.gold, 0.7, 24);
    light(W >> 1, top + 30, 1, 0.74, 0.34, 1.1);
  };

  const cistern = s => {
    const { top, bot, floor } = s;
    A.ashlar(B, 0, top, W, bot, P.wall, { bw: 24, bh: 12, seed: 33, base: 0.4 });
    const n = Math.max(2, Math.round(W / 104)), bay = W / n;
    for (let i = 0; i < n; i++) A.arch(B, Math.round(bay * (i + 0.5)), floor, Math.round(bay * 0.36), floor - top - 40, P.cold, { frame: 9, dim: 0.62, inside: (x, y, d) => B(x, y, pick(P.water, 0.05 + Math.max(0, (y - top) / (floor - top)) * 0.22 + (d < 5 ? 0.06 : 0) + (vn(x, y, 24, 3) - 0.5) * 0.12, x, y)) });
    for (let i = 0; i <= n; i++) A.column(B, Math.round(bay * i), top, floor, 17, P.cold, 0.62);
    for (let x = 0; x < W; x += 3) { const l = h2(x, 2, 8) ** 3 * 90; for (let y = 0; y < l; y++) if (h2(x, y) > y / l * 0.8) B(x, top + y, P.moss[1 + (h2(y, x) * 2 | 0)]); }
    for (let i = 0; i < n; i++) light(bay * (i + 0.5), floor - 50, 0.2, 0.6, 0.6, 0.8);
  };

  const forge = s => {
    const { top, bot, floor } = s, r = A.ramp('0b0708 160c0c 261312 3c1d17 5a2c1e 804428');
    A.rock(B, 0, top, W, bot, r, { seed: 51, gain: 0.72 });
    pcb(B, 20, top + 20, W - 20, floor - 20, Math.round(W * (bot - top) / 14000), P.dimgold, 91);
    const low = Math.max(top, ...cards.filter(c => c.y0 >= top).map(c => c.y1)), h = Math.max(60, Math.min(230, (floor - low - 12) * 0.98)), cx = W >> 1;
    A.arch(B, cx, floor, Math.min(74, W * 0.32, h * 0.42), h + 8, P.stone, { frame: 13, dim: 0.6, inside: (x, y) => B(x, y, pick(P.blood, 0.05 + (y - top) / (floor - top) * 0.3 + (vn(x, y, 20, 8) - 0.5) * 0.12, x, y)) });
    A.statue(B, cx, floor, h * 0.9, P.stone, { seed: 3, dim: 0.75, halo: P.gold });
    light(cx, floor - h * 0.76, 1, 0.55, 0.24, 1.2);
  };
  const painters = { hakkimda: nave, projeler: mine, oduller: retablo, sertifikalar: cistern, iletisim: forge };
  sections.forEach(s => painters[s.id]?.(s));

  // ---- ön plan: yan duvarlar ve döşemeler ----------------------------------
  const thick = (y, side) => small ? 3 + vn(y, side * 50, 18, 2) * 4 : 9 + fbm(y, side * 90, 46, 2) * 17;
  sections.forEach((s, i) => {
    if (i === 0) return;
    const rough = s.id === 'projeler' || s.id === 'iletisim', r = s.id === 'projeler' ? P.rock : s.id === 'iletisim' ? A.ramp('0d0809 1c1010 301a17 4a2a20 6e4330 95643f') : s.id === 'sertifikalar' ? P.cold : P.stone;
    const side = (x0, x1, test) => {
      const put = (x, y, c) => { if (test(x, y)) stone(x, y, test(x + 1, y) && test(x - 1, y) ? c : r[r.length - 2]); };
      if (rough) A.rock(put, x0, s.top, x1, s.bot, r, { seed: 70 + i }); else A.ashlar(put, x0, s.top, x1, s.bot, r, { seed: 70 + i, base: 0.4 });
    };
    side(0, 34, (x, y) => x < thick(y, 0)); side(W - 34, W, (x, y) => W - 1 - x < thick(y, 1));
  });

  sections.forEach((s, i) => {
    const r = s.id === 'projeler' || s.id === 'iletisim' ? P.rock : P.stone, y0 = s.floor, y1 = s.bot, [a, b] = s.open || [-9, -9];
    const solidAt = (x, y) => {
      const e = (vn(x, y, 7, 40 + i) - 0.5) * 7;
      if (s.open && x > a + e && x < b + e) return false;
      return i === sections.length - 1 || y < y1 - 1 - Math.max(0, fbm(x, i * 9, 22, 77) - 0.45) * 26;
    };
    A.ashlar((x, y, c) => { if (solidAt(x, y)) stone(x, y, c); }, 0, y0, W, y1, r, { bw: 26, bh: 10, seed: 90 + i, base: 0.42 });
    for (let x = 0; x < W; x++) for (let j = 0; j < 6; j++) if (solidAt(x, y0 + j)) stone(x, y0 + j, pick(r, [0.98, 0.78, 0.55, 0.22, 0.62, 0.1][j] + (j === 4 ? Math.sin(x * 0.7) * 0.2 : 0) + (vn(x, i, 9, 3) - 0.5) * 0.16, x, j));
    // döşemeye gömülü altın devre: yıldırımı taşır, mumu yakar
    let ty = y0 + 13, lvl = 0; s.path = new Int16Array(W);
    for (let x = 0; x < W; x++) {
      if (x % 46 === 20) lvl = h2(x, i, 5) < 0.5 ? -1 : 1;
      const goal = y0 + 13 + (lvl > 0 ? 4 : 0); ty += Math.sign(goal - ty);
      for (let j = 0; j < 2; j++) if (sim.mat[(ty + j) * W + x] === M.STONE) gold(x, ty + j, P.gold[j ? 2 : 4]);
      if (sim.mat[ty * W + x] === M.GOLD) s.path[x] = ty;
      if (x % 46 === 8) for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (Math.hypot(dx, dy) < 2.5 && sim.at(x + dx, ty + dy) !== M.AIR) gold(x + dx, ty + dy, dx || dy ? P.gold[dx + dy < 0 ? 5 : 3] : P.gold[0]);
    }
  });

  // ---- donanım ---------------------------------------------------------------
  const vines = (top, x0, x1, n, len, seed) => {
    for (let k = 0; k < n; k++) {
      let x = x0 + h2(k, 1, seed) * (x1 - x0), y = top;
      while (y > top - 30 && y > 0 && sim.at(x | 0, y - 1) !== M.STONE) y--;      // tavanı bul
      if (sim.at(x | 0, y - 1) !== M.STONE) continue;
      const l = 8 + h2(k, 2, seed) ** 2 * len;
      for (let j = 0; j < l; j++) {
        x += (h2(k, j, seed) - 0.5) * 0.9;
        const X = Math.round(x), i = (y + j) * W + X;
        if (y + j >= H || sim.mat[i]) continue;
        F(M.MOSS)(X, y + j, P.moss[1 + (h2(X, j) * 4 | 0)]);
        if (h2(j, k, seed) > 0.72 && !sim.mat[i + 1]) F(M.MOSS)(X + 1, y + j, P.moss[3 + (h2(j, X) * 2 | 0)]);
      }
    }
  };
  const barrel = (x, base) => {
    for (let y = 0; y < 19; y++) { const hw = 6.5 + Math.sin(y / 18 * Math.PI) * 1.8; for (let dx = -Math.floor(hw); dx <= hw; dx++) {
      const shell = Math.abs(dx) > hw - 2 || y < 2 || y > 16, X = x + dx, Y = base - 1 - y;
      if (y === 4 || y === 14) stone(X, Y, pick(P.cold, 0.75 - dx / hw * 0.4, X, Y));
      else if (shell) wood(X, Y, pick(P.wood, 0.65 - dx / hw * 0.4, X, Y)); else F(M.OIL)(X, Y, A.hex(h2(X, Y) > 0.5 ? '261e22' : '2e2529'));
      if (!shell || y === 4 || y === 14) B(X, Y, P.wood[1]);
    } }
  };
  const heap = (x, base, w, h, m, colf) => { for (let dx = -w; dx <= w; dx++) { const t = h * (1 - (dx / w) ** 2) - h2(dx, x) * 1.5; for (let j = 0; j < t; j++) if (!sim.at(x + dx, base - 1 - j)) F(m)(x + dx, base - 1 - j, colf(x + dx, base - j)); } };
  const inOpen = (s, x, m) => s.open && x + m > s.open[0] - 4 && x - m < s.open[1] + 4;
  const far = (s, t) => Math.round(s.dir > 0 ? W * (1 - t) : W * t);      // açıklığın karşı tarafından ölç

  for (const s of sections) {
    const f = s.floor;
    if (s.id === 'kapi') {
      for (const t of small ? [0.12] : [0.045, 0.955]) { const x = Math.round(W * t); for (let y = f - 16; y < f; y++) for (let dx = -13; dx <= 13; dx++) if (y > f - 14 || Math.abs(dx) < 12) stone(x + dx, y, pick(P.stone, (y === f - 16 || y === f - 13 ? 0.9 : 0.5) - dx * 0.018 + (vn(x + dx, y, 6) - 0.5) * 0.2, dx + 20, y)); A.statue(stone, x, f - 16, small ? 48 : 74, P.stone, { seed: t * 30, halo: P.gold }); }
      for (let x = 0; x < W; x++) { if (inOpen(s, x, 2) || sim.at(x, f - 1)) continue; const g = fbm(x, 1, 18, 9) > 0.45 ? h2(x, 5) * 5 : h2(x, 6) * 1.6; for (let j = 0; j < g; j++) F(M.MOSS)(x + (j > 2 && h2(x, 8) > 0.5 ? 1 : 0), f - 1 - j, P.moss[Math.min(4, 1 + j)]); }
      if (!small) for (const t of [0.3, 0.42, 0.62]) { const x = Math.round(W * t), h = 13 + h2(x, 1) * 7; for (let y = 0; y < h; y++) for (let dx = -5; dx <= 5; dx++) if (y < h - 5 || Math.hypot(dx, y - h + 5) < 5.4) B(x + dx, f - 1 - y, pick(P.stone, (Math.abs(dx) === 5 ? 0.3 : 0.48) - dx * 0.04 + (y > h - 8 && (dx === 0 || (y | 0) === Math.round(h - 5)) && Math.abs(dx) < 3 ? -0.3 : 0), dx + 9, y)); }
    }
    if (s.id === 'hakkimda' && !small) for (let k = 0; k < 4; k++) {        // sıralar
      const x = far(s, 0.24 + k * 0.1); if (inOpen(s, x, 22)) continue;
      A.beam(wood, x - 17, f - 9, x + 17, f - 6, P.wood, k); A.beam(wood, x + 13, f - 21, x + 17, f, P.wood, k + 3); A.beam(wood, x - 16, f - 6, x - 13, f, P.wood, k + 5);
    }
    if (s.id === 'projeler') {
      const posts = small ? [] : [0.1, 0.9];
      for (const t of posts) { const x = Math.round(W * t); for (let y = f; y > s.top + 10; y -= 1) for (let dx = -4; dx < 4; dx++) B(x + dx, y - 1, pick(P.wood, 0.6 - dx * 0.05 + (vn(x + dx * 9, y, 12, 4) - 0.5) * 0.4, dx + 9, y)); }
      for (let y = s.top + 60; y < f - 40; y += 190) { for (let x = Math.round(W * 0.08); x < W * 0.92; x++) for (let j = 0; j < 8; j++) B(x, y + j, pick(P.wood, 0.62 - j * 0.055 + (vn(x, (y + j) * 9, 14, 5) - 0.5) * 0.4, x, j)); for (const t of posts) { const x = Math.round(W * t); for (let j = 0; j < 26; j++) for (let k = 0; k < 4; k++) B(x + (t < 0.5 ? 1 : -1) * (30 - j) + k, y + 8 + j, pick(P.wood, 0.5 - k * 0.1, x + k, j)); } }
      const items = small ? [] : [0.655, 0.69];                          // araçların yolu ortada açık kalır
      items.forEach(t => { const x = far(s, t); if (!inOpen(s, x, 9)) barrel(x, f); });
      const hx = far(s, 0.25); if (!small && !inOpen(s, hx, 40)) heap(hx, f, 30, 18, M.COAL, (x, y) => P.coal[h2(x, y) > 0.94 ? 5 : 1 + (h2(x, y, 2) * 3 | 0)]);
      if (!small) for (let x = 20; x < W - 20; x++) if (!inOpen(s, x, 1) && !sim.at(x, f - 1)) stone(x, f - 1, P.cold[x % 9 < 3 ? 2 : 5]);
    }
    if (s.id === 'projeler') {
      const [a, b] = s.dir > 0 ? [s.open[1] + 6, W - (small ? 5 : 28)] : [small ? 5 : 28, s.open[0] - 6];
      cars.push({ kind: 'gaca', x: small ? a : far(s, 0.38), floor: f, x0: a, x1: b }, { kind: 'ogaca', x: small ? b : far(s, 0.54), floor: f, x0: a, x1: b });
    }
    if (s.id === 'oduller') for (const t of [0.3, 0.52, 0.7]) { const x = far(s, t); if (!inOpen(s, x, 30)) heap(x, f, small ? 12 : 26, small ? 7 : 12, M.SAND, (X, Y) => P.gold[2 + (h2(X, Y, 4) * 4 | 0)]); }
    if (s.id === 'sertifikalar') {
      const xa = s.dir > 0 ? Math.round(W * 0.38) : 0, xb = s.dir > 0 ? W : Math.round(W * 0.62), rim = s.dir > 0 ? xa : xb;
      for (let y = f - 26; y < f; y++) for (let dx = -4; dx < 4; dx++) stone(rim + dx, y, pick(P.cold, (y < f - 23 ? 0.85 : 0.5) - dx * 0.05 + (vn(dx, y, 5, 6) - 0.5) * 0.2, dx + 9, y));
      for (let y = f - 20; y < f; y++) for (let x = xa; x < xb; x++) if (!sim.at(x, y)) F(M.WATER)(x, y, A.hex(['265c68', '2a6470', '235661'][h2(x, y) * 3 | 0]));
      sources.push({ x: Math.round((xa + xb) / 2 + 30), y: s.top + 2, m: M.WATER, p: 0.05 }, { x: Math.round((xa + xb) / 2 - 60), y: s.top + 2, m: M.WATER, p: 0.03 });
    }
    if (s.id === 'iletisim') {
      const pool = (x0, x1) => { for (let y = f; y < f + 14; y++) for (let x = x0; x < x1; x++) { const e = (y - f) * 0.9; if (x > x0 + e && x < x1 - e) { F(M.LAVA)(x, y, A.hex(['ff801c', 'f56a14', 'ffa032'][h2(x, y) * 3 | 0])); } } light((x0 + x1) / 2, f, 1, 0.42, 0.1, 1.5); };
      if (small) pool(Math.round(W * 0.15), Math.round(W * 0.42)); else { pool(Math.round(W * 0.1), Math.round(W * 0.27)); pool(Math.round(W * 0.73), Math.round(W * 0.9)); }
      const low = Math.max(s.top, ...cards.filter(c => c.y0 >= s.top).map(c => c.y1)), m = small ? 22 : 62;
      golem = { x: Math.round(W * (small ? 0.285 : 0.185)), floor: f, x0: m, x1: W - m, k: Math.max(0.5, Math.min(small ? 0.8 : 1, (f - low - 8) / 70)) };      // kartların altına sığsın
      sources.push({ x: Math.round(W * (small ? 0.28 : 0.185)), y: s.top + 2, m: M.LAVA, p: 0.05 });
    }
    // çıkıntılar: tırmanma yolu
    if (s.id !== 'kapi' && !small) for (let y = s.top + 78, k = 0; y < f - 48; y += 66, k++) {
      const x = freeX(y - 26, y + 14, 46, h2(k, s.top) * W, 5); if (x === null) continue;
      const w = 18 + (h2(k, 3, s.top) * 8 | 0);
      if (s.id === 'projeler') { A.beam(wood, x - w, y, x + w, y + 4, P.wood, k); for (const o of [-w + 5, w - 7]) A.chain(B, x + o, Math.max(s.top, y - 60), y, P.cold, 0.8); }
      else for (let j = 0; j < 9; j++) for (let dx = -w + j * j * 0.22; dx < w - j * j * 0.22; dx++) stone(x + dx, y + j, pick(s.id === 'oduller' ? P.gold : P.stone, [0.95, 0.7, 0.3, 0.55, 0.5, 0.42, 0.35, 0.25, 0.12][j] - dx * 0.004, dx + 60, j));
    }
    if (s.id === 'hakkimda' || s.id === 'sertifikalar') vines(s.top, 20, W - 20, small ? 10 : 26, 70, s.top);
    // duvar fenerleri
    if (s.id !== 'kapi') for (let y = s.top + 44, k = 0; y < f - 50; y += small ? 120 : 84, k++) {
      const x = freeX(y - 14, y + 16, 14, W * (k % 2 ? 0.93 : 0.07), 3); if (x === null || (small && k % 2)) continue;
      const c = s.id === 'sertifikalar' ? [0.5, 0.95, 0.85] : [1.15, 0.72, 0.32]; lamps.push({ x, y, c }); light(x, y, ...c, 1);
    }
    // mum
    const cx = small && s.id === 'projeler' ? (s.dir > 0 ? 14 : W - 14) : small ? far(s, 0.14) : far(s, s.id === 'sertifikalar' ? 0.72 : s.id === 'iletisim' ? 0.36 : 0.15);
    candles.push({ id: s.id, x: cx, y: f - (s.id === 'projeler' && !small ? 1 : 0), lit: false, t: 0 });
    // buhurdan
    if (s.id === 'hakkimda' || s.id === 'oduller') { const x = freeX(s.top, s.top + 110, 40, W * 0.5, 4); if (x !== null) censers.push({ x, y: s.top, len: small ? 50 : 84, a: 0.35, v: 0 }); }
  }

  // kartların çevresini aç, kart gövdesini yerleştir
  for (const c of cards) {
    for (let y = c.y0 - 4; y < c.y1 + 4; y++) for (let x = c.x0 - 4; x < c.x1 + 4; x++) if (sim.inside(x, y)) { sim.mat[y * W + x] = M.AIR; sim.col[y * W + x] = 0; }
    for (let y = c.y0; y < c.y1; y++) for (let x = c.x0; x < c.x1; x++) if (sim.inside(x, y)) { sim.mat[y * W + x] = M.CARD; bg[y * W + x] = P.wall[0]; }
    // kartı tutan zincirler
    const sec = sections.find(s => c.y0 >= s.top && c.y0 < s.bot);
    if (sec && sec.id !== 'kapi') for (const x of [c.x0 + 9, c.x1 - 10]) A.chain(B, x, Math.max(sec.top, c.y0 - 90), c.y0, P.cold, 0.9);
  }

  // Pas Böceği yuvaları: mumun altından geçen devre parçası
  for (const s of sections) {
    if (!['projeler', 'oduller', 'sertifikalar'].includes(s.id)) continue;
    const c = candles.find(c => c.id === s.id); let a = c.x, b = c.x; while (a > 0 && s.path[a - 1]) a--; while (b < W - 1 && s.path[b + 1]) b++;
    if (b - a < 70) for (let x = 0, z = 0; x <= W; x++) if (x === W || !s.path[x]) { if (x - 1 - z > b - a) { a = z; b = x - 1; } z = x + 1; }      // mumun altı kısaysa en uzun parça
    a = Math.max(a, small ? 4 : 26); b = Math.min(b, W - (small ? 5 : 27)); if (b - a < 70) continue;
    for (const t of s.id === 'projeler' && !small ? [0.35, 0.7] : [0.5]) nests.push({ id: s.id, path: s.path, x0: a, x1: b, floor: s.floor, x: Math.round(a + (b - a) * (s.dir > 0 ? t : 1 - t)) });
  }

  // gizli kara elmaslar: yalnızca lidarla görünür
  sections.forEach((s, k) => {
    for (let n = 0; n < 140; n++) {
      const dar = small || n >= 20;                                       // geniş yer yoksa kart aralarına da bak
      const y = Math.round(s.floor - 40 - h2(n, k, 21) * Math.min(dar ? 2000 : 260, s.floor - s.top - 90)), x = freeX(y - (dar ? 6 : 9), y + (dar ? 6 : 9), dar ? 12 : 18, h2(k, n, 22) * W, dar ? 2 : 5); if (x === null) continue;
      let free = true; const e = dar ? 5 : 8; for (let j = -e; j <= e && free; j++) for (let i = -e; i <= e; i++) if (sim.at(x + i, y + j) !== M.AIR) { free = false; break; }
      if (!free || lamps.some(l => Math.hypot(l.x - x, l.y - y) < 22)) continue;
      marks.push({ id: s.id, x, y, r: 6, found: false }); break;
    }
  });

  const titleBox = paintTitle(sim, B, title, font, W);
  if (titleBox) { const n = Math.max(1, Math.round((titleBox.x1 - titleBox.x0) / 70)); for (let i = 0; i <= n; i++) light(titleBox.x0 + (titleBox.x1 - titleBox.x0) * i / n, (titleBox.y0 + titleBox.y1) / 2, 0.8, 0.6, 0.3, 0.5); }
  sim.commit();
  const ambient = sections.map(s => ({ top: s.top, bot: s.bot, c: AMBIENT[s.id] || [0.3, 0.3, 0.3] }));
  return { sim, bg, lights, candles, censers, sources, lamps, cars, marks, golem, nests, sections, ambient, titleBox, small };
}

// İsim: gerçek altın pikseller. Eritilebilir, elektrik iletir, kendini onarır.
function paintTitle(sim, B, lines, font, W) {
  let box = null;
  for (const l of lines) {
    const w = Math.ceil(l.w) + 8, h = Math.ceil(l.h) + 8, c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.font = `${l.size}px "${font}"`; g.textBaseline = 'alphabetic'; g.fillStyle = '#fff';
    const m = g.measureText(l.text), asc = m.fontBoundingBoxAscent, desc = m.fontBoundingBoxDescent;
    g.fillText(l.text, 4, Math.round(4 + (l.h - asc - desc) / 2 + asc));
    const d = g.getImageData(0, 0, w, h).data, on = (x, y) => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] > 110;
    let y0 = h, y1 = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (on(x, y)) { if (y < y0) y0 = y; if (y > y1) y1 = y; }
    const X = Math.round(l.x) - 4, Y = Math.round(l.y) - 4;
    for (let y = -2; y < h + 3; y++) for (let x = -2; x < w + 3; x++) {
      if (on(x, y)) continue;
      let near = false; for (let j = -2; j <= 1 && !near; j++) for (let i = -2; i <= 1; i++) if (on(x + i, y + j)) { near = true; break; }
      if (near) B(X + x, Y + y, P.gold[0]);
    }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (!on(x, y)) continue;
      const t = (y - y0) / Math.max(1, y1 - y0);
      let v = 0.72 - Math.abs(t - 0.35) * 0.5 + (t > 0.5 && t < 0.56 ? -0.18 : 0);
      if (!on(x, y - 1) || !on(x - 1, y)) v += 0.32; else if (!on(x, y + 1) || !on(x + 1, y)) v -= 0.32;
      v += (vn(x + X, y + Y, 9, 4) - 0.5) * 0.22;
      const px = X + x, py = Y + y; if (!sim.inside(px, py)) continue;
      const i = py * W + px; sim.mat[i] = M.GOLD; sim.col[i] = pick(P.gold, v, px, py, 0.5);
    }
    box = box ? { x0: Math.min(box.x0, X), y0: Math.min(box.y0, Y + y0), x1: Math.max(box.x1, X + w), y1: Math.max(box.y1, Y + y1) } : { x0: X, y0: Y + y0, x1: X + w, y1: Y + y1 };
  }
  return box;
}
