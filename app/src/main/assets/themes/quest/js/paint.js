// A sheet of pixels to draw on. A pixel is not a colour but a letter: 'r' is red, 'R' dark red, '7' the ground.
// js/palette.js says what colour each letter has tonight, which is how one drawing serves every world, phase and palette.

/** How a 4 x 4 square is filled in, one pixel after another. Two shades in this order look like the ones between them. */
const ORDER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(n => (n + 0.5) / 16);
export const grain = (x, y) => ORDER[(y & 3) * 4 + (x & 3)];

/** The same "chance" every time, so that a field of flowers grows where it grew before. */
export const chance = (x, y = 0) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };

/**
 * The letters of the cast and their things (js/palette.js), and three ways to put them on paper: as they are, in plain daylight
 * whatever the hour, and far off, where everything has a little of the colour of the land and a softer line around it.
 * Daylight is the second half of a list of 256 colours, and what is far off is the first few of it, which no letter uses.
 */
export const INKS = 'kwcadDrRoOyYlgGtTubBvpPmnNisS';
const PLAIN = Uint8Array.from({ length: 128 }, (_, i) => i), LIT = PLAIN.map(i => i + 128), FAR = PLAIN.map(i => INKS.indexOf(String.fromCharCode(i)) + 1 || i);

export class Paper {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.pixels = new Uint8Array(w * h);
    this.spare = new Uint8Array(w * h);
    this.tone = PLAIN;
    this.whole();
  }

  /** What `draw` draws keeps the colours of plain daylight, whatever the hour and the scene: a lamp, or an item on a key. */
  light(draw) { this.toned(LIT, draw); }
  /** What `draw` draws is part of the land: it stands back, so that who is in the picture stands out. */
  far(draw) { this.toned(FAR, draw); }
  toned(tone, draw) { const before = this.tone; this.tone = tone; draw(); this.tone = before; }

  /** Draw only inside this rectangle, until whole(). */
  within(x, y, w, h) { this.clip = [Math.max(0, Math.round(x)), Math.max(0, Math.round(y)), Math.min(this.w, Math.round(x + w)), Math.min(this.h, Math.round(y + h))]; }
  whole() { this.clip = [0, 0, this.w, this.h]; }

  /**
   * One pixel. `ink` is a letter, or several from light to dark ('lgG'): then `light` (0 to 1) picks one,
   * with a little grain where two of them meet.
   */
  dot(x, y, ink, light = 0.5) {
    const [left, top, right, bottom] = this.clip;
    if (x < left || y < top || x >= right || y >= bottom) return;
    let which = 0;
    if (ink.length > 1) which = Math.max(0, Math.min(ink.length - 1, Math.floor((1 - light) * ink.length + (grain(x, y) - 0.5) * 0.34)));
    this.pixels[y * this.w + x] = this.tone[ink.charCodeAt(which)];
    if (this.box) { const b = this.box; if (x < b[0]) b[0] = x; if (y < b[1]) b[1] = y; if (x > b[2]) b[2] = x; if (y > b[3]) b[3] = y; }
  }

  look(x, y) { return x < 0 || y < 0 || x >= this.w || y >= this.h ? '' : String.fromCharCode(this.pixels[y * this.w + x]); }

  rect(x, y, w, h, ink) {
    x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.dot(x + i, y + j, ink, 1 - (i / w * 0.4 + j / h * 0.6));
  }

  oval(cx, cy, rx, ry, ink) {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) {
      for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
        const u = (x + 0.5 - cx) / rx, v = (y + 0.5 - cy) / ry;
        if (u * u + v * v <= 1) this.dot(x, y, ink, 0.5 - (u * 0.5 + v * 0.8) * 0.53);
      }
    }
  }

  /** A straight limb from one place to another, as thick as `a` at the start and `b` at the end, with round ends. */
  limb(x0, y0, x1, y1, a, b, ink) {
    const dx = x1 - x0, dy = y1 - y0, long = dx * dx + dy * dy || 1e-6, most = Math.max(a, b) / 2;
    for (let y = Math.floor(Math.min(y0, y1) - most); y <= Math.max(y0, y1) + most; y++) {
      for (let x = Math.floor(Math.min(x0, x1) - most); x <= Math.max(x0, x1) + most; x++) {
        const px = x + 0.5, py = y + 0.5, t = Math.max(0, Math.min(1, ((px - x0) * dx + (py - y0) * dy) / long));
        const ox = px - x0 - t * dx, oy = py - y0 - t * dy, r = (a + (b - a) * t) / 2;
        if (ox * ox + oy * oy <= r * r) this.dot(x, y, ink, 0.5 - (ox * 0.5 + oy * 0.8) / r * 0.53);
      }
    }
  }

  /** A shape with straight sides, light at its top left. `points` is [x, y, x, y, …]. */
  shape(points, ink) {
    const xs = points.filter((_, i) => i % 2 === 0), ys = points.filter((_, i) => i % 2);
    const left = Math.min(...xs), right = Math.max(...xs), top = Math.min(...ys), bottom = Math.max(...ys);
    for (let y = Math.floor(top); y <= bottom; y++) {
      const cuts = [];
      for (let i = 0, j = xs.length - 1; i < xs.length; j = i++) {
        if ((ys[i] > y + 0.5) !== (ys[j] > y + 0.5)) cuts.push(xs[j] + (y + 0.5 - ys[j]) / (ys[i] - ys[j]) * (xs[i] - xs[j]));
      }
      cuts.sort((a, b) => a - b);
      for (let i = 0; i + 1 < cuts.length; i += 2) {
        for (let x = Math.ceil(cuts[i] - 0.5); x + 0.5 < cuts[i + 1]; x++) this.dot(x, y, ink, 1 - ((x - left) / (right - left || 1) * 0.45 + (y - top) / (bottom - top || 1) * 0.55));
      }
    }
  }

  /** Rows of letters, as they are. A dot in them is left open. */
  rows(rows, x, y, flip = false) {
    x = Math.round(x); y = Math.round(y);
    rows.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[i] !== '.') this.dot(x + (flip ? row.length - 1 - i : i), y + j, row[i]); });
  }

  /** What `draw` draws gets a line around it, as one thing, and lies over what was there. */
  part(draw, line = 'k') {
    const under = this.pixels;
    this.pixels = this.spare;
    this.box = [this.w, this.h, -1, -1];
    draw();
    const [left, top, right, bottom] = this.box;
    this.pixels = under;
    this.box = null;
    const { w, spare } = this, ink = line && this.tone[line.charCodeAt(0)];
    const [cl, ct, cr, cb] = this.clip;
    if (ink) {
      for (let y = Math.max(ct, top - 1); y <= Math.min(cb - 1, bottom + 1); y++) {
        for (let x = Math.max(cl, left - 1); x <= Math.min(cr - 1, right + 1); x++) {
          const i = y * w + x;
          if (!spare[i] && ((x > 0 && spare[i - 1]) || (x < w - 1 && spare[i + 1]) || (y > 0 && spare[i - w]) || (y < this.h - 1 && spare[i + w]))) under[i] = ink;
        }
      }
    }
    for (let y = top; y <= bottom; y++) {
      for (let x = left; x <= right; x++) { const i = y * w + x; if (spare[i]) { under[i] = spare[i]; spare[i] = 0; } }
    }
  }
}

