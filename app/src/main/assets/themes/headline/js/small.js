// Small things that every scene needs.
import { print } from './poster.js';
import { curly } from './words.js';
import { small, firm } from './faces.js';

export const $ = id => document.getElementById(id);

/** What there is in this picture, by id. Everything else is gone. */
export function reveal(...ids) {
  const there = el => !!el.id && ids.includes(el.id);
  for (const el of document.querySelectorAll('#poster > *, #ways > *, #answers, #more')) el.toggleAttribute('hidden', !there(el) && ![...el.children].some(there));
}

/** Sets it only if it is new, so that nothing is drawn twice. */
export const say = (el, text) => { const t = curly(text); if (el.textContent !== t) el.textContent = t; };

/** Shows the picture at this address, or nothing if there is none. */
export function picture(img, at) {
  img.hidden = !at;
  if (at && img.getAttribute('src') !== at) img.setAttribute('src', at);
}

/** A word that fills the width of its button. */
export const word = (button, text, type) => print(button.firstElementChild, text, { ...type, face: small(type.face), most: 1, foot: true, flat: true, least: 0 });

/** The word in the dot, and what the dot does. */
export function dot(text, act, type) {
  const el = $('dot');
  if (act) el.dataset.act = act; else delete el.dataset.act;
  print(el.firstElementChild, text, { ...type, face: firm(type.face), most: 1, align: 'centre', middle: true, flat: true, least: 0 });
}
