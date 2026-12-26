// The icing that hangs from the top of the screen. When the party says hello it covers all of it, like a curtain,
// with sprinkles as big as bananas on it.
import { animate, Spring } from './frame.js';
import { rods } from './ink.js';

/** Long and short ones by turns, the way icing runs. */
const lengths = [0.62, 0.12, 0.86, 0.3, 0.04, 0.7, 0.18, 1, 0.1, 0.46, 0.8, 0.2];

export class Icing {
  constructor(el) {
    this.el = el;
    el.innerHTML = '<svg aria-hidden="true"><path class="line"/><path class="icing2"/><path class="icing"/><g class="gloss"></g><g class="stuck"></g><g class="big"></g></svg>';
    this.svg = el.firstElementChild;
    this.drips = [];
    this.covers = false;
    this.tick = dt => this.frame(dt);
    new ResizeObserver(() => this.size()).observe(el);
    this.size();
  }

  size() {
    const w = this.el.clientWidth, h = this.el.clientHeight, deep = innerHeight + 90;
    if (!w || (this.w === w && this.h === h && this.deep === deep)) return;
    Object.assign(this, { w, h, deep });
    const wide = Math.max(44, Math.min(74, h * 0.9)), count = Math.round(w / wide);
    // `over` is how far down each hangs: 0 as icing does, 1 over the whole screen.
    this.drips = Array.from({ length: count }, (_, i) => ({ over: new Spring(this.covers ? 1 : 0, 60 + (i * 53 % 50), 13), x: (i + 0.5 + ((i * 53 % 10) - 5) / 28) * w / count, wide: w / count * (0.28 + (i * 29 % 7) / 42), reach: lengths[i % lengths.length] }));
    // None by the clock, where one looks like a part of a figure.
    this.svg.querySelector('.stuck').innerHTML = rods(this.drips.flatMap((d, i) => (i % 2 || d.x < h * 3 ? [] : [[Math.round(d.x + d.wide * 1.5), Math.round(h * (0.2 + (i * 17 % 10) / 22)), i * 47 % 180, i % 6 + 1]])), Math.max(0.55, h / 110));
    this.strew();
    animate(this.tick);
  }

  /** The big ones, which hang on the drip they are over. */
  strew() {
    const { w } = this, high = innerHeight, step = Math.max(92, Math.min(w, high) * 0.24), across = Math.ceil(w / step) + 1, down = Math.ceil(high / step) + 1;
    const list = !this.covers ? [] : Array.from({ length: across * down }, (_, i) => {
      const row = Math.floor(i / across), roll = n => (i * n % 17) / 17 - 0.5;
      return [Math.round((i % across + (row % 2) / 2 - 0.1 + roll(7) * 0.44) * step), Math.round((row + 0.2 + roll(11) * 0.44) * step), i * 67 % 180, i * 5 % 6 + 1];
    });
    const el = this.svg.querySelector('.big');
    el.innerHTML = list.map(rod => rods([rod], step / 58)).join('');
    this.big = [...el.children].map((one, i) => ({ el: one, at: one.getAttribute('transform'), drip: this.drips[Math.max(0, Math.min(this.drips.length - 1, Math.round(list[i][0] / w * this.drips.length - 0.5)))] }));
  }

  /** Down over everything at once, or up again. */
  cover(on) {
    if (on === this.covers) return;
    this.covers = on;
    this.drips.forEach(d => { d.over.to = on ? 1 : 0; if (on) d.over.v = 1; });
    if (on) this.strew();
    animate(this.tick);
  }

  frame(dt) {
    let more = false, gloss = '', d = '';
    const { w, h, deep } = this, n = v => v.toFixed(1);
    this.drips.forEach(drip => { more = drip.over.tick(dt) || more; });
    // Where a drip ends, and how high up its neck is.
    const ends = drip => {
      const over = Math.max(-0.02, drip.over.v), y = h + (drip.reach - 0.05) * h * 0.86, neck = Math.min(h, y - drip.wide * 0.4);
      return [y + (deep - y) * over, neck + (deep - 30 - neck) * over];
    };
    this.drips.forEach((drip, i) => {
      const [y, up] = ends(drip), { x, wide: half } = drip, next = this.drips[i + 1];
      if (!i) d += `M-20,-60V${n(up)}C${n(x - half)},${n(up - 4)} ${n(x - half)},${n(up)} ${n(x - half)},${n(up + (y - up) * 0.4)}`;
      d += `C${n(x - half)},${n(y + half * 0.34)} ${n(x + half)},${n(y + half * 0.34)} ${n(x + half)},${n(up + (y - up) * 0.3)}`;
      if (next) {
        const [ny, nup] = ends(next), dip = Math.min(up, nup) - half * 0.3;
        d += `C${n(x + half)},${n(dip)} ${n(next.x - next.wide)},${n(dip)} ${n(next.x - next.wide)},${n(nup + (ny - nup) * 0.4)}`;
      } else d += `C${n(x + half)},${n(up - 6)} ${w + 20},${n(up - 4)} ${w + 20},${n(up)}V-60Z`;
      gloss += `M${n(x - half * 0.48)},${n(y - half * 1.5 - drip.reach * 8)}V${n(y - half * 0.72)}`;
    });
    this.svg.querySelectorAll(':scope > path').forEach(path => path.setAttribute('d', d));
    this.svg.querySelector('.gloss').innerHTML = `<path class="stroke shine" stroke-width="${n(h * 0.085)}" d="${gloss}"/>`;
    for (const { el, at, drip } of this.big) el.setAttribute('transform', `translate(0 ${n((drip.over.v - 1) * deep)}) ${at}`);
    if (!more && !this.covers) this.strew();
    return more;
  }
}
