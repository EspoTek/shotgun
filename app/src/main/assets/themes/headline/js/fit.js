// Sets words so that they fill a space exactly, as on a poster: from edge to edge, and from top to bottom.
//
// The letters are a variable font, so each can be made narrower or wider without being stretched out of shape. A canvas
// says how wide a line comes out at a few widths; the width that makes it exactly as long as the space lies between two of them.
// How many lines, and where they break, is tried in every way that makes sense, and the best looking one wins.

import { words as wordsOf, SOFT, HANGERS } from './words.js';

/** The widths a canvas can ask a font for by name. */
const STOPS = [
  [50, 'ultra-condensed'], [62.5, 'extra-condensed'], [75, 'condensed'], [87.5, 'semi-condensed'], [100, 'normal'],
  [112.5, 'semi-expanded'], [125, 'expanded'], [150, 'extra-expanded'], [200, 'ultra-expanded'],
];
const EM = 200;      // the size at which everything is measured

/** The colon in a time of day, which gets a little air on both sides, or it would run into a 1. */
export const TIME = /(?<=\d)(:)(?=\d\d)/;
export const AIR = .035;     // in ems
const pen = document.createElement('canvas').getContext('2d');
let known = new Map();

/** Goes up when the letters have come in: what was measured and printed before then is worth nothing. */
export let edition = 0;
export const forget = () => { known = new Map(); edition++; };

/** How heavy letters of this width are. The narrow ones are a little lighter, or they would close up into one dark bar. */
const weightOf = ({ weight, lightest }, width) => Math.round(Math.max(Math.min(weight, lightest), weight * Math.min(1, 1 - (87.5 - width) * .008)));

/**
 * How big a line comes out, in ems: at each width of the letters where its ink begins and ends, and how far it reaches up and down.
 * face: { family, narrow, wide, weight, lightest }
 */
function measure(text, face) {
  const key = [text, face.family, face.weight, face.lightest].join('|');
  if (known.has(key)) return known.get(key);
  const pieces = text.split(TIME);
  const at = STOPS.filter(([width]) => width >= face.narrow && width <= face.wide).map(([width, name]) => {
    pen.font = `${weightOf(face, width)} ${name} ${EM}px "${face.family}"`;
    pen.textRendering = 'geometricPrecision';
    const inks = pieces.map(piece => pen.measureText(piece));
    const before = inks.slice(0, -1).reduce((sum, ink) => sum + ink.width / EM, 0) + (pieces.length - 1) * AIR;
    return {
      width, left: -inks[0].actualBoundingBoxLeft / EM, right: before + inks.at(-1).actualBoundingBoxRight / EM,
      up: Math.max(...inks.map(ink => ink.actualBoundingBoxAscent)) / EM, down: Math.max(0, ...inks.map(ink => ink.actualBoundingBoxDescent)) / EM,
    };
  });
  const found = { at, up: Math.max(...at.map(a => a.up)), down: Math.max(...at.map(a => a.down)) };
  known.set(key, found);
  return found;
}

/** How long the text is with letters of this width, in ems. */
export const long = (text, face, width) => set(measure(text, face), width).long;

const between = (a, b, t) => a + (b - a) * t;

/** The line with letters of this width: where its ink begins, and how long it is, in ems. */
function set(line, width) {
  const { at } = line;
  let i = at.findIndex(a => a.width >= width);
  if (i < 0) i = at.length - 1;
  const b = at[i], a = at[Math.max(0, i - 1)];
  const t = a === b ? 0 : (width - a.width) / (b.width - a.width);
  const left = between(a.left, b.left, t);
  return { left, long: between(a.right, b.right, t) - left };
}

/** How wide the letters have to be for the line to be this long, in ems. */
function widthFor(line, long) {
  const { at } = line;
  const size = a => a.right - a.left;
  if (long <= size(at[0])) return at[0].width;
  for (let i = 1; i < at.length; i++) {
    if (long <= size(at[i])) return between(at[i - 1].width, at[i].width, (long - size(at[i - 1])) / (size(at[i]) - size(at[i - 1])));
  }
  return at.at(-1).width;
}

