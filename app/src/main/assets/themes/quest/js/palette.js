// What colour each letter of js/paint.js has: by day and night, in each world, in each phase, and in each of the four palettes.

import { INKS } from './paint.js';

/** The cast and their things. Small letters are light or plain, capitals the shade of the same. */
const THINGS = {
  k: '#1d1830', w: '#fffaea', c: '#dccfb4', a: '#c3ccd6', d: '#8290a6', D: '#465070',
  r: '#dc4b3e', R: '#94293c', o: '#f28b3c', O: '#b8552c', y: '#fad257', Y: '#c98b2b',
  l: '#b0dc5c', g: '#5aa84c', G: '#2b6a4c', t: '#4fbcae', T: '#22787f', u: '#92d4ee', b: '#4489cc', B: '#2a4a92',
  v: '#cfa6e4', p: '#8d5bb8', P: '#4f3180', m: '#e0ae6e', n: '#a86d40', N: '#643a30', i: '#f39ba2', s: '#f7ca9e', S: '#d18e68',
};

/** 1 to 4: the sky from the top down. 5 and 6: far away, and its lit edge. 7, 8, 9: the ground, lighter, darker. - = _: the road, its lines, its edge. C and A: clouds. */
const LETTERS = '123456789-=_CA';
const WORLDS = {
  meadow: {
    day: ['#5db4e6', '#8accee', '#b8e2f0', '#e4f4e4', '#7fb8a0', '#a4d0ac', '#7cc25a', '#a6da6c', '#4e9a50', '#d9b87c', '#f2e2ae', '#a8824e', '#ffffff', '#cfe6f0'],
    night: ['#101a40', '#18285a', '#223c74', '#35588c', '#1c3c5c', '#2a5470', '#23603f', '#347a48', '#174634', '#6a5a64', '#a4926c', '#40384e', '#4a6a9c', '#30507e'],
  },
  desert: {
    day: ['#4aaed8', '#84cbdc', '#c6e4d0', '#fbeec0', '#d88a58', '#eeae74', '#eec878', '#fbe2a0', '#d09c50', '#c88e5c', '#f8e6b8', '#9c6440', '#ffffff', '#e6efe0'],
    night: ['#161238', '#2a1c54', '#46306e', '#74487c', '#4a2a54', '#6c3c64', '#6e4c64', '#8c6474', '#523650', '#544060', '#ac8c84', '#362644', '#5c4684', '#42306a'],
  },
  snow: {
    day: ['#6ea6d6', '#94c0e2', '#bcd8ec', '#e4eef2', '#9cb4d0', '#dce8f2', '#eef4f8', '#ffffff', '#c0d2e4', '#a8b4c4', '#e4ecf2', '#7c8aa2', '#ffffff', '#d6e2ee'],
    night: ['#0c1636', '#142450', '#20386c', '#345488', '#2c4474', '#6c88b0', '#7088b4', '#98b0d0', '#50689c', '#4a5680', '#a0b0cc', '#323c62', '#3c588c', '#2a4274'],
  },
  city: {
    day: ['#6c86c8', '#9c9cd4', '#dcacc4', '#fcd0a4', '#6a6494', '#8c84b0', '#a49cb4', '#c0b8c8', '#4e4a78', '#54506e', '#ffe08c', '#38344e', '#fff0e4', '#ecc8cc'],
    night: ['#120e2c', '#1e1844', '#32265e', '#54387a', '#231c48', '#3a3066', '#3c3c5c', '#54547a', '#2a2a44', '#26263e', '#d8b85c', '#17172a', '#3e3068', '#2c2250'],
  },
  cave: {
    day: ['#4a4468', '#5c5480', '#746c98', '#948cb0', '#5a4c74', '#7c6c94', '#8a7c98', '#a89ab0', '#665a7c', '#6c5c74', '#c8b4a4', '#4c4060', '#8078a0', '#6a6090'],
    night: ['#15112a', '#1f1a3c', '#2c2652', '#403870', '#241e44', '#3c3464', '#443c60', '#5a5078', '#2e2846', '#342c4a', '#8a7a88', '#221c34', '#342c58', '#282248'],
  },
};

