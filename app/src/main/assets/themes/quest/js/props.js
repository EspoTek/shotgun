// Things: the party's wagon, its camp fire, the troll's toll gate, the alarm, an ear trumpet, a lute, and what stands about in the landscape.
// Like the cast (js/cast.js) they stand on 0,0, and up is minus.
import { Pen } from './paint.js';
import { head } from './cast.js';

/** An item on a plaque with a gold edge, 30 x 28 pixels at any size: what this is all about. `x` is its middle and `y` its bottom. */
export const plaque = (paper, item, x, y) => {
  const left = Math.round(x) - 15, top = Math.round(y) - 28;
  paper.light(() => {
    paper.part(() => paper.rect(left, top, 30, 28, 'yyY'));
    paper.rect(left + 2, top + 2, 26, 24, 'N');
    paper.rows(item, left + 3, top + 2);
  });
};

/** The station wagon, about 124 long, going to the right. `party` sits in it, the driver first, with headphones on if there are `phones`. On its roof is a chest, or a plaque with an `item`. */
export const wagon = (paper, x, y, { size = 1, party = [], eyes = 'open', mouth = 'smile', flat = false, hood = false, night = false, item = null, phones = false } = {}) => {
  const p = new Pen(paper, x, y, size);
  // What is on the roof: a tent, a chest and a map.
  p.part(() => p.limb(-44, -58, -16, -58, 9, 9, 'lgG'));
  p.rect(-39, -63, 2, 10, 'N'); p.rect(-23, -63, 2, 10, 'N');
  if (item) plaque(paper, item, p.X(4), p.Y(-54));
  else { p.part(() => p.rect(-8, -65, 22, 12, 'mnN')); p.rect(-8, -61, 22, 1, 'N'); p.part(() => p.rect(1, -62, 4, 5, 'yY')); }
  p.part(() => p.limb(18, -55, 30, -57, 5, 5, 'wwc')); p.oval(30, -57, 1.4, 1.6, 'S');
  // The cabin, its windows, and who looks out of them.
  p.part(() => p.shape([-60, -26, -55, -50, 24, -50, 40, -27], 'utT'));
  p.part(() => p.rect(-54, -54, 80, 3, 'wad'));
  // At night there is a lamp on inside.
  const inside = night ? draw => paper.light(draw) : draw => draw();
  const window = shape => inside(() => p.part(() => p.shape(shape, night ? 'yyoO' : 'wuub')));
  window([-55, -29, -51.5, -47, -34, -47, -34, -29]);
  window([-30, -29, -30, -47, -8, -47, -8, -29]);
  window([-4, -29, -4, -47, 22, -47, 34, -29]);
  const seats = [[13, 0.62], [-1, 0.52], [-19, 0.62], [-43, 0.6]];
  party.forEach((who, i) => {
    const [at, s] = seats[i];
    if (i === 1) return;
    // Heads come up over the roof when they have a tall hat: that is how it goes with wizards.
    paper.within(p.X(at - 16), p.Y(-90), 32 * size, (90 - 28.5) * size);
    inside(() => head(paper, who, p.X(at), p.Y(-26.5), { size: size * s, eyes, mouth, phones: phones && !i }));
    paper.whole();
  });
  // The body: turquoise, with wood along the side.
  p.part(() => { p.shape([-62, -28, 38, -28, 58, -24, 63, -18, 63, -8, -62, -8], 'uttT'); });
  p.part(() => p.shape([-58, -24, 34, -24, 34, -12, -58, -12], 'mmn'), 'N');
  p.rect(-57, -18, 90, 1, 'n'); for (const at of [-32, -6]) p.rect(at, -24, 1.4, 12, 'N');
  p.rect(-26, -22, 5, 1.6, 'w'); p.rect(0, -22, 5, 1.6, 'w');
  if (hood) p.part(() => p.shape([38, -29, 52, -46, 55, -44, 42, -27], 'utT'));
  p.part(() => p.oval(59.5, -19, 3, 3.6, night ? '*+' : 'wya')); p.part(() => p.rect(-63, -22, 3, 6, 'rR'));
  p.part(() => p.rect(48, -11, 18, 4, 'wad')); p.part(() => p.rect(-66, -11, 14, 4, 'wad'));
  // Wheels.
  const wheel = (at, low) => {
    p.part(() => { p.oval(at, -9 + low, 11, 10 - low, 'Dkkk'); if (low) p.oval(at, -1.8, 15, 2.8, 'Dkk'); });
    p.part(() => p.oval(at, -9 + low, 5.5, 5.5, 'wad'));
    p.oval(at, -9 + low, 1.6, 1.6, 'D');
  };
  wheel(-38, 0); wheel(37, flat ? 2.5 : 0);
};

