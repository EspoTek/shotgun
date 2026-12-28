// Behind More: what can be asked for, the song, the log and the themes. Its pages are down the left, and the open one is beside them.
import { $, fill, h } from './dom.js';

/** The least a key is wide with a picture and a word on it, and high, and what is between two, in pixels of the picture. */
const WIDE = 100, HIGH = 38, GAP = 6;

/** The page that is open: 'ask', 'song', 'log', 'themes', or null when More is shut. `lot` counts on where one page can't hold all its keys. */
let leaf = null, lot = 0;
export const isOpen = () => leaf !== null;
export const shut = () => { leaf = null; };
/** What is open, for telling one picture from the next. */
export const where = () => `${leaf} ${lot}`;

const key = (about, picture, words) => h('button', { box: 'plain', ...about }, picture, h('div', { room: '' }, h('b', { fit: '15 10' }, words)));

/** Keys in as few columns as have room for all of them. If none has, there is a last key that leads to the rest. */
const keys = (all, pixel) => {
  const el = $('#keys'), fits = (size, least) => Math.max(1, Math.floor((size / pixel + GAP) / (least + GAP)));
  const down = fits(el.clientHeight, HIGH), most = fits(el.clientWidth, WIDE), fitsAll = all.length <= down * most, each = down * most - 1;
  const lots = fitsAll ? 1 : Math.ceil(all.length / each);
  lot %= lots;
  const some = fitsAll ? all : all.slice(lot * each, (lot + 1) * each), across = Math.min(most, Math.ceil(all.length / down));
  // What comes first has a row for itself if that leaves no gap at the end.
  const first = leaf === 'ask' && fitsAll && across > 1 && all.length % across === 1;
  el.style.setProperty('--across', across);
  el.style.setProperty('--down', fitsAll ? Math.ceil((all.length + (first ? across - 1 : 0)) / across) : down);
  fill(el, [leaf, some, first, lots], () => {
    const made = some.map(({ about, picture, words }) => key(about, picture(), words));
    if (first) made[0].classList.add('first');
    if (lots > 1) made.push(h('button', { box: 'plain', turn: leaf, lot: lot + 1 }, h('i', { item: 'onward' }), h('div', { room: '' }, h('b', { fit: '15 10' }, 'More'))));
    return made;
  });
};

const item = name => () => h('i', { item: name });
const asks = ({ shortcuts }) => [
  { about: { do: 'say', arg: 'show my playlists' }, picture: item('music'), words: 'Playlists' },
  ...shortcuts.map(({ icon, label, say }) => ({ about: { do: 'say', arg: say }, picture: item(icon), words: label })),
];
/** A theme shows its own colours. */
const themes = ({ themes, theme }) => themes.map(({ id, name, swatch }) => ({
  about: { do: 'theme', arg: id, box: id === theme.id ? 'main' : 'plain' }, words: name,
  picture: () => h('span', { class: 'swatch' }, ...swatch.map(colour => { const i = h('i'); i.style.background = colour; return i; })),
}));

/** One line of the log: what it was about, and who. Only what went wrong has a mark, so that it stands out. */
const done = ({ kind, label, subject, text, ok }) => h('div', {}, h('i', { item: kind }),
  h('div', { room: '' }, h('b', { fit: '15 10' }, subject && text && text !== subject ? `${subject}: ${text}` : subject || text || label)),
  !ok && h('i', { item: 'close' }));

const log = ({ recent }) => {
  const el = $('#log');
  fill(el, [recent, el.clientWidth, el.clientHeight], () => (recent.length ? recent.map(done) : [h('div', { class: 'none', room: '' }, h('b', { fit: '20 10' }, 'Nothing yet.'))]));
  while (el.children.length > 1 && el.scrollHeight > el.clientHeight + 1) el.lastElementChild.remove();
};

export const show = (state, pixel) => {
  if (leaf === 'song' && !state.media) leaf = 'ask';
  $('#keys').hidden = leaf !== 'ask' && leaf !== 'themes';
  $('#player').hidden = leaf !== 'song';
  $('#log').hidden = leaf !== 'log';
  for (const tab of document.querySelectorAll('#more nav button:not(:last-child)')) if (tab.dataset.turn === leaf) tab.dataset.box = 'main'; else delete tab.dataset.box;
  if (leaf === 'log') log(state); else if (leaf !== 'song') keys((leaf === 'ask' ? asks : themes)(state), pixel);
};

/** Its pages are this theme's own affair. `turned` is called when another one is open. */
export const listen = turned => document.addEventListener('click', e => {
  const to = e.target.closest('[data-turn]');
  if (!to) return;
  leaf = to.dataset.turn === 'home' ? null : to.dataset.turn;
  lot = Number(to.dataset.lot || 0);
  turned();
});
