// Things: the hero's wagon, the troll's toll gate, the alarm, an ear trumpet, a pad, a microphone, and what stands about in the landscape.
// Like the cast (js/cast.js) they stand on 0,0, and up is minus.
import { Pen } from './paint.js';
import { head } from './cast.js';

/** The station wagon, about 124 long, going to the right. */
export const wagon = (paper, x, y, { size, driver, night }) => {
  const p = new Pen(paper, x, y, size);
  // What is on the roof: a tent, a chest and a map.
  p.part(() => p.limb(-44, -58, -16, -58, 9, 9, 'lgG'));
  p.rect(-39, -63, 2, 10, 'N'); p.rect(-23, -63, 2, 10, 'N');
  p.part(() => p.rect(-8, -65, 22, 12, 'mnN')); p.rect(-8, -61, 22, 1, 'N'); p.part(() => p.rect(1, -62, 4, 5, 'yY'));
  p.part(() => p.limb(18, -55, 30, -57, 5, 5, 'wwc')); p.oval(30, -57, 1.4, 1.6, 'S');
  // The cabin, its windows, and who looks out of the first.
  p.part(() => p.shape([-60, -26, -55, -50, 24, -50, 40, -27], 'utT'));
  p.part(() => p.rect(-54, -54, 80, 3, 'wad'));
  // At night there is a lamp on inside.
  const inside = night ? draw => paper.light(draw) : draw => draw();
  const window = shape => inside(() => p.part(() => p.shape(shape, night ? 'yyoO' : 'wuub')));
  window([-55, -29, -51.5, -47, -34, -47, -34, -29]);
  window([-30, -29, -30, -47, -8, -47, -8, -29]);
  window([-4, -29, -4, -47, 22, -47, 34, -29]);
  // A tall hat comes up over the roof: that is how it goes with wizards.
  paper.within(p.X(-3), p.Y(-90), 32 * size, (90 - 28.5) * size);
  inside(() => head(paper, driver, p.X(13), p.Y(-26.5), { size: size * 0.62, mouth: 'open' }));
  paper.whole();
  // The body: turquoise, with wood along the side.
  p.part(() => { p.shape([-62, -28, 38, -28, 58, -24, 63, -18, 63, -8, -62, -8], 'uttT'); });
  p.part(() => p.shape([-58, -24, 34, -24, 34, -12, -58, -12], 'mmn'), 'N');
  p.rect(-57, -18, 90, 1, 'n'); for (const at of [-32, -6]) p.rect(at, -24, 1.4, 12, 'N');
  p.rect(-26, -22, 5, 1.6, 'w'); p.rect(0, -22, 5, 1.6, 'w');
  p.part(() => p.oval(59.5, -19, 3, 3.6, night ? '*+' : 'wya')); p.part(() => p.rect(-63, -22, 3, 6, 'rR'));
  p.part(() => p.rect(48, -11, 18, 4, 'wad')); p.part(() => p.rect(-66, -11, 14, 4, 'wad'));
  // Wheels.
  for (const at of [-38, 37]) {
    p.part(() => p.oval(at, -9, 11, 10, 'Dkkk'));
    p.part(() => p.oval(at, -9, 5.5, 5.5, 'wad'));
    p.oval(at, -9, 1.6, 1.6, 'D');
  }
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

/** The toll gate and its troll. The bar is down across the road to the left, as far as `reach`. */
export const gate = (paper, x, y, { size, reach }) => {
  const p = new Pen(paper, x, y, size, true);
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
  p.oval(0, -34, 9, 5, 'k'); p.oval(0, -32.5, 5, 2.4, 'r');
  p.part(() => p.shape([-8, -38, -4, -38, -6, -43], 'wc')); p.part(() => p.shape([4, -38, 8, -38, 6, -43], 'wc'));
  p.part(() => p.oval(-0.5, -44, 6, 4.6, 'lgG'), 'G');
  // The counter and the roof.
  p.part(() => p.rect(-37, -26, 72, 5, 'mn'));
  p.part(() => p.limb(-20, -28, -13, -27, 6, 6, 'lg')); p.part(() => p.limb(13, -27, 19, -28, 6, 6, 'lg'));
  p.part(() => p.shape([-44, -70, -34, -88, 32, -88, 42, -70], 'orrR'));
  for (let i = 0; i < 4; i++) p.shape([-40 + i * 22, -70, -31.5 + i * 18, -88, -22.5 + i * 18, -88, -29 + i * 22, -70], 'wwc');
  p.part(() => { for (let i = 0; i < 8; i++) p.oval(-38.6 + i * 10.7, -69.5, 5, 3.4, i % 2 ? 'rR' : 'wc'); });
  // The bar.
  const bar = p.at(40, 0);
  bar.part(() => bar.rect(-5, -22, 10, 22, 'adD'));
  const far = reach / size;
  bar.part(() => { bar.limb(-8, -20, far, -20, 8, 7, 'wwc'); for (let x = -8; x < far; x += 20) bar.limb(x, -20, Math.min(far, x + 10), -20, 7, 7, 'orR'); });
  bar.part(() => bar.oval(0, -20, 5.5, 5.5, 'wadD')); bar.oval(0, -20, 1.5, 1.5, 'D');
};

/** A microphone on its foot, about 40 high, with its middle at 0,0. */
export const mic = (paper, x, y, size) => {
  const p = new Pen(paper, x, y, size), r = 11;
  p.part(() => { for (let a = 0; a < Math.PI; a += 0.2) p.limb(Math.cos(a) * r, Math.sin(a) * r, Math.cos(a + 0.2) * r, Math.sin(a + 0.2) * r, 3, 3, 'wa'); p.rect(-1.5, r, 3, 6, 'a'); p.rect(-7, r + 6, 14, 3, 'wa'); });
  p.part(() => p.limb(0, -12, 0, 0, 14, 14, 'wwad'));
  for (const at of [-14, -10, -6]) p.rect(-4, at, 8, 1.4, 'D');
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