/** A trumpet to hear with: the small end is at 0,0, and it opens to the right and up. */
export const trumpet = (paper, x, y, size = 1) => {
  const p = new Pen(paper, x, y, size);
  p.part(() => { p.limb(-1, 0, 10, 4, 4, 5, 'wyY'); p.shape([8, 1, 22, -3, 33, -11, 40, -18, 46, -26, 46, 20, 40, 16, 26, 12, 8, 7], 'wyyYO'); });
  p.part(() => p.oval(50, -3, 11, 24, 'wyY'));
  p.part(() => p.oval(52, -3, 8, 20, 'OON'), 'Y');
};

/** A pad with a note on it, 18 wide and 23 high, held at the middle of its foot. `done` when there is a tick under the note. */
export const pad = (p, x, y, done = false) => {
  p.paper.light(() => {
    p.part(() => p.rect(x - 9, y - 23, 18, 23, 'wwwc'));
    p.rect(x - 9, y - 23, 18, 4, 'orR');
    for (let i = 0; i < 4; i++) p.part(() => p.rect(x - 7 + i * 4, y - 25, 1.4, 4, 'a'));
    for (const [down, long] of [[-16, 13], [-12.5, 11], [-9, done ? 5 : 13], [-5.5, done ? 4 : 7]]) p.rect(x - 6.5, y + down, long, 1.3, 'B');
    if (done) p.part(() => { p.limb(x + 1, y - 6, x + 3.5, y - 3, 2.6, 2.6, 'lg'); p.limb(x + 3.5, y - 3, x + 9, y - 12, 2.6, 2.6, 'lg'); }, 'G');
  });
};

/** The camp fire: as still as a photograph of one. When nobody sings any more it has burned down (`low`). */
export const fire = (paper, x, y, size = 1, low = false) => {
  const p = new Pen(paper, x, y, size);
  for (const [at, r] of [[-15, 3.4], [15, 3.4], [-9, 3], [9, 3]]) p.part(() => p.oval(at, -1 + (Math.abs(at) < 12 ? 2 : 0), r, r * 0.8, 'adD'));
  p.part(() => p.limb(-10, -1, 10, -5, 5, 5, 'nnN')); p.part(() => p.limb(10, -1, -10, -5, 5, 5, 'mnN'));
  paper.light(() => {
    if (low) { p.part(() => p.shape([-5, -5, -4, -11, 0, -14, 3, -10, 5, -5], 'oor'), 'R'); p.shape([-2, -5, -1, -9, 2, -5], 'y'); return; }
    p.part(() => p.shape([-9, -4, -11, -12, -7, -11, -6, -20, -1, -16, 2, -29, 7, -18, 10, -20, 11, -9, 8, -4], 'oor'), 'R');
    p.shape([-6, -4, -7, -10, -3, -12, 1, -21, 4, -12, 7, -12, 6, -4], 'y'); p.shape([-3, -4, -3, -8, 0, -12, 3, -8, 3, -4], 'w');
  });
};

