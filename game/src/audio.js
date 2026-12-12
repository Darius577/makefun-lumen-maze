// Tiny WebAudio sound effects, synthesized at run time: no audio files, no network.
// A soft tick for each step, a warm chime for an ember, a little arpeggio on winning.
let ctx = null;
let muted = false;

export function setMuted(m) { muted = m; }
export function isMuted() { return muted; }

function ac() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type, gain, when = 0) {
  if (muted) return;
  const c = ac();
  if (!c) return;
  const t = c.currentTime + when;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(c.destination);
  o.start(t);
  o.stop(t + dur + 0.05);
}

export const sfx = {
  step() { tone(520, 0.06, 'sine', 0.05); },
  bump() { tone(140, 0.07, 'triangle', 0.06); },
  ember() { tone(880, 0.12, 'sine', 0.08); tone(1318, 0.16, 'sine', 0.06, 0.07); },
  win() {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.35, 'sine', 0.09, i * 0.11));
  },
};
