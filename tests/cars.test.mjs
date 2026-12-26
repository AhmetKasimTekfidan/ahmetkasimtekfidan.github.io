import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim, M } from '../src/sim.js';
import { Car } from '../src/cars.js';

const F = 100;                                       // zemin satırı
const yol = (kind, x = 60, W = 360) => {
  const s = new Sim(W, 128); for (let y = F; y < 128; y++) for (let i = 0; i < W; i++) s.put(i, y, M.STONE, 1);
  return [s, new Car(s, { kind, x, floor: F, x0: 0, x1: W })];
};
const git = (s, c, n, k) => { for (let i = 0; i < n; i++) { c.step(k); s.step(0, 127); } };
const duvar = (s, x, m, w = 6, h = 20) => { for (let y = F - h; y < F; y++) for (let i = 0; i < w; i++) s.put(x + i, y, m, 1); };

test('araç zemine oturur, hızlanır, durur', () => {
  const [s, c] = yol('gaca'); git(s, c, 20); assert.equal(c.y, F - 1); assert.equal(c.x, 60);
  git(s, c, 60, { dir: 1 }); assert.ok(c.v > 1.5 && c.v <= 2.3, `hız ${c.v}`); assert.ok(c.x > 110);
  git(s, c, 160); assert.equal(c.v, 0); assert.equal(c.y, F - 1);
});

test('araç yolun ucundan çıkamaz', () => {
  const [s, c] = yol('gaca'); git(s, c, 500, { dir: 1 }); assert.ok(c.x <= 360 - 34);
  git(s, c, 600, { dir: -1 }); assert.ok(c.x >= 34); assert.equal(c.face, -1);
});

test('kömür yığınını iter, kömür kaybolmaz', () => {
  const [s, c] = yol('gaca'); let n = 0;
  for (let y = F - 12; y < F; y++) for (let x = 130; x < 150; x++) { s.put(x, y, M.COAL); n++; }
  git(s, c, 160, { dir: 1 }); git(s, c, 300);
  assert.ok(c.x > 150, `x ${c.x}`);
  assert.equal(s.mat.reduce((a, m) => a + (m === M.COAL), 0), n);
});

test('hızlıyken tahtayı kırar, yavaşken önünde durur', () => {
  const [s, c] = yol('gaca'); duvar(s, 170, M.WOOD); git(s, c, 140, { dir: 1 });
  assert.ok(c.x > 170, `x ${c.x}`); assert.equal(s.at(172, F - 12), M.AIR);
  const [s2, c2] = yol('gaca'); duvar(s2, 96, M.WOOD); git(s2, c2, 12, { dir: 1 }); git(s2, c2, 60);
  assert.ok(c2.x + 34 <= 97); assert.equal(s2.at(97, F - 12), M.WOOD);
});

test('kart gibi kırılmaz bir gövdenin içinden geçemez', () => {
  const [s, c] = yol('gaca'); duvar(s, 200, M.CARD); git(s, c, 300, { dir: 1 });
  assert.ok(c.x + 34 <= 201); assert.equal(s.at(200, F - 12), M.CARD);
});

test('O Gaca engeli lidarla görür, çarpmadan durur ve geri döner', () => {
  const [s, c] = yol('ogaca'); duvar(s, 240, M.WOOD); let enYakin = 999, dondu = false;
  for (let i = 0; i < 900; i++) { c.auto(); s.step(0, 127); enYakin = Math.min(enYakin, 240 - (c.x + 30)); dondu ||= c.dir < 0; }
  assert.ok(enYakin > 3 && enYakin < 30, `mesafe ${enYakin}`); assert.ok(dondu); assert.equal(s.at(241, F - 12), M.WOOD); assert.ok(c.dots.length > 0);
});

test('O Gaca önündeki kişiye çarpmaz', () => {
  const [s, c] = yol('ogaca'), kisi = { x0: 180, x1: 188, y0: F - 32, y1: F - 1 };
  for (let i = 0; i < 400; i++) { c.auto([kisi]); s.step(0, 127); assert.ok(c.x + 30 < 180); }
});

test('yıldırım zemindeki devreden aracı şarj eder, şarjlı araç daha hızlıdır', () => {
  const [s, c] = yol('gaca'); for (let x = 0; x < 360; x++) s.put(x, F + 13, M.GOLD, 1);
  s.shock(20, F + 13, 2); for (let i = 0; i < 60 && !c.turbo; i++) { s.step(0, 127); c.step(); }
  assert.ok(c.turbo > 0); git(s, c, 80, { dir: 1 }); assert.ok(c.v > 2.4, `hız ${c.v}`);
});

test('patlama aracı havaya kaldırır, araç yere geri iner', () => {
  const [s, c] = yol('gaca', 180); git(s, c, 5); c.knock(160, F - 4, 14); let en = c.y;
  for (let i = 0; i < 200; i++) { c.step(); en = Math.min(en, c.y); } assert.ok(en < F - 6, `tepe ${en}`); assert.equal(c.y, F - 1);
});

test('araç varken içinde katı büyümez, çekilince dünya onarılır', () => {
  const [s, c] = yol('gaca', 180); duvar(s, 178, M.WOOD, 4, 12); s.commit();
  for (let y = F - 12; y < F; y++) for (let x = 178; x < 182; x++) s.put(x, y, M.AIR, 0);
  for (let i = 0; i < 300; i++) { s.step(0, 127); s.heal(0, 128, 3000, 10, [null, c.box]); } assert.equal(s.at(179, F - 6), M.AIR);
  for (let i = 0; i < 300; i++) { s.step(0, 127); s.heal(0, 128, 3000, 10, [null]); } assert.equal(s.at(179, F - 6), M.WOOD);
});

test('W ile iki araç da zıplar ve yere iner; havadayken ikinci kez zıplamaz', () => {
  for (const kind of ['gaca', 'ogaca']) {
    const [s, c] = yol(kind, 180); git(s, c, 5); let en = c.y, inis = 0, hava = false;
    for (let i = 0; i < 20; i++) { c.step({ up: true }); en = Math.min(en, c.y); }
    for (let i = 0; i < 60; i++) { c.step(); en = Math.min(en, c.y); if (!c.ground) hava = true; else if (hava) { inis++; hava = false; } }
    assert.ok(en < F - 8 && en > F - 40, `${kind} tepe ${en}`); assert.equal(inis, 1); assert.equal(c.y, F - 1);
  }
});