/** Draws at a place, at a size, and to the left or the right. The pixels stay the size they are: only the drawing grows. */
export class Pen {
  constructor(paper, x, y, size = 1, flip = false) { Object.assign(this, { paper, x: Math.round(x), y: Math.round(y), size, way: flip ? -1 : 1, flip }); }
  X(x) { return this.x + x * this.size * this.way; }
  Y(y) { return this.y + y * this.size; }
  oval(x, y, rx, ry, ink) { this.paper.oval(this.X(x), this.Y(y), rx * this.size, ry * this.size, ink); }
  limb(x0, y0, x1, y1, a, b, ink) { this.paper.limb(this.X(x0), this.Y(y0), this.X(x1), this.Y(y1), a * this.size, b * this.size, ink); }
  shape(points, ink) { this.paper.shape(points.map((v, i) => (i % 2 ? this.Y(v) : this.X(v))), ink); }
  rect(x, y, w, h, ink) { const a = this.X(x), b = this.X(x + w); this.paper.rect(Math.min(a, b), this.Y(y), Math.abs(b - a), h * this.size, ink); }
  /** A single pixel, whatever the size. */
  dot(x, y, ink) { this.paper.dot(Math.floor(this.X(x)), Math.floor(this.Y(y)), ink); }
  /** Drawn letters, in the middle of a place. */
  rows(rows, x, y) { this.paper.rows(rows, this.X(x) - rows[0].length / 2, this.Y(y) - rows.length / 2, this.flip); }
  part(draw, line) { this.paper.part(draw, line); }
  /** A pen for something held or worn: at a place of this one. */
  at(x, y, size = 1, flip = false) { return new Pen(this.paper, this.X(x), this.Y(y), this.size * size, this.flip !== flip); }
}
