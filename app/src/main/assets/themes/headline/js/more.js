// What isn't at home, a page at a time: the playlists and the owner's buttons, the song, what was asked for before, and the
// other themes. The word that opened it goes on to the next page, and the dot is the way home.
import { print } from './poster.js';
import { escape, curly, short } from './words.js';
import { firm } from './faces.js';
import { edition } from './fit.js';
import { $, reveal, say, picture, word, dot } from './small.js';
import { pair, columns } from './talk.js';

let page = null;     // the name of the one that is open; null: it is shut
let names = [];      // of all there are

export const open = () => page !== null;
export const shut = () => { page = null; };

/** Whether this tap was about these pages: opening them, the next one, or back home. */
export function tap(el) {
  if (el.id === 'rest') page = open() ? names[(names.indexOf(page) + 1) % names.length] : 'buttons 1';
  else if (open() && el.id === 'dot') shut();
  else return false;
  return true;
}

const button = (act, arg, wide) => `<button class="word${wide ? ' wide' : ''}" data-act="${act}" data-with="${escape(arg)}"><span class="set"></span></button>`;
const parts = (list, most) => Array.from({ length: Math.ceil(list.length / most) }, (_, i) => list.slice(i * most, (i + 1) * most));

/** Every page there is something for: [its name, what draws it]. */
function pages(el, { shortcuts, media, recent, themes, night }, type) {
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize), rows = tall => Math.floor(el.clientHeight / (tall * rem) + .05);
  const across = document.documentElement.dataset.orient === 'portrait' ? 2 : 3, down = rows(11.2), places = across * down;
  const buttons = [
    { label: 'Playlists', act: 'say', arg: 'show my playlists', wide: true },
    ...shortcuts.map(s => ({ label: s.label, act: 'say', arg: s.say })),
  ];
  const lay = items => {
    el.innerHTML = items.map(({ act, arg, wide }) => button(act, arg, wide)).join('');
    el.style.setProperty('--across', across);
    el.style.setProperty('--down', Math.min(down, Math.max(3, Math.ceil((items.length + (items[0].wide ? 1 : 0)) / across))));
    items.forEach(({ label }, i) => word(el.children[i], label, type));
  };
  // The first page has one fewer, because the playlists take two places.
  return [
    ...[buttons.slice(0, places - 1), ...parts(buttons.slice(places - 1), places)].map((items, i) => [`buttons ${i + 1}`, () => lay(items)]),
    ...(media ? [['song', () => song(el, media, type)]] : []),
    ...(recent.length ? [['earlier', () => earlier(el, recent.slice(0, Math.max(1, rows(8.8))))]] : []),
    ...parts(themes, 2 * rows(8.4)).map((some, i) => [`themes ${i + 1}`, () => stripes(el, some, night, type)]),
  ];
}

function song(el, { title, app, artist, art, appIcon, playing }, type) {
  el.innerHTML = `<img alt=""><b class="set"></b><p></p>${['previous', 'toggle', 'next'].map(what => button('media', what)).join('')}`;
  const [cover, name, by, ...words] = el.children;
  picture(cover, art || appIcon);
  say(by, artist || '');
  print(name, short(title || app || 'Playing', 60), { ...type, face: firm(type.face), most: 4, least: type.least * 1.5 });
  ['Back', playing ? 'Pause' : 'Play', 'Next'].forEach((label, i) => word(words[i], label, type));
}

function earlier(el, recent) {
  el.innerHTML = recent.map(({ text, subject, label, ok }) => {
    const what = text || subject || label;
    return `<p${ok ? '' : ' class="lost"'}><b>${escape(curly(what))}</b><span>${escape(what === label ? '' : label)}</span></p>`;
  }).join('');
}

function stripes(el, themes, night, type) {
  el.innerHTML = themes.map(t => {
    const [paper, ink] = pair(t.swatch, night);
    return `<button class="row" data-act="theme" data-with="${escape(t.id)}" style="background:${paper};color:${ink}"><span class="set"></span></button>`;
  }).join('');
  el.style.setProperty('--across', columns(el, themes.length));
  themes.forEach((t, i) => print(el.children[i].firstChild, short(t.name, 30), { ...type, most: 2, middle: true }));
}

let drawn = '';
export function show(state, type) {
  const el = $('more');
  reveal('more', 'dot', 'rest');
  dot('Home', null, type);
  word($('rest'), 'More', type);
  const all = pages(el, state, type);
  names = all.map(([name]) => name);
  if (!names.includes(page)) page = names[0];     // the song is over, or the screen has turned
  // Drawn only when something on it is new. How far the song is, isn't on it.
  const now = JSON.stringify([edition, page, state.shortcuts, { ...state.media, position: 0, at: 0 }, state.recent, state.themes, state.night, type, innerWidth, innerHeight]);
  if (now === drawn) return;
  drawn = now;
  el.className = page.split(' ')[0];
  el.removeAttribute('style');     // how many stood beside each other on the last page
  all.find(([name]) => name === page)[1]();
}
