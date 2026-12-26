// The display: a vacuum tube behind black glass. What isn't lit can still be seen, faintly, as on a real one.
//
// Each field of it is a canvas that is drawn once for each thing it has to say, in whole pixels of the screen, so that all
// letters come out alike on a coarse one. Nothing here keeps drawing.
import { ALL, DIGIT, shapes, words } from './segments.js';

const { car } = window;
const LEAN = .08;
/** How far what is drawn stays from the sides of its canvas, so that there is room for its glow. css/layout.css makes the canvases that much bigger. */
const EDGE = 10;

/** The colours in force on a canvas. css/tube.css sets them, as real colours (see @property there). */
function paints(canvas) {
  const css = getComputedStyle(canvas);
  return Object.fromEntries(['lit', 'glow', 'unlit', 'hot', 'hot-glow', 'hot-unlit'].map(name => [name, css.getPropertyValue(`--${name}`)]));
}

/** A canvas wiped clean, as sharp as the screen. */
function clean(canvas) {
  const sharp = devicePixelRatio, w = Math.round(canvas.clientWidth * sharp), h = Math.round(canvas.clientHeight * sharp);
  if (canvas.width !== w || canvas.height !== h) [canvas.width, canvas.height] = [w, h];
  const ink = canvas.getContext('2d');
  ink.reset();
  const edge = Math.round(EDGE * sharp);
  ink.translate(edge, edge);
  return { ink, w: w - edge * 2, h: h - edge * 2, sharp };
}

function light(ink, path, colour, glow, reach) {
  reach = Math.min(reach, EDGE * 1.2 * devicePixelRatio);
  ink.fillStyle = colour;
  ink.shadowColor = glow;
  ink.shadowBlur = reach;
  ink.fill(path);
  ink.shadowBlur = reach / 3;
  ink.fill(path);
  ink.shadowBlur = 0;
}

/** Lines of words no longer than `wide` places, with a dark place between words. A word longer than a line is broken. */
function wrap(all, wide) {
  const lines = [];
  let line = [];
  for (let word of all) {
    if (line.length && line.length + 1 + word.length > wide) { lines.push(line); line = []; }
    if (line.length) line.push('');
    for (; word.length > wide; word = word.slice(wide)) lines.push(word.slice(0, wide));
    line.push(...word);
  }
  if (line.length) lines.push(line);
  return lines;
}

/** The shapes a place can have, its width as a part of its height: the first is the best to read. */
const SHAPES = [.74, .64, .55];

/** What there is no room for is left out, with three dots. Of a question the last sentence stays, for that is what has to be answered. */
function shorten(lines, tail, rows, wide) {
  const end = tail ? wrap(tail, wide) : [], room = Math.max(1, rows - end.length);
  const last = lines[room - 1].slice(0, Math.max(0, wide - 3));
  // Not in the middle of a word, unless it's the only one on its line.
  if (last.length < lines[room - 1].length && lines[room - 1][last.length] !== '' && last.includes('')) while (last.at(-1) !== '') last.pop();
  while (last.at(-1) === '') last.pop();
  return [...lines.slice(0, room - 1), [...last, '.', '.', '.'], ...end].slice(0, rows);
}

/** How high a line is, how many places it has and what goes in them: as big as the field has room for. `all` has a list of words for each line there has to be. */
function lay(all, w, h, most, least, tail) {
  const longest = Math.max(1, ...all.flat().map(word => word.length));
  let best = null;
  for (let rows = 1; rows === 1 || h / rows >= least; rows++) {
    for (const shape of SHAPES) {
      // Smaller than the field is high, if that gets all of it on these lines.
      for (let high = Math.min(most, h / rows); high >= Math.min(least, h); high *= .95) {
        const wide = Math.max(1, Math.floor(w / (high * shape)));
        if (wide < longest) continue;
        const lines = all.flatMap(part => wrap(part, wide));
        if (lines.length > rows) continue;
        const size = high * shape ** .75;
        if (!best || size > best.size * 1.02) best = { size, wide, high, lines };
        break;
      }
    }
  }
  if (best) return best;
  const high = Math.min(h, least), wide = Math.max(1, Math.floor(w / (high * SHAPES.at(-1)))), rows = Math.max(1, Math.floor(h / high));
  const lines = all.flatMap(part => wrap(part, wide));
  return { wide, high: h / rows, lines: lines.length > rows ? shorten(lines, tail, rows, wide) : lines };
}

/** Writes `text` in lit bars over a field of unlit ones. A line is no lower than `least`, in page pixels, and there is always room for as many as `rows`. `cursor` lights the place after the text. */
export function write(canvas, text, { rows: ask = 1, least = 28, cursor = false, middle = false } = {}) {
  const { ink, w, h, sharp } = clean(canvas), colours = paints(canvas), most = Math.min(h / ask, innerHeight * .36 * sharp);
  if (w < 1 || h < 1) return;
  // Each line break in the text is one on the glass too.
  const all = text.split('\n').map(words);
  if (all.includes(null)) return plainly(ink, text, w, h, most * .7, least * sharp * .8, colours);
  const question = text.match(/[.!?:]\s+([^.!?:]+\?)\s*$/);
  const { wide, high, lines } = lay(all, w, h, most, least * sharp, question && words(question[1]));
  // Rows with nothing to say are there too, as on a real one.
  const rows = Math.max(lines.length, Math.floor(h / high + .01)), down = Math.floor(rows > 1 ? h / rows : high), step = w / wide;
  const tall = Math.round(down * (rows > 1 ? .8 : .86));
  const room = Math.round(Math.max(3 * sharp, step * .25)), letter = Math.floor(step - room), bar = Math.max(1.9 * sharp ** .7, letter * .19);
  const made = shapes(letter, tall, bar, LEAN, room);
  const top = Math.round((h - rows * down) / 2 + (down - tall) * .4);
  const start = middle ? Math.floor((rows - lines.length) / 2) : 0;
  const unlit = new Path2D(), lit = new Path2D();
  for (let row = 0; row < rows; row++) {
    const line = lines[row - start] || [];
    const from = middle ? Math.floor((wide - line.length) / 2) : 0;
    for (let place = 0; place < wide; place++) {
      let on = line[place - from] || '';
      if (cursor && row === Math.max(0, lines.length - 1) && place === (lines.length ? line.length + (line.length < wide - 1) : 0)) on = 'd';
      const move = new DOMMatrix([1, 0, 0, 1, Math.round(place * step), top + row * down]);
      for (const name of ALL) (on.includes(name) ? lit : unlit).addPath(made[name], move);
    }
  }
  ink.fillStyle = colours.unlit;
  ink.fill(unlit);
  light(ink, lit, colours.lit, colours.glow, Math.max(5, bar * 2.2));
}

