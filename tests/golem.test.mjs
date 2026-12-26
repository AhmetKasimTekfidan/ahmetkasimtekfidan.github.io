import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim, M } from '../src/sim.js';
import { Golem } from '../src/golem.js';
import { Kurum } from '../src/kurum.js';

const F = 120, W = 500;
const yer = (k = 1) => { const s = new Sim(W, 160); for (let y = F; y < 160; y++) for (let i = 0; i < W; i++) s.put(i, y, M.STONE, 1); return [s, new Golem(s, { x: 250, floor: F, x0: 60, x1: 440, k })]; };
const git = (s, g, n, av = null, f) => { for (let i = 0; i < n; i++) { g.step(av); s.step(0, 159); if (f && f(i)) return i; } return -1; };
const kalk = (s, g) => { g.wake(); git(s, g, 101); assert.equal(g.sink, 0); };
const say = (s, m) => s.mat.reduce((a, v) => a + (v === m), 0);
const havuz = () => { const s = new Sim(200, 100); for (let y = 60; y < 100; y++) for (let x = 0; x < 200; x++) s.put(x, y, M.STONE, 1); for (let y = 60; y < 75; y++) for (let x = 40; x < 160; x++) s.put(x, y, M.WATER); s.commit(); return s; };

test('buz suyu dondurur, katıdır; ateş eritir, dokunulmazsa yeniden su olur', () => {
  const s = havuz(); let n = 0; for (let k = 0; k < 12; k++) n += s.freeze(100, 60, 6); assert.ok(n > 50, `donan ${n}`); assert.ok(s.solid(100, 60)); const buz = say(s, M.ICE);
  for (let i = 0; i < 300; i++) { s.step(0, 99); s.heal(0, 100, 4000, 420); } assert.equal(say(s, M.ICE), buz, 'buz erken çözülmemeli');
  for (let k = 0; k < 60; k++) { for (let x = 95; x < 106; x += 2) s.emit(x, 45, 0, 3, M.FIRE, undefined, 60); s.step(0, 99); } assert.ok(say(s, M.ICE) < buz * 0.8, `${say(s, M.ICE)}/${buz}`);
  for (let i = 0; i < 2600; i++) { s.step(0, 99); s.heal(0, 100, 4000, 420); } assert.equal(say(s, M.ICE), 0); assert.ok(say(s, M.WATER) > 120 * 15 * 0.97);
});

test('buz havadaki damlayı dondurur, ateşi söndürür; lav buzu eritir; karta dokunmaz', () => {
  const s = havuz(); s.emit(100, 30, 0, 0, M.WATER, undefined, 300); s.freeze(100, 30, 6); assert.equal(s.pm[0], M.ICE);
  s.put(20, 50, M.FIRE, undefined, 40); s.freeze(20, 50, 3); assert.notEqual(s.at(20, 50), M.FIRE);
  s.put(10, 55, M.CARD, 1); s.freeze(10, 55, 4); assert.equal(s.at(10, 55), M.CARD);
  for (let k = 0; k < 20; k++) s.freeze(100, 60, 4); s.put(100, 59, M.LAVA); for (let i = 0; i < 60; i++) s.step(0, 99); assert.equal(say(s, M.LAVA), 0);
});

test('golem uyandırılmadıkça kıpırdamaz; oyuncu yanında dursa bile', () => {
  const [s, g] = yer(); git(s, g, 3000, { x: 262, y: F - 1 }); assert.equal(g.state, 'uyku'); assert.equal(g.x, 250); assert.ok(!g.threw && !g.stomp);
});

test('su golemi uyandırır ve hücrelerini taşlaştırır; iç ısı yeniden eritir', () => {
  const [s, g] = yer(); for (let i = 0; i < 20; i++) { s.emit(250, F - 50, 0, 1, M.WATER, undefined, 200); s.emit(256, F - 50, 0, 1, M.WATER, undefined, 200); g.step(null); s.step(0, 159); } assert.ok(g.awake); assert.ok(g.stone > 10, `taş ${g.stone}`);
  const tas = g.stone; git(s, g, 1500); assert.ok(g.stone < tas * 0.6, `${g.stone}/${tas}`); assert.equal(g.left, g.cells.length);
});

test('patlama kızgın hücreyi koparamaz, taşı koparır', () => {
  const [s, g] = yer(); kalk(s, g); assert.equal(g.knock(g.x, F - 34, 14), 0); assert.equal(g.left, g.cells.length); assert.ok(g.soft);
  g.quench(g.x - 8, F - 38, 12); const n = g.knock(g.x - 8, F - 38, 14); assert.ok(n > 100, `kopan ${n}`); assert.equal(g.left, g.cells.length - n); assert.ok(g.hp < 1);
});

test('tek bombayla ölmez; taşlaştır-patlat döngüsü 3-9 bombada yıkar, moloz bırakır', () => {
  for (const k of [1, 0.72]) {
    const [s, g] = yer(k); kalk(s, g); let bomba = 0; const nokta = [[0, 0.55], [-12, 0.62], [14, 0.6], [0, 0.35], [6, 0.8]];
    while (g.alive && bomba < 20) { const [dx, dy] = nokta[bomba % 5], x = g.x + dx * k * g.face, y = F - g.h * dy; for (let q = 0; q < 6; q++) g.quench(x + (q % 3 - 1) * 5, y + ((q / 3 | 0) - 0.5) * 8, 7); g.knock(x, y, 14); bomba++; git(s, g, 60); if (bomba === 1) assert.ok(g.alive); }
    assert.ok(!g.alive); assert.ok(bomba >= 3 && bomba <= 9, `k=${k}: ${bomba} bomba`); for (let i = 0; i < 200; i++) s.step(0, 159); assert.ok(say(s, M.RUBBLE) > 100);
  }
});

test('buz golemi yavaşlatır', () => {
  const av = { x: 430, y: F - 1 }, [s, a] = yer(), [s2, b] = yer(); kalk(s, a); kalk(s2, b); a.cool = b.cool = 9999; const x0 = a.x; git(s, a, 200, av); b.frost(b.x - 20, F - 20, 1); git(s2, b, 200, av); assert.ok(b.x - x0 < (a.x - x0) * 0.5, `${b.x - x0} / ${a.x - x0}`);
});

test('uyanınca oyuncuya yürür, yakındayken yere vurur, uzaktayken lav atar', () => {
  const [s, g] = yer(); kalk(s, g); const av = { x: 400, y: F - 1 }; let lav = 0, vur = 0; git(s, g, 1200, av, () => { lav += g.threw; vur += g.stomp; return false; }); assert.ok(lav >= 1, 'lav'); assert.ok(vur >= 1, 'vuruş'); assert.ok(Math.abs(g.x - 400) < 60); assert.ok(g.x <= 440);
});

test('rahat bırakılırsa yatağına döner ve iyileşir', () => {
  const [s, g] = yer(); kalk(s, g); g.quench(g.x, F - 50, 8); g.knock(g.x, F - 50, 14); assert.ok(g.left < g.cells.length); git(s, g, 6000); assert.equal(g.state, 'uyku'); assert.equal(g.x, 250); assert.equal(g.left, g.cells.length);
});

test('buz Kurum\'u olduğu yerde dondurur', () => {
  const [s] = yer(), k = new Kurum(s, { x: 100, candle: { x: 200, y: F, lit: true } }); k.rest = 0; k.step(); k.freeze(); const x = k.x; for (let i = 0; i < 150; i++) { k.step(); s.step(0, 159); } assert.ok(Math.abs(k.x - x) < 2); for (let i = 0; i < 200; i++) k.step(); assert.ok(k.x > x + 10);
});
