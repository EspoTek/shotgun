// The sprinkles: they lie where they fell. Where that is, is worked out once for each size of screen, always the
// same. On the phone they fall there when the party begins; in the car they are there.
// Two canvases: `pile` holds the floor, `air` what the star throws up when something is done, and what flies.
import { animate } from './frame.js';
import { dice } from './outline.js';

const COLUMN = 5;                // px of floor for each height of the pile
const shapes = {
  rainbow: ['rod', 'dot', 'rod', 'dot', 'dot', 'star'],
  bubblegum: ['heart', 'dot', 'dot', 'rod', 'rod', 'heart'],
  ocean: ['fish', 'dot', 'rod', 'shell', 'dot', 'rod'],
  dinosaurs: ['bone', 'leaf', 'rod', 'egg', 'bone', 'rod'],
  space: ['star', 'planet', 'rod', 'dot', 'star', 'rod'],
};

const round = Math.PI * 2;
/** Each draws its outline about 0,0; a rod is 20 long. */
const outlines = {
  rod: c => c.roundRect(-10, -4.2, 20, 8.4, 4.2),
  dot: c => c.arc(0, 0, 5.4, 0, round),
  star: c => { for (let i = 0; i < 10; i++) { const r = i % 2 ? 4.4 : 9.4, a = i * round / 10 - round / 4; c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); },
  heart: c => { c.moveTo(0, 8); c.bezierCurveTo(-14, -2, -8, -10, 0, -4); c.bezierCurveTo(8, -10, 14, -2, 0, 8); },
  fish: c => { c.moveTo(-6, 0); c.quadraticCurveTo(2, -9, 10, 0); c.quadraticCurveTo(2, 9, -6, 0); c.lineTo(-12, -6); c.lineTo(-12, 6); c.closePath(); },
  shell: c => { c.moveTo(-3, 7); c.bezierCurveTo(-16, -2, -7, -10, 0, -8); c.bezierCurveTo(7, -10, 16, -2, 3, 7); c.closePath(); },
  bone: c => { c.arc(-9, -3, 3.4, 1, round - 1.2); c.arc(9, -3, 3.4, 3.8, round + 1); c.arc(9, 3, 3.4, 5.4, round + 2.6); c.arc(-9, 3, 3.4, 0.6, 5.2); c.closePath(); },
  leaf: c => { c.moveTo(-10, 0); c.quadraticCurveTo(0, -10, 11, 0); c.quadraticCurveTo(0, 10, -10, 0); },
  egg: c => c.ellipse(0, 0, 8, 6, 0, 0, round),
  planet: c => { c.arc(0, 0, 6, 0, round); c.moveTo(12, -3); c.ellipse(0, 0, 12.4, 3.2, -0.25, 0, round); },
};

export class Sprinkles {
  constructor(pile, air) {
    this.canvases = { pile, air };
    this.many = 0;
    this.floor = [];               // { x, y, turn, stamp }
    this.thrown = [];              // the same, about the star
    this.flying = [];              // { to, from: { x, y }, after, long, spin } and, for a finger's, `lost`
    this.tick = dt => this.frame(dt);
    new ResizeObserver(() => this.size()).observe(air);
    this.size();
  }

  size() {
    const { pile, air } = this.canvases, w = air.clientWidth, h = air.clientHeight;
    if (!w || (w === this.w && h === this.h)) return;
    this.w = w; this.h = h;
    this.sharp = Math.min(devicePixelRatio, 2);
    this.unit = Math.max(0.9, Math.min(1.35, Math.min(w, h) / 440));
    for (const canvas of [pile, air]) { canvas.width = w * this.sharp; canvas.height = h * this.sharp; }
    this.flying = [];
    this.stamp();
    this.lay();
    this.draw();
  }

  /** Take the colours from the page's CSS and the shapes from the flavour, and draw one of each. */
  paint(flavour) {
    const css = getComputedStyle(document.documentElement), colour = n => css.getPropertyValue(n).trim();
    this.look = { kinds: shapes[flavour], colours: [1, 2, 3, 4, 5, 6].map(n => colour(`--c${n}`)), line: colour('--rod-line'), shine: colour('--shine') };
    this.stamp();
    this.draw();
  }

  stamp() {
    if (!this.look) return;
    const { kinds, colours, line, shine } = this.look, size = 30 * this.unit * this.sharp;
    this.stamps = kinds.flatMap(kind => colours.map(fill => {
      const canvas = new OffscreenCanvas(Math.ceil(size), Math.ceil(size)), c = canvas.getContext('2d');
      c.translate(size / 2, size / 2);
      c.scale(this.unit * this.sharp, this.unit * this.sharp);
      c.lineJoin = 'round';
      c.beginPath(); outlines[kind](c);
      c.save(); c.translate(0.6, 1); c.strokeStyle = line; c.lineWidth = 2; c.stroke(); c.restore();
      c.fillStyle = fill; c.fill('nonzero');
      if (kind === 'rod') { c.beginPath(); c.moveTo(-6, -1.6); c.lineTo(3, -1.6); c.strokeStyle = shine; c.lineWidth = 1.8; c.lineCap = 'round'; c.globalAlpha = 0.75; c.stroke(); }
      return canvas;
    }));
  }

