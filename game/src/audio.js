// Synthesized sound effects for Lumen Maze: everything is built from plain
// WebAudio oscillators, so the game ships no audio files at all.
export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context) {
      if (context.state === 'suspended') void context.resume();
      return context;
    }
    const AudioContext = window.AudioContext ?? window.webkitAudioContext;
    if (!AudioContext) return null;
    context = new AudioContext();
    return context;
  }

  /** A short tone that slides from `fromHz` to `toHz` over `seconds`. */
  function tone(fromHz, toHz, seconds, volume, delay = 0, type = 'sine') {
    if (muted) return;
    const ctx = ensure();
    if (!ctx) return;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(fromHz, start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, toHz), start + seconds);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + seconds + 0.05);
  }

  return {
    /** Call from any user gesture so the browser unlocks audio. */
    unlock() {
      ensure();
    },
    get muted() {
      return muted;
    },
    setMuted(value) {
      muted = Boolean(value);
    },
    step() {
      tone(520, 430, 0.07, 0.05, 0, 'triangle');
    },
    bump() {
      tone(140, 70, 0.09, 0.07, 0, 'sine');
    },
    ember() {
      tone(880, 880, 0.12, 0.08);
      tone(1318, 1318, 0.2, 0.06, 0.07);
    },
    win() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((hz, i) => tone(hz, hz, 0.35, 0.09, i * 0.11, 'triangle'));
    },
  };
}
