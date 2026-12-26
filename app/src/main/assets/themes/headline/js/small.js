// Small things that every scene needs.
import { print } from './poster.js';
import { curly } from './words.js';
import { small, firm } from './faces.js';

export const $ = id => document.getElementById(id);

/** Sets it only if it is new, so that nothing is drawn twice. */
export const say = (el, text) => { const t = curly(text); if (el.textContent !== t) el.textContent = t; };

/** Shows the picture at this address, or nothing if there is none. */
export function picture(img, at) {
  img.hidden = !at;
  if (at && img.getAttribute('src') !== at) img.setAttribute('src', at);
}

/** A word that fills the width of its place, and stands on its bottom. */
export const word = (el, text, type, how = {}) => print(el, text, { ...type, face: small(type.face), most: 1, foot: true, flat: true, least: 0, ...how });

/** The word in the dot, and what the dot does. */
export function dot(text, act, type) {
  const el = $('dot');
  if (act) el.dataset.act = act; else delete el.dataset.act;
  el.firstElementChild.hidden = !text;
  if (text) print(el.firstElementChild, text, { ...type, face: firm(type.face), most: 1, align: 'centre', middle: true, flat: true, least: 0 });
}
