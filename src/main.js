import { M, KIND } from './sim.js';
import { buildWorld } from './world.js';
import { Player } from './player.js';
import { Car } from './cars.js';
import { Kurum, lairs } from './kurum.js';
import { Lidar } from './lidar.js';
import { Golem } from './golem.js';
import { Cekim } from './cekim.js';
import { Bocek } from './bocek.js';
import { Renderer } from './render.js';
import * as A from './art.js';
import { toggleSound, bell, noise } from './audio.js';
const { P, glow, hex, bayer, h2, pick } = A;

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement, canvas = $('#world'), page = $('#page'), toast = $('#toast');
const FONT = 'Jacquard 24', OVER = 40, STEP = 1000 / 60;
const FIRE = 'ffffe0 fff0a0 ffd050 ffa030 f06a1c c03a14 701a10'.split(' ').map(c => glow(hex(c)));
const ZAP = [glow(hex('5fd0ff')), glow(hex('b8f0ff')), glow(hex('ffffff'))];

const S = {                                           // oturum durumu
  px: 3, W: 0, H: 0, Vh: 0, paused: matchMedia('(prefers-reduced-motion: reduce)').matches,
  spell: 0, keys: {}, mouse: { x: -999, y: -999, down: false, in: false }, bolts: [], shake: 0, lit: new Set(), found: new Set(), done: false, soot: 0, hp: 3, inv: 0, slain: false, away: 0, t: 0, slow: 0,
};
let R, w, player, garage = [], ride = null, soot = [], lidar = new Lidar(), golem = null, bugs = [], cekim = new Cekim(), view, L, Lout, solidG, LW, LH, cards = [], crows = [], layoutKey = '';

const SPELLS = [
  { id: 'ates', name: 'Ateş', icon: ['....r.......', '....rr......', '...rrr..r...', '...rorr.rr..', '..rroor.rr..', '..roooorror.', '.rrooyooooor', '.rooyyyooyor', '.rooywyyyyor', '..royyywyor.', '..rrooyyorr.', '....rroorr..'], c: { r: 'a3202a', o: 'e8702a', y: 'ffc84a', w: 'fff6d8' } },
  { id: 'su', name: 'Su', icon: ['.....b......', '.....bb.....', '....bcb.....', '....bccb....', '...bcccb....', '..bccwccb...', '..bcwcccbb..', '.bccwccccb..', '.bccccccdb..', '.bdcccccdb..', '..bdddddb...', '...bbbbb....'], c: { b: '1c4a5a', c: '39807c', w: 'b8f0e4', d: '2a6070' } },
  { id: 'yildirim', name: 'Yıldırım', icon: ['.......yyy..', '......yyw...', '.....yyw....', '....yyw.....', '...yywyyy...', '..yywwwy....', '.....ywy....', '....ywy.....', '....wy......', '...wy.......', '...y........', '..y.........'], c: { y: '5fd0ff', w: 'ffffff' } },
  { id: 'petrol', name: 'Petrol', icon: ['...hhhhhh...', '..hddddddh..', '..hhhhhhhh..', '.hdldddddh..', '.gggggggggg.', '.hdldddddh..', '.hdlddddddh.', '.hdldddddh..', '.gggggggggg.', '..hddddddh..', '..hhhhhhhh..', '............'], c: { h: '241519', d: '4a3a44', l: '8a7486', g: '9a7030' } },
  { id: 'barut', name: 'Barut', icon: ['........y.r.', '.......syr..', '......s..y..', '.....s......', '...kkkk.....', '..kkllkkk...', '.kkllkkkkk..', '.kklkkkkkk..', '.kkkkkkkkk..', '.kkkkkkkkk..', '..kkkkkkk...', '....kkkk....'], c: { k: '2c3040', l: '8a94a8', s: '8a6340', y: 'ffc84a', r: 'dc4a40' } },
  { id: 'lidar', name: 'Lidar', icon: ['....gggg....', '..gg....gg..', '.g..tttt..g.', 'g..t....t..g', '..t..ww..t..', '....wccw....', '....wccw....', '...kkkkkk...', '..kllllllk..', '..kddddddk..', '..kddddddk..', '...kkkkkk...'], c: { g: '225a5e', t: '5fd4b8', w: 'd8fff0', c: '9af0d4', k: '1b1c27', l: '8a94a8', d: '4d566a' } },
  { id: 'buz', name: 'Buz', icon: ['.....ww.....', '..w..cc..w..', '..cw.cc.wc..', '...cwccwc...', '....cccc....', 'wccccwwccccw', 'wccccwwccccw', '....cccc....', '...cwccwc...', '..cw.cc.wc..', '..w..cc..w..', '.....ww.....'], c: { w: 'e8fbff', c: '7ab8cc' } },
  { id: 'cekim', name: 'Çekim', icon: ['....pppp....', '..pp....vv..', '.p........v.', '.p..vvvv..v.', 'p..v....v..v', 'p..v.ww..v.v', 'v.v..ww.v..p', 'v..v....v..p', '.v..vvvv..p.', '.v........p.', '..vv....pp..', '....pppp....'], c: { p: '6a4aa8', v: 'b48af0', w: 'f4e8ff' } },
];

// ---------------------------------------------------------------- kurulum
function build() {
  const vw = root.clientWidth, vh = innerHeight;
  const px = S.px = Math.max(2, Math.round(vw / 640) + S.slow);
  root.style.setProperty('--px', px + 'px');
  const W = S.W = Math.ceil(vw / px), H = S.H = Math.ceil(page.offsetHeight / px);
  S.Vh = Math.ceil(vh / px) + OVER * 2; S.vh = Math.ceil(vh / px);
  const oy = scrollY, rc = e => { const r = e.getBoundingClientRect(); return { x: r.left / px, y: (r.top + oy) / px, w: r.width / px, h: r.height / px }; };
  const sections = $$('section[id]').map(e => { const r = rc(e); return { id: e.id, top: Math.round(r.y), bot: Math.round(r.y + r.h) }; });
  sections.at(-1).bot = H;
  cards = $$('[data-solid]').map(el => { el.style.transform = ''; const r = rc(el); return { el, x0: Math.round(r.x), y0: Math.round(r.y), x1: Math.round(r.x + r.w), y1: Math.round(r.y + r.h), heat: 0, wet: 0, zap: 0, dx: 0, dy: 0, vx: 0, vy: 0, a: 0, va: 0 }; });
  const title = $$('#ad span').map(e => ({ ...rc(e), text: e.textContent, size: Math.round(parseFloat(getComputedStyle(e).fontSize) / px) }));
  w = buildWorld({ W, H, px, sections, cards, title, font: FONT });
  w.candles.forEach(c => { c.lit = S.lit.has(c.id); });
  w.sim.onBoom = onBoom; w.sim.onCardCharge = (x, y) => { for (const c of cards) if (x >= c.x0 && x < c.x1 && y >= c.y0 && y < c.y1) { c.zap = 1; c.vx += (Math.random() - 0.5) * 0.12; } };
  const hero = sections[0], sx = Math.round(W * (W < 330 ? 0.5 : 0.76)), sky = A.sky(W, Math.max(hero.bot, S.vh), sx, Math.round(hero.bot * 0.36));
  LW = Math.ceil(W / 4); LH = Math.ceil(S.Vh / 4);
  L = new Float32Array(LW * LH * 3); Lout = new Uint8Array(LW * LH * 4); solidG = new Uint8Array(LW * LH);
  view = new Uint32Array(W * S.Vh);
  R.resize(W, S.Vh, LW, LH, [sky, A.farLayer(W, hero.bot), A.nearLayer(W, hero.bot)]);
  canvas.style.width = W * px + 'px'; canvas.style.height = S.Vh * px + 'px';
  player = new Player(w.sim, Math.round(W * 0.5), hero.floor - 2);
  player.hidden = w.small; ride = null; garage = w.cars.map(c => new Car(w.sim, c));
  w.marks.forEach(m => { m.found = S.found.has(m.id); }); lidar = new Lidar(); S.soot = 0; S.hp = 3; golem = S.slain || !w.golem ? null : new Golem(w.sim, w.golem);
  cekim = new Cekim(); S.tug = null; bugs = S.done ? [] : w.nests.map(n => new Bocek(w.sim, n));
  soot = S.done ? [] : w.candles.flatMap((c, i) => lairs(w.sim, c, w.small).map((x, k) => new Kurum(w.sim, { x, candle: c, seed: i * 2 + k + 1 })));
  const f0 = Math.round(oy / px); if (!player.place(W * 0.5, f0 + (f0 < 40 ? S.vh * 0.62 : 20), f0 + S.vh)) player.place(W * 0.5, 0, H);
  crows = w.small ? [] : [0.2, 0.24, 0.36, 0.56, 0.6].map((t, i) => ({ x: W * t, y: hero.floor - 1, hx: W * t, hy: hero.floor - 1, fly: 0, vx: 0, vy: 0, ph: i, f: i % 2 ? 1 : -1 }));
  root.style.setProperty('--k', px); root.style.setProperty('--frame', `url(${A.frameURL(px)})`);
  layoutKey = vw + 'x' + page.offsetHeight;
  for (let i = 0; i < 40; i++) w.sim.step(f0 - 60, f0 + S.vh + 60);
  if (!player.hidden) for (let i = 0; i < 200 && !player.ground; i++) player.step({});
}

