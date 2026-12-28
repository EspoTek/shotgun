// The boxes things are said in, and the keys to press. js/palette.js has their colours, and the knob "box" picks among those.

/** A filled rectangle with its corners off, by as many pixels in each row as `cut` says. */
const slab = (p, x, y, w, h, ink, cut = [2, 1]) => {
  for (let j = 0; j < h; j++) {
    const off = cut[Math.min(j, h - 1 - j)] || 0;
    for (let i = off; i < w - off; i++) p.dot(x + i, y + j, ink);
  }
};

const KEYS = { plain: ['F', 'H'], main: ['$', '!'], yes: ['(', ')'], no: ['[', ']'], stop: ['{', '}'] };
const key = (p, x, y, w, h, [face, shade], pressed) => {
  slab(p, x, y, w, h, '#');
  slab(p, x + 1, y + 1, w - 2, h - 2, shade, [1]);
  slab(p, x + 1, y + 1 + (pressed ? 2 : 0), w - 2, h - 5, face, [1]);
};

/**
 * The tail of what somebody says: a point in the edge of a box, towards their mouth at `to`, which is left of it or over it. `clear` is how
 * far along the top something else is in the way, and `thick` how wide the edge is.
 */
const tail = (p, { x, y, w, h }, to, face, edge, thick, clear) => {
  const beside = to[0] < x, deep = 10, half = 7, least = beside ? y + 12 : Math.max(x + 12, clear + 10), most = beside ? y + h - 15 : x + w - 12;
  if (least > most) return;
  const at = Math.max(least, Math.min(most, Math.round(beside ? to[1] : to[0])));
  for (let j = 1 - thick; j <= deep; j++) {
    const wide = Math.round((1 - j / deep) * half);
    for (let i = -wide; i <= wide; i++) { const ink = wide - Math.abs(i) < thick ? edge : face; if (beside) p.dot(x - j, at + i, ink); else p.dot(at + i, y - j, ink); }
  }
};

/** Any of them. `kind` is box, name, plain, main, yes, no or stop. `mouth` is who says what is in it, if anybody does. */
export const frame = (p, { x, y, w, h }, kind, { pressed = false, mouth = null, clear = 0 } = {}) => {
  if (kind === 'name') { slab(p, x, y, w, h, '#'); slab(p, x + 1, y + 1, w - 2, h - 2, '$'); return; }
  const isBox = kind === 'box', [face, shade] = isBox ? ['E'] : KEYS[kind];
  if (isBox) { slab(p, x, y, w, h, 'J', [3, 1, 1]); slab(p, x + 2, y + 2, w - 4, h - 4, face, [1]); } else key(p, x, y, w, h, [face, shade], pressed);
  if (mouth) tail(p, { x, y, w, h }, mouth, face, isBox ? 'J' : '#', isBox ? 2 : 1, clear);
};
