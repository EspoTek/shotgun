// What the key "More" brings: a front full of keys, the playlists first, then the owner's own, then three pages: the song
// that plays, what was asked for before, and the themes. One tap on Close leaves any of them.
import { key, shrink } from './keys.js';
import { changed, escape, fit } from './small.js';

const { car } = window;
const root = document.documentElement;
const more = document.getElementById('more');
const LINE = 50;     // of what was asked for before: css/more.css

let page = null;     // which of them is up: keys, song, recent or themes
let from = 0;        // where in a list too long for one screen

export const open = () => !!page;
export const shut = () => { page = null; };
/** Does what a key of these pages asks for. Whether it was one. */
export function press(act, arg) {
  if (act === 'more') [page, from] = [arg, 0];
  else if (act === 'close') page = null;
  else if (act === 'on') from = Number(arg);
  else return false;
  return true;
}

const close = () => key({ act: 'close', sign: 'close', word: 'Close' });
/** Those of `all` there is room for, from where the list is now, and with it the key to the rest if there are too many. */
function some(all, room, word) {
  if (all.length <= room) return all;
  const next = from + room - 1;
  return [...all.slice(from, next), key({ act: 'on', arg: next < all.length ? next : 0, sign: 'next', word })];
}

const draw = {
  keys({ shortcuts, media }) {
    const all = [
      key({ act: 'say', arg: 'show my playlists', sign: 'music', word: 'Playlists' }),
      ...shortcuts.map(({ icon, label, say }) => key({ act: 'say', arg: say, sign: icon, word: label })),
      ...(media ? [key({ act: 'more', arg: 'song', sign: 'cassette', word: 'Song' })] : []),
      key({ act: 'more', arg: 'recent', sign: 'clock', word: 'Recent' }),
      key({ act: 'more', arg: 'themes', sign: 'theme', word: 'Themes' }),
    ];
    // The number of columns that makes the biggest keys, none of them too small to hit.
    const { clientWidth: w, clientHeight: h } = more, gap = parseFloat(getComputedStyle(more).columnGap);
    const grids = [];
    for (let across = 2; (w + gap) / across - gap >= 76; across++) {
      const down = Math.floor((h + gap) / (76 + gap)), rows = Math.min(down, Math.ceil((all.length + 1) / across));
      grids.push({ across, rows, whole: across * down > all.length, size: Math.min(((w + gap) / across - gap) / 1.4, (h + gap) / rows - gap) });
    }
    const { across, rows } = grids.sort((a, b) => b.whole - a.whole || b.size - a.size)[0];
    const shown = some(all, across * rows - 1, 'Others'), spare = across * rows - shown.length - 1;
    more.innerHTML = shown.join('') + close();
    more.style.gridTemplateColumns = `repeat(${across}, minmax(0, 1fr))`;
    // What is left over goes to the playlists, and then to the way out.
    more.firstElementChild.style.gridColumn = `span ${spare ? 2 : 1}`;
    more.lastElementChild.style.gridColumn = `span ${Math.max(1, spare)}`;
    shrink(more);
  },
  song({ media }) {
    more.innerHTML = `<div class="card"><b>${escape(media.title)}</b><span>${escape(media.artist || '')}</span></div>`
      + [['previous', 'previous', 'Back one'], ['toggle', media.playing ? 'pause' : 'play', media.playing ? 'Pause' : 'Play'], ['next', 'next', 'Next']].map(([arg, sign, name]) => key({ act: 'media', arg, sign, name })).join('') + close();
    const [title, artist] = more.firstElementChild.children, high = more.firstElementChild.clientHeight;
    fit(title, 76, 28, high * .55);
    fit(artist, 38, 24, high * .25);
  },
  recent({ recent }) {
    // A message is told by who it was to and what it said, the rest by either.
    const what = ({ kind, label, subject, text }) => (kind === 'message' && subject && text && subject !== text ? `${subject}: ${text}` : text || subject || label);
    more.innerHTML = `<div class="card">${recent.map(one => `<p class="${one.ok ? '' : 'failed'}">${car.icon(one.kind)}<span>${escape(what(one))}</span></p>`).join('') || '<p>Nothing yet</p>'}</div>${close()}`;
    // As many as there is room for.
    const card = more.firstElementChild, { paddingTop, paddingBottom } = getComputedStyle(card);
    [...card.children].slice(Math.floor((card.clientHeight - parseFloat(paddingTop) - parseFloat(paddingBottom)) / LINE)).forEach(line => line.remove());
  },
  themes({ themes, theme }) {
    const across = innerWidth < 600 ? 1 : 2, gap = parseFloat(getComputedStyle(more).columnGap), down = Math.floor((more.clientHeight - 84) / (76 + gap));
    const cases = themes.map(({ id, name, swatch }) => `<button class="case" data-act="theme" data-with="${escape(id)}"${id === theme.id ? ' aria-current="true"' : ''}><i>${swatch.map(c => `<u style="background:${escape(c)}"></u>`).join('')}</i><b>${escape(name)}</b></button>`);
    more.style.gridTemplateColumns = `repeat(${across}, minmax(0, 1fr))`;
    const shown = some(cases, across * down, 'More themes');
    more.style.gridTemplateRows = `repeat(${Math.ceil(shown.length / across)}, minmax(0, 1fr)) 84px`;
    more.innerHTML = shown.join('') + close();
    more.querySelectorAll('.case b').forEach(name => fit(name, 40, 22, 44));
  },
};

export function show(state) {
  if (!page) return;
  const { media } = state;
  if (page === 'song' && !media) page = 'keys';     // it has just ended
  more.className = page;
  if (!changed('page', [page, from, state.shortcuts, state.recent, state.themes, media?.title, media?.artist, media?.playing, innerWidth, innerHeight, root.dataset.knobKeys, root.dataset.knobHand])) return;
  more.removeAttribute('style');
  draw[page](state);
}
