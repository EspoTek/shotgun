// The boxes things are said in, and the keys to press. js/palette.js has their colours; the knob "box" picks how they are made.

/** A filled rectangle with its corners off, by as many pixels in each row as `cut` says. */
const slab = (p, x, y, w, h, ink, cut = [2, 1]) => {
  for (let j = 0; j < h; j++) {
    const off = cut[Math.min(j, h - 1 - j)] || 0;
    for (let i = off; i < w - off; i++) p.dot(x + i, y + j, ink);
  }
};

const BOXES = {
  classic(p, x, y, w, h) {
    slab(p, x, y, w, h, '#', [3, 2, 1]);
    slab(p, x + 1, y + 1, w - 2, h - 2, 'J', [3, 1, 1]);
    slab(p, x + 3, y + 3, w - 6, h - 6, '#', [1]);
    slab(p, x + 4, y + 4, w - 8, h - 8, 'E', [1]);
  },
  scroll(p, x, y, w, h) {
    slab(p, x + 2, y + 2, w - 4, h - 4, '#', []);
    slab(p, x + 3, y + 3, w - 6, h - 6, 'E', []);
    for (let j = 9; j < h - 9; j += 7) { p.dot(x + 3, y + j, '#'); p.dot(x + 3, y + j + 1, '#'); p.dot(x + w - 4, y + j + 3, '#'); }
    for (const at of [y, y + h - 5]) {
      slab(p, x, at, w, 5, '#', [1]);
      p.rect(x + 1, at + 1, w - 2, 1, 'J'); p.rect(x + 1, at + 2, w - 2, 2, 'L');
      for (const end of [x + 2, x + w - 5]) p.rect(end, at + 1, 3, 3, '#');
    }
  },
  wood(p, x, y, w, h) {
    slab(p, x, y, w, h, '#', [1]);
    slab(p, x + 1, y + 1, w - 2, h - 2, 'L', []);
    p.rect(x + 1, y + 1, w - 2, 1, 'J'); p.rect(x + 1, y + 1, 1, h - 2, 'J'); p.rect(x + 1, y + h - 3, w - 2, 2, 'H');
    slab(p, x + 4, y + 4, w - 8, h - 8, '#', []);
    slab(p, x + 5, y + 5, w - 10, h - 10, 'E', []);
    for (const [a, b] of [[x + 2, y + 2], [x + w - 3, y + 2], [x + 2, y + h - 4], [x + w - 3, y + h - 4]]) { p.dot(a, b, '#'); }
    for (let i = 16; i < w - 20; i += 27) { p.rect(x + i, y + 2, 11, 1, 'H'); }
  },
  stone(p, x, y, w, h) {
    slab(p, x, y, w, h, '#', [2, 1]);
    slab(p, x + 1, y + 1, w - 2, h - 2, 'E', [2, 1]);
    p.rect(x + 3, y + 1, w - 6, 2, 'J'); p.rect(x + 1, y + 3, 2, h - 6, 'J');
    p.rect(x + 3, y + h - 4, w - 6, 3, 'H'); p.rect(x + w - 4, y + 3, 3, h - 6, 'L');
    for (const [a, b, long] of [[w * 0.2, 1, 5], [w * 0.7, 1, 3], [w * 0.45, h - 7, 4]]) for (let i = 0; i < long; i++) p.dot(x + Math.round(a) + (i >> 1), y + b + i, '#');
  },
};

