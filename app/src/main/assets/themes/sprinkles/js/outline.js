// Outlines drawn by hand to fit any size: the cards, the jellybeans and the speech bubble.
// <ink-shape kind="bean"> fills whatever it is put in.
import { clip, name } from './ink.js';

/** A small, repeatable dice: whatever is made with it is the same each time. */
const dice = seed => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

/** Points around a rounded box, evenly spaced, each with the way out: [x, y, outX, outY]. Starts top left, clockwise. */
export const around = (w, h, r, count) => {
  r = Math.min(r, w / 2, h / 2);
  const sides = [w - 2 * r, h - 2 * r, w - 2 * r, h - 2 * r], bend = Math.PI * r / 2;
  const total = 2 * (w + h - 4 * r) + 4 * bend, points = [];
  const starts = [[r, 0, 1, 0], [w, r, 0, 1], [w - r, h, -1, 0], [0, h - r, 0, -1]];
  const corners = [[w - r, r], [w - r, h - r], [r, h - r], [r, r]];
  for (let i = 0; i < count; i++) {
    let d = i / count * total, side = 0;
    while (d > sides[side] + bend) { d -= sides[side] + bend; side++; }
    const [x, y, dx, dy] = starts[side];
    if (d <= sides[side]) points.push([x + dx * d, y + dy * d, dy, -dx]);
    else {
      const turn = -Math.PI / 2 + side * Math.PI / 2 + (d - sides[side]) / bend * Math.PI / 2;
      points.push([corners[side][0] + Math.cos(turn) * r, corners[side][1] + Math.sin(turn) * r, Math.cos(turn), Math.sin(turn)]);
    }
  }
  return points;
};

/** A smooth closed line through points. */
export const smooth = points => {
  const n = points.length, mid = (a, b) => `${((a[0] + b[0]) / 2).toFixed(1)},${((a[1] + b[1]) / 2).toFixed(1)}`;
  let d = `M${mid(points[n - 1], points[0])}`;
  for (let i = 0; i < n; i++) d += `Q${points[i][0].toFixed(1)},${points[i][1].toFixed(1)} ${mid(points[i], points[(i + 1) % n])}`;
  return d + 'Z';
};

const wobbly = (w, h, r, seed, by) => {
  const roll = dice(seed), waves = [1, 2, 3, 5].map(k => [k, roll() * 6.3, (0.4 + roll()) * by / Math.sqrt(k)]);
  return around(w, h, r, 72).map(([x, y, ox, oy], i, all) => {
    const t = i / all.length * 6.283, out = waves.reduce((sum, [k, from, size]) => sum + Math.sin(t * k + from) * size, 0);
    return [x + ox * out, y + oy * out];
  });
};

const kinds = {
  /** Fat, with the dent every jellybean has. */
  bean: (w, h, seed) => {
    const dent = seed % 2 ? 0.5 : 0.46;
    return smooth(wobbly(w, h, h * 0.46, seed, 1).map(([x, y]) => [x, y < h / 2 ? y + Math.exp(-(((x / w - dent) / 0.16) ** 2)) * h * 0.045 : y]));
  },
  card: (w, h, seed) => smooth(wobbly(w, h, Math.min(30, h * 0.36), seed, 1.6)),
  round: (w, h, seed) => smooth(wobbly(w, h, Math.min(w, h) / 2, seed, 1.2)),
};

class InkShape extends HTMLElement {
  connectedCallback() {
    // By its place, so that a button that is made anew looks as it did.
    this.seed = 20 + 13 * [...(this.parentElement.parentElement?.children || [])].indexOf(this.parentElement);
    this.setAttribute('aria-hidden', 'true');
    this.watch = new ResizeObserver(() => this.draw());
    this.watch.observe(this);
  }
  disconnectedCallback() { this.watch.disconnect(); }
  draw() {
    const w = this.clientWidth, h = this.clientHeight;
    if (!w || !h) return;
    const kind = this.getAttribute('kind'), d = kinds[kind](w, h, this.seed), all = name('box'), s = Math.min(w, h);
    const shine = kind === 'bean' ? `<path class="shine-line" d="M${s * 0.15},${s * 0.4}C${s * 0.17},${s * 0.26} ${s * 0.24},${s * 0.175} ${s * 0.35},${s * 0.14}"/>` : '';
    const lift = kind === 'bean' || kind === 'round' ? s * 0.12 : 9;
    this.innerHTML = `<svg width="${w}" height="${h}">${clip(all, d)}<path class="box-line" d="${d}"/><path class="box" d="${d}"/>`
      + `<g clip-path="url(#${all})"><path class="box-shade" fill-rule="evenodd" d="M-50,-50H${w + 50}V${h + 50}H-50Z${d}" transform="translate(${-lift * 0.45} ${-lift})"/></g>${shine}</svg>`;
  }
}
customElements.define('ink-shape', InkShape);
