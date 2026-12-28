// Behind "more": the playlists, the owner's shortcuts, and the ways to the song, to what was asked for before, to the other
// themes and out. All of them are keys of one size on one page; what is behind the last ones has a page of its own.
import { ago, songOnly } from './copy.js';
import { cut, fit, goes, width, write } from './text.js';
import { grid } from './grid.js';
import { h } from './page.js';
import { icon } from './icon.js';
import { shifty } from './shifty.js';

/** What can be said to have something of the kind again. A message or a note isn't sent twice by a tap. */
const AGAIN = { music: (s) => `play ${s}`, bible: (s) => `play ${s}`, navigate: (s) => `navigate to ${s}` };

/** What each page shows of the state: when that changes, it is made again. */
const SHOWS = {
  all: ({ shortcuts, media, recent }) => [shortcuts, Boolean(media), recent.length > 0],
  song: ({ media }) => [media.title, media.artist, media.art, media.playing],
  recent: ({ recent }) => recent,
  themes: ({ themes, theme }) => [themes, theme.id],
};
/** The song can end while its page is up. */
const pageOf = (state, { page }) => (page === 'song' && !state.media ? 'all' : page);

export const menu = {
  name: 'menu',

  key: (state, about) => `menu ${pageOf(state, about)} ${about.from} ${JSON.stringify(SHOWS[pageOf(state, about)](state))}`,

  build(page, state, about) {
    page.up = () => shifty.go(null);
    ({ all, song, recent, themes })[pageOf(state, about)](page, state, about);
    return () => {};
  },
};

/** A key with a picture and a word on it. A long word is smaller, down to a point, and then cut: `wide` is how many cells the key is. */
function tile(name, label, about) {
  return (wide) => {
    const small = Math.max(0.8, Math.min(1, (wide - 2) / width(label)));
    return h('button.key.tile', about, icon(name), h('span', { style: { '--small': small } }, cut(label, Math.floor((wide - 2) / small))));
  };
}

function all({ el }, state, { from, showPage, closeMenu }) {
  const { shape, cols, rows } = grid;
  const tiles = [
    tile('music', 'Playlists', { do: 'say', arg: 'show my playlists' }),
    ...state.shortcuts.map((s) => tile(s.icon, s.label, { do: 'say', arg: s.say })),
    state.media && tile('play', 'Song', { tap: () => showPage('song') }),
    state.recent.length > 0 && tile('clock', 'Earlier', { tap: () => showPage('recent') }),
    tile('theme', 'Themes', { tap: () => showPage('themes') }),
    state.surface === 'phone' && tile('settings', 'Settings', { do: 'settings' }),
  ].filter(Boolean);
  // With the way back they make three rows, or four when there are many. Beside the map they go on another page instead.
  const across = { car: tiles.length < 12 ? 4 : 5, split: 2, tall: 3 }[shape];
  const most = across * Math.floor(rows / (shape === 'tall' ? 6 : 4.5));
  const shown = deal(tiles, from, most - 1);
  const down = Math.ceil((shown.now.length + 1 + (shown.next === null ? 0 : 1)) / across);
  el.classList.add('tiles');
  if (rows / down < 5.5) el.classList.add('low');
  el.style.setProperty('--across', across);
  el.style.setProperty('--down', down);
  el.append(back(closeMenu), ...shown.now.map((make) => make(cols / across)), ...onward(shown, (n) => showPage('all', n)));
}

/** As many of a list as there is room for, from the `from`th on, and where the next lot starts: null when that was all of them. */
function deal(list, from, room) {
  if (list.length <= room) return { now: list, next: null, left: 0 };
  const now = list.slice(from, from + room - 1);
  const end = from + now.length;
  // Round to the start again after the last of them.
  return { now, next: end < list.length ? end : 0, left: list.length - end };
}
const onward = ({ next, left }, go) => (next === null ? [] : [h('button.key.onward', { tap: () => go(next), 'aria-label': 'The rest' }, h('b.x2', {}, left ? `+${left}` : '↑'))]);
const back = (tap) => h('button.key.esc', { tap, 'aria-label': 'Back' }, h('b.x2', {}, 'esc'));

