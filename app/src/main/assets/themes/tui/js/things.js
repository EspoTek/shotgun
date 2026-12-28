// What Shifty has on, or holds: headphones while there is music, and the notepad that a note was just written on.
//
// They are a layer of their own, painted over him in the colours of the phosphor. His own pixels stay as they are.
import { HEIGHT, PAD } from './pose.js';

/** One character per pixel: 'I' the ink, 'i' the same but behind him, 'W' paper, 'o' what is dark on either. */
const COLOURS = { I: '--loud', i: '--loud', W: '--sheet', o: '--pencil' };

const PHONES = [
  '...IIIIII....',
  '.ii......II..',
  '.i........I..',
  '.i........I..',
  '.i........I..',
  'iii......III.',
  'iii.....IIIII',
  'ii......IIoII',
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

/** Where the headphones start, down from the top of him: over his ears, wherever these are. On his back he has thrown them off. */
const phonesTop = ({ down = false }) => (down ? 1 : -2);

/** How many pixels high he is in a pose with them on. */
export const tallInPhones = (pose) => HEIGHT - PAD.top - phonesTop(pose);

/** Paints them over him. `phones` is whether he has those on; `pad` is [x, y] of the notepad's corner, counted from his own as in tapir-pixels.js. */
export function paintThings(context, { phones = false, pad = null }, pose) {
  const look = getComputedStyle(document.documentElement);
  const put = (rows, left, top) =>
    rows.forEach((row, y) =>
      [...row].forEach((p, x) => {
        if (p === '.') return;
        context.globalCompositeOperation = p === 'i' ? 'destination-over' : 'source-over';
        context.fillStyle = look.getPropertyValue(COLOURS[p]);
        context.fillRect(PAD.left + left + x, PAD.top + top + y, 1, 1);
      }),
    );
  if (phones && !pose.over) put(PHONES, 4, phonesTop(pose));
  if (pad) put(NOTEPAD, ...pad);
  context.globalCompositeOperation = 'source-over';
}