/** A board of three planks, with their seams at the ends, where there are no words, for where to go. Its posts are the landscape's: see js/scenes.js. */
const board = (p, x, y, w, h) => {
  slab(p, x, y, w, h, '#', [2, 1]);
  slab(p, x + 1, y + 1, w - 2, h - 2, '<', [2, 1]);
  p.rect(x + 3, y + 1, w - 6, 1, '>'); p.rect(x + 1, y + 3, 1, h - 6, '>'); p.rect(x + 3, y + h - 3, w - 6, 2, '|');
  for (const at of [1, 2]) {
    const seam = y + Math.round(h * at / 3);
    p.rect(x + 1, seam, w - 2, 1, ';');
    for (const [a, long] of [[x + 1, 7], [x + w - 8 - at * 3, 7 + at * 3 - 1]]) { p.rect(a, seam, long, 1, '|'); p.rect(a, seam + 1, long, 1, '>'); }
  }
  for (const a of [x + 4, x + w - 6]) for (const at of [0.16, 0.5, 0.84]) { p.rect(a, y + Math.round(h * at), 2, 2, '#'); p.dot(a, y + Math.round(h * at), '>'); }
};
/** A small board on two chains, from what is over it. */
const hung = (p, x, y, w, h) => {
  for (const a of [x + 8, x + w - 10]) for (let j = -2; j < 4; j++) p.rect(a, y + j, 2, 1, j & 1 ? '#' : '>');
  slab(p, x, y + 3, w, h - 3, '#', [2, 1]);
  slab(p, x + 1, y + 4, w - 2, h - 5, '<', [2, 1]);
  p.rect(x + 3, y + 4, w - 6, 1, '>'); p.rect(x + 1, y + 6, 1, h - 9, '>'); p.rect(x + 3, y + h - 3, w - 6, 2, '|');
  for (const [a, b, long] of [[3, .36, 5], [w - 9, .5, 6], [3, .78, 7], [w - 8, .82, 4]]) p.rect(x + a, y + Math.round(h * b), long, 1, ';');
  for (const a of [x + 8, x + w - 10]) { p.rect(a, y + 6, 2, 2, '#'); p.dot(a, y + 6, '>'); }
};
/** The same warning tape as on any road. */
const tape = (p, x, y, w, h) => {
  slab(p, x, y, w, h, '#', [1]);
  for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) if (Math.min(i, j, w - 1 - i, h - 1 - j) < 4) p.dot(x + i, y + j, (i + j) % 12 < 6 ? '{' : '#');
  slab(p, x + 4, y + 4, w - 8, h - 8, '#', []); slab(p, x + 5, y + 5, w - 10, h - 10, 'E', []);
};

const KEYS = { plain: ['F', 'H', 'J'], main: ['$', '!', '&'], yes: ['(', ')', '&'], no: ['[', ']', '&'], stop: ['{', '}', 'w'] };
const key = (p, x, y, w, h, kind, pressed) => {
  const [face, shade, shine] = KEYS[kind];
  slab(p, x, y, w, h, '#', [2, 1]);
  slab(p, x + 1, y + 1, w - 2, h - 2, shade, [1]);
  const down = pressed ? 2 : 0;
  slab(p, x + 1, y + 1 + down, w - 2, h - 5, face, [1]);
  p.rect(x + 3, y + 2 + down, w - 6, 1, shine); p.dot(x + 2, y + 3 + down, shine); p.dot(x + 2, y + 4 + down, shine);
};

/**
 * The tail of what somebody says: a point in the edge of a box, down to the head of who stands under it, or up to the feet of who
 * stands on it. `clear` is how far along the edge something else is in the way.
 */
const tail = (p, { x, y, w, h }, [to, head, feet], face, edge, clear) => {
  const under = head > y + h, deep = Math.min(15, Math.round(under ? head - y - h : y - feet) + 4);
  if ((!under && feet > y) || clear + 12 > x + w - 14) return; // They are behind it, or there is no room on the edge.
  const at = Math.max(x + 14, clear + 12, Math.min(x + w - 14, Math.round(to)));
  for (let j = 0; j <= deep; j++) {
    const half = Math.round((1 - j / deep) * 8), row = under ? y + h - 4 + j : y + 3 - j;
    for (let i = -half; i <= half; i++) p.dot(at + i, row, half < 2 || Math.abs(i) === half ? '#' : Math.abs(i) === half - 1 ? edge : face);
  }
};

/** Any of them. `kind` is box, name, hole, board, hung, tape, plain, main, yes, no or stop; `style` is for boxes; `mouth` is who a tail goes to. */
export const frame = (p, { x, y, w, h }, kind, style, { pressed = false, mouth = null, clear = 0 } = {}) => {
  if (kind === 'box') { BOXES[style](p, x, y, w, h); if (mouth) tail(p, { x, y, w, h }, mouth, 'E', 'J', clear); }
  else if (kind === 'name') { slab(p, x, y, w, h, '#', [2, 1]); slab(p, x + 1, y + 1, w - 2, h - 2, '$', [2, 1]); p.rect(x + 2, y + h - 2, w - 4, 1, '!'); }
  else if (kind === 'board') board(p, x, y, w, h);
  else if (kind === 'hung') hung(p, x, y, w, h);
  else if (kind === 'tape') tape(p, x, y, w, h);
  else if (kind === 'hole') { slab(p, x, y, w, h, '#', [1]); p.rect(x + 1, y + 1, w - 2, h - 2, 'L'); }
  else { key(p, x, y, w, h, kind, pressed); if (mouth) tail(p, { x, y, w, h }, mouth, KEYS[kind][0], KEYS[kind][0], clear); }
};
