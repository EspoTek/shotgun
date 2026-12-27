import { ask, on, start } from './bridge.js';
import { back, changed, h, icon, toast } from './dom.js';
import { added, offered, showThemes } from './tiles.js';
import { buttons } from './buttons.js';
import { accounts, allowed, car, missing, unset, sayings } from './parts.js';

const PARTS = { themes: 'Themes', buttons: 'Buttons', car: 'Car', permits: 'Permissions', accounts: 'Accounts', say: 'Say' };
const root = document.documentElement;
const bar = document.querySelector('.jump');

// --- from one part to another

const goTo = part => document.getElementById(part).scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'start' });
const links = Object.fromEntries(Object.entries(PARTS).map(([id, name]) => [id, h('button', { onclick: () => goTo(id) }, name)]));
bar.append(...Object.values(links));

let here = null;
const where = () => {
  const line = innerHeight * 0.4;
  let now = Object.keys(PARTS).findLast(id => document.getElementById(id).getBoundingClientRect().top <= line) || 'themes';
  if (scrollY + innerHeight >= document.documentElement.scrollHeight - 4) now = 'say';
  if (now === here) return;
  here = now;
  for (const [id, link] of Object.entries(links)) link.toggleAttribute('aria-current', id === now);
  bar.scrollTo({ left: links[now].offsetLeft - (bar.clientWidth - links[now].offsetWidth) / 2, behavior: 'smooth' });
};
addEventListener('scroll', where, { passive: true });
new ResizeObserver(where).observe(document.body);

// --- what the app says

on('window', ({ top, bottom, text }) => {
  root.style.setProperty('--top', `${top}px`);
  root.style.setProperty('--bottom', `${bottom}px`);
  root.style.setProperty('--text', text);
});

on('now', state => {
  const { themes, theme, shortcuts, overMap, permits, car: link, hasLinkToken, hasT3Webhook } = state;
  if (changed('themes', [themes, theme])) showThemes(state);
  if (changed('buttons', shortcuts)) buttons(state);
  if (changed('car', overMap)) car(state);
  if (changed('permits', [permits, link])) allowed(state);
  if (changed('notice', [permits, link, hasLinkToken, hasT3Webhook])) notice(missing(state), unset(state));
  if (changed('accounts', [hasLinkToken, hasT3Webhook])) accounts(state);
  if (changed('say', themes.map(t => t.manifest))) sayings(state);
  document.querySelector('.end').textContent = `Shotgun ${state.version}. Icons by Phosphor, lettering Overpass.`;
  root.classList.add('there');
});

const notice = (refused, secrets) => {
  const names = [...refused, ...secrets];
  const el = document.querySelector('.notice');
  el.hidden = !names.length;
  const list = new Intl.ListFormat('en', { type: 'conjunction' }).format(names);
  el.replaceChildren(icon('warning'), h('p', {}, h('b', {}, names.length === 1 ? 'One thing is missing' : `${names.length} things are missing`), h('span', {}, list)), h('button', { onclick: () => goTo(refused.length ? 'permits' : 'accounts') }, 'See'));
};

on('open', part => requestAnimationFrame(() => goTo(part)));
on('offer', offered);
on('added', added);
on('failed', toast);
on('back', back);

// --- Shifty

const shifty = document.querySelector('.shifty');
shifty.innerHTML = new DOMParser().parseFromString(await (await fetch('shifty.svg')).text(), 'image/svg+xml').documentElement.innerHTML;
// He looks where the finger is, as he does in t3tui.
addEventListener('pointerdown', e => {
  const r = shifty.getBoundingClientRect(), [glint, pupil] = shifty.querySelectorAll('#eye path');
  const ahead = e.clientX < r.left + r.width * 0.25;
  glint.setAttribute('transform', ahead ? 'translate(1 0)' : '');
  pupil.setAttribute('transform', ahead ? 'translate(-1 0)' : '');
}, { passive: true });

start();
