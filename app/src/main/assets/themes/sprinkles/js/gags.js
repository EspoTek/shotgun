// The little joke that comes with each kind of command when it is done: one picture for each, and the star is in
// all of them. What a gag draws goes in the #gag layer, or is pinned to the star's own body; `clear` takes all of
// it away. On the phone the parts of it come in one after the other, once.
import { friend } from './crew.js';
import { notepad, shades } from './figures.js';
import { arrive, depart } from './frame.js';
import { inked, flat, stroke, oval, clip, name } from './ink.js';
import { play } from './sound.js';

const layer = document.getElementById('gag');

/** Something drawn, put at x, y (its middle) with a width. */
const prop = (svg, view, x, y, width) => {
  const el = document.createElement('div');
  const [, , w, h] = view.split(' ').map(Number);
  Object.assign(el.style, { position: 'absolute', left: `${Math.round(x - width / 2)}px`, top: `${Math.round(y - width * h / w / 2)}px`, width: `${Math.round(width)}px`, height: `${Math.round(width * h / w)}px` });
  el.innerHTML = svg && `<svg viewBox="${view}">${svg}</svg>`;
  layer.append(el);
  return el;
};
/** Up out of the floor, or in from the side. */
const up = (el, delay = 80) => arrive(el, { translate: ['0 160%', '0 0'] }, { delay });
const from = (el, x) => arrive(el, { translate: [`${x}px 0`, '0 0'] }, { duration: 420 });

