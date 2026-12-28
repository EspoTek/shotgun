// The display: a vacuum tube behind black glass. Only what is lit is there to see.
//
// Each field of it is a canvas that is drawn once for each thing it has to say, in whole pixels of the screen, so that all
// letters come out alike on a coarse one. Nothing here keeps drawing.
import { DIGIT, shapes, words } from './segments.js';

const LEAN = .08;
/** How far what is drawn stays from the sides of its canvas, so that there is room for its glow. css/tube.css makes the canvases that much bigger. */
const EDGE = 10;

/** The colours in force on a canvas. css/tube.css sets them, as real colours (see @property there). */
function paints(canvas) {
  const css = getComputedStyle(canvas);
  return { lit: css.getPropertyValue('--lit'), glow: css.getPropertyValue('--glow') };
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

function light(ink, path, { lit, glow }, reach) {
  reach = Math.min(reach, EDGE * 1.2 * devicePixelRatio);
  ink.fillStyle = lit;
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

/** How high a line is, how many places it has and what goes in them: as big as the field has room for. */
function lay(all, w, h, most, least, tail) {
  const longest = Math.max(1, ...all.map(word => word.length));
  let best = null;
  for (let rows = 1; rows === 1 || h / rows >= least; rows++) {
    for (const shape of SHAPES) {
      // Smaller than the field is high, if that gets all of it on these lines.
      for (let high = Math.min(most, h / rows); high >= Math.min(least, h); high *= .95) {
        const wide = Math.max(1, Math.floor(w / (high * shape)));
        if (wide < longest) continue;
        const lines = wrap(all, wide);
        if (lines.length > rows) continue;
        // Lines that are about as long as each other count for as much as big letters: no "of" on a line of its own.
        const long = lines.map(line => line.length), even = long.reduce((sum, one) => sum + one, 0) / (long.length * Math.max(...long));
        const good = high * shape ** .75 * even;
        if (!best || good > best.good * 1.02) best = { good, wide, high, lines };
        break;
      }
    }
  }
  if (best) return best;
  const high = Math.min(h, least), wide = Math.max(1, Math.floor(w / (high * SHAPES.at(-1)))), rows = Math.max(1, Math.floor(h / high));
  const lines = wrap(all, wide);
  return { wide, high, lines: lines.length > rows ? shorten(lines, tail, rows, wide) : lines };
}

/** Writes `text` in lit bars, as big as it goes. A line is no lower than `least`, in page pixels, and no higher than what leaves room for `rows` of them.
    It stands in the middle of its field, or at the `top`, and begins at the left unless it is to be in the `centre`. */
export function write(canvas, text, { rows = 1, least = 28, centre = false, top = false } = {}) {
  const { ink, w, h, sharp } = clean(canvas), colours = paints(canvas), most = Math.min(h / rows, innerHeight * .34 * sharp);
  if (w < 1 || h < 1) return;
  const all = words(text);
  if (!all) return plainly(ink, text, w, h, most * .7, least * sharp * .8, colours, top);
  const question = text.match(/[.!?:]\s+([^.!?:]+\?)\s*$/);
  const { wide, high, lines } = lay(all, w, h, most, least * sharp, question && words(question[1]));
  const step = w / wide, tall = Math.round(high * .8);
  const room = Math.round(Math.max(3 * sharp, step * .25)), letter = Math.floor(step - room), bar = Math.max(1.9 * sharp ** .7, letter * .19);
  const made = shapes(letter, tall, bar, LEAN, room), lit = new Path2D();
  const down = top ? 0 : Math.round((h - lines.length * high + high - tall) / 2);
  lines.forEach((line, row) => line.forEach((bars, place) => {
    const from = centre ? (wide - line.length) / 2 : 0;
    const move = new DOMMatrix([1, 0, 0, 1, Math.round((from + place) * step), down + Math.round(row * high)]);
    for (const name of bars) lit.addPath(made[name], move);
  }));
  light(ink, lit, colours, Math.max(5, bar * 2.2));
}

/** In ordinary letters that glow, for what the bars can't write. */
function plainly(ink, text, w, h, most, least, { lit, glow }, atTop) {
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
    const shown = lines.slice(0, room), top = atTop ? 0 : (h - shown.length * down) / 2;
    shown.forEach((line, n) => ink.fillText(line, 0, top + (n + .5) * down, w));
    return;
  }
}

/** The time, in digits of seven bars, as big as goes in the canvas. */
export function clock(canvas, time, centre) {
  const { ink, w, h: room } = clean(canvas), digits = [...time.replace(/\D/g, '')];
  if (w < 1 || room < 1) return;
  // As parts of the height. A 1 is narrow, as only its right side is lit; at the front it has no room beside it at all, so that the time begins where the words do.
  const BAR = .115, GAP = .115, COLON = .16, wide = digits.map((c, n) => (c !== '1' ? .5 : n ? .24 : BAR));
  const all = wide.reduce((sum, one) => sum + one, 0) + GAP * (digits.length - 1) + COLON + LEAN;
  const h = Math.floor(Math.min(room, w / all)), letter = Math.round(h * .5), gap = Math.round(h * GAP), bar = Math.max(2, h * BAR);
  const made = shapes(letter, h, bar, LEAN, gap), lit = new Path2D(), y = Math.round((room - h) / 2);
  let x = centre ? Math.round((w - h * all) / 2) : 0;
  digits.forEach((c, n) => {
    if (n === digits.length - 2) {
      const r = bar * .56;
      for (const at of [h * .3, h * .72]) { const cx = x + (h - at) * LEAN + r * .4; lit.moveTo(cx + r, y + at); lit.arc(cx, y + at, r, 0, 7); }
      x += Math.round(h * COLON);
    }
    const place = Math.round(h * wide[n]), move = new DOMMatrix([1, 0, 0, 1, x + place - letter, y]);
    for (const name of words(c)[0][0]) if (DIGIT.includes(name)) lit.addPath(made[name], move);
    x += place + gap;
  });
  light(ink, lit, paints(canvas), bar * 1.8);
}
