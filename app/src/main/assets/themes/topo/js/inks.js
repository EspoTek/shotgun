// The colours are in css/inks.css. This reads them for what is drawn on a canvas.

const pot = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true });
let sheet = null;

/** Reads the inks again: after a change of scene, of day and night, or of a knob. */
export const mixInks = () => { sheet = getComputedStyle(document.documentElement); };

/** An ink by its name, as CSS writes it: ink('water'). */
export function ink(name) {
  const colour = sheet.getPropertyValue(`--${name}`).trim();
  if (!colour) throw new Error(`There is no ink "--${name}" in css/inks.css`);
  return colour;
}

/** The same as [red, green, blue], 0 to 255. */
export function parts(name) {
  pot.fillStyle = ink(name);
  pot.fillRect(0, 0, 1, 1);
  return pot.getImageData(0, 0, 1, 1).data.slice(0, 3);
}

/** 256 colours that run from the first ink to the last, as a flat list of reds, greens and blues. */
export function ramp(...names) {
  const strip = new OffscreenCanvas(256, 1).getContext('2d', { willReadFrequently: true });
  const run = strip.createLinearGradient(0, 0, 256, 0);
  names.forEach((name, i) => run.addColorStop(i / (names.length - 1), ink(name)));
  strip.fillStyle = run;
  strip.fillRect(0, 0, 256, 1);
  return strip.getImageData(0, 0, 256, 1).data;
}
