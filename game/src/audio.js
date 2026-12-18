// Tiny synthesised WebAudio sounds — no audio files, no network.
let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function tone(freq, dur, type = 'sine', gain = 0.08, when = 0, slide = 0) {
  if (muted) return;
  try {
    ctx ??= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    const t = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
    amp.gain.setValueAtTime(gain, t);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(amp).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  } catch { /* sound is decoration; never break the game for it */ }
}

export const sfx = {
  draw:  () => tone(520, 0.09, 'triangle', 0.05, 0, 220),
  play:  () => { tone(330, 0.12, 'triangle', 0.09); tone(495, 0.14, 'triangle', 0.07, 0.07); },
  hit:   () => tone(150, 0.16, 'sawtooth', 0.09, 0, -80),
  hurt:  () => tone(210, 0.22, 'square', 0.06, 0, -110),
  heal:  () => { tone(587, 0.16, 'sine', 0.07); tone(880, 0.2, 'sine', 0.06, 0.09); },
  turn:  () => tone(440, 0.1, 'triangle', 0.05),
  win:   () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.32, 'triangle', 0.09, i * 0.13)),
  lose:  () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.36, 'triangle', 0.08, i * 0.16)),
  click: () => tone(700, 0.05, 'triangle', 0.04),
};
