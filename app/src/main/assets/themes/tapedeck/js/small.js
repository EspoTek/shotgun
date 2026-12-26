// Small things used everywhere.

const signs = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
/** Text made safe to put in HTML: titles and messages can hold anything. */
export const escape = text => String(text).replace(/[&<>"']/g, c => signs[c]);

const seen = new Map();
/** Whether this is different from the last time it was asked under that name. */
export function changed(name, value) {
  const text = JSON.stringify(value);
  if (seen.get(name) === text) return false;
  seen.set(name, text);
  return true;
}
export const forget = () => seen.clear();

/** Makes the text of `el` as big as goes in `high` pixels, from `most` down to `least`. What doesn't go in even then is cut off with three dots. */
export function fit(el, most, least, high) {
  const goes = size => Math.max(1, Math.floor(high / (size * 1.06) + .02));     // how many lines
  el.style.overflowWrap = '';
  el.style.display = 'block';
  let size = most, whole;
  for (; ; size = Math.max(least, size * .94)) {
    el.style.fontSize = `${size}px`;
    if (size <= least) el.style.overflowWrap = 'anywhere';
    whole = Math.round(el.offsetHeight / (size * 1.06)) <= goes(size) && el.scrollWidth <= el.clientWidth + 1;
    if (whole || size <= least) break;
  }
  el.style.overflow = whole ? 'visible' : '';     // so that the tails of the last line aren't cut off
  el.style.display = '';
  el.style.webkitLineClamp = goes(size);
  return size;
}

/** An app's own icon in an <img>, as it is, or nothing there when there is none or it can't be had. */
export function picture(img, src) {
  img.hidden = !src;
  img.onerror = () => { img.hidden = true; };
  if (src && img.getAttribute('src') !== src) img.src = src;
}
