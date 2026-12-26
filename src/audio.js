// Tüm sesler kodla üretilir; varsayılan kapalı.
let ctx, out, on = false;
const start = () => {
  ctx = new AudioContext(); out = ctx.createGain(); out.gain.value = 0; out.connect(ctx.destination);
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 240; lp.connect(out);
  for (const [f, g] of [[55, 0.1], [82.4, 0.055], [110.3, 0.035], [130.8, 0.02]]) {
    const o = ctx.createOscillator(), a = ctx.createGain(), l = ctx.createOscillator(), lg = ctx.createGain();
    o.type = 'sawtooth'; o.frequency.value = f; a.gain.value = g; l.frequency.value = 0.05 + f / 2000; lg.gain.value = g * 0.5;
    l.connect(lg).connect(a.gain); o.connect(a).connect(lp); o.start(); l.start();
  }
};
export const toggleSound = () => { if (!ctx) start(); on = !on; ctx.resume(); out.gain.linearRampToValueAtTime(on ? 0.7 : 0, ctx.currentTime + 0.4); return on; };
export function bell(f = 220) {
  if (!on) return; const t = ctx.currentTime;
  [[1, 0.2, 4], [2.01, 0.12, 3], [2.76, 0.08, 2], [5.4, 0.04, 1]].forEach(([m, g, d]) => { const o = ctx.createOscillator(), a = ctx.createGain(); o.frequency.value = f * m; a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(a).connect(out); o.start(t); o.stop(t + d); });
}
let last = 0;
export function noise(freq = 800, dur = 0.15, g = 0.12) {
  if (!on || ctx.currentTime - last < 0.05) return; const t = last = ctx.currentTime, n = ctx.sampleRate * dur | 0, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), a = ctx.createGain(); s.buffer = b; f.type = 'lowpass'; f.frequency.value = freq; a.gain.value = g; s.connect(f).connect(a).connect(out); s.start(t);
}