const SENSE = /[.:;,!?…–]$/;

/** The words in this many lines, as even as they can be, with the breaks where a reader would pause. */
function split(words, longs, space, count, rooms) {
  const n = words.length;
  const all = longs.reduce((a, b) => a + b, 0) + space * (n - 1);
  const aim = all / rooms.reduce((a, b) => a + b, 0);
  const best = Array.from({ length: count + 1 }, () => Array(n + 1).fill(null));
  best[0][0] = { cost: 0 };
  for (let line = 1; line <= count; line++) {
    for (let to = line; to <= n - (count - line); to++) {
      let long = -space;
      for (let from = to; from-- > line - 1;) {
        long += longs[from] + space;
        const before = best[line - 1][from];
        if (!before) continue;
        const uneven = Math.log(long / (rooms[line - 1] * aim));
        const end = to === n ? 0 : words[to - 1].endsWith(SOFT) ? .05 : HANGERS.test(words[to - 1]) ? .12 : SENSE.test(words[to - 1]) ? -.06 : 0;
        // The parts of a broken word stand on their own: "Sul / tans / of" is easier to put together than "Sul / tans of".
        const parts = (from > 0 && words[from - 1].endsWith(SOFT)) || (to < n && words[to - 1].endsWith(SOFT));
        const mixed = parts && words.slice(from, to - 1).some(w => !w.endsWith(SOFT)) ? 1.5 : 0;
        const cost = before.cost + uneven * uneven + end + mixed;
        if (!best[line][to] || cost < best[line][to].cost) best[line][to] = { cost, from };
      }
    }
  }
  const lines = [];
  for (let line = count, to = n; line > 0; line--) {
    const { from } = best[line][to];
    lines.unshift(words.slice(from, to).join(' ').replaceAll(`${SOFT} `, '').replace(SOFT, ''));
    to = from;
  }
  return { lines, cost: best[count][n].cost };
}

/**
 * Lines that all run from edge to edge, at one size if they can. A line that is too long for it, or a little too short, gets a size
 * of its own, and the others share what is left of the height. One that is far too short ("of") stays as it is: loose.
 * With `all` none is.
 */
function edges(lines, rooms, height, face, all) {
  const own = lines.map(() => null), loose = lines.map(() => false);
  const reach = lines.map(l => l.up + l.down);
  const gaps = face.gap * (lines.length - 1);
  let size = 0;
  for (let turn = 0; turn <= lines.length; turn++) {
    const free = reach.reduce((sum, r, i) => sum + (own[i] ? 0 : r), 0);
    const taken = reach.reduce((sum, r, i) => sum + (own[i] ? own[i] * r : 0), 0);
    if (!free) break;
    size = Math.max(1, (height - taken) / (free + gaps));
    let changed = false;
    lines.forEach((line, i) => {
      if (own[i] || loose[i]) return;
      const thin = set(line, face.narrow).long, fat = set(line, face.wide).long;
      if (thin * size > rooms[i] + .01) own[i] = rooms[i] / thin;
      else if (fat * size < rooms[i] * .65 && lines.length > 1 && !all) loose[i] = true;
      else if (fat * size < rooms[i] * .88) own[i] = rooms[i] / fat;     // what is missing less than that is made up between the letters
      else return;
      changed = true;
    });
    if (!changed) break;
  }
  return lines.map((line, i) => {
    const s = own[i] || size;
    return { size: s, width: loose[i] ? face.ideal : widthFor(line, rooms[i] / s) };
  });
}

/** Lines of one size and one width of letter, the longest of which fills the space. */
function even(lines, rooms, height, face) {
  const reach = lines.reduce((sum, l) => sum + l.up + l.down, 0) + face.gap * (lines.length - 1);
  let size = height / reach;
  const width = Math.min(...lines.map((line, i) => widthFor(line, rooms[i] / size)));
  size = Math.min(size, ...lines.map((line, i) => rooms[i] / set(line, width).long));
  return lines.map(() => ({ size, width }));
}

