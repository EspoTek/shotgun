// What the star has with it: something for what was done, the pad while a note is read out, and the clock when the
// alarm rings. It is pinned to the star itself, so there is still one picture. `clear` takes it away.
import { alarmClock, notepad } from './figures.js';
import { inked, flat, stroke, oval, clip, name } from './ink.js';
import { play } from './sound.js';

const props = {
  /** The message is on its way: a paper plane, and the star rides it. */
  message(star) {
    star.act('surfing');
    star.puppet.pin(`${inked('M8,352L436,350L176,414L44,412Z', 'piped', 11)}${inked('M44,412L436,350L132,466L112,424Z', 'c3', 11)}${inked('M-30,430L44,410L436,350L128,424Z', 'piped', 11)}`, 'under');
    play('whoosh');
  },

  /** A book, wide open in the star's hands. */
  bible(star) {
    star.act('reading');
    const page = `${inked('M160,150C120,126 60,126 14,142L14,34C60,18 120,18 160,44Z', 'piped', 9)}${stroke('M38,58C70,50 106,52 134,66M38,80C70,72 106,74 134,88M38,102C70,94 106,96 134,110', 6, 'shade')}`;
    star.puppet.pin(`<g transform="translate(200 312) scale(1.1) translate(-160 -92)">`
      + `${inked('M4,46L160,58L316,46L318,160L160,172L2,160Z', 'c1', 11)}${page}<g transform="translate(320 0) scale(-1 1)">${page}</g>${inked('M196,40L218,34L216,96L206,84L196,98Z', 'c3', 5)}`
      + `${inked('M-14,96C-18,84 2,76 22,82C36,86 38,100 24,104C6,110 -10,108 -14,96Z', 'glove', 8)}${inked('M334,96C338,84 318,76 298,82C284,86 282,100 296,104C314,110 330,108 334,96Z', 'glove', 8)}</g>`, 'over');
    play('glow');
  },

  /** It dances, with its headphones on (js/main.js), as it will at home. */
  music(star) { star.act('dance'); },

  /** A car made of jelly, and the star is at the wheel. */
  navigate(star) {
    star.act('driving');
    const wheel = x => `<g transform="translate(${x} 118)">${inked(oval(0, 0, 29), 'pupil', 9)}${inked(oval(0, 0, 14), 'c2', 5)}${stroke('M-10,0H10M0,-10V10', 5)}</g>`;
    const all = name('clip'), body = 'M10,106C0,98 -2,60 8,50C16,40 34,38 46,44C62,54 84,56 108,54H222C262,54 330,60 346,78C356,90 354,108 342,114H26C18,114 14,112 10,106Z';
    star.puppet.pin(`<g transform="translate(208 306) scale(1.24) translate(-170 -60)">${stroke('M34,44L18,-14', 7)}${inked('M18,-14C-6,-26 -18,-8 -40,-18L-34,18C-12,26 4,10 26,20Z', 'c2', 7)}${stroke('M246,62L228,22', 10)}${inked(oval(224, 20, 10, 22), 'pupil', 6)}`
      + `${inked('M252,60C262,30 276,16 296,12L300,22C286,30 280,44 278,62Z', 'c3', 7)}${clip(all, body)}${inked(body, 'c4', 12)}<g clip-path="url(#${all})">${flat('M-10,92H360V130H-10Z', 'shade')}</g>${inked(oval(338, 84, 11, 13), 'piped', 7)}${stroke('M24,60C34,52 46,56 60,62', 8, 'shine')}`
      + `${stroke('M150,68V104', 6)}${stroke('M166,78H184', 7)}${inked('M-6,104C-12,104 -14,112 -6,113L14,114L16,103Z', 'glove', 6)}${wheel(76)}${wheel(278)}</g>`, 'in front');
    play('toot');
  },

  /** The note is on its pad, and the pad is stuck on the star. */
  note(star) {
    star.act('proud');
    star.puppet.pin(`<g transform="translate(286 268) rotate(9) scale(.94) translate(-98 -90)">${notepad}</g>`);
    play('stamp');
  },
};

/** When something is done. What has nothing of its own gets a jump for joy. */
export const done = (star, kind) => { clear(star); if (kind in props) props[kind](star); else star.act('done'); };

/** Before that, while the note is read out, the star has the pad in its hand. */
export const reading = star => {
  clear(star);
  star.act('noting');
  star.puppet.pin(`<g transform="translate(94 292) rotate(-10) scale(.74) translate(-98 -90)">${notepad}</g>`);
};

/** The alarm: a clock, held up to be seen, and it rings. */
export const ringing = star => {
  clear(star);
  star.act('ringing');
  star.puppet.pin(`<g transform="translate(200 318) scale(.74)">${alarmClock}</g>`);
};

export const clear = star => star.puppet.unpin();
