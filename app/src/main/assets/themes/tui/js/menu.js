// Behind the "/" key: the other themes, every shortcut, and what was asked for lately.
import { ago, call } from './copy.js';
import { grid } from './grid.js';
import { h } from './page.js';
import { icon } from './icon.js';
import { shifty } from './shifty.js';
import { cut, width } from './text.js';

/** What can be said to have something of the kind again. A message or a note isn't sent twice by a tap. */
const AGAIN = { music: (s) => `play ${s}`, bible: (s) => `play ${s}`, navigate: (s) => `navigate to ${s}` };

const TABS = [
  { id: 'themes', label: 'themes', icon: 'theme' },
  { id: 'shortcuts', label: 'keys', icon: 'star' },
  { id: 'recent', label: 'lately', icon: 'clock' },
];

export const menu = {
  name: 'menu',

  key: (state, { tab, from }) => `menu ${tab} ${from} ${JSON.stringify(state[tab])}`,

  build(page, state, { tab, from, showTab, closeMenu }) {
    const { cols, rows, key, shape } = grid;
    const wordy = shape !== 'split';
    const last = state.surface === 'car' ? { icon: 'close', label: 'leave', do: 'leave' } : { icon: 'settings', label: 'settings', do: 'settings' };
    const body = h(`div.body.${tab}`);
    page.el.append(
      h(
        'div.tabs',
        {},
        h('button.key.esc', { tap: closeMenu, 'aria-label': 'Back' }, h('b', {}, 'esc')),
        TABS.map((t) =>
          h(`button.key${t.id === tab ? '.solid' : ''}`, { tap: () => showTab(t.id), 'aria-label': t.label }, wordy ? h('b', {}, t.label) : icon(t.icon, 16)),
        ),
        h('button.key.last', { do: last.do, 'aria-label': last.label }, wordy && shape !== 'tall' ? h('b', {}, last.label) : icon(last.icon, 16)),
      ),
      body,
    );

    const space = rows - key - 1;
    const kinds = {
      themes: { items: state.themes, across: cols >= 50 && state.themes.length > 3 ? 2 : 1, tall: 5, make: theme, none: 'No other themes yet.' },
      shortcuts: { items: state.shortcuts, across: Math.max(2, Math.min(4, Math.floor(cols / 12))), tall: 5, make: shortcut, none: 'No shortcuts yet.' },
      recent: { items: state.recent, across: cols >= 70 ? 2 : 1, tall: key, make: did, none: 'Nothing yet.' },
    };
    const { items, across, tall, make, none } = kinds[tab];
    const down = Math.max(1, Math.floor(space / tall));
    const room = across * down;
    const start = Math.min(from, Math.max(0, items.length - 1));
    const more = items.length > room;
    const shown = items.slice(start, start + room - (more ? 1 : 0));
    const each = Math.floor(cols / across);
    body.style.setProperty('--across', across);
    body.style.setProperty('--tall', tall);
    // Round to the start again after the last of them.
    const next = start + shown.length;
    page.tick = () =>
      body.replaceChildren(
        ...(items.length ? shown.map((item) => make(item, each, state, closeMenu)) : [h('p.dim', {}, `  ${none}`)]),
        ...(more ? [h('button.key.item', { tap: () => showTab(tab, next < items.length ? next : 0) }, h('b.x2', {}, next < items.length ? `+${items.length - next} ↓` : '↑ top'))] : []),
      );
    page.tick();
    page.up = () => shifty.go(null);
    return () => {};
  },
};

function theme({ id, name, about, swatch }, cols, state, closeMenu) {
  // All the names the same size: large, if the longest goes in.
  const room = cols - (document.documentElement.dataset.orient === 'portrait' ? 8 : 12);
  const size = state.themes.every((t) => width(t.name) * 2 <= room) ? 2 : 1;
  const here = id === state.theme.id;
  return h(
    `button.key.item.theme${here ? '.here' : ''}`,
    here ? { tap: closeMenu } : { do: 'theme', arg: id },
    h(
      'span.swatch',
      { 'aria-hidden': 'true' },
      swatch.map((colour) => h('i', { style: { '--colour': colour } })),
    ),
    h(`b.x${size}`, {}, cut(name, Math.floor(room / size))),
    h('span.dim', {}, cut(here ? '✔ this one' : about, room)),
  );
}

function shortcut({ icon: name, label, say }, cols) {
  return h('button.key.item.shortcut', { do: 'say', arg: say }, icon(name, 16), h('span', {}, cut(label, cols - 2)));
}

function did(one, cols) {
  const say = one.ok && one.subject && AGAIN[one.kind];
  const room = cols - (say ? 9 : 5);
  const about = [
    h('p', {}, h(`span.${one.ok ? 'good' : 'bad'}`, {}, '⏺ '), h('b.bright', {}, cut(call({ ...one, app: one.label.replace(/ to .*$/, '') }), room - 1))),
    h('p.dim', {}, `⎿ ${ago(one.at)} · ${cut(one.text && one.text !== one.subject ? one.text : one.ok ? 'done' : 'failed', room - 11)}`),
  ];
  return say
    ? h('button.key.item.did', { do: 'say', arg: say(one.subject) }, h('span', {}, about), h('b.x2', { 'aria-hidden': 'true' }, '⟳'))
    : h('div.item.did', {}, h('span', {}, about));
}
