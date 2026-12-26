// What the key "More" brings: all the owner's keys, what was asked for before, and the themes. One of them at a time,
// chosen with three keys of which one is down, as on a radio.
import { cap, key, shrink } from './keys.js';
import { changed, escape, fit } from './small.js';

const { car } = window;
const root = document.documentElement;
const more = document.getElementById('more');
const tabs = document.getElementById('tabs');
const PAGES = { keys: ['star', 'Keys'], recent: ['clock', 'Recent'], themes: ['theme', 'Themes'] };

let page = null;     // which of them is up
let from = 0;        // where in a list too long for one screen

export const open = () => !!page;
export const shut = () => { page = null; };
/** Does what a key of these pages asks for. Whether it was one. */
export function press(act, arg) {
  if (act === 'more') [page, from] = ['keys', 0];
  else if (act === 'back') page = null;
  else if (act === 'page') [page, from] = [arg, 0];
  else if (act === 'on') from = Number(arg);
  else return false;
  return true;
}

/** How long ago, in as few letters as will do. */
export function ago(at) {
  const minutes = Math.round((Date.now() - at) / 60000);
  return minutes < 1 ? 'now' : minutes < 60 ? `${minutes} min` : minutes < 1440 ? `${Math.round(minutes / 60)} h` : `${Math.round(minutes / 1440)} d`;
}

/** The card from the box of the tape, with what was asked for written on its lines. */
export function inlay(el, recent, lines) {
  // A message is told by who it was to and what it said, the rest by either.
  const what = ({ kind, label, subject, text }) => (kind === 'message' && subject && text && subject !== text ? `${subject}: ${text}` : text || subject || label);
  el.innerHTML = recent.slice(0, lines).map(({ kind, ok, at, ...rest }) => `<p class="${ok ? '' : 'failed'}">${car.icon(kind)}<span>${escape(what({ kind, ...rest }))}</span><small>${ago(at)}</small></p>`).join('')
    || '<p class="none"><span>Nothing yet</span></p>';
}

const draw = {
  keys({ shortcuts }) {
    more.innerHTML = shortcuts.map(({ icon, label, say }) => key({ act: 'say', arg: say, sign: icon, word: label })).join('') || `<p class="plate">Add keys in the settings</p>${'<i class="blank"></i>'.repeat(6)}`;
    const many = shortcuts.length, upright = innerWidth < innerHeight;
    more.style.setProperty('--across', upright ? (many > 8 ? 3 : 2) : many > 6 ? 4 : 3);
    shrink(more);
  },
  recent({ recent }) {
    more.innerHTML = '<div class="inlay"></div>';
    inlay(more.firstChild, recent, Math.floor((more.clientHeight - 16) / 50));
  },
  themes({ themes, theme }) {
    const upright = innerWidth < innerHeight, across = innerWidth < 600 ? 1 : 2, down = Math.max(2, Math.floor((more.clientHeight - 8) / 88)), room = across * down;
    const shown = themes.length > room ? themes.slice(from, from + room - 1) : themes;
    more.style.setProperty('--across', across);
    more.innerHTML = shown.map(({ id, name, swatch }) => `<button class="case" data-act="theme" data-with="${escape(id)}"${id === theme.id ? ' aria-current="true"' : ''}><i>${swatch.map(c => `<u style="background:${escape(c)}"></u>`).join('')}</i><b>${escape(name)}</b></button>`).join('')
      + (themes.length > room ? key({ act: 'on', arg: from + room - 1 < themes.length ? from + room - 1 : 0, word: 'More themes' }) : '<i class="slot"></i>'.repeat(room - shown.length));
    more.querySelectorAll('.case b').forEach(name => fit(name, 34, 20, 40));
  },
};

export function show(state) {
  if (!page) return;
  if (changed('tabs', page)) tabs.innerHTML = `<button class="key" data-act="back" aria-label="Back">${cap('close', 'Close')}</button>` + Object.entries(PAGES).map(([id, [sign, word]]) => `<button class="key ${id === page ? 'down lit' : ''}" data-act="page" data-with="${id}">${cap(sign, word)}</button>`).join('');
  more.className = page;
  if (changed('page', [page, from, state.shortcuts, state.recent, state.themes, innerWidth, innerHeight, more.clientHeight, root.dataset.knobKeys, root.dataset.knobHand])) draw[page](state);
}