const gags = {
  /** The message is on its way: a paper plane, and the star rides it. */
  message({ star }) {
    star.act('surfing');
    star.puppet.pin(`${inked('M8,352L436,350L176,414L44,412Z', 'piped', 11)}${inked('M44,412L436,350L132,466L112,424Z', 'c3', 11)}${inked('M-30,430L44,410L436,350L128,424Z', 'piped', 11)}`, 'under');
    play('whoosh');
  },

  /** A storybook, wide open in the star's hands, and it shines. */
  bible({ star }) {
    star.act('reading');
    const page = `${inked('M160,150C120,126 60,126 14,142L14,34C60,18 120,18 160,44Z', 'piped', 9)}${stroke('M38,58C70,50 106,52 134,66M38,80C70,72 106,74 134,88M38,102C70,94 106,96 134,110', 6, 'shade')}`;
    const ray = (x, wide, turn) => `<path class="ray" transform="translate(160 40) rotate(${turn})" d="M${x - 9},0L${x - wide * 1.9},-640H${x + wide * 1.9}L${x + 9},0Z"/>`;
    const twinkle = (x, y, size, colour) => `<g transform="translate(${x} ${y}) scale(${size})">${inked('M0,-26L7,-8L26,-7L11,5L16,24L0,13L-16,24L-11,5L-26,-7L-7,-8Z', colour, 6)}</g>`;
    star.puppet.pin(`<g transform="translate(200 312) scale(1.1) translate(-160 -92)">${ray(0, 60, 0)}${ray(-30, 46, -24)}${ray(30, 46, 24)}`
      + `${inked('M4,46L160,58L316,46L318,160L160,172L2,160Z', 'c1', 11)}${page}<g transform="translate(320 0) scale(-1 1)">${page}</g>${inked('M196,40L218,34L216,96L206,84L196,98Z', 'c3', 5)}`
      + `${inked('M-14,96C-18,84 2,76 22,82C36,86 38,100 24,104C6,110 -10,108 -14,96Z', 'glove', 8)}${inked('M334,96C338,84 318,76 298,82C284,86 282,100 296,104C314,110 330,108 334,96Z', 'glove', 8)}`
      + `${twinkle(4, -40, 1.1, 'c2')}${twinkle(318, -52, 1.3, 'c3')}</g>`, 'over');
    play('glow');
  },

  /** On go the sunglasses, and the DJ is there with a record. (No cover on it: what plays by now may still be the song before.) */
  music({ box, star }) {
    star.act('dance');
    const [[x1, y1], [x2]] = star.puppet.figure.eyes;
    star.puppet.pin(`<g transform="translate(${(x1 + x2) / 2} ${y1}) scale(1.16) translate(-202 -163)">${shades}</g>`);
    const size = box.h * 1.2, booth = prop('', '0 0 1 1', box.x + box.w * 0.7, box.y + box.h * 0.5, size);
    friend(booth, 'cupcake', 'mixing');
    up(booth);
    const disc = prop('', '0 0 1 1', box.x + box.w * 0.26, box.y + box.h * 0.5, box.h * 1.02);
    disc.innerHTML = '<div class="disc"></div>';
    up(disc, 0);
    play('scratch');
  },

  /** A car made of jelly, and the star is at the wheel. */
  navigate({ w, star }) {
    star.act('driving');
    const wheel = x => `<g transform="translate(${x} 118)">${inked(oval(0, 0, 29), 'pupil', 9)}${inked(oval(0, 0, 14), 'c2', 5)}${stroke('M-10,0H10M0,-10V10', 5)}</g>`;
    const all = name('clip'), body = 'M10,106C0,98 -2,60 8,50C16,40 34,38 46,44C62,54 84,56 108,54H222C262,54 330,60 346,78C356,90 354,108 342,114H26C18,114 14,112 10,106Z';
    const wide = star.wide.to * 1.24, foot = star.point(208, 408);
    from(prop(`${stroke('M34,44L18,-14', 7)}${inked('M18,-14C-6,-26 -18,-8 -40,-18L-34,18C-12,26 4,10 26,20Z', 'c2', 7)}${stroke('M246,62L228,22', 10)}${inked(oval(224, 20, 10, 22), 'pupil', 6)}`
      + `${inked('M252,60C262,30 276,16 296,12L300,22C286,30 280,44 278,62Z', 'c3', 7)}${clip(all, body)}${inked(body, 'c4', 12)}<g clip-path="url(#${all})">${flat('M-10,92H360V130H-10Z', 'shade')}</g>${inked(oval(338, 84, 11, 13), 'piped', 7)}${stroke('M24,60C34,52 46,56 60,62', 8, 'shine')}`
      + `${stroke('M150,68V104', 6)}${stroke('M166,78H184', 7)}${inked('M-6,104C-12,104 -14,112 -6,113L14,114L16,103Z', 'glove', 6)}${wheel(76)}${wheel(278)}`, '-30 -30 400 180', foot.x, foot.y - wide * 0.205, wide), -w * 0.5);
    play('toot');
  },

  /** The note is on its pad, and the pad is stuck well and truly: on the star. */
  note({ star }) {
    star.act('proud');
    star.puppet.pin(`<g transform="translate(286 268) rotate(9) scale(.94) translate(-98 -90)">${notepad}</g>`);
    play('stamp');
  },

  /** A thread of liquorice, slurped straight off the reel like spaghetti. */
  thread({ w, h, box, star }) {
    star.act('slurping');
    const tall = h > w, wide = star.wide.to, [mx, my] = star.puppet.figure.mouth, lips = star.point(mx + 8, my - 2), r = tall ? wide * 0.22 : box.h * 0.52;
    const reel = tall ? { x: w - r * 1.15, y: star.y.to - r * 0.7 } : { x: box.x + box.w * 0.7, y: box.y + box.h * 0.46 }, end = { x: reel.x, y: reel.y + r * 0.76 }, sag = tall ? wide * 0.3 : box.y + box.h - lips.y;
    const d = `M${lips.x},${lips.y}C${lips.x + (end.x - lips.x) * 0.16},${lips.y + sag * 1.25} ${lips.x + (end.x - lips.x) * 0.6},${end.y + r * 0.1} ${end.x},${end.y}`;
    prop('', '0 0 1 1', 0, 0, 0).innerHTML = `<svg width="1" height="1">${['stroke ink', 'stroke c1', 'stroke twist'].map((c, i) => `<path class="${c}" d="${d}" stroke-width="${[22, 13, 4][i] * wide / 260}"/>`).join('')}</svg>`;
    from(prop(`${inked(oval(80, 80, 72), 'pupil', 10)}${stroke('M80,80C80,66 100,68 98,84C96,104 60,102 60,78C60,46 118,46 118,84C118,126 40,126 40,78C40,24 138,24 138,84', 9, 'c1')}${flat(oval(62, 40, 6, 8), 'shine')}`, '0 0 160 160', reel.x, reel.y, r * 2), w * 0.4);
    play('slurp');
  },

  /** The rooster has something better to do with his beak. Hush now. */
  alarm({ box, star }) {
    star.act('hushing');
    const stage = prop('', '0 0 1 1', box.x + box.w * 0.52, box.y + box.h * 0.36, box.h * 1.4);
    friend(stage, 'rooster', 'sucking').svg.querySelector('.beak').insertAdjacentHTML('beforeend', `${stroke('M206,146L262,182', 12)}${stroke('M206,146L262,182', 5, 'glove')}${inked(oval(284, 196, 38), 'c4', 9)}${stroke('M284,196C284,186 298,188 296,200C294,212 272,210 274,194', 8, 'glove')}`);
    up(stage);
  },

  /** Gemini means the twins. */
  gemini({ box }) {
    const size = box.h * 1.12;
    [-1, 1].forEach(side => {
      const holder = prop('', '0 0 1 1', box.x + box.w * 0.5 + side * size * 0.42, box.y + box.h * 0.46, size), twin = document.createElement('div');
      holder.append(twin);
      if (side > 0) twin.style.scale = '-1 1';
      friend(twin, 'cherry', 'five');
      from(holder, side * box.w * 0.7);
    });
  },

  /** For anything else: a bunch of balloons, and off the ground it goes. */
  other({ star }) {
    star.act('aloft');
    const one = (colour, x, y, turn) => `<g transform="translate(${x} ${y}) rotate(${turn})">${inked('M50,6C84,6 98,34 94,64C90,96 66,116 54,120L60,132H40L46,120C32,116 8,96 6,64C2,34 16,6 50,6Z', colour, 8)}${stroke('M24,54C24,36 32,26 42,22', 8, 'shine')}</g>`;
    star.puppet.pin(`${stroke('M46,112C40,64 20,30 14,4M46,112C52,60 60,20 62,-30M46,112C62,70 92,30 106,2', 5)}${one('c3', -42, -118, -12)}${one('c2', 66, -120, 12)}${one('c4', 10, -164, 0)}`);
    play('whoosh');
  },
};

/** Those who have the floor under the bubble to themselves: the guests make room. (Upright, the thread is beside the star.) */
const onStage = ['music', 'thread', 'alarm', 'gemini'];

let shown = null;

/** `about` is { w, h, box: where there is room under the bubble, star }. */
export const gag = (kind, about) => {
  clear();
  shown = about.star;
  gags[kind in gags ? kind : 'other'](about);
  document.body.toggleAttribute('data-stage', onStage.includes(kind) && (kind !== 'thread' || about.w > about.h));
};

/** Before that, while the note is read out, the star has the pad in its hand. */
export const reading = star => {
  clear();
  shown = star;
  star.act('noting');
  star.puppet.pin(`<g transform="translate(94 292) rotate(-10) scale(.74) translate(-98 -90)">${notepad}</g>`);
};

export const clear = () => {
  if (!shown) return;
  shown.puppet.unpin();
  shown = null;
  document.body.removeAttribute('data-stage');
  [...layer.children].forEach(depart);
};