// ---------------------------------------------------------------- büyü
const say = (m, ms = 3200, tepe = false) => { toast.textContent = m; toast.classList.toggle('tepe', tepe || !!w && w.sections.at(-1).floor < scrollY / S.px + S.vh + 20);      // dökümhanede dövüşü kapatmasın
  toast.classList.add('on'); clearTimeout(say.t); say.t = setTimeout(() => toast.classList.remove('on'), ms); };
const clearLine = (x0, y0, x1, y1) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1); for (let i = 1; i <= n; i++) if (w.sim.solid(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n))) return i / n; return 1; };

function castAt(mx, my, first) {
  const s = w.sim, id = SPELLS[S.spell].id, rnd = Math.random;
  let ox = mx, oy = my, dir = null;
  if (!player.hidden) {
    player.face = mx >= player.x ? 1 : -1; const h = player.hand; player.aim = Math.atan2(my - h.y, mx - h.x); player.cast = 14;
    const t = player.tip; if (clearLine(t.x, t.y, mx, my) > 0.96) { ox = t.x; oy = t.y; dir = player.aim; }
  }
  const stream = (m, n, v, jit) => {
    for (let i = 0; i < n; i++) {
      if (dir !== null) { const d = Math.hypot(mx - ox, my - oy), V = Math.min(v + d * 0.012, 7), a = dir + (rnd() - 0.5) * jit; s.emit(Math.round(ox), Math.round(oy), Math.cos(a) * V, Math.sin(a) * V - d / V * 0.07, m, m === M.FIRE ? FIRE[1 + (rnd() * 3 | 0)] : undefined, 200); }
      else s.pour(Math.round(mx + (rnd() - 0.5) * 9), Math.round(my + (rnd() - 0.5) * 9), m);
    }
  };
  if (id === 'ates') { stream(M.FIRE, 5, 3.4, 0.22); noise(900, 0.12, 0.08); }
  else if (id === 'su') { stream(M.WATER, 8, 3.6, 0.12); noise(500, 0.1, 0.05); }
  else if (id === 'petrol') stream(M.OIL, 5, 3, 0.12);
  else if (id === 'yildirim' && (first || S.t % 9 === 0)) {
    if (dir === null) { ox = mx + (rnd() - 0.5) * 50; oy = my - 90; for (let i = 0; i < 90 && s.solid(Math.round(ox), Math.round(oy)); i++) oy++; }
    const pts = [[ox, oy]], n = 9; for (let i = 1; i < n; i++) pts.push([ox + (mx - ox) * i / n + (rnd() - 0.5) * 13, oy + (my - oy) * i / n + (rnd() - 0.5) * 13]); pts.push([mx, my]);
    for (const c of garage) if (c.near(mx, my, 4)) c.charge();
    if (golemAt(mx, my)) { golem.wake(); golem.flinch = 22; }
    S.bolts.push({ pts, t: 9 }); s.shock(Math.round(mx), Math.round(my), 6);
    for (const c of cards) if (mx > c.x0 - 6 && mx < c.x1 + 6 && my > c.y0 - 6 && my < c.y1 + 6) c.zap = 1;
    noise(4000, 0.18, 0.16);
  } else if (id === 'lidar') {
    const own = !player.hidden, t = own ? player.tip : { x: mx, y: my }, r = lidar.cast(s, t.x, t.y, own ? player.aim : null, own ? 14 : 30, [...soot, ...bugs, golem].filter(k => k?.alive), w.marks, S.t);
    for (const k of r.found) k.seen = 420; for (const m of r.got) reveal(m);
    if (first || S.t % 7 === 0) noise(3200, 0.05, 0.03);
  } else if (id === 'buz') {
    let x = mx, y = my; if (!player.hidden) {                                         // asadan çıkar, ilk değdiği yerde yayılır
      const t = player.tip, a = player.aim, far = Math.min(230, Math.hypot(mx - t.x, my - t.y)); let d = 0;
      for (; d < far; d++) { x = t.x + Math.cos(a) * d; y = t.y + Math.sin(a) * d; const m = s.at(Math.round(x), Math.round(y)); if ((d > 3 && s.solid(Math.round(x), Math.round(y))) || m === M.WATER || m === M.LAVA || golemAt(x, y)) break; }
      for (let i = 0; i < 5; i++) s.emit(Math.round(t.x), Math.round(t.y), Math.cos(a) * (3 + rnd() * 2) + (rnd() - 0.5) * 0.5, Math.sin(a) * (3 + rnd() * 2) + (rnd() - 0.5) * 0.5, M.EMBER, FROST[rnd() * 3 | 0], 8 + d / 5, 2);
    }
    s.freeze(x, y, 6); if (golem?.alive) golem.frost(x, y, 4); for (const k of soot) if (k.near(x, y, 6)) k.freeze(); for (const b of bugs) if (b.near(x, y, 8)) b.freeze();
    for (let i = 0; i < 3; i++) s.emit(Math.round(x + (rnd() - 0.5) * 10), Math.round(y + (rnd() - 0.5) * 10), (rnd() - 0.5) * 0.7, -rnd() * 0.5, M.EMBER, FROST[rnd() * 3 | 0], 24, 2);
    if (first || S.t % 6 === 0) noise(5200, 0.09, 0.05);
  } else if (id === 'cekim') {
    cekim.pull(s, mx, my, [...bugs, ...soot]); cekim.at = S.t; if (first || S.t % 8 === 0) noise(240, 0.14, 0.07);
  } else if (id === 'barut' && first) {
    if (dir !== null) { const d = Math.hypot(mx - ox, my - oy), V = 4.6; bombs.push({ x: ox, y: oy, vx: Math.cos(dir) * V, vy: Math.sin(dir) * V - d / V * 0.06, t: 85 }); } else s.boom(mx, my, 13, 1.25);
  }
}
// Bırakınca imlecin savrulduğu yöne, imleç durgunsa Lambacı'nın baktığı yöne fırlatır.
function hurl(to) {
  let dx = 0, dy = 0; if (to) { const d = Math.hypot(to.x - cekim.x, to.y - cekim.y) || 1; dx = (to.x - cekim.x) / d; dy = (to.y - cekim.y) / d; cekim.vx = cekim.vy = 0; } else if (!player.hidden) { dx = Math.cos(player.aim); dy = Math.sin(player.aim); }
  S.tug = null; const r = cekim.release(w.sim, dx, dy); if (r && r.v && (r.n || r.bodies.length)) noise(700, 0.22, 0.2);
}
const bombs = [], FROST = ['e8fbff', '9fd6e6', '6fb3c8'].map(c => glow(hex(c)));
const golemAt = (x, y) => { if (!golem?.alive) return false; const c = golem.local(x, y); return c >= 0 && golem.st[c] > 0 && y < golem.floor; };
function onBoom(x, y, r) {
  S.shake = Math.min(7, r * 0.45); noise(180, 0.7, 0.5);
  for (const c of cards) {
    const nx = Math.max(c.x0, Math.min(c.x1, x)), ny = Math.max(c.y0, Math.min(c.y1, y)), d = Math.hypot(nx - x, ny - y); if (d > r * 4) continue;
    const k = (1 - d / (r * 4)) * r * 0.16, a = Math.atan2((c.y0 + c.y1) / 2 - y, (c.x0 + c.x1) / 2 - x); c.vx += Math.cos(a) * k; c.vy += Math.sin(a) * k; c.va += (x < (c.x0 + c.x1) / 2 ? 1 : -1) * k * 0.12; if (d < r) c.heat = 1;
  }
  for (const c of w.censers) if (Math.hypot(c.x - x, c.y + c.len - y) < 90) c.v += (c.x > x ? 1 : -1) * 0.05;
  for (const c of garage) c.knock(x, y, r);
  for (const k of soot) k.knock(x, y, r); for (const b of bugs) b.knock(x, y, r);
  if (golem?.alive) { const n = golem.knock(x, y, r); if (n > 20) S.shake = Math.max(S.shake, 6); else if (golem.soft && golem.near(x, y, 4) && !S.toldHot) { S.toldHot = true; say('Kızgın cüruf esniyor, kırılmıyor. Önce suyla taşlaştır.', 5200); } }
  if (!player.hidden && !ride) { const d = Math.hypot(player.x - x, player.y - 12 - y); if (d < r * 2.4) { const k = 1 - d / (r * 2.4); player.vx += Math.sign(player.x - x) * 3 * k; player.vy -= 3 * k; } }
}

