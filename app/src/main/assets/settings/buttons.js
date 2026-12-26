// The owner's buttons: what State.shortcuts holds.
import { ask } from './bridge.js';
import { attempt, h, icon, sheet, sign, toast } from './dom.js';

const place = document.querySelector('#buttons .card');
/** Those that say something on a button. The rest of the set is for the app's own signs. */
const ICONS = ['music', 'message', 'navigate', 'bible', 'note', 'gemini', 'thread', 'alarm', 'theme', 'home', 'heart', 'star', 'people', 'phone', 'car', 'coffee', 'search', 'map',
  'party', 'photo', 'video', 'sun', 'moon', 'clock', 'mic', 'charging', 'settings', 'play'];
const IDEAS = ['take me home', 'play some jazz', 'message Mum', 'read me Psalm 23', 'set theme party', 'open a thread', 'stop the alarm', 'Gemini', 'take a note'];

let list = [];
let most = 0;

const save = next => { list = next; draw(); return attempt(() => ask('shortcuts', next)); };

export const buttons = state => {
  list = state.shortcuts;
  most = state.mostShortcuts;
  draw();
};

const draw = () => {
  const rows = list.map(one => {
    const grip = h('button.grip', { 'aria-label': `Move ${one.label}: drag it, or use the arrow keys` }, sign('grip'));
    const row = h('div.row.button', {},
      h('button.whole', { onclick: () => edit(one) }, h('span.tile-icon', {}, icon(one.icon)), h('span.words', {}, h('b', {}, one.label), h('small', {}, `“${one.say}”`))), grip);
    grip.onpointerdown = e => drag(e, row, grip);
    grip.onkeydown = e => { const by = { ArrowUp: -1, ArrowDown: 1 }[e.key]; if (by) { e.preventDefault(); move(one, by); place.querySelectorAll('.grip')[list.indexOf(one)].focus(); } };
    return row;
  });
  const room = most - list.length;
  place.replaceChildren(...rows, h('button.row.more', { disabled: room <= 0, onclick: () => edit(null) }, h('span.tile-icon.empty', {}, sign('plus')),
    h('span.words', {}, h('b', {}, 'Add a button'), h('small', {}, room > 0 ? `Room for ${room} more` : `${most} is all that fits`))));
};

const move = (one, by) => {
  const from = list.indexOf(one), to = from + by;
  if (to < 0 || to >= list.length) return;
  const next = list.filter(other => other !== one);
  next.splice(to, 0, one);
  save(next);
};

const drag = (e, row, grip) => {
  e.preventDefault();
  grip.setPointerCapture(e.pointerId);
  const rows = [...place.querySelectorAll('.row.button')], from = rows.indexOf(row), size = row.offsetHeight;
  const top = e.clientY + scrollY;
  let to = from;
  row.classList.add('held');
  place.classList.add('sorting');
  const follow = now => {
    const by = Math.max(-from * size, Math.min((rows.length - 1 - from) * size, now.clientY + scrollY - top));
    to = from + Math.round(by / size);
    row.style.transform = `translateY(${by}px)`;
    rows.forEach((other, i) => { if (other !== row) other.style.transform = i > from && i <= to ? `translateY(${-size}px)` : i < from && i >= to ? `translateY(${size}px)` : ''; });
  };
  const done = () => {
    grip.onpointermove = grip.onpointerup = grip.onpointercancel = null;
    place.classList.remove('sorting');
    if (to === from) draw(); else move(list[from], to - from);
  };
  grip.onpointermove = follow;
  grip.onpointerup = done;
  grip.onpointercancel = () => { to = from; done(); };
};

const edit = one => sheet(one ? 'Change the button' : 'A new button', close => {
  const now = { icon: 'star', label: '', say: '', ...one };
  const shownIcon = h('span.tile-icon.big', {}), shownLabel = h('b', {});
  const label = h('input', { type: 'text', maxlength: 14, value: now.label, id: 'button-label', autocomplete: 'off', placeholder: 'Home' });
  const says = h('input', { type: 'text', maxlength: 120, value: now.say, id: 'button-say', autocomplete: 'off', autocapitalize: 'off', placeholder: 'take me home' });
  const done = h('button.plate', {}, one ? 'Save' : 'Add it');
  const icons = ICONS.map(name => h('button', { type: 'button', role: 'radio', 'aria-label': name, onclick: () => { now.icon = name; show(); } }, icon(name)));
  const show = () => {
    now.label = label.value.trim();
    now.say = says.value.trim();
    shownIcon.replaceChildren(icon(now.icon));
    shownLabel.textContent = now.label || 'Its name';
    shownLabel.classList.toggle('faint', !now.label);
    icons.forEach((el, i) => el.setAttribute('aria-checked', ICONS[i] === now.icon));
    done.disabled = !now.label || !now.say;
  };
  label.oninput = says.oninput = show;
  show();
  return h('form', {
    onsubmit: e => {
      e.preventDefault();
      close();
      save(one ? list.map(other => (other.id === one.id ? now : other)) : [...list, { ...now, id: `own-${Date.now()}` }]);
    },
  },
  h('div.sample-button', {}, shownIcon, shownLabel),
  h('label.field', { for: 'button-label' }, 'Its name', label),
  h('label.field', { for: 'button-say' }, 'What it says for you', says),
  h('div.strip.ideas', {}, IDEAS.map(idea => h('button.chip', { type: 'button', onclick: () => { says.value = idea; show(); } }, idea))),
  h('div.icons', { role: 'radiogroup', 'aria-label': 'Its picture' }, icons),
  h('div.answers', {}, one ? h('button.plain.stop', {
    type: 'button',
    onclick: () => { close(); const before = list; save(list.filter(other => other.id !== one.id)); toast(`${one.label} is gone.`, 'Undo', () => save(before)); },
  }, 'Delete') : h('button.plain', { type: 'button', onclick: close }, 'Cancel'), done));
});
