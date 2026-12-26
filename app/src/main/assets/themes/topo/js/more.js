// The other side of the sheet: every shortcut, what was asked for before, and the other themes.
import { $, changed, entry, fillRow, fitLabels, nextSheet, sample } from './small.js';

const { car } = window;
const TABS = [['shortcuts', 'map', 'Buttons'], ['recent', 'clock', 'Recent'], ['themes', 'theme', 'Themes'], ['', 'close', 'Close']];
let isOpen = false;
let on = 'shortcuts';
let redraw = null;

export const open = () => isOpen;
export const shut = () => { isOpen = false; };
export const unfold = () => { isOpen = true; on = 'shortcuts'; redraw(); };

export function begin(draw) {
  redraw = draw;
  $('tabs').innerHTML = TABS.map(([page, icon, label]) => `<button data-page="${page}">${car.icon(icon)}${label}</button>`).join('');
  $('tabs').addEventListener('click', e => {
    const tab = e.target.closest('button');
    if (!tab) return;
    if (tab.dataset.page) on = tab.dataset.page; else shut();
    redraw();
  });
}

const nothing = text => `<p class="nothing">${text}</p>`;
const pages = {
  shortcuts: ({ shortcuts }) => shortcuts.map(sample).join('') || nothing('No buttons yet. Add some in the settings on your phone.'),
  recent: ({ recent }) => recent.slice(0, innerWidth > innerHeight ? 6 : 12).map(entry).join('') || nothing('Nothing yet.'),
  themes: ({ themes }) => themes.map(theme => nextSheet(theme.name, theme, 'theme', theme.id)).join(''),
};

export function show(state) {
  if (!isOpen || !changed('more', [on, state.shortcuts, state.recent, state.themes, state.theme, innerWidth, innerHeight])) return;
  for (const tab of $('tabs').children) tab.setAttribute('aria-selected', tab.dataset.page === on);
  const page = $('page');
  page.dataset.on = on;
  page.innerHTML = pages[on](state);
  const { length } = page.children;
  const across = innerWidth < innerHeight ? 2 : length > 9 ? 4 : length > 4 || length === 3 ? 3 : 2;
  page.style.setProperty('--across', across);
  if (on === 'themes') fillRow(page, across);
  if (on !== 'recent') fitLabels(page.querySelectorAll('span'));
}