function light(c) {
  if (c.lit) return; c.lit = true; S.lit.add(c.id); bell(160 + S.lit.size * 26);
  for (let i = 0; i < 34; i++) w.sim.emit(c.x, c.y - 28, (Math.random() - 0.5) * 2, -Math.random() * 1.6, M.EMBER, glow(P.gold[3 + (Math.random() * 4 | 0)]), 60 + Math.random() * 60, 2);
  $('#mum').textContent = `${S.lit.size}/${w.candles.length}`;
  if (S.done) return;
  if (S.lit.size === w.candles.length) { S.done = true; for (const k of soot) k.die(); soot = []; for (const b of bugs) { b.die(); b.mend(); } bugs = []; say('Altı mum da yandı. Yaratıklar dağıldı, mumlar artık sönmez.', 6000); S.rain = 420; bell(110); setTimeout(() => bell(147), 700); setTimeout(() => bell(220), 1400); }
  else say(`Mum yandı: ${S.lit.size}/${w.candles.length}`);
}

// ---------------------------------------------------------------- Kurum ve gizli elmaslar
function snuff(c) {
  c.lit = false; S.lit.delete(c.id); $('#mum').textContent = `${S.lit.size}/${w.candles.length}`; bell(92);
  for (const i of [-7, 0, 7]) for (let j = 0; j < 7; j++) w.sim.pour(c.x + i + (j & 1), c.y - 31 - j, M.SMOKE);
  say(`Kurum bir mumu söndürdü: ${S.lit.size}/${w.candles.length}`);
}
function reveal(m) {
  if (m.found) return; m.found = true; S.found.add(m.id); bell(330 + S.found.size * 40);
  for (let i = 0; i < 30; i++) w.sim.emit(m.x, m.y, (Math.random() - 0.5) * 2.4, (Math.random() - 0.5) * 2.4, M.EMBER, glow(P.water[5]), 40 + Math.random() * 30, 2);
  say(S.found.size === w.marks.length ? 'Bütün kara elmasları buldun.' : `Gizli kara elmas: ${S.found.size}/${w.marks.length}`, 4200);
}
function stepSoot(cy) {
  if (S.soot > 0) S.soot--;
  for (const k of soot) {
    const c = k.candle; if (c.y < cy + 6 || c.y - 34 > cy + S.vh) continue;       // yalnızca mumu ekrandayken davranır
    k.step();
    if (k.woke) { noise(240, 0.4, 0.12); if (!S.told) { S.told = true; say(w.small ? 'Bir Kurum mumunu söndürmeye geliyor. Üstüne su dök.' : 'Bir Kurum mumunu söndürmeye geliyor. Su onu dağıtır.', 5200); } }
    if (k.snuffed && c.lit) snuff(c);
    if (k.awake) for (const q of garage) { const b = q.box; if (Math.abs(q.v) > 0.9 && k.x + 5 > b.x0 && k.x - 5 < b.x1 && k.y > b.y0 && k.y - 12 < b.y1) k.die(q.v); }
    if (k.awake && !player.hidden && !ride && !S.soot && Math.abs(k.x - player.x) < 9 && Math.abs(k.y - player.y) < 16) { S.soot = 300; player.vx += Math.sign(player.x - k.x || 1) * 1.6; noise(300, 0.25, 0.14); }      // lambayı is kaplar
    if (k.died) noise(420, 0.4, 0.22);
  }
}
// ---------------------------------------------------------------- Pas Böceği
function stepBugs(cy) {
  for (const b of bugs) {
    if (b.floor + 24 < cy || b.floor - 70 > cy + S.vh) { if (b.alive || b.floor + 400 < cy || b.floor - 400 > cy + S.vh) continue; }      // yalnızca bölümünün zemini ekrandayken davranır
    b.step(); if (b.popped && b.held && w.small && !S.toldHurl) { S.toldHurl = true; say('Fırlatmak için bir yere dokun.', 3600, true); }
    if (b.woke && !S.toldBug) { S.toldBug = true; say(w.small ? 'Pas Böceği devreyi kemiriyor. Çekim ile dokun.' : 'Pas Böceği devreyi kemiriyor. Çekim ile basılı tutup sök, savurup bırak.', w.small ? 4200 : 6500, true); }
    if (b.bit) noise(3000, 0.06, 0.08);
    if (b.popped) { b.popped = false; noise(900, 0.16, 0.18); }
    if (b.alive && !b.clings && !b.held) {
      for (const q of garage) { const c = q.box; if (Math.abs(q.v) > 0.9 && b.x + 6 > c.x0 && b.x - 6 < c.x1 && b.y + 4 > c.y0 && b.y - 4 < c.y1) b.die(); }
      if (b.state === 'uc' && Math.hypot(b.vx, b.vy) > 2) for (const k of soot) if (k.awake && k.near(b.x, b.y, 5)) k.die(Math.sign(b.vx));      // fırlatılan böcek Kurum'u dağıtır
    }
    if (b.died) { bell(247); noise(1400, 0.25, 0.2); if (b.fixed) say('Böcek kırıldı, devre yeniden iletiyor.', 3600, true); }
  }
}
const GEM = ['....g....', '...gkg...', '..gklkg..', '.gklwlkg.', 'gkllwllkg', '.gkklkkg.', '..gkkkg..', '...gkg...', '....g....'], GC = { g: glow(P.gold[4]), k: P.coal[2], l: P.coal[4], w: glow(hex('b8f0ff')) };
function drawMark(m, put, lum) {
  GEM.forEach((r, j) => [...r].forEach((q, i) => { if (GC[q]) put(m.x + i - 4, m.y + j - 4, GC[q]); })); lum(m.x, m.y, 0.3, 0.42, 0.42);
}

