// The one sound of the page's own: tapirs whistle. Never while the microphone is open. Those of a command are in sounds/, and the app plays them.

let context = null;

/** A squeak, higher each time. */
export function chirp(times) {
  const { phase } = car.state.voice;
  if (phase === 'listening' || phase === 'speaking') return;
  context ??= new AudioContext();
  const now = context.currentTime;
  const tone = context.createOscillator();
  const volume = context.createGain();
  const high = 1500 + times * 130;
  tone.frequency.setValueAtTime(high, now);
  tone.frequency.exponentialRampToValueAtTime(high * 1.7, now + 0.09);
  tone.frequency.exponentialRampToValueAtTime(high * 1.2, now + 0.18);
  volume.gain.setValueAtTime(0.0001, now);
  volume.gain.exponentialRampToValueAtTime(0.09, now + 0.02);
  volume.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
  tone.connect(volume).connect(context.destination);
  tone.start(now);
  tone.stop(now + 0.22);
}