/** Once something is asked, the phase has the sky, and lends its light to what is under it. */
const PHASES = {
  listening: { day: { sky: ['#127a8c', '#2ba0a4', '#66c8b8', '#b4ecd0'], light: '#e8fff4' }, night: { sky: ['#0a2a3c', '#0e4454', '#17686e', '#2c948c'], light: '#a8d8d8' } },
  working: { day: { sky: ['#e87838', '#f59c44', '#fcc660', '#fff0a8'], light: '#fff0cc', sun: '#fff8d4' }, night: { sky: ['#2c1440', '#642448', '#b4433e', '#e87c38'], light: '#e8b49c', sun: '#f9b04e' } },
  speaking: { day: { sky: ['#7a5cb8', '#9e80d0', '#c6aee6', '#ecdcf6'], light: '#f8ecff' }, night: { sky: ['#1a1040', '#301e64', '#4e3490', '#7854b4'], light: '#bcacec' } },
  done: { day: { sky: ['#ffd84c', '#ffeb94', '#8cd060', '#f28c3c'], light: '#ffffe8' }, night: { sky: ['#1a5c3c', '#267c44', '#164634', '#f0d88c'], light: '#f0f0d8' } },
  failed: { day: { sky: ['#56607a', '#6e7a90', '#8e98a8', '#aeb8c0'], light: '#ccd4e4' }, night: { sky: ['#12141f', '#1c202e', '#2a3044', '#3e4862'], light: '#8c98bc' } },
  alarm: { day: { sky: ['#c8342e', '#e0503a', '#f07c48', '#fab868'], light: '#fff0dc' }, night: { sky: ['#260818', '#4e1022', '#88202a', '#c84030'], light: '#ffd0b4' } },
};
const NIGHT = '#b8c4ee';
/** How much of the land's own colour is in what stands far off in it, and in the line around that. */
const HAZE = { day: [0.14, 0.4], night: [0.46, 0.55] };
/** What a camp fire makes of the ground around it: the letters of the ground, and those of the same ground by its light. */
export const BY_FIRE = { 7: 'q', 8: 'e', 9: 'Q', '-': 'x', _: 'X', '=': 'e' };

/** The boxes and what is written in them. E: a box. J: its lit edge, L: a shade of it. F: a key, H: its shade. @: writing, %: quieter. #: the lines. ( ): yes, [ ]: no, { }: stop. < > | ;: a wooden sign, its lit edge, its shade, its seams. $: this phase's own colour, !: its shade, &: writing on it. V U W: a bar that fills up, its light and its dark edge, M: where it is empty. */
const BOXES = {
  classic: {
    day: { E: '#f3f6f0', J: '#ffffff', L: '#c6d0dc', F: '#ffffff', H: '#9aa6bc', '@': '#1d1830', '%': '#54546e' },
    night: { E: '#191c3c', J: '#7480c8', L: '#2a3060', F: '#303a72', H: '#10122a', '@': '#fff6dc', '%': '#b4bae0' },
  },
  scroll: {
    day: { E: '#fbeec8', J: '#fffbe6', L: '#dab474', F: '#fffaec', H: '#b48c5c', '@': '#3a2230', '%': '#7c5448' },
    night: { E: '#35262e', J: '#84624e', L: '#5a3e3a', F: '#5e4442', H: '#1c121a', '@': '#fbe9c0', '%': '#d2b694' },
  },
  wood: {
    day: { E: '#f4dcaa', J: '#ecbc7c', L: '#bc8048', F: '#fdf0cc', H: '#80502f', '@': '#2e1a20', '%': '#744a34' },
    night: { E: '#291b22', J: '#a4704a', L: '#704634', F: '#5c3c32', H: '#38221f', '@': '#fbe4bc', '%': '#d0aa84' },
  },
  stone: {
    day: { E: '#e4e8ec', J: '#ffffff', L: '#a6b0be', F: '#fafcfc', H: '#828ea2', '@': '#1c1e30', '%': '#4c5268' },
    night: { E: '#2b3044', J: '#727c9a', L: '#1e2234', F: '#464e6c', H: '#151826', '@': '#f4f6f8', '%': '#b0b8ce' },
  },
};
const ALWAYS = {
  day: { '(': '#3c9444', ')': '#205c38', '[': '#cc4238', ']': '#802434', '{': '#ffd24c', '}': '#c08420', '<': '#80502e', '>': '#b9824e', '|': '#53301f', ';': '#754828', '&': '#ffffff', '#': '#1d1830', V: '#5aa84c', U: '#a4d458', W: '#2b6a4c', M: '#9aa6bc' },
  night: { '(': '#2f8448', ')': '#174a34', '[': '#b43a3c', ']': '#641c34', '{': '#f8c848', '}': '#a86c1c', '<': '#5e3a28', '>': '#8f6242', '|': '#3a221a', ';': '#553424', '&': '#fffaea', '#': '#0a0a18', V: '#5aa84c', U: '#b0dc5c', W: '#2b6a4c', M: '#10122a' },
};
const OWN = {
  idle: { day: ['#e0503a', '#94293c'], night: ['#d8483c', '#7c2038'] },
  listening: { day: ['#0f7c88', '#0a4c5c'], night: ['#1a8c90', '#0c4a58'] },
  working: { day: ['#c85a1c', '#7c3418'], night: ['#d0641c', '#743014'] },
  speaking: { day: ['#6c48ac', '#402870'], night: ['#7a56c4', '#3c2478'] },
  done: { day: ['#2c7e3e', '#174c2c'], night: ['#2c8a48', '#14502e'] },
  failed: { day: ['#a83440', '#641c30'], night: ['#a83444', '#581a30'] },
  alarm: { day: ['#a81c28', '#64101c'], night: ['#c82c30', '#6c1020'] },
};