/**
 * The best way to fill the space with the text.
 *   text   the words, or a list of lines if they are to break just there
 *   box    { width, height, corner }: `corner` is { width, height } of what stands in the lower right corner and is to be kept clear of
 *   face   the letters: see js/faces.js
 *   how    { align: 'edge' | 'left' | 'centre', most: lines at most, least: the smallest size it may come down to,
 *            foot: whether it stands on the bottom of the space, flat: whether to leave out of account what hangs below the line }
 * Gives { lines: [{ text, size, width, weight, space, long, ink, x, y }], height }, in px from the corner of the box: y is the baseline,
 * x where the first letter is put, ink where its ink begins, and space what to put between the letters.
 */
export function compose(text, box, face, how = {}) {
  let best = null;
  // Thin letters are for reading large. Small ones are never thinner than this.
  const read = found => (Math.min(...found.lines.map(l => l.size)) < 100 && face.weight < FIRM ? compose(text, box, { ...face, weight: FIRM, lightest: FIRM }, how) : found);
  // Bold is good, but big is better: letters that are too fat to fill a tall space get a little lighter, and so narrower.
  // A text of many words fills it anyway.
  const lightest = !Array.isArray(text) && text.length > 60 ? .99 : .5;
  for (let part = 1; part > lightest; part -= .08) {
    const weight = Math.round(face.weight * part);
    if (part < 1 && weight < face.lightest) break;
    const found = arrange(text, box, { ...face, weight }, how);
    found.bad += (1 - part) * .5;
    if (!best || found.bad < best.bad) best = found;
  }
  return read(best);
}
const FIRM = 460;

function arrange(text, box, face, { align = 'edge', most = 14, least = 0, foot = false, flat = false }) {
  const given = Array.isArray(text);
  const words = given ? text : wordsOf(text);
  const longs = words.map(w => long(w.replace(SOFT, ''), face, 100));
  const corner = box.corner || { width: 0, height: 0 };
  // As many lines as would fill the space with letters as wide as they look best, and some more and fewer: no use in trying the rest.
  const ideal = Math.sqrt(longs.reduce((a, b) => a + b + .22, 0) * (face.ideal / 100) * box.height / (box.width * (face.cap + face.gap)));
  const [fewest, highest] = given ? [words.length, words.length] : [Math.max(1, Math.floor(ideal * .5)), Math.max(1, Math.ceil(ideal * 1.6))];
  let best = null;
  for (let count = Math.min(fewest, words.length, most); count <= Math.min(words.length, most, highest); count++) {
    // The lines from this one on stop short of the corner. If it turns out that the one before them runs into it, that one does too.
    let short = corner.height ? Math.max(0, Math.ceil(count * (1 - corner.height / box.height) - .01)) : count;
    let found = attempt(short);
    while (corner.height && short > 0 && found.ends[short - 1] > box.height - corner.height) found = attempt(--short);
    if (!best || found.bad < best.bad) best = found;

    function attempt(from) {
      const rooms = Array.from({ length: count }, (_, i) => box.width - (i >= from ? corner.width : 0));
      const cut = given ? { lines: words, cost: 0 } : split(words, longs, .22, count, rooms);
      const lines = level(cut.lines.map(line => ({ ...measure(line, face), text: line })), face, flat);
      const sizes = (align === 'edge' ? edges : even)(lines, rooms, box.height, face, given);
      const mean = Math.exp(sizes.reduce((sum, s) => sum + Math.log(s.size), 0) / count);
      const height = sizes.reduce((sum, s, i) => sum + s.size * (lines[i].up + lines[i].down), 0) + face.gap * mean * (count - 1);
      // Too tall altogether: smaller, and then it no longer reaches the edges.
      const shrink = Math.min(1, box.height / height);
      let bad = cut.cost * .8 + Math.max(0, 1 - height / box.height) * 1.6;
      let end = foot ? Math.max(0, box.height - height) : 0;
      const ends = sizes.map((s, i) => {
        s.size *= shrink;
        const left = 1 - set(lines[i], s.width).long * s.size / rooms[i];
        bad += (Math.log(s.width / face.ideal) ** 2 * 1.1 + Math.log(s.size / (mean * shrink)) ** 2 * .9 + left ** 2 * (align === 'edge' ? 3 : .5)) / count;
        if (s.size < least) bad += 50;
        end += (i ? face.gap * mean * shrink : 0) + s.size * (lines[i].up + lines[i].down);
        return end;
      });
      return { bad, lines, sizes, rooms, ends, gap: face.gap * mean * shrink, height: Math.min(height, box.height) };
    }
  }
  let y = 0;
  const lines = best.lines.map((line, i) => {
    const { size, width } = best.sizes[i];
    const { left, long } = set(line, width);
    const over = best.rooms[i] - long * size;
    // The widest letters can still be a little too narrow. Then it is the space between them that gives.
    const space = align === 'edge' && over > .5 && over < best.rooms[i] * .2 && line.text.length > 1 ? over / (line.text.length - 1) : 0;
    const ink = align === 'centre' ? over / 2 : 0;
    y += line.up * size;
    const placed = { text: line.text, size, width, weight: weightOf(face, width), space, long: space ? best.rooms[i] : long * size, ink, x: ink - left * size, y };
    y += line.down * size + best.gap;
    return placed;
  });
  return { lines, height: best.height, bad: best.bad };
}

