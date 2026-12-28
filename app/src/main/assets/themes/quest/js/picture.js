// The one canvas under the page: how large its pixels are, what is drawn on it, and in which colours.
import { frame } from './boxes.js';
import { ITEMS } from './items.js';
import { mix } from './palette.js';
import { Paper } from './paint.js';
import { mic } from './props.js';
import { SCENES } from './scenes.js';

const root = document.documentElement, canvas = document.querySelector('#picture'), screen = document.querySelector('#screen');
let paper = null, pixel = 2, last = '', colours = null;

/**
 * How many of the screen's pixels are one of the picture's: a whole number, or it would blur. The car's 456 lines
 * make 228, a larger screen's 696 a few more, and a phone gets about 200 across.
 */
export const measure = () => {
  const phone = root.dataset.surface === 'phone' && innerHeight > innerWidth, dots = devicePixelRatio;
  const wanted = phone ? innerWidth * dots / 197 : innerHeight * dots / 228;
  pixel = Math.max(1, Math.floor(wanted + 0.02)) / dots;
  const w = Math.ceil(innerWidth / pixel - 0.01), h = Math.ceil(innerHeight / pixel - 0.01);
  if (!paper || paper.w !== w || paper.h !== h) { paper = new Paper(w, h); last = ''; }
  root.style.fontSize = `${pixel * 10}px`;
  screen.style.width = `${Math.floor(innerWidth / pixel + 0.01) * pixel}px`;
  screen.style.height = `${Math.floor(innerHeight / pixel + 0.01) * pixel}px`;
  root.dataset.shape = phone ? 'phone' : w < 230 ? 'split' : 'wide';
  return pixel;
};

/** Where an element is, in pixels of the picture. */
const place = el => { const r = el.getBoundingClientRect(), x = Math.round(r.left / pixel), y = Math.round(r.top / pixel); return { x, y, w: Math.round(r.right / pixel) - x, h: Math.round(r.bottom / pixel) - y }; };

/** The signs on the controls. Unlike the items they have the colour of the writing, and `s` is how large they are. */
const SIGNS = {
  play: (p, x, y, ink, s) => p.shape([x - 6 * s, y - 9 * s, x + 9 * s, y, x - 6 * s, y + 9 * s], ink),
  pause: (p, x, y, ink, s) => { for (const at of [-7, 2]) p.rect(x + at * s, y - 8 * s, 5 * s, 16 * s, ink); },
  next: (p, x, y, ink, s) => { for (const at of [-9, -1]) p.shape([x + at * s, y - 7 * s, x + (at + 9) * s, y, x + at * s, y + 7 * s], ink); p.rect(x + 7 * s, y - 7 * s, 3 * s, 14 * s, ink); },
  previous: (p, x, y, ink, s) => { for (const at of [9, 1]) p.shape([x + at * s, y - 7 * s, x + (at - 9) * s, y, x + at * s, y + 7 * s], ink); p.rect(x - 10 * s, y - 7 * s, 3 * s, 14 * s, ink); },
  // The phone's battery, as full as it is, and what it shows while it is being filled. Their edge is that of the time next to them.
  battery: (p, x, y, ink, s, full) => {
    const high = Math.round(s * 40), wide = Math.round(high * 1.6), left = x - (wide >> 1) - 1, top = y - (high >> 1), back = ink === '&' ? '$' : 'E';
    p.part(() => { p.rect(left, top, wide, high, ink); p.rect(left + wide, top + 3, 2, high - 6, ink); }, back);
    p.rect(left + 1, top + 1, wide - 2, high - 2, back);
    p.rect(left + 2, top + 2, Math.max(1, (wide - 4) * full / 100), high - 4, ink);
  },
  charging: (p, x, y, ink, s) => p.light(() => p.part(() => p.shape([4, -20, -13, 3, -2, 3, -5, 20, 13, -4, 2, -4].map((v, i) => (i % 2 ? y : x) + v * s), ink === '&' ? ink : 'y'))),
  onward: (p, x, y, ink) => { for (const side of [-1, 1]) p.limb(x - 3, y + side * 7, x + 4, y, 4, 4, ink); },
  talk: (p, x, y, ink, s) => p.light(() => mic(p, x, y, s)),
};

