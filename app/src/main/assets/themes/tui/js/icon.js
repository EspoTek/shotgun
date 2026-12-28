// The car's icons, in pixels: each is drawn small and every square of it that is mostly covered is lit.
// An app's own icon never comes through here; that is shown as it is.

const made = new Map();
const FINE = 8; // samples across one pixel, each way

/** An icon as an <svg> of 16 pixels each way, in currentColor. */
export function icon(name) {
  if (!made.has(name)) made.set(name, pixelate(car.icon(name), 16));
  return picture(made.get(name), 16, 16);
}

/** A path of pixels as an <svg>. */
export function picture(d, across, down) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', `0 0 ${across} ${down}`);
  svg.setAttribute('class', 'icon');
  svg.setAttribute('fill', 'currentColor');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', d);
  svg.append(path);
  return svg;
}

/** The pixels for which `lit(x, y)` holds, as a path. */
export function pathOf(lit, across, down) {
  let d = '';
  for (let y = 0; y < down; y++) {
    for (let x = 0; x < across; x++) {
      if (!lit(x, y)) continue;
      const from = x;
      while (x < across && lit(x, y)) x++;
      d += `M${from} ${y}h${x - from}v1h${from - x}z`;
    }
  }
  return d;
}

function pixelate(source, across) {
  const svg = new DOMParser().parseFromString(source, 'text/html').querySelector('svg');
  const side = svg.viewBox.baseVal.width;
  const size = across * FINE;
  const canvas = new OffscreenCanvas(size, size);
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.scale(size / side, size / side);
  for (const path of svg.querySelectorAll('path')) context.fill(new Path2D(path.getAttribute('d')));
  const { data } = context.getImageData(0, 0, size, size);
  const lit = (x, y) => {
    let sum = 0;
    for (let j = 0; j < FINE; j++) for (let i = 0; i < FINE; i++) sum += data[((y * FINE + j) * size + x * FINE + i) * 4 + 3];
    return sum > 255 * FINE * FINE * 0.45;
  };
  return pathOf(lit, across, across);
}