export const lute = (paper, x, y, size = 1, flip = false) => {
  const p = new Pen(paper, x, y, size, flip);
  p.part(() => p.limb(2, -2, 23, -14, 3, 3, 'nN')); p.part(() => p.limb(22, -14, 24, -18, 4, 4, 'N'));
  p.part(() => p.oval(-3, 1, 9, 8, 'mmnN')); p.oval(-2, 0, 2.6, 2.4, 'N');
  p.limb(-7, 3, 20, -12, 1, 1, 'w');
};

/** The toll gate and its troll, and what he asks about on a plaque, if there is room for one. The bar is down when there is a question to answer, and it reaches as far as `reach`. */
export const gate = (paper, x, y, { size = 1, down = true, reach = 90, mouth = 'open', flip = false, item = null } = {}) => {
  const p = new Pen(paper, x, y, size, flip);
  // The hut, and the dark inside it.
  p.part(() => p.rect(-34, -66, 66, 66, 'mnnN'));
  for (let i = 1; i < 6; i++) p.rect(-34, -66 + i * 11, 66, 1, 'N');
  p.part(() => p.rect(-27, -62, 52, 38, 'N'));
  // The troll leans out of it.
  p.part(() => { p.shape([-27, -24, -22, -38, 20, -38, 25, -24], 'orR'); });
  p.part(() => { p.oval(-23, -50, 7, 4, 'lgG'); p.oval(21, -50, 7, 4, 'lgG'); });
  p.part(() => { p.oval(-1, -47, 20, 17, 'llgG'); p.oval(-1, -38, 17, 10, 'lgG'); });
  p.part(() => { p.oval(-9, -65, 5, 5, 'pP'); p.oval(-1, -68, 6, 7, 'vpP'); p.oval(7, -65, 5, 5, 'pP'); });
  for (const at of [-8, 7]) { p.oval(at, -51, 4.4, 4.6, 'k'); p.oval(at, -51, 3.6, 3.8, 'w'); p.oval(at + 0.8, -50, 1.7, 2.2, 'k'); }
  p.limb(-14, -57, -5, -55, 2, 2, 'G'); p.limb(12, -57, 3, -55, 2, 2, 'G');
  if (mouth === 'open') { p.oval(0, -34, 9, 5, 'k'); p.oval(0, -32.5, 5, 2.4, 'r'); } else p.limb(-8, -35, 8, -34, 2, 2, 'k');
  p.part(() => p.shape([-8, -38, -4, -38, -6, -43], 'wc')); p.part(() => p.shape([4, -38, 8, -38, 6, -43], 'wc'));
  p.part(() => p.oval(-0.5, -44, 6, 4.6, 'lgG'), 'G');
  // The counter, the roof, and what he is here for.
  p.part(() => p.rect(-37, -26, 72, 5, 'mn'));
  p.part(() => p.limb(-20, -28, -13, -27, 6, 6, 'lg')); p.part(() => p.limb(13, -27, 19, -28, 6, 6, 'lg'));
  p.part(() => p.shape([-44, -70, -34, -88, 32, -88, 42, -70], 'orrR'));
  for (let i = 0; i < 4; i++) p.shape([-40 + i * 22, -70, -31.5 + i * 18, -88, -22.5 + i * 18, -88, -29 + i * 22, -70], 'wwc');
  p.part(() => { for (let i = 0; i < 8; i++) p.oval(-38.6 + i * 10.7, -69.5, 5, 3.4, i % 2 ? 'rR' : 'wc'); });
  if (item && size > 1.1) plaque(paper, item, p.X(-1), p.Y(0) + 1);
  // The bar.
  const bar = p.at(40, 0);
  bar.part(() => bar.rect(-5, -22, 10, 22, 'adD'));
  const far = reach / size;
  const stripes = (ax, ay, bx, by) => {
    bar.part(() => { bar.limb(ax, ay, bx, by, 8, 7, 'wwc'); for (let i = 0; i * 20 < far; i++) { const t0 = i * 20 / far, t1 = Math.min(1, (i * 20 + 10) / far); bar.limb(ax + (bx - ax) * t0, ay + (by - ay) * t0, ax + (bx - ax) * t1, ay + (by - ay) * t1, 7, 7, 'orR'); } });
  };
  if (down) stripes(-8, -20, far, -19); else stripes(-4, -16, far * 0.32, -20 - far * 0.9);
  bar.part(() => bar.oval(0, -20, 5.5, 5.5, 'wadD')); bar.oval(0, -20, 1.5, 1.5, 'D');
};

