// Small things used everywhere.

const signs = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
/** Text made safe to put in HTML: titles and messages can hold anything. */
export const escape = text => String(text).replace(/[&<>"']/g, c => signs[c]);

const seen = new Map();
/** Whether this is different from the last time it was asked under that name. */
export const changed = (name, value) => {
  const text = JSON.stringify(value);
  if (seen.get(name) === text) return false;
  seen.set(name, text);
  return true;
};

export const forget = (...names) => names.forEach(name => seen.delete(name));

const LEADING = 1.13;     // room enough that the tops of the first line left out don't show
const little = size => size - (size > 3 ? .3 : .15);

/** The biggest size, from `most` (rem) down to `smallest` (px) and each time as much `less`, at which `fits` is so; else the smallest, cut off after the lines that `high` pixels hold. Whether all of it is there. */
function shrink(el, most, smallest, less, high, fits) {
  const least = smallest / parseFloat(getComputedStyle(document.documentElement).fontSize);
  el.style.webkitLineClamp = '';
  el.style.lineHeight = '';
  const at = size => { el.style.fontSize = `${size}rem`; return fits(); };
  // Only a word that is too long at any size is broken.
  for (const wrap of ['normal', 'anywhere']) {
    el.style.overflowWrap = wrap;
    let size = Math.max(most, least);
    while (size > least && !at(size)) size = Math.max(least, less(size));
    if (at(size)) return true;
  }
  el.style.lineHeight = LEADING;
  el.style.webkitLineClamp = Math.max(1, Math.floor(high() / (parseFloat(getComputedStyle(el).fontSize) * LEADING)));
  return false;
}

/** Makes the text of `el` as big as the box it is in allows. */
export function fit(el, most, smallest, less = little) {
  const box = el.parentElement;
  return shrink(el, most, smallest, less, () => box.clientHeight, () => el.scrollHeight <= box.clientHeight + 1 && el.scrollWidth <= box.clientWidth + 1);
}

/** The same for `el` in `box`, which is as high as its words and may go down as far as `foot`, in pixels from the top. */
export function within(el, box, foot, most, smallest) {
  const { paddingTop, paddingBottom } = getComputedStyle(box);
  const high = () => foot - box.offsetTop - parseFloat(paddingTop) - parseFloat(paddingBottom);
  return shrink(el, most, smallest, little, high, () => el.scrollHeight <= high() + 1);
}

/** Drawings the app's own set doesn't have, in its manner. */
const drawings = {
  more: '<circle cx="48" cy="128" r="24"/><circle cx="128" cy="128" r="24"/><circle cx="208" cy="128" r="24"/>',
  back: '<path d="M156 44L72 128l84 84" fill="none" stroke="currentColor" stroke-width="34" stroke-linecap="round" stroke-linejoin="round"/>',
  cloud: '<path d="M72 212c-32 0-52-18-52-44 0-24 17-41 40-43 8-39 36-65 72-65 34 0 61 23 69 55 23 3 39 21 39 46 0 30-21 51-52 51z" fill="none" stroke="currentColor" stroke-width="24" stroke-linejoin="round"/>',
};
export const icon = name => (drawings[name] ? `<svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">${drawings[name]}</svg>` : window.car.icon(name));

/** Puts the first of `sources` that is really there in `box`, under its class. When none is, `otherwise` says what to do. */
export function picture(box, [first, ...rest], otherwise) {
  if (!first) { otherwise(); return; }
  const img = new Image();
  img.alt = '';
  img.onerror = () => { if (img.isConnected) picture(box, rest, otherwise); };
  img.src = first.at;
  box.className = first.as;
  box.replaceChildren(img);
}

/** The car sends a tap as down and up in one moment, too short to be seen, so what was tapped shows it for a while by itself. */
export const press = el => {
  el.classList.add('pressed');
  setTimeout(() => el.classList.remove('pressed'), 160);
};