// ---------------------------------------------------------------- Cüruf Golemi ve Lambacı'nın canı
function hurt(dir) {
  if (S.inv > 0 || player.hidden || ride) return;
  S.hp--; S.inv = 90; S.calm = 0; player.vx = dir * 2.4; player.vy = -2.2; S.shake = Math.max(S.shake, 4); noise(260, 0.35, 0.3);
  for (let i = 0; i < 16; i++) w.sim.emit(Math.round(player.x), Math.round(player.y - 16), dir * Math.random() * 2 + (Math.random() - 0.5), -Math.random() * 2, M.EMBER, FIRE[1 + (Math.random() * 3 | 0)], 40, 1);
  if (S.hp > 0) return;
  const sec = w.sections.find(q => player.y >= q.top && player.y < q.bot) || w.sections.at(-1), c = w.candles.find(c => c.id === sec.id);      // düşünce mumun başında yeniden yanar
  if (c) player.place(c.x, c.y - 38, c.y + 1); S.hp = 3; S.inv = 200; bell(131); say('Lambacı düştü, mumun başında yeniden yandı.', 4200);
}
function stepGolem(cy) {
  if (S.inv > 0) S.inv--; if (S.hp < 3 && !(golem?.awake) && ++S.calm > 420) { S.hp++; S.calm = 0; }
  const g = golem; if (!g) return; if (!g.alive) { if (!S.slain) slay(g); return; }
  if (g.floor < cy + 10 || g.y - g.h > cy + S.vh) { if (g.awake && ++S.away > 600) g.reset(); return; } S.away = 0;
  const top = w.sections.at(-1).top, here = !player.hidden && !ride && player.y > top; g.step(here ? player : null);
  if (g.woke) { S.shake = 6; bell(65); noise(120, 1.1, 0.5); say(w.small ? 'Cüruf Golemi uyandı. Suyla taşlaştır, barutla kır.' : 'Cüruf Golemi uyandı. Suyla taşlaştır, barutla kır, buzla yavaşlat.', 6000); }
  if (g.trod) { S.shake = Math.max(S.shake, 1.6); noise(140, 0.18, 0.2); g.trod = false; }
  if (g.threw) noise(500, 0.3, 0.2);
  if (g.stomp) {
    S.shake = 7; noise(110, 0.6, 0.5); for (let i = 0; i < 40; i++) { const d = (Math.random() - 0.5) * g.w * 1.7; w.sim.emit(Math.round(g.x + d), g.floor - 1, d * 0.03, -Math.random() * 1.8, M.EMBER, P.rock[4 + (Math.random() * 2 | 0)], 30, 1); }
    if (here && Math.abs(player.x - g.x) < g.w * 0.95 && g.y - player.y < 12) hurt(Math.sign(player.x - g.x) || 1);
  }
  if (!here || !g.awake || g.state === 'kalk' || S.inv) return;
  if ([8, 20].some(q => golemAt(player.x, player.y - q))) return hurt(Math.sign(player.x - g.x) || 1);
  const b = player.box, s = w.sim; for (let k = 0; k < s.pn; k++) if (s.pm[k] === M.LAVA && !s.pfx[k] && s.px[k] > b.x0 && s.px[k] < b.x1 && s.py[k] > b.y0 && s.py[k] < b.y1) return hurt(Math.sign(s.vx[k]) || 1);
}
function slay(g) {
  S.slain = true; S.hp = 3; S.shake = 7; bell(98); setTimeout(() => bell(147), 600); setTimeout(() => bell(196), 1200); noise(160, 1.4, 0.5);
  const x = w.golem.x, y = g.floor - 26; for (let i = 0; i < 60; i++) w.sim.emit(x, y, (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3, M.EMBER, glow(P.gold[3 + (Math.random() * 4 | 0)]), 70, 2);
  say('Cüruf Golemi yıkıldı. Geriye kara elmas kalbi kaldı.', 6500);
}
function drawGolem(put, lum, seen) {
  if (golem?.alive && seen(golem.y - 40)) {
    golem.draw(put, lum);
    if (golem.state === 'uyku' && !player.hidden && !ride && golem.near(player.x, player.y - 10, 26)) drawKey(put, golem.x, golem.y - golem.h + golem.drop - 14);
  }
  if (S.slain && seen(w.golem.floor)) {                                                // kalp: üç kat iri elmas
    const X = w.golem.x, Y = Math.round(w.golem.floor - 26 + Math.sin(S.t * 0.04) * 2), q = w.small ? 2 : 3;
    GEM.forEach((r, j) => [...r].forEach((c, i) => { if (!GC[c]) return; for (let b = 0; b < q; b++) for (let a = 0; a < q; a++) { const x = X + (i - 4) * q + a, y = Y + (j - 4) * q + b; put(x, y, c === 'l' ? (((x + y - (S.t >> 2)) % 23 + 23) % 23 < 2 ? glow(P.cold[6]) : P.coal[4 - (a + b > 2 ? 1 : 0)]) : GC[c]); } })); lum(X, Y, 0.9, 1.1, 1.2);
  }
}
const drawKey = (put, cx, cy) => { const x = Math.round(cx) - 3, y = Math.round(cy + Math.sin(S.t * 0.08)); KEY_E.forEach((r, j) => [...r].forEach((q, i) => put(x + i, y + j, q === '#' ? glow(P.gold[5]) : P.coal[0]))); };

// ---------------------------------------------------------------- güncelleme
function tick() {
  S.t++; const s = w.sim, cy = Math.floor(scrollY / S.px), y0 = cy - 60, y1 = cy + S.vh + 60, m = S.mouse;
  const mx = m.x / S.px, my = m.y / S.px + scrollY / S.px;
  if (m.down || m.hold > 0) { m.hold--; castAt(mx, my, m.first); m.first = false; }
  if (S.tug) { if (SPELLS[S.spell].id !== 'cekim' || --S.tug.n <= 0) S.tug = null; else castAt(S.tug.x, S.tug.y, false); }      // telefonda dokunuş basılı tutma sayılır
  if (cekim.on && cekim.at !== S.t) hurl();      // hızlı tık da en az 8 kare sürer
  if (!player.hidden) {
    if (ride) { player.x = ride.x; player.y = ride.y - 2; player.vx = ride.v; player.vy = 0; } else player.step(S.keys);
    if (player.y < cy - 6 || player.y - 30 > cy + S.vh + 6) {
      if (ride && S.t - S.keyT >= 40) leave(true);
      if (S.t - S.keyT < 40) follow(true);
      else if (S.t - S.scrollT > 8 && player.place(S.W * 0.5, cy + S.vh * 0.25, cy + S.vh)) for (let i = 0; i < 40; i++) s.emit(Math.round(player.x), Math.round(player.y - 14), (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3, M.EMBER, glow(P.gold[3 + (Math.random() * 4 | 0)]), 40, 2);
    } else if (S.t - S.keyT < 90) follow(false);
  }
  stepCars(y0, y1); stepSoot(cy); stepBugs(cy); stepGolem(cy); lidar.age(S.t);
  for (const q of w.sources) if (q.y > y0 && q.y < y1 && Math.random() < q.p) s.emit(q.x, q.y, 0, 0.5, q.m, undefined, 600);
  if (S.rain > 0) { S.rain--; for (let i = 0; i < 3; i++) s.emit((Math.random() * S.W) | 0, cy + 2, 0, 1, M.EMBER, glow(P.gold[2 + (Math.random() * 5 | 0)]), 500, 1); }
  for (let i = bombs.length - 1; i >= 0; i--) {
    const b = bombs[i]; b.vy += 0.13; let hit = --b.t <= 0;
    for (let k = 0; k < 6 && !hit; k++) { const nx = b.x + b.vx / 6, ny = b.y + b.vy / 6; if (s.solid(Math.round(nx), Math.round(ny)) || s.at(Math.round(nx), Math.round(ny)) === M.FIRE || golemAt(nx, ny)) hit = true; else { b.x = nx; b.y = ny; } }
    s.emit(Math.round(b.x), Math.round(b.y), (Math.random() - 0.5) * 0.6, -0.4, M.EMBER, FIRE[2], 12, 1);
    if (hit) { s.boom(b.x, b.y, 14, 1.3); bombs.splice(i, 1); }
  }
  // havada süzülen toz ve köz
  if (S.t % 7 === 0) { const y = cy + Math.random() * S.vh, sec = w.sections.find(q => y >= q.top && y < q.bot); if (sec) { const warm = sec.id === 'iletisim' || sec.id === 'oduller' || sec.id === 'kapi'; s.emit((Math.random() * S.W) | 0, y | 0, (Math.random() - 0.5) * 0.3, warm ? -0.2 : 0, M.EMBER, warm ? glow(P.gold[3]) : P.cold[5], 160, 2); } }
  s.step(y0, y1);
  s.heal(cy - 30, cy + S.vh + 30, 5200, 420, [player.hidden || ride ? null : player.box, ...garage.map(c => c.box)]);
  // mumlar
  for (const c of w.candles) {
    if (c.lit || c.y < y0 || c.y - 40 > y1) continue;
    for (let j = 20; j < 36 && !c.lit; j++) for (let i = -9; i <= 9; i++) if (s.at(c.x + i, c.y - j) === M.FIRE) { light(c); break; }
    for (let j = 10; j < 22 && !c.lit; j++) for (let i = -3; i <= 3; i++) if (s.inside(c.x + i, c.y + j) && s.charge[(c.y + j) * S.W + c.x + i]) { light(c); break; }
    for (let k = 0; k < s.pn && !c.lit; k++) if (s.pm[k] === M.FIRE && Math.abs(s.px[k] - c.x) < 9 && Math.abs(s.py[k] - c.y + 27) < 9) light(c);
  }
  for (const c of w.censers) { c.v += -Math.sin(c.a) * 0.0011; c.v *= 0.9994; if (!player.hidden && Math.abs(player.x - c.x - Math.sin(c.a) * c.len) < 9 && Math.abs(player.y - 14 - c.y - Math.cos(c.a) * c.len) < 18) c.v += player.vx * 0.002; c.a += c.v; if (c.y > y0 - 100 && c.y < y1 && S.t % 16 === 0) s.pour(Math.round(c.x + Math.sin(c.a) * c.len), Math.round(c.y + Math.cos(c.a) * c.len) - 6, M.SMOKE); }
  for (const c of crows) {
    c.ph += 0.2; const near = (x, y, d) => Math.hypot(x - c.x, y - c.y) < d;
    if (!c.fly && ((m.in && near(mx, my, 24)) || (!player.hidden && near(player.x, player.y, 26)) || S.shake > 3)) { c.fly = 1; c.f = Math.random() < 0.5 ? -1 : 1; c.vx = c.f * (1 + Math.random()); c.vy = -1.6 - Math.random(); }
    if (c.fly) { c.fly++; c.x += c.vx; c.y += c.vy; c.vy *= 0.99; if (c.fly > 420) { c.x += (c.hx - c.x) * 0.04; c.y += (c.hy - c.y) * 0.04; c.vx = c.vy = 0; c.f = c.hx > c.x ? 1 : -1; if (near(c.hx, c.hy, 1.5)) { c.x = c.hx; c.y = c.hy; c.fly = 0; } } }
    else if (Math.random() < 0.003) c.f *= -1;
  }
  if (S.t % 3 === 0) stepCards(y0, y1);
  S.shake *= 0.86; for (let i = S.bolts.length - 1; i >= 0; i--) if (--S.bolts[i].t <= 0) S.bolts.splice(i, 1);
}
// ---------------------------------------------------------------- araçlar
function stepCars(y0, y1) {
  for (const c of garage) {
    if (c.y < y0 || c.y - 50 > y1) continue;
    const mine = ride === c, dir = (S.keys.right ? 1 : 0) - (S.keys.left ? 1 : 0), other = [...garage.filter(o => o !== c), ...soot.filter(k => k.awake)].map(o => o.box);
    if (c.q.auto) for (const k of soot) { const d = (k.x - c.x) * c.face; if (k.alive && d > 0 && d < 110 && Math.abs(k.y - c.y) < 24) k.seen = Math.max(k.seen, 60); }       // O Gaca'nın lidarı Kurum'u ele verir
    if (mine && (dir || c.kind === 'gaca' || S.t - c.held < 90)) { if (dir) c.held = S.t; c.step({ dir, up: S.keys.up }); if (c.q.auto) { c.dir = c.face; c.sees = c.look(c.face, other); c.sweep(other); } }
    else if (c.q.auto) c.auto([!player.hidden && !ride ? player.box : null, ...other]);
    else c.step();
    if (c.hit) { S.shake = Math.max(S.shake, 3); noise(300, 0.35, 0.3); }
    if (c.fresh) { c.fresh = false; noise(2600, 0.3, 0.12); if (mine || w.small) say(`${c.name} şarj oldu.`); }
  }
}
function enter(c) {
  ride = c; c.rider = true; c.held = S.t; bell(196); S.keyT = S.t;
  say(c.kind === 'gaca' ? 'The Gaca: A ve D sür, W zıpla, E in. Yıldırım şarj eder.' : 'O Gaca otonomdur, kendi gider. Direksiyon için A ve D, inmek için E.', 5200);
}
function leave(silent) {
  const c = ride; ride = null; c.rider = false; player.vx = c.v; player.vy = silent ? 0 : -1.6; player.x = c.x; player.y = c.y - c.q.h - 1;
  if (player.blocked(player.x, player.y)) player.y = c.y;
  for (const p of player.cape) { p.x = p.ox = player.x; p.y = p.oy = player.y - 14; }
}
const KEY_E = ['#######', '#.....#', '#.###.#', '#.#...#', '#.##..#', '#.#...#', '#.###.#', '#.....#', '#######'];
function drawCars(put, lum, seen) {
  for (const c of garage) {
    if (!seen(c.y)) continue; c.draw(put, lum, S.t);
    if (!player.hidden && !ride && c.near(player.x, player.y)) drawKey(put, c.x, c.y - c.q.h - 16);
  }
}
function follow(hard) {
  const top = scrollY / S.px, a = top + S.vh * 0.34, b = top + S.vh * 0.72; let d = 0;
  if (player.y < a) d = player.y - a; else if (player.y > b) d = player.y - b;
  if (d) { S.auto = S.t; scrollBy({ top: d * S.px * (hard ? 0.4 : 0.12), behavior: 'instant' }); }
}
function stepCards(y0, y1) {
  const s = w.sim, W = S.W;
  for (const c of cards) {
    if (c.y1 < y0 || c.y0 > y1) continue;
    let heat = 0, wet = 0; const look = (x, y) => { if (!s.inside(x, y)) return; const i = y * W + x, m = s.mat[i]; if (m === M.FIRE || m === M.LAVA || (s.life[i] && KIND[m] < 3)) heat++; else if (m === M.WATER || m === M.BLOOD) wet++; };
    for (let x = c.x0; x < c.x1; x += 2) { look(x, c.y0 - 1); look(x, c.y0 - 3); look(x, c.y1); } for (let y = c.y0; y < c.y1; y += 2) { look(c.x0 - 1, y); look(c.x1, y); }
    c.heat = Math.max(c.heat * 0.985, Math.min(1, heat / 14)); if (wet > 3) c.heat *= 0.9; c.wet = Math.max(c.wet * 0.985, Math.min(1, wet / 16)); c.zap *= 0.88;
    c.vx += -c.dx * 0.16; c.vy += -c.dy * 0.16; c.va += -c.a * 0.16; c.vx *= 0.82; c.vy *= 0.82; c.va *= 0.82; c.dx += c.vx; c.dy += c.vy; c.a += c.va;
    const mv = Math.abs(c.dx) + Math.abs(c.dy) + Math.abs(c.a) > 0.05, st = c.el.style, on = !player.hidden && player.ground && player.x > c.x0 - 2 && player.x < c.x1 + 2 && Math.abs(player.y - c.y0) < 3;
    st.transform = mv ? `translate(${(c.dx * S.px).toFixed(1)}px,${(c.dy * S.px).toFixed(1)}px) rotate(${c.a.toFixed(2)}deg)` : '';
    st.setProperty('--heat', c.heat.toFixed(2)); st.setProperty('--wet', c.wet.toFixed(2)); st.setProperty('--zap', c.zap > 0.05 ? c.zap.toFixed(2) : 0); c.el.classList.toggle('on', on);
  }
}

// ---------------------------------------------------------------- çizim
function render() {
  const { W, H, Vh } = S, s = w.sim, { mat, col, life, charge } = s, bg = w.bg, t = S.t;
  const cy = Math.floor(scrollY / S.px) - OVER;
  L.fill(0); solidG.fill(0);
  const add = (gx, gy, r, g, b) => { if (gx < 0 || gy < 0 || gx >= LW || gy >= LH) return; const k = (gy * LW + gx) * 3; L[k] = Math.min(2.6, L[k] + r); L[k + 1] = Math.min(2.6, L[k + 1] + g); L[k + 2] = Math.min(2.6, L[k + 2] + b); };
  const lum = (x, y, r, g, b) => add(x >> 2, (y - cy) >> 2, r, g, b);
  for (let vy = 0; vy < Vh; vy++) {
    const y = cy + vy, o = vy * W;
    if (y < 0 || y >= H) { view.fill(y < 0 ? 0 : 0xff080608, o, o + W); continue; }
    const row = y * W, gy = vy >> 2;
    for (let x = 0; x < W; x++) {
      const i = row + x, m = mat[i]; let c;
      if (m === 0 || m === 6) c = bg[i];
      else {
        c = col[i];
        if (m >= 12) {
          if (m === M.FIRE) { const l = life[i]; c = FIRE[l > 34 ? 0 : l > 26 ? 1 : l > 18 ? 2 : l > 12 ? 3 : l > 7 ? 4 : l > 3 ? 5 : 6]; add(x >> 2, gy, 0.3, 0.15, 0.05); }
          else if (m === M.LAVA) { const n = ((x * 7 + y * 13 + (t >> 2) * 3) & 31) + ((x >> 2) * 5 + (y >> 1) * 11 + (t >> 4) & 15); c = y > 0 && mat[i - W] === 0 ? FIRE[1] : n > 38 ? FIRE[2] : n > 22 ? FIRE[3] : n > 8 ? FIRE[4] : FIRE[5]; add(x >> 2, gy, 0.12, 0.045, 0.01); }
          else if (m === M.ICE) { const b = bg[i], q = (x * 5 + y * 3 + ((x ^ y) & 7)) % 19; c = y > 0 && mat[i - W] !== M.ICE ? 0xfffff2e0 : q < 2 ? 0xfff0dcc0 : b ? ((((c & 0xfefefe) >>> 1) + ((c & 0xfcfcfc) >>> 2) + ((b & 0xfcfcfc) >>> 2)) | 0xff000000) >>> 0 : c; }
          else if (m === M.WATER || m === M.BLOOD || m === M.OIL) { if (y > 0 && mat[i - W] === 0) c = m === M.WATER ? P.water[5] : m === M.BLOOD ? P.blood[4] : P.coal[5]; else { const b = bg[i]; if (b) c = (((c & 0xfefefe) >>> 1) + ((b & 0xfefefe) >>> 1) + 0x0a0604 | 0xff000000) >>> 0; if (m === M.WATER && ((x + (t >> 3) + (y * 3)) % 37) < 2) c = P.water[4]; } }
          else if (bayer(x, y) > life[i] / 110) c = bg[i];
        } else {
          if (KIND[m] === 1) solidG[gy * LW + (x >> 2)]++;
          if (life[i]) { c = FIRE[2 + ((h2(x, y, t >> 2) * 5) | 0)]; add(x >> 2, gy, 0.16, 0.07, 0.02); }
          else if (m === M.GOLD) { const q = (x + y * 2 - t * 3) % 900; if (q > -5 && q < 3) c = glow(P.gold[6]); }
        }
      }
      if (charge[i]) { c = ZAP[(charge[i] + x + t) % 3]; add(x >> 2, gy, 0.05, 0.14, 0.2); }
      view[o + x] = c;
    }
  }
  const put = (x, y, c) => { y -= cy; if (x >= 0 && x < W && y >= 0 && y < Vh) view[y * W + x] = c; };
  const seen = y => y > cy - 60 && y < cy + Vh + 60;
  // sabit ışıklar
  for (const l of w.lights) if (seen(l.y)) { const f = 0.94 + Math.sin(t * 0.05 + l.x) * 0.06; lum(l.x, l.y, l.r * f, l.g * f, l.b * f); }
  for (const c of w.censers) if (seen(c.y + c.len)) {
    const ex = c.x + Math.sin(c.a) * c.len, ey = c.y + Math.cos(c.a) * c.len;
    for (let q = 0; q < c.len; q++) put(Math.round(c.x + Math.sin(c.a) * q), Math.round(c.y + Math.cos(c.a) * q), q % 4 < 2 ? P.gold[3] : P.gold[1]);
    for (let j = -6; j <= 8; j++) { const hw = j < 0 ? 2 + (j + 6) * 0.75 : 6.5 - j * 0.65; for (let i = -Math.round(hw); i <= hw; i++) put(Math.round(ex) + i, Math.round(ey) + j, j < 0 && j > -5 && (i & 1) ? glow(FIRE[2 + (h2(i, j, t >> 3) * 3 | 0)]) : pick(P.gold, 0.75 - i / hw * 0.35 - (j === 0 ? 0.3 : 0), i + 9, j + 9)); }
    lum(ex, ey, 1.5, 0.85, 0.35);
  }
  for (const l of w.lamps) if (seen(l.y)) {
    const cold = l.c[0] < l.c[2];
    for (let j = -9; j < -4; j++) put(l.x, l.y + j, P.cold[4]);
    for (let j = -4; j <= 6; j++) { const hw = j < -2 ? 1 + j + 4 : j > 4 ? 3 : 4; for (let i = -hw; i <= hw; i++) { const e = Math.abs(i) === hw || j < -2 || j > 4 || i === 0 && j !== 1; put(l.x + i, l.y + j, e ? pick(P.gold, 0.55 - i * 0.07, i + 9, j + 9) : cold ? glow(P.water[5]) : FIRE[Math.abs(j - 2) + Math.abs(i) > 3 ? 3 : 1 + (h2(i, j, t >> 3) * 2 | 0)]); } }
  }
  for (const c of w.candles) if (seen(c.y)) drawCandle(c, put, lum, t);
  for (const c of crows) if (seen(c.y)) { const X = Math.round(c.x), Y = Math.round(c.y), k = hex('0a0a0d'), g = P.coal[4], f = c.f; if (c.fly) { const u = Math.sin(c.ph * 2.2) > 0 ? -1 : 1; for (let i = 0; i < 6; i++) { put(X - i, Y + Math.round(u * i * 0.7), i < 5 ? k : g); put(X + i, Y + Math.round(u * i * 0.7), k); } put(X + f, Y, k); put(X + f * 2, Y, P.gold[3]); } else { for (const [i, j, a] of [[0, 0, g], [-1, -1, k], [0, -1, k], [1, -1, k], [-2, -1, k], [-3, 0, k], [-1, -2, k], [0, -2, g], [1, -2, k], [2, -2, k], [1, -3, k], [2, -3, k], [3, -3, P.gold[3]]]) put(X + i * f, Y + j, a); } }
  for (const b of bombs) for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) if (i * i + j * j < 11) put(Math.round(b.x) + i, Math.round(b.y) + j, P.coal[i + j < -2 ? 5 : 2]);
  for (const m of w.marks) if (m.found && seen(m.y)) drawMark(m, put, lum);
  for (const b of bugs) if (seen(b.y)) b.draw(put, lum);
  drawGolem(put, lum, seen); drawCars(put, lum, seen);
  for (const k of soot) if (seen(k.y)) k.draw(put, lum);
  const dim = S.soot ? 0.3 + 0.7 * Math.max(0, 1 - S.soot / 90) : 1;
  if (!player.hidden && !ride && S.hp < 3) for (let i = 0; i < 3; i++) { const x = Math.round(player.x) - 5 + i * 5, y = Math.round(player.y) - 40, on = i < S.hp; put(x, y, on ? FIRE[1] : P.coal[4]); put(x, y - 1, on ? FIRE[2] : P.coal[3]); put(x - 1, y, on ? FIRE[4] : P.coal[2]); put(x + 1, y, on ? FIRE[4] : P.coal[2]); put(x, y - 2, on ? FIRE[4] : P.coal[2]); }
  if (!player.hidden && !ride) { if (!(S.inv && S.t & 4)) player.draw(put); lum(player.x + player.face * 3, player.y - 23, 1.15 * dim, 0.86 * dim, 0.5 * dim); const q = player.tip; lum(q.x, q.y, 0.5, 0.38, 0.2); }
  for (let k = 0; k < s.pn; k++) { const x = Math.floor(s.px[k]), y = Math.floor(s.py[k]); put(x, y, s.pc[k]); if (s.pm[k] === M.FIRE) { put(x + 1, y, s.pc[k]); lum(x, y, 0.35, 0.17, 0.05); } else if (s.pm[k] === M.LAVA) lum(x, y, 0.4, 0.16, 0.04); else if (s.pfx[k] && (s.pc[k] >>> 24) === 128) lum(x, y, 0.07, 0.05, 0.02); }
  cekim.draw(put, lum, player.hidden ? null : player.tip); lidar.draw(put, lum, W, t);
  for (const b of S.bolts) for (let i = 1; i < b.pts.length; i++) { const [ax, ay] = b.pts[i - 1], [bx, by] = b.pts[i]; A.line(put, ax | 0, ay | 0, bx | 0, by | 0, ZAP[(b.t + i) % 3]); if (b.t > 4) A.line(put, (ax | 0) + 1, ay | 0, (bx | 0) + 1, by | 0, ZAP[0]); lum(bx | 0, by | 0, 0.6, 1.2, 1.6); }
  if (S.mouse.in) { const mx = (S.mouse.x / S.px) | 0, my = ((S.mouse.y + scrollY) / S.px) | 0; lum(mx, my, 0.62, 0.5, 0.34); }
  spread(cy);
  R.draw(new Uint8Array(view.buffer), Lout, { uCy: cy, uScroll: scrollY / S.px, uViewH: S.vh, uHero: w.sections[0].bot, uMx: S.mouse.in ? S.mouse.x / innerWidth - 0.5 : 0, uT: t });
  const k = S.shake > 0.4 ? S.shake : 0;
  canvas.style.transform = `translate3d(${k ? Math.round((Math.random() - 0.5) * k) * S.px : 0}px,${(cy + (k ? Math.round((Math.random() - 0.5) * k) : 0)) * S.px}px,0)`;
}
function drawCandle(c, put, lum, t) {
  const g = (i, j, v) => put(c.x + i, c.y - j, pick(P.gold, v - i * 0.03, i + 20, j));
  for (let i = -5; i <= 5; i++) { g(i, 1, 0.5); if (Math.abs(i) < 4) g(i, 2, 0.75); } for (let j = 3; j < 20; j++) { g(0, j, 0.7); g(1, j, 0.35); if (j === 8 || j === 14) { g(-1, j, 0.8); g(2, j, 0.4); } }
  for (let i = -7; i <= 7; i++) g(i, 15 + Math.round((i * i) / 11), 0.65); for (const i of [-7, 0, 7]) { for (let q = -2; q <= 2; q++) g(i + q, 20, 0.7);
    const h = i ? 5 : 8; for (let j = 21; j < 21 + h; j++) { put(c.x + i - 1, c.y - j, P.bone[5]); put(c.x + i, c.y - j, P.bone[4]); put(c.x + i + 1, c.y - j, P.bone[2]); }
    if (c.lit) { const y = c.y - 21 - h, f = Math.round(Math.sin(t * 0.2 + i) * 0.6); put(c.x + i, y, FIRE[1]); put(c.x + i - 1, y, FIRE[3]); put(c.x + i + 1, y, FIRE[3]); put(c.x + i, y - 1, FIRE[1]); put(c.x + i + f, y - 2, FIRE[2]); put(c.x + i + f, y - 3, FIRE[4]); lum(c.x + i, y, 0.7 + Math.random() * 0.08, 0.45, 0.18); }
    else if (((t >> 3) + i) % 14 === 0) put(c.x + i, c.y - 22 - h, glow(P.gold[5])); }
}
function spread(cy) {                                   // ışığı komşulara yay
  const G = L, st = LW * 3;
  const pull = (k, j, f) => { let v = G[j] * f; if (v > G[k]) G[k] = v; v = G[j + 1] * f; if (v > G[k + 1]) G[k + 1] = v; v = G[j + 2] * f; if (v > G[k + 2]) G[k + 2] = v; };
  for (let pass = 0; pass < 2; pass++) {
    const e = pass ? -1 : 1, back = -3 * e, up = -st * e;
    for (let yy = 0; yy < LH; yy++) {
      const y = pass ? LH - 1 - yy : yy;
      for (let xx = 0; xx < LW; xx++) {
        const n = y * LW + (pass ? LW - 1 - xx : xx), k = n * 3, a = solidG[n] > 8 ? 0.8 : 1, D = 0.89 * a, Dd = 0.848 * a;
        if (xx) pull(k, k + back, D);
        if (yy) { pull(k, k + up, D); if (xx) pull(k, k + up + back, Dd); if (xx < LW - 1) pull(k, k + up - back, Dd); }
      }
    }
  }
  for (let y = 0; y < LH; y++) {
    const wy = cy + y * 4, i = Math.max(0, w.ambient.findIndex(a => wy < a.bot)), a = w.ambient[i].c, b = (w.ambient[i - 1] || w.ambient[i]).c, k = Math.min(1, Math.max(0, (wy - w.ambient[i].top) / 50));
    for (let x = 0; x < LW; x++) { const n = (y * LW + x) * 3, o = (y * LW + x) * 4; for (let q = 0; q < 3; q++) Lout[o + q] = Math.min(255, (b[q] + (a[q] - b[q]) * k + L[n + q] * 0.95) * 127); Lout[o + 3] = 255; }
  }
}

// ---------------------------------------------------------------- girdi
const HOT = 'a,button,[data-solid],.hud,nav';
addEventListener('pointermove', e => { S.mouse.x = e.clientX; S.mouse.y = e.clientY; S.mouse.in = e.pointerType !== 'touch'; });
root.addEventListener('pointerleave', () => { S.mouse.in = S.mouse.down = false; });
addEventListener('pointerdown', e => {
  if (e.button || S.paused || e.target.closest(HOT)) return;
  S.mouse.x = e.clientX; S.mouse.y = e.clientY;
  if (e.pointerType === 'touch') { S.tap = { x: e.clientX, y: e.clientY }; return; }
  e.preventDefault(); document.activeElement?.blur?.(); S.mouse.down = S.mouse.first = true; S.mouse.hold = 8;
});
addEventListener('pointerup', e => {
  S.mouse.down = false;
  if (S.tap && Math.hypot(e.clientX - S.tap.x, e.clientY - S.tap.y) < 12) { const tx = e.clientX / S.px, ty = (e.clientY + scrollY) / S.px, car = garage.find(c => c.near(tx, ty, 0)); if (car) { car.step({ up: true }); car.charge(); }
    if (SPELLS[S.spell].id === 'cekim') { if (S.tug) hurl({ x: tx, y: ty }); else S.tug = { x: tx, y: ty, n: 420 }; S.tap = null; return; }      // ilk dokunuş çeker, ikincisi oraya fırlatır
    const n = S.spell === 2 || S.spell === 4 ? 1 : 10; for (let i = 0; i < n; i++) setTimeout(() => castAt(e.clientX / S.px, (e.clientY + scrollY) / S.px, true), i * 16); }
  S.tap = null;
});
addEventListener('pointercancel', () => { S.mouse.down = false; S.tap = null; });
S.keyT = S.scrollT = S.auto = -999;
addEventListener('scroll', () => { if (S.t - S.auto > 3) { S.scrollT = S.t; S.keyT = -999; } }, { passive: true });
const KEYS = { KeyA: 'left', KeyD: 'right', KeyW: 'up', KeyS: 'down' };
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input,textarea')) return;
  const k = KEYS[e.code]; if (k && !S.paused) { S.keys[k] = true; S.keyT = S.t; }
  if (/^Digit[1-8]$/.test(e.code)) choose(+e.code[5] - 1);
  if (e.code === 'KeyP') pause(!S.paused, true);
  if (e.code === 'KeyE' && !S.paused && !player.hidden) {
    if (e.repeat) return; if (ride) return leave();
    const c = w.candles.find(c => !c.lit && Math.abs(c.x - player.x) < 20 && Math.abs(c.y - player.y) < 30); 
    const car = garage.filter(c => c.near(player.x, player.y)).sort((a, b) => Math.abs(a.x - player.x) - Math.abs(b.x - player.x))[0];
    if (c && !(car && Math.abs(car.x - player.x) < Math.abs(c.x - player.x))) return light(c); if (car) return enter(car);
    if (golem?.state === 'uyku' && golem.near(player.x, player.y - 10, 26)) { golem.wake(); return; }
    const on = cards.find(c => c.el.classList.contains('on')); const a = on && $('a', on.el); if (a) { a.focus(); say('Bağlantı seçildi. Açmak için Enter.'); }
  }
});
addEventListener('keyup', e => { const k = KEYS[e.code]; if (k) S.keys[k] = false; });
addEventListener('blur', () => { S.keys = {}; S.mouse.down = false; });
$$('a,button').forEach(el => el.addEventListener('pointerenter', () => {
  if (S.paused || !w) return; const r = el.getBoundingClientRect(); for (let i = 0; i < 9; i++) w.sim.emit(((r.left + Math.random() * r.width) / S.px) | 0, ((r.top + scrollY) / S.px - 2) | 0, (Math.random() - 0.5) * 0.8, -0.5 - Math.random(), M.EMBER, glow(P.gold[3 + (Math.random() * 3 | 0)]), 50, 2);
}));

