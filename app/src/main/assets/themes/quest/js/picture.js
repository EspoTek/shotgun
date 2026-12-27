// The one canvas under the page: how large its pixels are, what is drawn on it, and in which colours.
import { frame } from './boxes.js';
import { head } from './cast.js';
import { ITEMS } from './items.js';
import { mix } from './palette.js';
import { Paper } from './paint.js';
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

/** The signs on the controls. Unlike the items they have the colour of the writing. */
const SIGNS = {
  play: (p, x, y, ink) => p.shape([x - 6, y - 9, x + 9, y, x - 6, y + 9], ink),
  pause: (p, x, y, ink) => { p.rect(x - 7, y - 8, 5, 16, ink); p.rect(x + 2, y - 8, 5, 16, ink); },
  next: (p, x, y, ink) => { p.shape([x - 9, y - 7, x, y, x - 9, y + 7], ink); p.shape([x - 1, y - 7, x + 8, y, x - 1, y + 7], ink); p.rect(x + 7, y - 7, 3, 14, ink); },
  previous: (p, x, y, ink) => { p.shape([x + 9, y - 7, x, y, x + 9, y + 7], ink); p.shape([x + 1, y - 7, x - 8, y, x + 1, y + 7], ink); p.rect(x - 10, y - 7, 3, 14, ink); },
  life: (p, x, y) => p.light(() => p.part(() => p.rows(['.rrr.rrR.', 'rwwrrrrrR', 'rwrrrrrrR', 'rrrrrrrrR', '.rrrrrrR.', '..rrrrR..', '...rrR...', '....R....'], x - 4, y - 2))),
  // The microphone when it is the only one there is room for to wear headphones.
  headphoned: (p, x, y) => p.light(() => {
    p.rows(ITEMS.mic, x - 12, y - 8);
    p.part(() => { p.limb(x - 7, y - 2, x - 7, y - 7, 2, 2, 'wa'); p.limb(x - 7, y - 7, x - 3, y - 11, 2, 2, 'wa'); p.limb(x - 3, y - 11, x + 3, y - 11, 2, 2, 'wa'); p.limb(x + 3, y - 11, x + 7, y - 7, 2, 2, 'wa'); p.limb(x + 7, y - 7, x + 7, y - 2, 2, 2, 'wa'); });
    for (const side of [-1, 1]) p.part(() => p.rect(x + side * 7 - 2, y - 5, 5, 9, 'uub'));
  }),
  // Where a song has no cover: a portrait of who sings it.
  bard: (p, x, y) => {
    p.within(x - 20, y - 20, 40, 40);
    p.rect(x - 20, y - 20, 40, 40, '$'); for (let i = 0; i < 40; i += 4) for (let j = i / 4 % 2 * 4; j < 40; j += 8) p.rect(x - 20 + j, y - 20 + i, 4, 4, '!');
    p.light(() => head(p, 'fox', x - 2, y + 21, { eyes: 'happy' }));
    p.whole();
  },
};

/** The colours of a picture, on the page as well. */
export const colour = how => {
  colours = mix(how);
  const { css } = colours;
  for (const [name, letter] of Object.entries({ text: '@', quiet: '%', own: '$', 'on-own': '&', line: '#', off: 'M', life: 'V', 'life-lit': 'U', 'life-low': 'W', ground: '7' })) root.style.setProperty(`--${name}`, css[letter]);
  return colours;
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

/** Draw `scene` and, over it, the boxes and items of `page`. The same picture isn't drawn twice. Says whether it was another scene than before. */
export const draw = (page, scene, how, look) => {
  const boxes = [...page.querySelectorAll('[data-box]')].filter(el => el.offsetParent).map(el => [place(el), el.dataset.box, el.classList.contains('pressed'), el.id]);
  const items = [...page.querySelectorAll('[data-item]')].filter(el => el.offsetParent && el.dataset.item).map(el => [place(el), el.dataset.item, el.matches('.pressed'), el.closest('[data-box=main],[data-box=yes],[data-box=no]') ? '&' : '@']);
  const now = JSON.stringify([scene, how, look, boxes, items, paper.w, paper.h]);
  if (now === last) return;
  last = now;
  paper.pixels.fill(0);
  const room = page.querySelector('.room'), at = room && room.offsetParent ? place(room) : { x: 0, y: 0, w: paper.w, h: paper.h };
  const sign = page.querySelector('#way'), post = sign && sign.offsetParent ? place(sign) : null;
  const under = [...page.querySelectorAll('[data-hangs]')].filter(el => el.offsetParent).map(place).filter(b => b.y < at.y + at.h).reduce((low, b) => Math.max(low, b.y + b.h), at.y);
  const board = page.querySelector('#lists'), lists = board && board.offsetParent ? place(board) : null;
  const cancel = page.querySelector('#cancel'), corner = cancel && cancel.offsetParent ? place(cancel) : null;
  const people = SCENES[scene](paper, { ...how, room: at, under, post, corner, lists }) || {}, label = page.querySelector('#tag'), clear = label && label.offsetParent ? place(label).x + place(label).w : 0;
  for (const [box, kind, pressed, id] of boxes) frame(paper, box, kind, look.box, { pressed, mouth: people[(how.says || {})[id]], clear: id === 'say' ? clear : 0 });
  for (const [box, name, pressed, ink] of items) {
    const x = box.x + Math.round(box.w / 2), y = box.y + Math.round(box.h / 2) + (pressed ? 2 : 0);
    if (SIGNS[name]) SIGNS[name](paper, x, y - (name === 'bard' ? 0 : 2), ink); else paper.light(() => paper.rows(ITEMS[name] || ITEMS.star, x - 12, y - 12));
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
