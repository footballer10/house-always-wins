// Sounds made on the spot with Web Audio: no files.
import { load, save } from './store.js';
let ctx, out, noiseBuf;
export const sound = { muted: load('muted') === '1' };
export function toggleMute() { sound.muted = !sound.muted; save('muted', sound.muted ? '1' : '0'); if (out) out.gain.value = sound.muted ? 0 : 0.5; return sound.muted; }
export function wake() {
  try {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      const comp = ctx.createDynamicsCompressor();
      out = ctx.createGain(); out.gain.value = sound.muted ? 0 : 0.5; out.connect(comp); comp.connect(ctx.destination);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume();
  } catch { ctx = null; }
}
function tone(f, len, { type = 'triangle', to, vol = 0.3, at = 0 } = {}) {
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g); g.connect(out); o.start(t); o.stop(t + len + 0.02);
}
function hiss(len, { f = 2000, to, q = 1, vol = 0.3, at = 0, type = 'bandpass' } = {}) {
  const t = ctx.currentTime + at, n = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain();
  n.buffer = noiseBuf; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  n.connect(b); b.connect(g); g.connect(out); n.start(t, Math.random() * 0.5, len + 0.05);
}
const clink = (at = 0, k = 1) => { tone(2300 * k, 0.09, { type: 'square', vol: 0.05, at }); tone(3400 * k, 0.12, { vol: 0.1, at }); };
const BANK = {
  click: () => tone(520, 0.05, { vol: 0.15 }),
  lift: () => { hiss(0.06, { f: 3000, vol: 0.12 }); tone(420, 0.05, { to: 560, vol: 0.1 }); },
  no: () => { tone(170, 0.12, { type: 'square', vol: 0.08 }); tone(140, 0.14, { type: 'square', vol: 0.08, at: 0.07 }); },
  draw: () => hiss(0.07, { f: 2500, to: 5000, vol: 0.13 }),
  play: () => hiss(0.12, { f: 1200, to: 4200, vol: 0.22 }),
  hit: (k = 1) => { tone(170 * (1.2 - 0.2 * k), 0.16 + 0.06 * k, { to: 45, vol: 0.45 + 0.15 * k }); hiss(0.1 + 0.05 * k, { f: 1400, to: 300, vol: 0.35 }); },
  hurt: () => { tone(120, 0.25, { type: 'sawtooth', to: 40, vol: 0.3 }); hiss(0.15, { f: 700, vol: 0.35 }); },
  block: () => { tone(620, 0.12, { type: 'square', to: 420, vol: 0.09 }); tone(1250, 0.16, { vol: 0.12 }); },
  shield: () => { tone(330, 0.14, { to: 520, vol: 0.2 }); tone(780, 0.1, { vol: 0.08, at: 0.05 }); },
  chips: () => { clink(); clink(0.05, 1.12); clink(0.1, 0.95); },
  heat: () => { hiss(0.35, { f: 900, to: 5200, vol: 0.16, q: 0.6 }); tone(200, 0.25, { type: 'sawtooth', to: 330, vol: 0.06 }); },
  cool: () => hiss(0.4, { f: 5000, to: 500, vol: 0.12, q: 0.6 }),
  bet: () => { clink(); tone(262, 0.1, { vol: 0.2 }); tone(392, 0.16, { vol: 0.22, at: 0.09 }); },
  win: () => { [523, 659, 784, 1047, 1319].forEach((f, i) => { tone(f, 0.32, { vol: 0.24, at: i * 0.07 }); tone(f / 2, 0.3, { type: 'square', vol: 0.05, at: i * 0.07 }); }); tone(1568, 0.6, { vol: 0.2, at: 0.36 }); for (let i = 0; i < 9; i++) clink(0.25 + i * 0.055, 0.85 + (i % 4) * 0.12); },
  lose: () => { tone(311, 0.2, { type: 'sawtooth', to: 290, vol: 0.13 }); tone(277, 0.2, { type: 'sawtooth', to: 260, vol: 0.13, at: 0.18 }); tone(233, 0.5, { type: 'sawtooth', to: 150, vol: 0.15, at: 0.36 }); },
  alarm: () => { for (let i = 0; i < 4; i++) tone(i % 2 ? 660 : 880, 0.13, { type: 'square', vol: 0.09, at: i * 0.13 }); },
  boss: () => { tone(80, 0.9, { type: 'sawtooth', to: 50, vol: 0.35 }); tone(120, 0.7, { type: 'square', to: 60, vol: 0.12, at: 0.1 }); hiss(0.5, { f: 300, vol: 0.3, at: 0.05 }); },
  ko: () => { tone(300, 0.4, { type: 'square', to: 50, vol: 0.18 }); hiss(0.4, { f: 2500, to: 200, vol: 0.35 }); },
  flip: () => { hiss(0.5, { f: 300, to: 3500, vol: 0.3 }); tone(110, 0.8, { type: 'sawtooth', to: 220, vol: 0.18 }); },
  fanfare: () => [392, 523, 659, 784, 659, 1047].forEach((f, i) => tone(f, 0.28, { vol: 0.25, at: i * 0.11 })),
  death: () => [330, 294, 247, 196, 131].forEach((f, i) => tone(f, 0.4, { type: 'sawtooth', vol: 0.12, at: i * 0.19 })),
  step: () => { hiss(0.08, { f: 500, vol: 0.3 }); hiss(0.08, { f: 420, vol: 0.3, at: 0.17 }); },
  pick: () => { tone(523, 0.1, { vol: 0.2 }); tone(784, 0.18, { vol: 0.2, at: 0.07 }); },
};
export function play(name, arg) { if (!ctx || sound.muted) return; try { BANK[name]?.(arg); } catch { /* sound is never worth a crash */ } }