// ---------------------------------------------------------------- arayüz
const bar = $('#buyuler');
SPELLS.forEach((s, i) => {
  const sf = new A.Surf(12, 12); s.icon.forEach((r, y) => [...r].forEach((c, x) => { if (s.c[c]) sf.put(x, y, hex(s.c[c])); }));
  const b = document.createElement('button'); b.type = 'button'; b.title = `${s.name} (${i + 1})`; b.setAttribute('aria-label', `${s.name} büyüsü`);
  b.innerHTML = `<img alt="" src="${A.toURL(sf, 3)}"><kbd>${i + 1}</kbd>`; b.onclick = () => choose(i); bar.append(b);
});
function choose(i) { S.spell = i; $$('button', bar).forEach((b, k) => b.setAttribute('aria-pressed', k === i)); $('#buyu-adi').textContent = SPELLS[i].name; }
function pause(v, save) {
  S.paused = v; root.classList.toggle('durgun', v); const b = $('#duraklat'); b.textContent = v ? 'Başlat' : 'Duraklat';
  if (save) try { localStorage.setItem('oyun', v ? 'dur' : 'oyna'); } catch { /* özel mod */ }
}
$('#duraklat').onclick = () => pause(!S.paused, true); $('#baslat').onclick = () => pause(false, true);
$('#ses').onclick = e => { const on = toggleSound(); e.currentTarget.textContent = on ? 'Ses: açık' : 'Ses: kapalı'; e.currentTarget.setAttribute('aria-pressed', on); };

