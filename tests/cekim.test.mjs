import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim, M } from '../src/sim.js';
import { Cekim, MAXN } from '../src/cekim.js';
import { Bocek, BITES } from '../src/bocek.js';
import { Kurum } from '../src/kurum.js';

const W = 300, F = 100, T = F + 13;
const yer = () => { const s = new Sim(W, 150); for (let y = F; y < 150; y++) for (let x = 0; x < W; x++) s.put(x, y, M.STONE, 1); for (let x = 0; x < W; x++) for (let j = 0; j < 2; j++) s.put(x, T + j, M.GOLD, 7); for (let y = 0; y < F; y++) for (const x of [0, 1, 2, 297, 298, 299]) s.put(x, y, M.STONE, 1); s.commit(); return s; };
const boc = s => { const b = new Bocek(s, { path: new Int16Array(W).fill(T), x0: 20, x1: 280, floor: F, x: 150 }); b.rest = 1; return b; };
const say = (s, m) => { let n = 0; for (const v of s.mat) n += v === m; for (let k = 0; k < s.pn; k++) n += !s.pfx[k] && s.pm[k] === m; return n; };
const adim = (s, b, n, f) => { for (let i = 0; i < n; i++) { b?.step(); s.step(0, 149); if (f?.(i)) return i; } return -1; };
const cek = (s, c, b, n, x, y) => { for (let i = 0; i < n; i++) { c.pull(s, x, y, b ? [b] : []); b?.step(); s.step(0, 149); } };

test('Çekim kömürü toplar, fırlatır; tane kaybolmaz', () => {
  const s = yer(); for (let y = 84; y < F; y++) for (let x = 90; x < 116; x++) s.put(x, y, M.COAL); const n0 = say(s, M.COAL), c = new Cekim();
  cek(s, c, null, 90, 103, 92); assert.ok(c.load > 100, `yük ${c.load}`); assert.ok(c.load <= MAXN); assert.equal(say(s, M.COAL) + c.load, n0);
  c.vx = c.vy = 0; c.release(s, 0.8, -0.6); assert.equal(c.load, 0); assert.equal(c.on, false); adim(s, null, 400); assert.equal(say(s, M.COAL), n0);
  let uzak = 0; for (let y = 0; y < F; y++) for (let x = 140; x < W; x++) uzak += s.at(x, y) === M.COAL; assert.ok(uzak > 60, `uzağa giden ${uzak}`);
});

test('Çekim taşa, altına ve karta dokunmaz; sıvıyı ve havadaki lavı yakalar', () => {
  const s = yer(); for (let x = 90; x < 130; x++) s.put(x, 80, M.CARD, 1); s.commit(); const k0 = [say(s, M.STONE), say(s, M.GOLD), say(s, M.CARD)], c = new Cekim();
  for (let i = 0; i < 12; i++) s.emit(110, 60, 0, 0, M.LAVA, undefined, 400); cek(s, c, null, 10, 110, 62); assert.equal(c.load, 12); cek(s, c, null, 60, 110, 95);
  c.release(s, 0, 0); assert.deepEqual([say(s, M.STONE), say(s, M.GOLD), say(s, M.CARD)], k0);
});

test('Çekim merkezi duvardan geçmez', () => { const s = yer(); for (let y = 0; y < F; y++) s.put(150, y, M.STONE, 1); const c = new Cekim(); cek(s, c, null, 5, 100, 60); cek(s, c, null, 90, 200, 60); assert.ok(c.x < 150); });

test('böcek devreyi keser: elektrik karşıya geçmez; kırılınca yeniden geçer', () => {
  const gecti = s => { s.charge.fill(0); s.live = []; s.shock(30, T, 3); let v = false; for (let i = 0; i < 700; i++) { s.step(0, 149); if (s.charge[T * W + 270]) v = true; } return v; };
  const s = yer(); assert.ok(gecti(s)); const b = boc(s); let isir = 0; adim(s, b, 900, () => { isir += b.bit; return isir >= 2; }); assert.ok(isir >= 2); assert.ok(say(s, M.RUST) >= 8);
  assert.equal(gecti(s), false, 'kesik devre iletmemeli'); b.die(); assert.equal(say(s, M.RUST), 0); assert.equal(say(s, M.GOLD), W * 2); assert.ok(gecti(s));
});