/** The wild alarm: a clock with a temper. About 84 high. */
export const alarm = (paper, x, y, size = 1) => {
  const p = new Pen(paper, x, y, size);
  p.part(() => p.limb(-20, -14, -28, -2, 8, 7, 'nN')); p.part(() => p.limb(20, -14, 28, -2, 8, 7, 'nN'));
  p.part(() => p.oval(-31, -2, 7, 4, 'yY')); p.part(() => p.oval(31, -2, 7, 4, 'yY'));
  p.part(() => p.limb(-30, -40, -48, -54, 6, 6, 'dD')); p.part(() => p.oval(-50, -56, 6, 6, 'wad'));
  p.part(() => p.limb(30, -40, 47, -30, 6, 6, 'dD')); p.part(() => p.oval(49, -28, 6, 6, 'wad'));
  // Two bells for horns, and the hammer between them.
  p.part(() => p.limb(0, -72, 0, -84, 3, 3, 'dD')); p.part(() => p.oval(0, -86, 6, 4, 'wad'));
  for (const side of [-1, 1]) {
    p.part(() => p.limb(side * 18, -66, side * 24, -76, 4, 4, 'dD'));
    p.part(() => p.shape([side * 10, -78, side * 14, -89, side * 26, -92, side * 36, -84, side * 38, -70], side < 0 ? 'wyyY' : 'yyYO'));
    p.part(() => p.oval(side * 32, -94, 3, 3, 'yY'));
  }
  p.part(() => p.oval(0, -40, 35, 34, 'orrR'));
  p.part(() => p.oval(0, -40, 27, 26, 'wwwc'));
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; p.oval(Math.sin(a) * 23, -40 - Math.cos(a) * 22, i % 3 ? 1.2 : 2, i % 3 ? 1.2 : 2, 'D'); }
  // It has a face where another clock has hands.
  for (const side of [-1, 1]) {
    p.part(() => p.oval(side * 10, -46, 6.4, 7, 'w')); p.oval(side * 8.6, -44, 2.6, 3.4, 'k'); p.dot(side * 8.6 - 1, -46, 'w');
    p.part(() => p.shape([side * 19, -60, side * 20, -55, side * 2, -48, side * 2, -52], 'k'), '');
  }
  p.part(() => p.shape([-15, -33, 15, -33, 11, -21, -11, -21], 'k'), '');
  p.shape([-13, -33, -7, -33, -10, -28], 'w'); p.shape([-5, -33, 1, -33, -2, -28], 'w'); p.shape([4, -33, 12, -33, 8, -28], 'w');
  p.oval(0, -23, 7, 2.4, 'r');
};

// --- in the landscape