// ---------------------------------------------------------------- döngü
let last = 0, acc = 0, avg = 8, frames = 0, drawn = '';
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(50, now - last); last = now;
  const t0 = performance.now();
  let n = 0;
  if (!S.paused) { acc += dt; while (acc >= STEP && n < 2) { tick(); acc -= STEP; n++; } if (n === 2) acc = 0; }
  const key = scrollY + '|' + S.mouse.x + '|' + S.mouse.y;
  if (n || key !== drawn) { render(); drawn = key; }          // yalnızca değişince çiz
  avg = avg * 0.97 + (performance.now() - t0) * 0.03; S.ms = avg;
  if (++frames === 240 && avg > 15 && S.slow < 1) { S.slow = 1; build(); }        // zayıf cihaz: iri piksel
}
const links = $$('.ust a[href^="#"]'), spy = new IntersectionObserver(es => es.forEach(e => links.forEach(a => { if (a.hash === '#' + e.target.id) { a.classList.toggle('simdi', e.isIntersecting); if (e.isIntersecting) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); } })), { rootMargin: '-45% 0px -54%' });
$$('section[id]').forEach(s => spy.observe(s));
let rz; const relayout = () => { clearTimeout(rz); rz = setTimeout(() => { if (root.clientWidth + 'x' + page.offsetHeight !== layoutKey) build(); }, 220); };