/** In ordinary letters that glow, for what the bars can't write. */
function plainly(ink, text, w, h, most, least, { lit, glow }) {
  const parts = /\s/.test(text.trim()) ? text.trim().split(/\s+/).map(word => `${word} `) : [...text.trim()];
  for (let size = most; ; size *= .88) {
    ink.font = `600 ${size}px system-ui, sans-serif`;
    const lines = [''];
    for (const part of parts) {
      if (lines.at(-1) && ink.measureText(lines.at(-1) + part.trimEnd()).width > w) lines.push('');
      lines[lines.length - 1] += part;
    }
    const down = size * 1.25, room = Math.max(1, Math.floor(h / down));
    if (lines.length > room && size > least) continue;
    if (lines.length > room) lines[room - 1] = `${lines[room - 1].slice(0, -2)}…`;
    ink.fillStyle = lit; ink.shadowColor = glow; ink.shadowBlur = size * .25; ink.textBaseline = 'middle';
    const shown = lines.slice(0, room), top = (h - shown.length * down) / 2;
    shown.forEach((line, n) => ink.fillText(line, 0, top + (n + .5) * down, w));
    return;
  }
}

/** The time, in digits of seven bars. The first place of a clock that goes to 12 can only be a 1, dark before ten o'clock. The canvas is as wide as they need. */
export function clock(canvas, time) {
  const wide = car.state.phone.clock24 ? 2.62 : 2.24;     // as a part of its height
  const digits = time.replace(/\D/g, '').padStart(4, ' ');
  const edge = EDGE * 2, most = canvas.parentElement.clientWidth - 40;
  canvas.style.height = '';
  const high = Math.min(canvas.clientHeight - edge, most / wide);
  canvas.style.width = `${Math.round(high * wide) + edge}px`;
  canvas.style.height = `${Math.round(high) + edge}px`;
  const { ink, w, h } = clean(canvas), { unlit: dim, lit: bright, glow } = paints(canvas);
  if (!h) return;
  const letter = Math.round(h * .5), room = Math.round(h * .115), bar = Math.max(2, h * .115), colon = Math.round(h * .16);
  const made = shapes(letter, h, bar, LEAN, room), unlit = new Path2D(), lit = new Path2D();
  const digit = c => words(c)[0]?.[0] ?? '';
  const first = car.state.phone.clock24 ? letter : Math.round(bar);
  let x = Math.max(0, Math.floor((w - first - 3 * letter - 3 * room - colon - h * LEAN) / 2));
  [...digits].forEach((c, n) => {
    if (n === 2) {
      const r = bar * .56;
      for (const y of [h * .3, h * .72]) { lit.moveTo(x + r, y); lit.arc(x + (h - y) * LEAN + r * .4, y, r, 0, 7); }
      x += colon;
    }
    const place = n ? letter : first, on = digit(c), move = new DOMMatrix([1, 0, 0, 1, x + place - letter, 0]);
    for (const name of place < letter ? 'bc' : DIGIT) (on.includes(name) ? lit : unlit).addPath(made[name], move);
    x += place + room;
  });
  ink.fillStyle = dim;
  ink.fill(unlit);
  light(ink, lit, bright, glow, bar * 1.8);
}

/** The level lights: a row for the left and one for the right. Each is told which of its lights are on, as `(n, of) => true`. The last quarter is red, as loud is; `red` says whether it lights up so. */
export function lights(canvas, rows, red) {
  const { ink, w, h, sharp } = clean(canvas), colours = paints(canvas);
  if (w < 1 || h < 1) return;
  const many = Math.max(12, Math.min(40, Math.round(w / sharp / 17))), step = w / many, wide = Math.round(step * .74);
  const gap = Math.round(3 * sharp), high = Math.floor((h - gap * (rows.length - 1)) / rows.length), left = (step - wide) / 2;
  const paths = { unlit: new Path2D(), 'hot-unlit': new Path2D(), lit: new Path2D(), hot: new Path2D() };
  rows.forEach((on, row) => {
    for (let n = 0; n < many; n++) {
      const loud = n >= many * .75, lit = on(n, many);
      paths[loud && (red || !lit) ? (lit ? 'hot' : 'hot-unlit') : lit ? 'lit' : 'unlit'].rect(Math.round(left + n * step), row * (high + gap), wide, high);
    }
  });
  for (const dark of ['unlit', 'hot-unlit']) { ink.fillStyle = colours[dark]; ink.fill(paths[dark]); }
  light(ink, paths.lit, colours.lit, colours.glow, 6 * sharp);
  light(ink, paths.hot, colours.hot, colours['hot-glow'], 6 * sharp);
}
