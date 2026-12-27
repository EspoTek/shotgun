// What Shifty has on, or holds: headphones while there is music, and the notepad that a note was just written on.
//
// They are a layer of their own, painted over him in the colours of the phosphor. His own pixels stay as they are.
import { PAD } from './pose.js';

/** One character per pixel: 'I' the ink, 'W' paper, 'o' what is dark on either. */
const COLOURS = { I: '--loud', W: '--sheet', o: '--pencil' };

const PHONES = [
  '...IIIIII....',
  '.II......II..',
  '.I........I..',
  '.I........I..',
  '.I........I..',
  'III......III.',
  'III.....IIIII',
  'II......IIoII',
  '........IIIII',
  '.........III.',
];
const NOTEPAD = [
  'IWIWIWIWI',
  'WWWWWWWWW',
  'WoooooooW',
  'WWWWWWWWW',
  'WooooWooW',
  'WWWWWWWWW',
  'WooooWWWW',
  'WWWWWWWWW',
];

/**
 * Paints them over him. `phones` is whether he has those on, over his ears and wherever these are when he lies `down`;
 * `pad` is [x, y] of the notepad's corner, counted from his own as in tapir-pixels.js.
 */
export function paintThings(context, { phones = false, pad = null }, { down = false, over = false } = {}) {
  const look = getComputedStyle(document.documentElement);
  const put = (rows, left, top) =>
    rows.forEach((row, y) =>
      [...row].forEach((p, x) => {
        if (p === '.') return;
        context.fillStyle = look.getPropertyValue(COLOURS[p]);
        context.fillRect(PAD.left + left + x, PAD.top + top + y, 1, 1);
      }),
    );
  // On his back he has thrown them off.
  if (phones && !over) put(PHONES, 4, down ? 1 : -2);
  if (pad) put(NOTEPAD, ...pad);
}
