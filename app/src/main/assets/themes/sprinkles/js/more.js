// What is behind "More": the playlists and the owner's buttons, the song, what was asked for before, and the other
// themes. One thing to a page, so that each can be large. The button to turn the page says what is on the next.
import { fit, narrow } from './fit.js';

const el = document.getElementById('more');
/** How many buttons go on a page. */
const MOST = 8;
let page = 0;
let drawn = '';             // what the page on screen was made from

const put = (tag, className, parent, text) => {
  const one = document.createElement(tag);
  one.className = className;
  if (text !== undefined) one.textContent = text;
  parent.append(one);
  return one;
};
const button = (parent, { icon, swatch, label, name, does }, kind = 'bean') => {
  const one = put('button', 'bean', parent);
  put('ink-shape', '', one).setAttribute('kind', kind);
  if (icon) put('i', '', one).innerHTML = car.icon(icon);
  if (swatch) put('i', 'swatch', one).style.background = `linear-gradient(105deg, ${swatch.map((c, k) => `${c} ${k / swatch.length * 100}% ${(k + 1) / swatch.length * 100}%`).join(', ')})`;
  if (label) put('span', '', one, label);
  if (name) one.ariaLabel = name;
  one.onclick = does;
  return one;
};

// --- the pages: each has a name, for the button that leads to it, and `fill` draws it

/** Buttons in as few rows as they go in. The first takes the place left over. */
const buttons = (name, all) => Array.from({ length: Math.ceil(all.length / MOST) }, (_, n) => {
  const some = all.slice(n * MOST, n * MOST + MOST);
  return {
    name: n ? 'More' : name, fill: to => {
      const grid = put('div', 'grid', to), across = some.length > 6 ? 4 : some.length > 4 ? 3 : some.length > 1 ? 2 : 1;
      grid.style.setProperty('--across', across);
      grid.style.setProperty('--upright', Math.min(2, across));
      some.forEach(one => button(grid, one));
      if (some.length % 2 && some.length > 1) grid.firstElementChild.classList.add('wide');
    },
  };
});

const song = (media, act) => ({
  name: 'Song', fill: to => {
    const all = put('div', 'player', to), words = put('div', 'words', all), title = put('b', '', words, media.title);
    if (media.artist) put('p', '', all, media.artist);
    const keys = put('div', 'keys', all);
    for (const [arg, icon, name] of [['previous', 'previous', 'Previous'], ['toggle', media.playing ? 'pause' : 'play', 'Play or pause'], ['next', 'next', 'Next']]) button(keys, { icon, name, does: () => act('media', arg) });
    fit(title, words, 64, 32);
  },
});

const before = recent => ({
  name: 'Earlier', fill: to => {
    const list = put('div', 'before', to);
    put('b', '', list, 'You asked for');
    recent.slice(0, 4).forEach(r => {
      const one = put('p', '', list);
      put('i', '', one).innerHTML = car.icon(r.ok ? r.kind : 'warning');
      put('span', '', one, r.text || r.subject || r.label);
    });
  },
});

const pages = (s, act) => [
  ...buttons('Playlists', [{ icon: 'music', label: 'Playlists', say: 'show my playlists' }, ...s.shortcuts].map(b => ({ icon: b.icon, label: b.label, does: () => act('say', b.say) }))),
  ...(s.media ? [song(s.media, act)] : []),
  ...(s.recent.length ? [before(s.recent)] : []),
  ...buttons('Themes', s.themes.filter(t => t.id !== s.theme.id).map(t => ({ swatch: t.swatch, label: t.name, does: () => act('theme', t.id) }))),
];

// --- opening, turning, closing

export const isOpen = () => 'more' in document.body.dataset;

export const draw = (s, act) => {
  // Only for something new: a button that is made again under a finger isn't pressed.
  const from = JSON.stringify([page, innerWidth, innerHeight, s.night, s.shortcuts, s.media && [s.media.title, s.media.artist, s.media.playing], s.recent, s.themes]);
  if (from === drawn) return;
  drawn = from;
  const all = pages(s, act);
  page %= all.length;
  const next = all[(page + 1) % all.length];
  el.textContent = '';
  all[page].fill(put('div', 'page', el));
  const turn = put('nav', '', el);
  if (all.length > 1) {
    const one = button(turn, { label: next.name, does: () => { page++; draw(car.state, act); } });
    one.classList.add('turn');
    put('i', '', one).innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="stroke" stroke="currentColor" stroke-width="5" d="M7,3L17,12L7,21"/></svg>';
  }
  button(turn, { icon: 'close', name: 'Close', does: close }, 'round').classList.add('close');
  el.querySelectorAll('.bean span').forEach(span => narrow(span, parseFloat(getComputedStyle(span).fontSize), 18));
};

export const open = (s, act) => { page = 0; document.body.dataset.more = ''; draw(s, act); };
export const close = () => { delete document.body.dataset.more; drawn = ''; };