/** The colours of a picture, on the page as well. */
export const colour = how => {
  colours = mix(how);
  for (const [name, letter] of Object.entries({ text: '@', box: 'E', quiet: '%', 'on-own': '&', line: '#', heard: 'U', ground: '7' })) root.style.setProperty(`--${name}`, colours.css[letter]);
};

/** How bright it is. Only on the phone, and only from one scene to the next, is that anything but 1. */
let bright = 1;
const show = () => {
  const g = canvas.getContext('2d');
  if (canvas.width !== paper.w || canvas.height !== paper.h) { canvas.width = paper.w; canvas.height = paper.h; canvas.style.width = `${paper.w * pixel}px`; canvas.style.height = `${paper.h * pixel}px`; }
  const d = g.createImageData(paper.w, paper.h), out = new Uint32Array(d.data.buffer), shades = [colours.on, colours.off].map(list => new Uint32Array(list.map((v, i) => (i % 4 < 3 ? v * bright : v)).buffer));
  for (let y = 0, i = 0; y < paper.h; y++) for (let x = 0; x < paper.w; x++, i++) out[i] = shades[(x + y) & 1][paper.pixels[i]];
  g.putImageData(d, 0, 0);
};

/** Draw `scene` and, over it, the boxes and items of `page`. The same picture isn't drawn twice. */
export const draw = (page, scene, how, look) => {
  const seen = what => [...page.querySelectorAll(what)].filter(el => el.offsetParent), one = what => { const [el] = seen(what); return el ? place(el) : null; };
  const boxes = seen('[data-box]').map(el => [place(el), el.dataset.box, el.matches('.pressed'), el.matches('#talk, .say')]);
  // On a key itself a sign is in the middle of its face, which ends above its lower edge.
  const items = seen('[data-item]').filter(el => el.dataset.item).map(el => [place(el), el.dataset.item, (el.matches('button') ? -2 : 0) + (el.closest('.pressed') ? 2 : 0), el.closest('[data-box=main],[data-box=yes],[data-box=no],[data-box=name]') ? '&' : el.closest('.quiet') ? '%' : '@', el.dataset.full]);
  const now = JSON.stringify([scene, how, look, boxes, items, paper.w, paper.h]);
  if (now === last) return;
  last = now;
  paper.pixels.fill(0);
  const tag = one('.tag'), mouth = SCENES[scene](paper, { ...how, room: one('.room'), corner: one('#cancel') });
  for (const [box, kind, pressed, isSaid] of boxes) frame(paper, box, kind, { pressed, mouth: isSaid ? mouth : null, clear: tag ? tag.x + tag.w : 0 });
  for (const [box, name, down, ink, full] of items) {
    const x = box.x + Math.round(box.w / 2), y = box.y + Math.round(box.h / 2) + down;
    if (SIGNS[name]) SIGNS[name](paper, x, y, ink, Math.min(box.w, box.h) / 40, full); else paper.light(() => paper.rows(ITEMS[name] || ITEMS.star, x - 12, y - 12));
  }
  show();
};

/**
 * On the phone one scene gives way to the next as they did: the colours go down and come up again, in three steps. The words belong to the
 * next scene already, so they wait for its picture: `then` draws that, after the first step. A newer change has the last word.
 */
let turn = 0;
export const dim = async (steps, wait, then = null) => {
  const mine = ++turn;
  for (const step of steps) {
    bright = step;
    screen.style.opacity = then ? 0 : step;
    show();
    await new Promise(done => setTimeout(done, wait));
    if (mine !== turn) return;
    if (then) { then(); then = null; }
  }
};