/** What is playing, with all that home leaves out. */
function song({ el }, { media }, { showPage }) {
  const { shape, cols, rows, key } = grid;
  const narrow = shape !== 'car';
  const high = rows - key * (shape === 'split' ? 2 : 1) - 1;
  const cover = media.art && shape !== 'split' && h('img.cover', { src: media.art, alt: '' });
  // A cover that doesn't load is no cover.
  if (cover) cover.addEventListener('error', () => cover.remove());
  const wide = cols - 1 - (cover && !narrow ? high * 2 + 2 : 0);
  const [title, artist] = [h('p.bright'), h('p.dim')];
  const space = { cols: wide, rows: shape === 'car' ? high - 4 : 6 };
  write(title, goes(media.title, wide, space.rows, 2) ? media.title : songOnly(media), { ...space, sizes: [3, 2, 1.5] });
  if (media.artist) write(artist, media.artist, { cols: wide, rows: 3, sizes: [1.5, 1] });
  el.classList.add('song');
  el.style.setProperty('--high', high);
  el.append(
    h('div.about', {}, cover, h('div', {}, title, artist)),
    h(
      'div.bar',
      {},
      back(() => showPage('all')),
      h('button.key', { do: 'media', arg: 'previous', 'aria-label': 'Previous' }, icon('previous')),
      h('button.key', { do: 'media', arg: 'toggle', 'aria-label': media.playing ? 'Pause' : 'Play' }, icon(media.playing ? 'pause' : 'play')),
      h('button.key', { do: 'media', arg: 'next', 'aria-label': 'Next' }, icon('next')),
    ),
  );
}

/** A page of a list, a row to each, with the way back under it. */
function list(page, items, { from, page: name, showPage }, make) {
  const { rows, key } = grid;
  // The way to the rest is in the bar, so it takes no row.
  const room = Math.floor((rows - key) / key);
  const now = items.slice(from, from + room);
  const end = from + now.length;
  const shown = items.length > room ? { next: end < items.length ? end : 0, left: items.length - end } : { next: null };
  page.el.classList.add('list');
  page.tick = () => page.el.replaceChildren(h('div.rows', {}, now.map(make)), h('div.bar', {}, back(() => showPage('all')), ...onward(shown, (n) => showPage(name, n))));
  page.tick();
}

/** What was asked for before: a tap has a song, a verse or a way there again. */
function recent(page, state, about) {
  list(page, state.recent, about, ({ kind, label, subject, text, ok, at }) => {
    const again = ok && subject && AGAIN[kind];
    const room = grid.cols - (grid.shape === 'car' ? 14 : again ? 10 : 7);
    const what = h(`b.${ok ? 'bright' : 'bad'}`, {}, cut(text || label, room));
    const inside = [icon(kind), h('span.about', {}, what, h('span.dim', {}, cut(`${ago(at)} · ${label}`, room))), again && h('b.x2', { 'aria-hidden': 'true' }, '⟳')];
    return again ? h('button.key.row', { do: 'say', arg: again(subject) }, inside) : h('div.key.row.past', {}, inside);
  });
}

function themes(page, { themes: all, theme }, about) {
  const room = grid.cols - (grid.shape === 'car' ? 14 : 10);
  // All the names the same size: large, if the longest goes in.
  const { size } = fit(all.map(({ name }) => name).reduce((a, b) => (width(a) > width(b) ? a : b)), room, 2, [2, 1.5, 1]);
  list(page, all, about, ({ id, name, swatch }) => {
    const words = h('b');
    write(words, cut(name, Math.floor(room / size)), { cols: room, rows: 2, sizes: [size] });
    const inside = [h('span.swatch', { 'aria-hidden': 'true' }, swatch.map((colour) => h('i', { style: { '--colour': colour } }))), words];
    // The one that is on needs no key.
    return id === theme.id ? h('div.key.row.here', {}, inside, h('b.x2.good', {}, '✔')) : h('button.key.row', { do: 'theme', arg: id }, inside);
  });
}
