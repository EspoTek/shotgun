// The letters of the display. Each place on the glass has fourteen bars, and in the gap after it two dots, a tail and
// a tick, for full stops, colons, commas and apostrophes. A letter is the bars that are lit:
//
//    ─a─       a b c d e f   the outside, clockwise from the top
//   │╲│╱│      g h           the middle bar, left and right
//   f i j k b  i j k         above it: slanting, upright, slanting
//    ─g─h─     l m n         below it: the same
//   e l m n c  . : , '       in the gap
//   │╱│╲│
//    ─d─  .

const LETTERS = {
  A: 'abcefgh', B: 'abcdhjm', C: 'adef', D: 'abcdjm', E: 'adefgh', F: 'aefgh', G: 'acdefh', H: 'bcefgh', I: 'adjm', J: 'bcde',
  K: 'efgkn', L: 'def', M: 'bcefik', N: 'bcefin', O: 'abcdef', P: 'abefgh', Q: 'abcdefn', R: 'abefghn', S: 'acdfgh', T: 'ajm',
  U: 'bcdef', V: 'efkl', W: 'bcefln', X: 'ikln', Y: 'bfghm', Z: 'adkl',
  0: 'abcdef', 1: 'bck', 2: 'abdegh', 3: 'abcdh', 4: 'bcfgh', 5: 'acdfgh', 6: 'acdefgh', 7: 'abc', 8: 'abcdefgh', 9: 'abcdfgh',
  '-': 'gh', '+': 'ghjm', '=': 'dgh', '/': 'kl', '\\': 'in', '(': 'kn', ')': 'il', '[': 'adef', ']': 'abcd', '<': 'kn', '>': 'il',
  '*': 'ghikln', _: 'd', '&': 'acdegijn', '?': 'abhm', '!': 'j.', $: 'acdfghjm', '%': '%', '#': 'bcdghjm', '@': 'abcdehj', ' ': '',
};
/** What goes in the gap after a letter, so that it takes no place of its own. */
const MARKS = { '.': '.', ':': '.:', ',': '.,', ';': '.:,', "'": "'" };

/** The bars of the clock's digits, which have only the seven that go round and across. */
export const DIGIT = 'abcdefgh';

const SAME = { ß: 'SS', ẞ: 'SS', Æ: 'AE', Œ: 'OE', Ø: 'O', Ł: 'L', Đ: 'D', Ð: 'D', Þ: 'TH', '‘': "'", '’': "'", '′': "'", '"': "'", '“': "'", '”': "'", '„': "'", '″': "'", '–': '-', '—': '-', '−': '-', '•': '-', '·': '-', '×': 'X', '…': '...', '{': '(', '}': ')' };

/** The words of a text, each a list of places, each place the bars to light. `null` when it has letters these bars can't make, as Japanese has. */
export function words(text) {
  const plain = [...text.toUpperCase().normalize('NFD').replace(/\p{M}/gu, '')].map(c => SAME[c] ?? c).join('');
  const known = c => c in LETTERS || c in MARKS;
  if ([...plain].some(c => /[\p{L}\p{N}]/u.test(c) && !known(c))) return null;
  return plain.split(/\s+/).map(word => {
    const places = [];
    for (const c of word) {
      if (!known(c)) continue;     // an emoji
      const mark = MARKS[c];
      if (mark === undefined) places.push(LETTERS[c]);
      else if (places.length && !(mark === "'" ? /'/ : /[.:,]/).test(places.at(-1))) places[places.length - 1] += mark;
      else places.push(mark);
    }
    return places;
  }).filter(word => word.length);
}

/** Where the bars are, for a letter `w` wide and `h` high with bars `t` thick: a list of corners for each. */
function corners(w, h, t) {
  const gap = Math.max(.5, t * .13), half = t / 2, mid = h / 2, x = w / 2;
  const across = y => [[half + gap, y], [t + gap * .6, y - half], [x - gap * .6, y - half], [x - gap * .6, y + half], [t + gap * .6, y + half]];
  const flip = points => points.map(([px, py]) => [w - px, py]);
  const drop = points => points.map(([px, py]) => [px, h - py]);
  const f = [[0, gap], [t, t + gap], [t, mid - half - gap * .4], [half, mid - gap * .8], [0, mid - half - gap * .4]];
  const j = [[x - half, t + gap], [x + half, t + gap], [x + half, mid - half - gap], [x - half, mid - half - gap]];
  // A slanting bar goes from the corner of its window all the way to the middle, so that an X or an N is one stroke.
  const left = t + gap * .6, top = left, right = x - gap * .6, foot = mid - gap * .6, wide = t * .55, tall = t * 1.2;
  const i = [[left, top], [left + wide, top], [right, foot - tall], [right, foot], [right - wide, foot], [left, top + tall]];
  const a = [[gap, 0], [w - gap, 0], [w - t - gap, t], [t + gap, t]];
  return {
    a, d: drop(a), f, e: drop(f), b: flip(f), c: flip(drop(f)),
    g: across(mid), h: flip(across(mid)),
    i, k: flip(i), l: drop(i), n: flip(drop(i)), j, m: drop(j),
  };
}

/** The bars and marks for one size of letter, each a path from the top left of its place. */
export function shapes(w, h, t, lean, room) {
  const at = ([x, y]) => [x + (h - y) * lean, y];
  // All of them go round the same way: where two lie over each other they are one.
  const round = points => (points.reduce((sum, [x, y], n) => { const [u, v] = points[(n + 1) % points.length]; return sum + x * v - u * y; }, 0) < 0 ? points.toReversed() : points);
  const path = points => {
    const p = new Path2D();
    round(points).map(at).forEach(([x, y], n) => (n ? p.lineTo(x, y) : p.moveTo(x, y)));
    p.closePath();
    return p;
  };
  const made = Object.fromEntries(Object.entries(corners(w, h, t)).map(([name, points]) => [name, path(points)]));
  // Dots stand nearer to the next place, which is mostly dark after one, so that they don't run into their own letter.
  const x = w + room * .58, r = Math.min(t * .62, room * .34), high = w + room * .46;
  const dot = y => { const p = new Path2D(), [cx, cy] = at([x, y]); p.arc(cx, cy, r, 0, 7); return p; };
  made['.'] = dot(h - r);
  made[':'] = dot(h * .42);
  made[','] = path([[x + r * .2, h + r * .3], [x + r, h + r * .3], [x - r * .1, h + r * 2.6], [x - r, h + r * 2.6]]);
  made["'"] = path([[high - r * .7, 0], [high + r * .9, 0], [high + r * .3, h * .26], [high - r * .8, h * .26]]);
  // Bars would make it look like ½, so it has a shape of its own: a stroke and two dots.
  made['%'] = path([[w - t, 0], [w, 0], [t, h], [0, h]]);
  for (const [px, py] of [[w * .2, h * .2], [w * .8, h * .8]]) { const [cx, cy] = at([px, py]), p = new Path2D(); p.arc(cx, cy, w * .2, 0, 7); made['%'].addPath(p); }
  return made;
}
