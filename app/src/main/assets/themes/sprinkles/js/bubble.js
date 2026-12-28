// The speech bubble. It is one line of 260 points whose bumps, spikes and droop are numbers, so on the phone a
// cloud of thought turns into a burst of joy without a cut.
import { animate, Spring } from './frame.js';
import { unit as design } from './fit.js';
import { around, smooth } from './outline.js';

const POINTS = 260;
//            puffs (a cloud), spikes (a burst), droop (runs at the bottom), tail (how long)
const shapes = {
  heard: { puff: 0, spike: 0, droop: 0, tail: 0 },
  say: { puff: 0, spike: 0, droop: 0, tail: 1 },
  think: { puff: 1, spike: 0, droop: 0, tail: 0 },
  shout: { puff: 0, spike: 1, droop: 0, tail: 0.75 },
  oops: { puff: 0, spike: 0, droop: 1, tail: 0.9 },
};

export class Bubble {
  constructor(el) {
    this.el = el;
    this.svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    this.svg.setAttribute('aria-hidden', 'true');
    this.svg.innerHTML = '<path class="box-line"/><path class="box"/>';
    el.prepend(this.svg);
    this.springs = Object.fromEntries(['puff', 'spike', 'droop', 'tail', 'w', 'h', 'tx', 'ty'].map(key => [key, new Spring(0, 230, 22)]));
    this.out = new Spring(0, 300, 28);
    this.tick = dt => this.frame(dt);
    new ResizeObserver(() => { if (this.open) this.size(); }).observe(el);
  }

  to(values) { for (const [key, value] of Object.entries(values)) { const s = this.springs[key]; s.to = value; if (!this.open) s.v = value; } }
  size() { this.to({ w: this.el.clientWidth, h: this.el.clientHeight }); animate(this.tick); }

  /** What it looks like, and the point its tail reaches for, in its own pixels. */
  become(kind, [tx, ty]) {
    this.to({ ...shapes[kind], tx, ty, w: this.el.clientWidth, h: this.el.clientHeight });
    this.out.to = 1;
    this.open = true;
    animate(this.tick);
  }

  close() { this.out.to = 0; this.open = false; animate(this.tick); }

  frame(dt) {
    let more = this.out.tick(dt);
    for (const s of Object.values(this.springs)) more = s.tick(dt) || more;
    const s = Math.max(0, this.out.v);
    this.el.style.setProperty('--out', s.toFixed(3));
    this.el.style.visibility = this.open || s > 0.02 ? 'visible' : 'hidden';
    const { puff, spike, droop, tail, w, h, tx, ty } = Object.fromEntries(Object.entries(this.springs).map(([k, one]) => [k, one.v]));
    if (!w || !h) return more;
    const unit = Math.min(w, h, 240 * design()) / 280;
    const puffs = Math.round((w + h) / (44 * unit)), spikes = Math.round((w + h) / (34 * unit));
    const box = around(w, h, 46 * unit + puff * 30 * unit, POINTS);
    // The tail grows from the points nearest to where it reaches.
    let near = 0, best = Infinity;
    box.forEach(([x, y], i) => { const d = Math.hypot(x - tx, y - ty); if (d < best) { best = d; near = i; } });
    const points = box.map(([x, y, ox, oy], i) => {
      const t = i / POINTS;
      const cloud = (Math.abs(Math.sin(t * Math.PI * puffs)) ** 0.8 - 0.6) * (24 + 7 * Math.sin(t * 31)) * unit * puff;
      const saw = t * spikes % 1, burst = ((saw < 0.5 ? saw * 2 : 2 - saw * 2) - 0.5) * (40 + 14 * Math.sin(t * 40)) * unit * spike;
      const runs = oy > 0.5 ? Math.max(0, Math.sin(x / w * Math.PI * 5.2 + 0.6)) ** 2 * (12 + 16 * Math.abs(Math.sin(x / w * 9))) * unit * droop : 0;
      const wave = (Math.sin(t * 6.283 * 2 + 1) + Math.sin(t * 6.283 * 3 + 4) * 0.7) * 1.8 * unit;
      const out = cloud + burst + runs + wave;
      let px = x + ox * out, py = y + oy * out;
      const apart = Math.min(Math.abs(i - near), POINTS - Math.abs(i - near)) * (2 * (w + h) / POINTS), wide = 21 * unit;
      if (apart < wide && tail > 0.02) { const pull = (1 - apart / wide) ** 1.15 * tail; px += (tx - px) * pull; py += (ty - py) * pull; }
      return [px, py];
    });
    const d = smooth(points);
    this.svg.querySelectorAll('path').forEach(path => path.setAttribute('d', d));
    return more;
  }
}