/** The other palettes: everything is one of these, from dark to light, or two of them in a chequer. */
const FEW = {
  greens: ['#12241c', '#2f5e40', '#83ab58', '#dcebaa'],
  greys: ['#15161c', '#4c505e', '#9ca2ac', '#f0f0ea'],
  dusk: ['#1a1030', '#4a2058', '#963c70', '#e2705c', '#f9b068', '#ffecc0'],
};

/** With so few of them red and green are the same, so No is the dark one. And what is full has to differ from what is empty. */
const PINNED = {
  day: { '[': 0, ']': 0, '{': -2, V: 1, U: 1, W: 0, M: -1, L: -2 },
  night: { '[': 0, ']': 0, '{': -2, V: -2, U: -1, W: -2, M: 0, L: 1 },
};

const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const under = (colour, light) => colour.map((v, i) => Math.round(v * light[i] / 255));
const bright = ([r, g, b]) => (r * 0.3 + g * 0.59 + b * 0.11) / 255;

/**
 * Two lists of 256 colours, for the pixels of a chequerboard that are on and those that are off. They differ only
 * where a palette of few has to make a shade out of two others. The second half of a list is for what is lit (Paper.light).
 */
export const mix = ({ palette, world, phase, night, box = 'classic' }) => {
  const when = night ? 'night' : 'day', colours = {};
  const now = PHASES[phase] && PHASES[phase][when], few = FEW[palette] && FEW[palette].map(rgb);
  const colour = rgb(now ? now.light : night ? NIGHT : '#ffffff');
  // Who is in it stands out from the land: they get only half of the dark. Out of a few colours they would drown in it even so.
  const light = colour.map(v => (few ? (v + 510) / 3 : (v + 255) / 2));
  for (const [letter, hex] of Object.entries(THINGS)) colours[letter] = under(rgb(hex), letter === 'k' ? [255, 255, 255] : light);
  WORLDS[world][when].forEach((hex, i) => { colours[LETTERS[i]] = i < 4 && now ? rgb(now.sky[i]) : now ? under(rgb(hex), colour) : rgb(hex); });
  // What shines keeps its colour at any hour.
  colours['*'] = rgb('#fff6c8'); colours['+'] = rgb('#ffc84a'); colours.Z = rgb((now && now.sun) || '#fff6c8');
  for (const [plain, warm] of Object.entries(BY_FIRE)) colours[warm] = colours[plain].map((v, i) => Math.round(v * 0.62 + [255, 150, 60][i] * 0.38));
  for (const [letter, hex] of Object.entries({ ...BOXES[box][when], ...ALWAYS[when] })) colours[letter] = rgb(hex);
  [colours.$, colours['!']] = OWN[phase][when].map(rgb);

  const on = new Uint8ClampedArray(256 * 4), off = new Uint8ClampedArray(256 * 4), css = {};
  const lit = Object.fromEntries(Object.entries(THINGS).map(([letter, hex]) => [letter, rgb(hex)]));
  // And what is far off: in all of tonight's dark, not in half of it, and with some of the hills in it.
  const [haze, line] = HAZE[when], far = [...INKS].map((letter, i) => {
    const own = under(rgb(THINGS[letter]), colour), hills = colours[letter === 'k' ? 9 : 5], much = letter === 'k' ? line : haze;
    return [String.fromCharCode(i + 1), own.map((v, n) => Math.round(v * (1 - much) + hills[n] * much))];
  });
  for (const [letter, colour, half] of [...Object.entries({ ...colours, ...lit }).map(c => [...c, 128]), ...Object.entries(colours).map(c => [...c, 0]), ...far.map(c => [...c, 0])]) {
    let one = colour, other = colour;
    if (few) {
      const flat = letter in BOXES.classic.day || letter in ALWAYS.day || letter === '$' || letter === '!' || letter === 'k';
      const step = Math.max(0, Math.min(1, (bright(colour) - 0.07) * 1.12)) * (few.length - 1), low = Math.floor(step), part = step - low;
      one = few[flat ? Math.round(step) : part < 0.3 ? low : low + 1];
      other = few[flat ? Math.round(step) : part > 0.7 ? low + 1 : low];
      if (letter in PINNED[when]) one = other = few.at(PINNED[when][letter]);
    }
    const at = (letter.charCodeAt(0) + half) * 4;
    on.set([...one, 255], at);
    off.set([...other, 255], at);
    css[letter] = `rgb(${one.join(' ')})`;
  }
  return { on, off, css, few };
};
