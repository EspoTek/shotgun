// The few things every part of the page is made with.
import { ask } from './bridge.js';
import { more } from './icons.js';

/** h('button.plain', { onclick, 'aria-label': 'Close' }, 'text', child): words are always text, never HTML, as a theme's own are shown too. */
export const h = (what, about = {}, ...inside) => {
  const [tag, ...classes] = what.split('.');
  const el = document.createElement(tag || 'div');
  if (classes.length) el.className = classes.join(' ');
  for (const [name, value] of Object.entries(about)) {
    if (value === undefined || value === null) continue;
    // To these, no is an answer too.
    if (name.startsWith('aria-')) el.setAttribute(name, value);
    else if (value === false) continue;
    else if (name.startsWith('on')) el[name] = value;
    else if (name === 'style') for (const [k, v] of Object.entries(value)) el.style.setProperty(k, v);
    else if (name === 'value' || name === 'checked' || name === 'disabled' || name === 'hidden') el[name] = value;
    else el.setAttribute(name, value === true ? '' : value);
  }
  return fill(el, ...inside);
};

/** Puts these in [el] instead of what is there. A null is nothing. */
export const fill = (el, ...inside) => { el.replaceChildren(...inside.flat().filter(one => one !== null)); return el; };

const drawn = inside => {
  const el = h('span.icon', { 'aria-hidden': 'true' });
  el.innerHTML = `<svg viewBox="0 0 256 256" fill="currentColor">${inside}</svg>`;
  return el;
};
/** One of the car's icons, or of the few the settings add. */
export const icon = name => drawn(window.__carIcons[name] || window.__carIcons.star);
export const sign = name => drawn(more[name]);

/** Does [what], and says why when it can't be done. True once it is. */
export const attempt = async what => {
  try {
    await what();
    return true;
  } catch (e) {
    toast(e.message);
    return false;
  }
};

let hiding = 0;
/** A line at the bottom for a few seconds, with at most one thing to tap. */
export const toast = (text, action, then) => {
  const el = document.querySelector('.toast');
  // A sheet covers everything that isn't in it.
  (document.querySelector('dialog[open]:last-of-type') || document.body).append(el);
  fill(el, h('span', {}, text), action ? h('button', { onclick: () => { el.classList.remove('up'); then(); } }, action) : null);
  el.classList.add('up');
  clearTimeout(hiding);
  hiding = setTimeout(() => el.classList.remove('up'), action ? 8000 : 5000);
};

const open = [];
/** A panel from the bottom. [make] is given a function that closes it, and returns what is in it. */
export const sheet = (title, make, look = '') => {
  const close = () => {
    if (!open.includes(el)) return;
    open.splice(open.indexOf(el), 1);
    ask('sheet', open.length > 0);
    el.classList.add('going');
    setTimeout(() => {
      document.body.append(document.querySelector('.toast'));
      el.close();
      el.remove();
    }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 200);
  };
  const el = h('dialog', { class: `sheet ${look}`, 'aria-label': title, oncancel: e => { e.preventDefault(); close(); }, onclick: e => { if (e.target === el) close(); } },
    h('div.panel', { tabindex: '-1', autofocus: true }, h('div.sheet-top', {}, h('h3', {}, title), h('button.round', { 'aria-label': 'Close', onclick: () => close() }, icon('close'))), make(() => close())));
  document.body.append(el);
  open.push(el);
  ask('sheet', true);
  el.showModal();
  return close;
};

/** Android's Back. */
export const back = () => open.at(-1)?.dispatchEvent(new Event('cancel', { cancelable: true }));

/** Asks before something that can't be undone. */
export const sure = (title, text, yes, then, danger = true) => sheet(title, close => [
  h('p.soft', {}, text),
  h('div.answers', {}, h('button.plain', { onclick: close }, 'No'), h('button', { class: danger ? 'plate stop' : 'plate', onclick: () => { close(); then(); } }, yes)),
]);

/** True when what is shown changed since the last time [key] was asked about. */
const last = {};
export const changed = (key, value) => {
  const now = JSON.stringify(value);
  if (last[key] === now) return false;
  last[key] = now;
  return true;
};
