// Every sound is made here, out of nothing. They are short, they come only when something is done, and
// `quiet(true)` cuts them off at once: while the car is listening or talking, the microphone would hear them.

let context = null, out = null, loud = 0.45, hushed = false, over = 0;

const ready = () => {
  if (hushed || !loud) return false;
  if (!context) {
    context = new AudioContext();
    out = context.createGain();
    const squash = context.createDynamicsCompressor();
    out.connect(squash).connect(context.destination);
    out.gain.value = loud ** 1.6;
  }
  if (context.state === 'suspended') context.resume();
  // Between sounds the phone's audio is let go of.
  clearTimeout(over);
  over = setTimeout(() => context.suspend(), 3000);
  return true;
};

export const volume = percent => { loud = percent / 100; if (out && !hushed) out.gain.setTargetAtTime(loud ** 1.6, context.currentTime, 0.01); };
export const quiet = on => {
  if (hushed === on) return;
  hushed = on;
  if (out) { out.gain.cancelScheduledValues(context.currentTime); out.gain.setTargetAtTime(on ? 0 : loud ** 1.6, context.currentTime, 0.008); }
};

/** One note: { type, from, to, at, long, gain, attack }, through whatever `via` makes. */
const note = ({ type = 'sine', from, to = from, at = 0, long = 0.2, gain = 0.3, attack = 0.004, wobble = 0, via = null }) => {
  const start = context.currentTime + at, o = context.createOscillator(), g = context.createGain();
  o.type = type;
  o.frequency.setValueAtTime(from, start);
  if (to !== from) o.frequency.exponentialRampToValueAtTime(to, start + long);
  if (wobble) { const w = context.createOscillator(), depth = context.createGain(); w.frequency.value = 6.5; depth.gain.value = wobble; w.connect(depth).connect(o.frequency); w.start(start); w.stop(start + long); }
  g.gain.setValueAtTime(0, start);
  g.gain.linearRampToValueAtTime(gain, start + attack);
  g.gain.exponentialRampToValueAtTime(0.0008, start + long);
  (via ? o.connect(via) : o).connect(g).connect(out);
  o.start(start); o.stop(start + long + 0.02);
};
const hiss = ({ at = 0, long = 0.2, gain = 0.2, from = 3000, to = 800, q = 1 }) => {
  const start = context.currentTime + at, n = context.createBufferSource(), f = context.createBiquadFilter(), g = context.createGain();
  const buffer = context.createBuffer(1, context.sampleRate * long, context.sampleRate), data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  n.buffer = buffer; f.type = 'bandpass'; f.Q.value = q;
  f.frequency.setValueAtTime(from, start); f.frequency.exponentialRampToValueAtTime(to, start + long);
  g.gain.setValueAtTime(gain, start); g.gain.exponentialRampToValueAtTime(0.001, start + long);
  n.connect(f).connect(g).connect(out); n.start(start);
};

// A pentatonic scale can't sound wrong.
const C5 = 523.25, scale = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24].map(n => C5 * 2 ** (n / 12));
const wood = (pitch, at = 0, gain = 0.28) => { note({ from: pitch, at, long: 0.42, gain }); note({ from: pitch * 3.93, at, long: 0.09, gain: gain * 0.45 }); note({ type: 'triangle', from: pitch * 9, at, long: 0.03, gain: gain * 0.2 }); };
const kazoo = (pitch, at, long, to = pitch) => {
  const nose = context.createBiquadFilter();
  nose.type = 'bandpass'; nose.frequency.value = 1500; nose.Q.value = 1.1;
  note({ type: 'sawtooth', from: pitch, to, at, long, gain: 0.34, attack: 0.03, wobble: 7, via: nose });
};
const pop = (at = 0, pitch = 420) => note({ from: pitch, to: pitch * 2.6, at, long: 0.07, gain: 0.34 });

const sounds = {
  bean: i => wood(scale[i % scale.length]),
  // The whole octave, and a kazoo to finish.
  hooray: () => { [0, 1, 2, 3, 4, 5, 7].forEach((n, i) => wood(scale[n], i * 0.062, 0.24)); kazoo(392, 0.5, 0.13); kazoo(523, 0.66, 0.34); pop(0.02, 500); },
  oops: () => { note({ from: 980, to: 190, long: 0.62, gain: 0.26, wobble: 12 }); note({ from: 1960, to: 380, long: 0.62, gain: 0.05 }); note({ type: 'triangle', from: 130, to: 70, at: 0.62, long: 0.16, gain: 0.4 }); },
  // The letters pop, a slide whistle for the star, ta-daaa!
  arrive: () => {
    for (let i = 0; i < 9; i++) pop(i * 0.034, 300 + i * 60);
    note({ from: 280, to: 1500, at: 0.24, long: 0.3, gain: 0.2, wobble: 14 });
    [0, 2, 4, 5, 7, 8].forEach((n, i) => wood(scale[n], 0.46 + i * 0.045, 0.22));
    kazoo(392, 0.5, 0.1); kazoo(392, 0.62, 0.08); kazoo(523, 0.72, 0.42); kazoo(659, 0.72, 0.42);
  },
  // It leaps to its place while the sprinkles come down, and lands.
  leap: () => {
    hiss({ long: 0.9, from: 5200, to: 900, gain: 0.16, q: 0.7 });
    note({ from: 1100, to: 300, at: 0.04, long: 0.36, gain: 0.14, wobble: 10 });
    note({ type: 'triangle', from: 170, to: 60, at: 0.42, long: 0.16, gain: 0.6 });
  },
  chomp: () => { [0.02, 0.08, 0.17].forEach(at => { hiss({ at, long: 0.09, from: 1800, to: 500, gain: 0.6 }); note({ type: 'triangle', from: 190, to: 80, at, long: 0.08, gain: 0.5 }); }); },
  whoosh: () => hiss({ long: 0.7, from: 500, to: 3800, gain: 0.2, q: 2.4 }),
  stamp: () => { note({ type: 'triangle', from: 210, to: 90, at: 0.3, long: 0.12, gain: 0.6 }); hiss({ at: 0.3, long: 0.06, gain: 0.3 }); },
  glow: () => [0, 2, 4, 6, 8, 10].forEach((n, i) => note({ from: scale[n] * 2, at: i * 0.09, long: 0.6, gain: 0.07 })),
  scratch: () => { hiss({ long: 0.12, from: 700, to: 2600, gain: 0.5, q: 3 }); hiss({ at: 0.13, long: 0.12, from: 2600, to: 600, gain: 0.5, q: 3 }); },
  slurp: () => { for (let i = 0; i < 5; i++) { hiss({ at: i * 0.16, long: 0.14, from: 500, to: 2400, gain: 0.3, q: 5 }); note({ from: 240 + i * 30, to: 620 + i * 60, at: i * 0.16, long: 0.13, gain: 0.08 }); } pop(0.86, 500); },
  toot: () => { [0, 0.15].forEach(at => { note({ type: 'square', from: 370, at, long: 0.1, gain: 0.1 }); note({ type: 'square', from: 466, at, long: 0.1, gain: 0.1 }); }); },
};

export const play = (what, arg) => { if (ready()) sounds[what](arg); };
