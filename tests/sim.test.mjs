import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim, M } from '../src/sim.js';

const count = (s, m) => s.mat.reduce((n, v) => n + (v === m), 0);
const run = (s, n) => { for (let i = 0; i < n; i++) s.step(0, s.H - 1); };
const floor = (s, y, m = M.STONE) => { for (let x = 0; x < s.W; x++) s.put(x, y, m, 1); };

test('kum düşer, birikir ve kütle korunur', () => {
  const s = new Sim(64, 64); floor(s, 60);
  for (let y = 5; y < 15; y++) for (let x = 28; x < 36; x++) s.put(x, y, M.SAND);
  run(s, 200);
  assert.equal(count(s, M.SAND), 80);
  assert.equal(s.at(32, 59), M.SAND);
  assert.equal(s.at(32, 5), M.AIR);
});

test('su kartın üstünden akar, karta giremez', () => {
  const s = new Sim(96, 64); floor(s, 62);
  for (let y = 30; y < 45; y++) for (let x = 30; x < 60; x++) s.put(x, y, M.CARD, 0);
  for (let y = 5; y < 12; y++) for (let x = 40; x < 50; x++) s.put(x, y, M.WATER);
  run(s, 400);
  assert.equal(count(s, M.CARD), 15 * 30);
  assert.equal(count(s, M.WATER), 70);
  let below = 0; for (let y = 46; y < 62; y++) for (let x = 0; x < 96; x++) below += s.at(x, y) === M.WATER;
  assert.ok(below > 50, `tabana inen su: ${below}`);
});

test('ateş petrol havuzunu yakar ve kendiliğinden söner', () => {
  const s = new Sim(64, 40); floor(s, 38);
  for (let y = 30; y < 38; y++) { s.put(9, y, M.STONE, 1); s.put(50, y, M.STONE, 1); }
  for (let y = 35; y < 38; y++) for (let x = 10; x < 50; x++) s.put(x, y, M.OIL);
  for (let x = 28; x < 32; x++) s.put(x, 34, M.FIRE, undefined, 60);
  run(s, 900);
  assert.ok(count(s, M.OIL) < 12, `kalan petrol ${count(s, M.OIL)}`);
  assert.equal(count(s, M.FIRE), 0);
});

test('erimiş metal + su = moloz ve buhar', () => {
  const s = new Sim(40, 40); floor(s, 38);
  for (let x = 10; x < 30; x++) { s.put(x, 37, M.LAVA); s.put(x, 30, M.WATER); }
  run(s, 120);
  assert.ok(count(s, M.RUBBLE) > 0);
});

test('patlama taşı deler, kartı delemez; dünya kendini onarır', () => {
  const s = new Sim(96, 96);
  for (let y = 40; y < 80; y++) for (let x = 0; x < 96; x++) s.put(x, y, x < 48 ? M.STONE : M.CARD, 7);
  s.commit();
  const card = count(s, M.CARD), stone = count(s, M.STONE);
  s.boom(47, 45, 14, 1.4);
  assert.equal(count(s, M.CARD), card);
  assert.ok(count(s, M.STONE) < stone);
  for (let i = 0; i < 900; i++) { s.step(0, 95); s.heal(0, 96, 400, 200); }
  assert.equal(count(s, M.STONE), stone);
  assert.equal(count(s, M.RUBBLE), 0);
});

test('elektrik altın yolda ilerler, kartı uyarır ve söner', () => {
  const s = new Sim(128, 16); let hits = 0;
  s.onCardCharge = () => hits++;
  for (let x = 2; x < 110; x++) s.put(x, 8, M.GOLD, 1);
  s.put(110, 8, M.CARD, 0);
  s.shock(2, 8, 1);
  let far = 0;
  for (let i = 0; i < 400; i++) { s.step(0, 15); far = Math.max(far, s.charge[8 * 128 + 105]); }
  assert.ok(far > 0); assert.ok(hits > 0); assert.equal(s.live.length, 0);
});

test('durağan dünya uyur', () => {
  const s = new Sim(256, 256); floor(s, 200); run(s, 4);
  assert.equal(s.act.reduce((a, b) => a + b, 0), 0);
});

test('rastgele işlemlerde dizi dışına taşma ve NaN yok', () => {
  const s = new Sim(80, 80, 1234); floor(s, 79);
  for (let k = 0; k < 600; k++) {
    s.pour((s.rnd() * 90 - 5) | 0, (s.rnd() * 90 - 5) | 0, 7 + ((s.rnd() * 12) | 0));
    if (k % 60 === 0) s.boom(s.rnd() * 80, s.rnd() * 80, 8, 1);
    s.step(0, 79);
  }
  assert.ok(s.mat.every(m => m < 19));
  for (let k = 0; k < s.pn; k++) assert.ok(Number.isFinite(s.px[k]) && Number.isFinite(s.py[k]));
});

test('su ahşap yangınını söndürür', () => {
  const s = new Sim(40, 40); floor(s, 38);
  for (let y = 28; y < 38; y++) for (let x = 15; x < 25; x++) s.put(x, y, M.WOOD, 1);
  for (let x = 15; x < 25; x++) s.ignite(28 * 40 + x, x, 28);
  for (let k = 0; k < 40; k++) { for (let x = 12; x < 28; x++) s.pour(x, 10, M.WATER); s.step(0, 39); }
  run(s, 200);
  assert.ok(count(s, M.WOOD) > 60, `kalan ahşap ${count(s, M.WOOD)}`);
  assert.equal(count(s, M.FIRE), 0);
});