test('böcek doyunca uyur; pas kendiliğinden de iyileşir', () => {
  const s = yer(), b = boc(s); let isir = 0; adim(s, b, 5000, () => { isir += b.bit; return b.state === 'uyku' && isir; }); assert.equal(b.state, 'uyku'); assert.ok(isir <= BITES && isir > 2); assert.ok(b.x >= 30 && b.x <= 270);
  b.rest = 1e9; for (let i = 0; i < 4200; i++) { s.step(0, 149); s.heal(0, 150, 900, 420); if (i === 1500) assert.ok(say(s, M.RUST) > 0); } assert.equal(say(s, M.RUST), 0); assert.equal(say(s, M.GOLD), W * 2);
});

test('su ve ateş kabuğa işlemez', () => {
  const s = yer(), b = boc(s); b.step(); for (let i = 0; i < 300; i++) { s.pour(150, F - 4, i % 2 ? M.WATER : M.FIRE); b.step(); s.step(0, 149); } assert.ok(b.alive && b.clings);
});

test('Çekim böceği söker; fırlatılınca çarptığı yerde kırılır', () => {
  const s = yer(), b = boc(s), c = new Cekim(); b.step(); const X = b.x; cek(s, c, b, 15, X, T); assert.ok(!b.held, 'hemen sökülmemeli'); cek(s, c, b, 70, X, T); assert.ok(b.held); assert.ok(b.y < F, `y ${b.y}`);
  cek(s, c, b, 40, X, 50); c.vx = c.vy = 0; c.release(s, 1, 0); assert.equal(b.state, 'uc'); let ol = false; adim(s, b, 200, () => { ol ||= b.cracked; return ol; }); assert.ok(ol); assert.ok(!b.alive);
});

test('yavaşça bırakılan böcek sırtüstü düşer, ateşle ölür ya da devreye döner', () => {
  for (const ates of [true, false]) {
    const s = yer(), b = boc(s), c = new Cekim(); b.step(); cek(s, c, b, 90, b.x, T); c.vx = c.vy = 0; c.release(s, 0, 0); adim(s, b, 60, () => b.state === 'ters'); assert.equal(b.state, 'ters'); assert.ok(b.y < F);
    if (ates) { for (let i = 0; i < 120 && b.alive; i++) { s.emit(b.x, b.y - 12, 0, 1.5, M.FIRE, undefined, 60); b.step(); s.step(0, 149); } assert.ok(!b.alive); }
    else { adim(s, b, 420, () => b.state === 'gez'); assert.equal(b.state, 'gez'); assert.ok(Math.abs(b.y - T) < 2); }
  }
});

test('yıldırım böceği devreden fırlatır, patlama öldürür', () => {
  const s = yer(), b = boc(s); adim(s, b, 60); s.shock(Math.round(b.x) + 40, T, 3); adim(s, b, 80, () => b.state === 'uc'); assert.equal(b.state, 'uc'); adim(s, b, 200, () => b.state === 'ters'); assert.equal(b.state, 'ters'); assert.ok(b.y < F);
  b.knock(b.x + 4, b.y, 14); assert.ok(!b.alive); for (let i = 0; i < 3300; i++) b.step(); assert.ok(b.alive, 'zamanla yenisi gelir');
});

test('Çekim Kurum\'u kapıp duvara çarpınca dağıtır', () => {
  const s = yer(), k = new Kurum(s, { x: 100, candle: { x: 200, y: F, lit: true } }), c = new Cekim(); for (let i = 0; i < 40; i++) { c.pull(s, 100, i < 20 ? 92 : 50, [k]); k.step(); s.step(0, 149); } assert.ok(k.held); assert.ok(k.y < F - 12);
  c.vx = c.vy = 0; c.release(s, -1, 0.1); let n = 0; while (k.alive && n++ < 200) { k.step(); s.step(0, 149); } assert.ok(!k.alive);
});
