// The other side of the sheet: the playlists and the owner's buttons, the song, what was asked for before, and the other themes.
import { $, changed, entry, escape, fillRow, fit, fitLabels, nextSheet, tile } from './small.js';

const { car } = window;
const TABS = [['buttons', 'star', 'Buttons'], ['song', 'music', 'Song'], ['recent', 'clock', 'Recent'], ['themes', 'theme', 'Themes'], ['', 'close', 'Close']];
let isOpen = false;
let on = 'buttons';
let turned = 0;     // how many pages on
let redraw = null;

export const open = () => isOpen;
export const shut = () => { isOpen = false; };

export function begin(draw) {
  redraw = draw;
  $('tabs').innerHTML = TABS.map(([page, icon, label]) => `<button data-page="${page}">${car.icon(icon)}${label}</button>`).join('');
  $('tabs').addEventListener('click', e => {
    const tab = e.target.closest('button');
    if (!tab) return;
    if (tab.dataset.page) turnTo(tab.dataset.page); else { shut(); redraw(); }
  });
  $('more').addEventListener('click', e => { if (e.target.closest('[data-turn]')) turnTo(on, turned + 1); });
  $('unfold').addEventListener('click', () => { isOpen = true; turnTo('buttons'); });
}
function turnTo(page, pages = 0) { on = page; turned = pages; redraw(); }

const lists = {
  buttons: ({ shortcuts }) => [{ icon: 'music', label: 'Playlists', say: 'show my playlists' }, ...shortcuts].map(tile),
  recent: ({ recent }) => recent.map(entry),
  themes: ({ themes }) => themes.map(theme => nextSheet(theme.name, theme, 'theme', theme.id)),
};
/** How many of each there is room for: in the car, beside a map, and on the phone. */
const ROOM = { buttons: [16, 6, 10], recent: [5, 3, 6], themes: [9, 6, 10] };

const song = ({ title, artist, app, playing }) => `<div class="cover">${car.icon('music')}</div><div class="name"><b>${escape(title)}</b></div><p>${escape(artist || app || '')}</p>
  <div class="keys">${[['previous', 'Previous'], ['toggle', playing ? 'Pause' : 'Play'], ['next', 'Next']].map(([what, label]) => `<button class="plate${what === 'toggle' ? ' solid' : ''}" data-act="media" data-with="${what}" aria-label="${label}">${car.icon(label.toLowerCase())}</button>`).join('')}</div>`;

/** The cover, or the app's own icon where there is none or it doesn't load. */
function cover(place, [first, ...rest]) {
  if (!first) return;
  const picture = new Image();
  picture.src = first;
  picture.className = 'cover';
  picture.alt = '';
  picture.onerror = () => { picture.replaceWith(place); cover(place, rest); };
  place.replaceWith(picture);
}

export function show(state) {
  if (!isOpen) return;
  const { media } = state, page = $('page');
  if (on === 'song' && !media) on = 'buttons';     // it has just ended
  if (!changed('more', [on, turned, state.shortcuts, state.recent, state.themes, state.theme, media && [media.title, media.artist, media.app, media.art, media.appIcon, media.playing], innerWidth, innerHeight])) return;
  for (const tab of $('tabs').children) {
    tab.ariaSelected = tab.dataset.page === on;
    tab.hidden = tab.dataset.page === 'song' && !media;
  }
  page.dataset.on = on;
  if (on === 'song') {
    page.innerHTML = song(media);
    cover(page.querySelector('.cover'), [media.art, media.appIcon].filter(Boolean));
    fit(page.querySelector('b'), 4.6, 2.8);
    return;
  }
  const isTall = innerWidth < innerHeight, list = lists[on](state), room = ROOM[on][!isTall ? 0 : innerWidth / innerHeight > .6 ? 1 : 2];
  // What there is no room for is on the next page, and after the last one comes the first.
  const each = room - 1, from = turned % Math.ceil(list.length / each) * each;
  const shown = list.length > room ? [...list.slice(from, from + each), `<button class="tile" data-turn><span>Next page</span></button>`] : list;
  page.innerHTML = shown.join('') || '<p>Nothing yet.</p>';
  const { length } = shown, across = on === 'recent' ? 1 : isTall ? 2 : length > 9 ? 4 : length > 4 || length === 3 ? 3 : 2;
  page.style.setProperty('--across', across);
  // No holes: the way to the playlists is as wide as the others leave it, and on another page the last one is.
  if (on === 'buttons' && !from) page.firstElementChild.style.gridColumn = `span ${across - (length - 1) % across}`; else fillRow(page, across);
  fitLabels(page.querySelectorAll(':is(.tile, .next) > span'));
}