export const tree = (paper, x, y, size = 1) => {
  const p = new Pen(paper, x, y, size);
  p.part(() => p.limb(0, 0, 0, -16, 6, 5, 'nN'));
  p.part(() => { p.oval(-8, -20, 9, 8, 'lgG'); p.oval(8, -19, 9, 8, 'gG'); p.oval(0, -30, 12, 11, 'llgG'); });
};
export const pine = (paper, x, y, size = 1, snow = true) => {
  const p = new Pen(paper, x, y, size);
  p.part(() => p.rect(-2, -6, 4, 6, 'nN'));
  for (const [w, low, high] of [[13, -5, -20], [10.5, -15, -30], [7.5, -26, -42]]) {
    p.part(() => p.shape([-w, low, w, low, 0, high], 'gGG'));
    if (snow) p.shape([-w * 0.62, low - 5.5, w * 0.2, low - 4, w * 0.5, low - 6, 0, high], 'wwa');
  }
};
export const cactus = (paper, x, y, size = 1) => {
  const p = new Pen(paper, x, y, size);
  p.part(() => { p.limb(0, 0, 0, -30, 8, 8, 'lgG'); p.limb(-3, -10, -10, -12, 5, 5, 'lgG'); p.limb(-10, -12, -10, -20, 5, 5, 'lgG'); p.limb(3, -15, 10, -17, 5, 5, 'gG'); p.limb(10, -17, 10, -26, 5, 5, 'gG'); });
  for (let i = 0; i < 6; i++) p.dot(-1 + (i % 2) * 2.4, -5 - i * 4.4, 'l');
  p.part(() => p.oval(1, -35, 2.6, 2, 'i'), 'R');
};
export const lamp = (paper, x, y, size = 1, lit = true) => {
  const p = new Pen(paper, x, y, size);
  p.part(() => { p.rect(-1, -44, 3, 44, 'dD'); p.rect(-3, -3, 7, 3, 'dD'); p.limb(0, -44, 11, -46, 3, 3, 'dD'); });
  p.part(() => p.oval(12, -44, 4.5, 3, lit ? '*+' : 'wa'));
};
export const crystal = (paper, x, y, size = 1) => {
  const p = new Pen(paper, x, y, size);
  p.part(() => p.shape([-11, 0, -14, -13, -9, -19, -4, 0], 'vpP')); p.part(() => p.shape([4, 0, 9, -16, 14, -11, 12, 0], 'vpP'));
  p.part(() => p.shape([-6, 0, -7, -22, 0, -31, 6, -21, 6, 0], 'wvpP')); p.shape([-3, -4, -4, -21, 0, -28, -1, -4], 'w');
};
export const mushroom = (paper, x, y, size = 1) => {
  const p = new Pen(paper, x, y, size);
  p.part(() => p.limb(0, -1, 0, -9, 5, 4, 'wc')); p.part(() => p.shape([-10, -8, -7, -15, 0, -18, 7, -15, 10, -8], 'utT'));
  p.oval(-3, -12, 2, 1.6, 'w'); p.oval(4, -11, 1.6, 1.4, 'w');
};
export const cottage = (paper, x, y, size = 1, lit = false) => {
  const p = new Pen(paper, x, y, size);
  p.part(() => p.rect(8, -36, 6, 12, 'dD'));
  p.part(() => p.rect(-16, -18, 33, 18, 'wwc')); p.part(() => p.shape([-21, -17, -12, -33, 13, -33, 22, -17], 'orrR'));
  p.part(() => p.rect(-3, -11, 7, 11, 'nN')); for (const at of [-12, 8]) p.part(() => p.rect(at, -12, 5, 5, lit ? '+' : 'ub'));
};
export const snowman = (paper, x, y, size = 1) => {
  const p = new Pen(paper, x, y, size);
  p.part(() => p.oval(0, -8, 10, 9, 'wwa'), 'd'); p.part(() => p.oval(0, -21, 7, 6.5, 'wwa'), 'd');
  p.part(() => { p.rect(-7, -28, 14, 2, 'D'); p.rect(-4, -35, 8, 7, 'dD'); });
  p.dot(-2, -23, 'k'); p.dot(3, -23, 'k'); p.part(() => p.limb(1, -20, 7, -19, 2, 1, 'o'), ''); p.part(() => p.limb(-6, -15.5, 6, -15.5, 3, 3, 'rR'));
};
/** Round clouds of steam or dust, as one: [[x, y, how large], …]. */
export const puffs = (paper, clouds, ink, line) => paper.part(() => {
  for (const [x, y, size] of clouds) { const p = new Pen(paper, x, y, size); p.oval(-5, 1, 5, 4.6, ink); p.oval(1, -3, 5.6, 5.6, ink); p.oval(6, 1, 5, 4.6, ink); p.oval(0, 3, 6, 3.4, ink); }
}, line);
