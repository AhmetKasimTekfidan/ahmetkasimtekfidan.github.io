import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim, M } from '../src/sim.js';
import { Kurum, KURUM_CELLS, lairs } from '../src/kurum.js';
import { Lidar } from '../src/lidar.js';

const F = 100, W = 400;
const yer = (x = 100) => {
  const s = new Sim(W, 140); for (let y = F; y < 140; y++) for (let i = 0; i < W; i++) s.put(i, y, M.STONE, 1);
  const mum = { x: 200, y: F, lit: true }, k = new Kurum(s, { x, candle: mum }); return [s, k, mum];
};
const git = (s, k, n, f) => { for (let i = 0; i < n; i++) { k.step(); if (k.snuffed) k.candle.lit = false; s.step(0, 139); if (f && f(i)) return i; } return -1; };
const uyandir = k => { k.rest = 0; k.step(); };

test('mum yanmadıkça uyur; yanınca yürür, söndürür ve yuvasına döner', () => {
  const [s, k, mum] = yer(); mum.lit = false; git(s, k, 1500); assert.equal(k.state, 'uyku'); assert.equal(k.x, 100);
  mum.lit = true; const t = git(s, k, 2000, () => !mum.lit); assert.ok(t > 400, `çok çabuk: ${t}`); assert.ok(Math.abs(k.x - 200) < 12);
  git(s, k, 600); assert.equal(k.state, 'uyku'); assert.ok(Math.abs(k.x - 100) < 4);
});

test('su Kurum\'u dağıtır, hücreleri kömür ve kül olarak yere düşer', () => {
  const [s, k, mum] = yer(); uyandir(k); let n = 0;
  while (k.alive && n++ < 200) { for (let q = 0; q < 4; q++) s.pour(Math.round(k.x) - 2 + q, F - 14, M.WATER); k.step(); s.step(0, 139); }
  assert.ok(!k.alive); assert.ok(n < 60, `adım ${n}`); assert.ok(mum.lit);
  for (let i = 0; i < 200; i++) s.step(0, 139);
  const toz = s.mat.reduce((a, m) => a + (m === M.COAL || m === M.ASH), 0); assert.ok(toz > KURUM_CELLS * 0.9 && toz <= KURUM_CELLS, `${toz}/${KURUM_CELLS}`);
});

test('uyurken de ıslatılıp dağıtılabilir', () => {
  const [s, k, mum] = yer(); mum.lit = false; let n = 0;
  while (k.alive && n++ < 200) { for (let q = 0; q < 4; q++) s.pour(Math.round(k.x) - 2 + q, F - 14, M.WATER); k.step(); s.step(0, 139); }
  assert.ok(!k.alive, `kalan ${k.left}`);
});

test('ateş hızlandırır, su kızgınlığı söndürür', () => {
  const [s, a] = yer(); uyandir(a); git(s, a, 90); const yavas = a.x - 100;
  const [s2, b] = yer(); uyandir(b); for (let x = 97; x < 104; x++) s2.pour(x, F - 8, M.FIRE); git(s2, b, 90); assert.ok(b.hot > 0); assert.ok(b.x - 100 > yavas * 1.6, `${b.x - 100} / ${yavas}`);
  for (let q = 0; q < 4; q++) s2.pour(Math.round(b.x) - 2 + q, F - 10, M.WATER); b.step(); assert.equal(b.hot, 0);
});

test('yıldırım sersemletir, patlama dağıtır, sonra yeniden toplanır', () => {
  const [s, k] = yer(); uyandir(k); for (let x = 90; x < 112; x++) s.charge[(F - 1) * W + x] = 5; k.step(); s.charge.fill(0); assert.ok(k.stun > 0); const x = k.x; git(s, k, 60); assert.ok(Math.abs(k.x - x) < 3);
  k.knock(k.x + 4, F - 5, 14); assert.ok(!k.alive); git(s, k, 2600); assert.ok(k.alive); assert.equal(k.state === 'yok', false); assert.ok(k.left > 0);
});

test('kömür yığınını aşar, uçurumda durur, kartın içine girmez', () => {
  const [s, k, mum] = yer(); for (let q = 0; q < 12; q++) for (let x = 140 + q; x < 164 - q; x++) s.put(x, F - 1 - q, M.COAL); uyandir(k); assert.ok(git(s, k, 2500, () => !mum.lit) > 0);
  const [s2, k2, m2] = yer(); for (let y = F; y < 140; y++) for (let x = 140; x < 175; x++) s2.put(x, y, M.AIR, 0); uyandir(k2); git(s2, k2, 1200); assert.ok(m2.lit); assert.ok(k2.alive && k2.x < 141);
  const [s3, k3, m3] = yer(); for (let y = F - 60; y < F; y++) for (let x = 140; x < 150; x++) s3.put(x, y, M.CARD, 1); uyandir(k3); git(s3, k3, 1200); assert.ok(m3.lit); assert.equal(s3.at(145, F - 5), M.CARD);
});

test('yuva: zemini kesintisiz, susuz ve mumdan uzak yer seçer', () => {
  const [s, , mum] = yer(); const L = lairs(s, mum, false); assert.equal(L.length, 2); for (const x of L) assert.ok(Math.abs(x - 200) >= 38);
  for (let x = 230; x < 400; x++) s.put(x, F - 1, M.WATER); assert.deepEqual(lairs(s, mum, false).filter(x => x > 200), []);
});

test('lidar duvarı, Kurum\'u ve gizli elması bulur; taşın arkasını göremez; noktalar silinir', () => {
  const [s, k] = yer(160), L = new Lidar(), elmas = { x: 130, y: F - 9, r: 6 }, arka = { x: 90, y: F - 9, r: 6 };
  let r = L.cast(s, 100, F - 9, 0, 60, [k], [elmas], 0); assert.ok(r.found.has(k)); assert.ok(r.got.has(elmas)); assert.ok(L.pts.size > 10);
  for (let y = 0; y < F; y++) for (let x = 110; x < 116; x++) s.put(x, y, M.STONE, 1);
  r = L.cast(s, 100, F - 9, 0, 60, [k], [elmas, arka], 1); assert.equal(r.found.size, 0); assert.equal(r.got.size, 0);
  L.age(1000); assert.equal(L.pts.size, 0);
  r = L.cast(s, k.x, k.y - 6, null, 60, [k], [], 2); assert.ok(r.found.has(k)); assert.ok(L.pts.size > 20, `üstüne dokununca ${L.pts.size} nokta`); L.age(1000);
  for (let t = 0; t < 400; t++) L.cast(s, 100, F - 30, null, 30, [], [], t); assert.ok(L.pts.size <= 2600);
});