  // --- where they lie

  /** How many there are: on every 100 px of floor, as wide as the design has them. */
  fill(many) { this.many = many; this.lay(); this.draw(); }

  /** One after the other they come down, more at the sides than in the middle, and roll to where it is lower. */
  lay() {
    const { w, h, unit: u } = this, roll = dice(41), heights = new Float32Array(Math.ceil(w / COLUMN) + 1), last = heights.length - 1;
    const at = i => heights[Math.max(0, Math.min(last, i))];
    this.floor = Array.from({ length: Math.round(this.many * w / u / 100) }, () => {
      const t = roll() * 2;
      let i = Math.round((t < 1 ? t ** 2 / 2 : 1 - (2 - t) ** 2 / 2) * last);
      for (let n = 0; n < 10 && at(i) - Math.min(at(i - 2), at(i + 2)) > 8 * u; n++) i = Math.max(0, Math.min(last, i + (at(i - 2) < at(i + 2) ? -1 : 1)));
      const one = { x: i * COLUMN + (roll() - 0.5) * COLUMN, y: h - at(i) - 6 * u, turn: Math.atan2(at(i - 2) - at(i + 2), COLUMN * 4) + (roll() - 0.5) * 1.6, stamp: Math.floor(roll() * 36) };
      const top = at(i) + 1.4 * u;
      for (let k = -2; k <= 2; k++) if (i + k >= 0 && i + k <= last) heights[i + k] = Math.max(heights[i + k], top + (3 - Math.abs(k) * 1.3) * u);
      return one;
    });
  }

  /** What the star throws up: `count` of them in a burst about { x, y, reach }, pointing away from it. None for null. */
  cheer(about, count) {
    const roll = dice(17);
    this.flying = this.flying.filter(f => !this.thrown.includes(f.to));
    this.thrown = !about ? [] : Array.from({ length: count }, (_, i) => {
      const turn = Math.PI * (0.9 + 1.2 * (i + 0.5) / count) + (roll() - 0.5) * 0.12, far = about.reach * [0.98, 1.24, 1.1][i % 3];
      return { x: about.x + Math.cos(turn) * far, y: about.y + Math.sin(turn) * far, turn, stamp: Math.floor(roll() * 36) };
    });
    this.flying.push(...this.thrown.map((to, i) => ({ to, from: about, after: i % 4 * 0.03, long: 0.45, spin: 2, soft: true })));
    animate(this.tick);
  }

  // --- how they get there, on the phone

  /** All that lie on the floor fall there, over about a second. */
  pour() {
    const roll = dice(5);
    this.flying = this.floor.map(to => ({ to, from: { x: to.x + (roll() - 0.5) * 60, y: -20 }, after: roll() * 0.5, long: 0.55, spin: (roll() - 0.5) * 14 }));
    animate(this.tick);
  }

  /** From under a finger: a few that fly off and are gone. */
  burst(x, y, count = 7) {
    if (car.still) return;
    for (let i = 0; i < count; i++) {
      const turn = i / count * round, far = 46 * this.unit;
      this.flying.push({ to: { x: x + Math.cos(turn) * far, y: y + Math.sin(turn) * far, turn, stamp: i * 5 % 36 }, from: { x, y }, after: 0, long: 0.4, spin: 3, soft: true, lost: true });
    }
    animate(this.tick);
  }

  frame(dt) {
    for (const f of this.flying) { f.after -= dt; if (f.after < 0) f.t = Math.min(1, ((f.t || 0) + dt / f.long)); }
    if (this.flying.every(f => f.t === 1)) this.flying = [];
    this.draw();
    return this.flying.length > 0;
  }

  draw() {
    if (!this.stamps || !this.w) return;
    const { pile, air } = this.canvases, up = new Set(this.flying.map(f => f.to));
    const wipe = canvas => { const c = canvas.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, canvas.width, canvas.height); return c; };
    // The floor stays as it is while one flies up from a finger.
    const lying = this.floor.filter(s => !up.has(s)), key = `${lying.length} ${this.many} ${this.w} ${this.h} ${JSON.stringify(this.look)}`;
    if (key !== this.drawn) { this.drawn = key; const c = wipe(pile); lying.forEach(s => this.put(c, s)); }
    const c = wipe(air);
    this.thrown.forEach(s => { if (!up.has(s)) this.put(c, s, 1.35); });
    for (const { to, from, t = 0, spin, soft, lost } of this.flying) {
      if (!t) continue;
      const x = soft ? 1 - (1 - t) ** 3 : t, y = soft ? x : t * t;
      this.put(c, { ...to, x: from.x + (to.x - from.x) * x, y: from.y + (to.y - from.y) * y, turn: to.turn + (1 - t) * spin }, lost ? 1 - t * t : soft ? 1.35 : 1);
    }
  }

  put(c, s, size = 1) {
    const cos = Math.cos(s.turn) * size, sin = Math.sin(s.turn) * size, stamp = this.stamps[s.stamp % this.stamps.length], half = stamp.width / 2;
    c.setTransform(cos, sin, -sin, cos, s.x * this.sharp, s.y * this.sharp);
    c.drawImage(stamp, -half, -half);
  }
}