/**
 * How far each line reaches up from where it stands, and down. Capitals all reach as high, but for an accent, and what hangs a
 * little below them may hang in the gap. More than three lines of small letters are read as a text, so they stand equally far apart.
 */
function level(lines, face, flat) {
  const ups = lines.map(l => (l.up > face.cap * 1.08 || l.up < face.cap * .9 ? l.up : face.cap));
  const downs = lines.map(l => (flat || l.down < face.gap * .9 ? 0 : l.down));
  if (lines.length < 4 || !downs.some(d => d > .15)) return lines.map((l, i) => ({ ...l, up: ups[i], down: downs[i] }));
  const down = Math.max(...downs);
  return lines.map((l, i) => ({ ...l, up: Math.max(...ups), down: i < lines.length - 1 ? down : downs[i] }));
}

/**
 * Words that are still coming. What stands there already stays where it is for as long as it can: the lines are filled one by
 * one, and a full one is drawn out to the edge. When there is no room for another line, all of it gets smaller, once.
 * Gives the same as compose().
 */
export function stream(text, box, face, small) {
  const up = small ? face.cap * 1.08 : face.cap, pitch = up + (small ? .2 : 0) + face.gap;
  let words = wordsOf(text);
  for (;;) {
    for (const count of [2, 3, 4, 5, 7, 9]) {
      for (const part of [1, .85, .7]) {
        const weight = Math.max(count > 2 ? FIRM - 40 : 0, face.lightest, Math.round(face.weight * part));
        const found = fill(words, count, box, { ...face, weight }, up, pitch);
        if (found) return found;
      }
    }
    if (words.length < 3) return { lines: [], height: 0 };
    words = ['…', ...words.slice(words[0] === '…' ? 3 : 2)];     // even the smallest is too big: the last words are the ones that count
  }
}

/** The words in at most this many lines of one size, or null if they don't go in. */
function fill(words, count, box, face, up, pitch) {
  const size = box.height / (count * pitch - face.gap);
  const reach = (line, width) => long(line, face, width) * size;
  const lines = [];
  for (const word of words) {
    const longer = lines.length ? `${lines.at(-1)} ${word}` : word;
    if (reach(longer, face.narrow) <= box.width) lines[Math.max(0, lines.length - 1)] = longer;
    else if (reach(word, face.narrow) <= box.width && lines.length < count) lines.push(word);
    else return null;
  }
  return {
    height: box.height,
    lines: lines.map((line, i) => {
      const m = measure(line, face);
      // The last line is as wide as looks best, and a line too short to reach the edge is too.
      const reaches = widthFor(m, box.width / size);
      const width = i < lines.length - 1 && reach(line, face.wide) >= box.width ? reaches : Math.min(face.ideal, reaches);
      const ink = set(m, width);
      return { text: line, size, width, weight: weightOf(face, width), ink: 0, long: ink.long * size, x: -ink.left * size, y: size * (i * pitch + up) };
    }),
  };
}
