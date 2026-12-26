// What there is no room for on the home screen: all the buttons, what was asked for earlier, and the other looks.
import { lay, room } from './fields.js';
import { row } from './home.js';
import { escape, icon, changed } from './small.js';

const more = document.getElementById('more');
const page = more.querySelector('.page');
const tabs = more.querySelectorAll('[data-page]');
let isOpen = false;
let on = 'buttons';
let redraw = null;

export const open = () => isOpen;
export const shut = () => { isOpen = false; };
export const unfold = () => { isOpen = true; on = 'buttons'; redraw(); };
export function begin(draw) {
  redraw = draw;
  const back = document.getElementById('back');
  back.innerHTML = icon('back');
  back.addEventListener('click', () => { shut(); redraw(); });
  // Off the screen: next time it starts at home.
  page.addEventListener('click', e => { if (e.target.closest('[data-act=leave]')) { shut(); redraw(); } });
  tabs.forEach(tab => tab.addEventListener('click', () => { on = tab.dataset.page; redraw(); }));
}

const pages = {
  buttons({ shortcuts, surface }) {
    const items = shortcuts.map(s => ({ icon: s.icon, label: s.label, act: 'say', with: s.say }));
    if (!items.length) {
      page.innerHTML = `<p class="nothing">There are no buttons yet. You can add some in Settings on your phone.</p>${surface === 'car' ? '<button class="pill quiet" data-act="leave">Close</button>' : ''}`;
      return;
    }
    if (surface === 'car') items.push({ icon: 'close', label: 'Close', act: 'leave', plain: true });
    page.replaceChildren();
    const { across, rows } = room(page);
    // As near to square as they go, and never too narrow for a word.
    const square = Math.round(Math.sqrt(items.length * page.clientHeight / page.clientWidth * .9));
    lay(page, items, Math.min(items.length, Math.max(Math.ceil(items.length / across), Math.min(rows, square, 5), 1)));
  },
  earlier({ recent }) {
    page.innerHTML = recent.length ? `<div class="pasts">${recent.slice(0, 8).map(row).join('')}</div>` : '<p class="nothing">Nothing yet.</p>';
  },
  looks({ themes, theme }) {
    // Each look as a small view in its own colours.
    page.innerHTML = `<div class="looks">${themes.map(({ id, name, swatch }) => `<button class="look" data-act="theme" data-with="${escape(id)}" aria-pressed="${id === theme.id}">
      <i style="--one:${escape(swatch[0])};--two:${escape(swatch[1])};--three:${escape(swatch.at(-1))}"></i><b>${escape(name)}</b></button>`).join('')}</div>`;
  },
};

export function show(state) {
  if (!isOpen) return;
  tabs.forEach(tab => tab.setAttribute('aria-selected', tab.dataset.page === on));
  const { shortcuts, recent, themes, theme, surface } = state;
  if (!changed('more', [on, { buttons: shortcuts, earlier: [recent, new Date().toDateString()], looks: [themes, theme.id] }[on], surface, page.clientWidth, page.clientHeight, theme.knobs.size, theme.knobs.font])) return;
  page.dataset.on = on;
  pages[on](state);
}
