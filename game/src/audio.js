// Tiny WebAudio synth: no audio files, everything is oscillators + noise.
let ctx = null;
let muted = false;
export function setMuted(m) { muted = m; }
export function isMuted() { return muted; }
function ac() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
function tone(freq, dur, type = 'sine', vol = 0.12, slideTo = null, delay = 0) {
  if (muted) return;
  const c = ac(); if (!c) return;
  const t = c.currentTime + delay;
  const osc = c.createOscillator(); const gain = c.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(c.destination);
  osc.start(t); osc.stop(t + dur + 0.02);
}
function noise(dur, vol = 0.1, delay = 0, freq = 1200) {
  if (muted) return;
  const c = ac(); if (!c) return;
  const t = c.currentTime + delay;
  const len = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource(); src.buffer = buf;
  const filter = c.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = freq;
  const gain = c.createGain(); gain.gain.value = vol;
  src.connect(filter).connect(gain).connect(c.destination);
  src.start(t);
}
export const sfx = {
  card: () => { noise(0.08, 0.06, 0, 2400); tone(520, 0.07, 'triangle', 0.05, 760); },
  hit: () => { noise(0.12, 0.16, 0, 700); tone(160, 0.14, 'square', 0.08, 70); },
  bigHit: () => { noise(0.22, 0.22, 0, 500); tone(110, 0.28, 'sawtooth', 0.12, 45); },
  block: () => { tone(300, 0.1, 'triangle', 0.1, 220); noise(0.06, 0.05, 0, 3000); },
  hurt: () => { tone(220, 0.18, 'sawtooth', 0.1, 110); },
  heal: () => { tone(523, 0.16, 'sine', 0.09); tone(784, 0.22, 'sine', 0.09, null, 0.1); },
  gold: () => { tone(988, 0.08, 'square', 0.05); tone(1319, 0.14, 'square', 0.05, null, 0.07); },
  potion: () => { tone(400, 0.2, 'sine', 0.1, 900); },
  death: () => { tone(300, 0.5, 'sawtooth', 0.1, 50); noise(0.4, 0.1, 0, 400); },
  win: () => { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.28, 'triangle', 0.11, null, i * 0.13)); },
  lose: () => { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.34, 'triangle', 0.11, null, i * 0.17)); },
  turn: () => tone(440, 0.08, 'triangle', 0.06, 560),
  select: () => tone(700, 0.05, 'triangle', 0.05),
  power: () => { tone(262, 0.3, 'sine', 0.1, 523); tone(392, 0.3, 'sine', 0.07, 784, 0.08); },
};
