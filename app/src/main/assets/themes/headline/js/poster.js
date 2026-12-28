// Puts letters into an element so that they fill it.
import { compose, edition, TIME, AIR } from './fit.js';
import { escape, curly, short, capitals, tied, breakable } from './words.js';

const LONG = 64;     // letters. A longer text is read, not looked at, so it keeps its small letters.

export const cased = (text, caps, always = false) => tied(caps && (always || text.length <= LONG) ? capitals(curly(text)) : curly(text));

/** The lines as js/fit.js has worked them out, as HTML. The box of each is its ink: the little room a letter has on its left hangs out of it. */
export function lines(found, face, { drop = 0 } = {}) {
  const px = n => `${n.toFixed(2)}px`;
  // Its dots are as wide as it is, so what is put between the letters goes beside it, and not into it.
  const colon = space => `<i class="colon" style="letter-spacing:0;margin:0 calc(${AIR}em + ${px(space)}) 0 ${AIR}em">:</i>`;
  return found.lines.map(({ text, x, y, size, width, weight, space = 0, ink, long }) => {
    const tall = face.cap * size, top = drop + y - tall;
    const letters = text.split(TIME).map((piece, i) => (i % 2 ? colon(space) : escape(piece))).join('');
    return `<span class="line" style="left:${px(ink)};top:${px(top)};width:${px(long)};text-indent:${px(x - ink)};font-size:${px(size)};line-height:${px(tall)};font-stretch:${width.toFixed(2)}%;font-weight:${weight}${space ? `;letter-spacing:${px(space)}` : ''}">${letters}</span>`;
  }).join('');
}

/** Shortens the text until none of its letters come out smaller than `least` px. `set` sets a text. */
function largest(text, least, set) {
  let found = set(text);
  for (let less = text; less.length > 16 && Math.min(...found.lines.map(l => l.size)) < least;) {
    less = short(less, Math.floor(less.length * .86));
    found = set(less);
  }
  return found;
}

/**
 * Fills `el` with `text`. `how` goes to compose() in js/fit.js, and has besides:
 *   face    the letters
 *   caps    whether they are to be capitals
 *   foot    whether the text stands on the bottom of the space rather than hangs from its top
 *   middle  whether it stands in the middle of it
 * If the letters would come out smaller than `least`, the text is cut short until they don't.
 * Gives what compose() found, or null if there is no space at all.
 */
export function print(el, text, how) {
  const { clientWidth: width, clientHeight: height } = el;
  if (!width || !height) { el.replaceChildren(); el.__key = null; return null; }
  const key = JSON.stringify([edition, text, width, height, how]);
  if (el.__key === key) return el.__found;
  const { face, caps, foot, middle, least = 0 } = how;
  const set = t => compose(t, { width, height }, face, how);
  let found = largest(text, least, t => set(cased(t, caps)));
  // A word as long as a whole line is broken anywhere.
  if (/\S{17}/.test(text) && found.height < height * .82) {
    const other = set(breakable(cased(text, caps)));
    if (other.height > found.height * 1.15) found = other;
  }
  el.setAttribute('aria-label', text);
  const drop = (height - found.height) * (foot ? 1 : middle ? .5 : 0);
  el.innerHTML = lines(found, face, { drop });
  el.__key = key;
  el.__found = found;
  return found;
}