async function boot() {
  try {
    await Promise.all([document.fonts.load(`48px "${FONT}"`, 'AğışİT'), document.fonts.load('20px "Jersey 15"', 'ağışİ')]); await document.fonts.ready;
    R = new Renderer(canvas); root.style.setProperty('--px', Math.max(2, Math.round(root.clientWidth / 640)) + 'px');
    build(); choose(0); let saved = null; try { saved = localStorage.getItem('oyun'); } catch { /* özel mod */ } pause(saved ? saved === 'dur' : S.paused); root.classList.add('sim');
    addEventListener('resize', relayout); new ResizeObserver(relayout).observe(page);
    canvas.addEventListener('webglcontextlost', () => { pause(true); root.classList.remove('sim'); root.classList.add('duz'); });
    requestAnimationFrame(loop);
  } catch (e) { console.error('Simülasyon başlatılamadı, site düz modda:', e); root.classList.add('duz'); }
}
boot();
if (location.hostname === 'localhost') window.__S = { S, get w() { return w; }, get player() { return player; }, get cards() { return cards; }, get garage() { return garage; }, get ride() { return ride; }, get soot() { return soot; }, get lidar() { return lidar; }, get golem() { return golem; }, get bugs() { return bugs; }, get cekim() { return cekim; }, castAt, tick, render, build };
