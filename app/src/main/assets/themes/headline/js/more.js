// What there is no room for at home: all of the owner's buttons, what was asked for before, and the other themes.
import { print } from './poster.js';
import { escape, curly, short } from './words.js';
import { edition } from './fit.js';
import { $, word, dot } from './small.js';
import { pair, columns } from './talk.js';

const PAGES = [['buttons', 'Buttons'], ['earlier', 'Earlier'], ['themes', 'Themes']];
let page = null;     // null: it is shut

export const open = () => page !== null;
export const shut = () => { page = null; };

$('more').innerHTML = `<div class="page"></div><nav>${PAGES.map(([id]) => `<button class="word" data-page="${id}"><span class="set"></span></button>`).join('')}</nav>`;

/** Whether this tap was about these pages: opening them, another one, or back home. */
export function tap(el) {
  if (el.dataset.page) page = el.dataset.page;
  else if (open() && el.id === 'dot') shut();
  else return false;
  return true;
}

const cell = (act, arg, more = '') => `<button class="word" data-act="${act}" data-with="${escape(arg)}"${more}><span class="set"></span></button>`;

const pages = {
  buttons(el, { shortcuts, surface }, type) {
    // The car has a way off the screen here, which upright stands under them. The phone has its own.
    const items = [...shortcuts.map(s => ({ label: s.label, html: cell('say', s.say) })), ...(surface === 'car' ? [{ label: 'Close', html: cell('leave', '', ' id="leave"') }] : [])];
    el.innerHTML = items.length ? items.map(i => i.html).join('') : '<p>There are no buttons yet. You can add some in Settings.</p>';
    el.dataset.across = columns(el, document.documentElement.dataset.orient === 'portrait' ? shortcuts.length : items.length);
    items.forEach((item, i) => word(el.children[i].firstChild, item.label, type, { foot: false }));
    // In half a screen there may not be room for all of them.
    const end = el.getBoundingClientRect().bottom + 1;
    [...el.querySelectorAll('.word:not(#leave)')].forEach(b => { b.hidden = b.getBoundingClientRect().bottom > end; });
  },
  earlier(el, { recent }) {
    const room = Math.max(1, Math.floor(el.clientHeight / (parseFloat(getComputedStyle(document.documentElement).fontSize) * 8.8) + .05));
    el.innerHTML = recent.length ? recent.slice(0, room).map(({ text, subject, label, ok }) => {
      const what = text || subject || label;
      return `<p${ok ? '' : ' class="lost"'}><b>${escape(curly(what))}</b><span>${escape(what === label ? '' : label)}</span></p>`;
    }).join('') : '<p>Nothing yet.</p>';
  },
  themes(el, { themes, theme, night }, type) {
    el.innerHTML = themes.map(t => {
      const [paper, ink] = pair(t.swatch, night);
      return `<button class="row" data-act="theme" data-with="${escape(t.id)}" style="background:${paper};color:${ink}"${t.id === theme.id ? ' aria-current="true"' : ''}><span class="set"></span></button>`;
    }).join('');
    el.dataset.across = columns(el, themes.length);
    themes.forEach((t, i) => print(el.children[i].firstChild, short(t.name, 30), { ...type, most: 2, middle: true }));
  },
};

let drawn = '';
export function show(state, scene, type) {
  const el = $('more');
  el.hidden = scene !== 'more';
  if (el.hidden) { drawn = ''; return; }
  for (const id of ['headline', 'reason', 'who', 'cancel', 'over']) $(id).hidden = true;
  dot('Back', null, type);
  const inside = el.firstElementChild;
  inside.className = `page ${page}`;
  delete inside.dataset.across;
  [...el.lastElementChild.children].forEach((b, i) => { b.setAttribute('aria-pressed', PAGES[i][0] === page); word(b.firstChild, PAGES[i][1], type); });
  const now = JSON.stringify([edition, page, state.shortcuts, state.recent, state.themes, state.night, type, innerWidth, innerHeight]);
  if (now === drawn) return;
  drawn = now;
  pages[page](inside, state, type);
}
