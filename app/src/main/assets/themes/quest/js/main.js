// From what is going on (car.state) to what is on the screen: which page, the words on it, and the scene behind it.
import { paint } from './cover.js';
import { fit, rows, snap, width } from './fit.js';
import { colour, dim, draw, measure } from './picture.js';
import { appeared, prompt, unwritten, wit } from './words.js';

const $ = what => document.querySelector(what);
/** An element: h('b', { class: 'x', do: 'say' }, 'words', …). What isn't its class becomes a data- attribute. */
const h = (tag, about = {}, ...inside) => {
  const el = document.createElement(tag);
  for (const [name, value] of Object.entries(about)) if (name === 'class') el.className = value; else el.dataset[name] = value;
  el.append(...inside.filter(Boolean));
  return el;
};
const write = (what, words) => { const el = typeof what === 'string' ? $(what) : what; if (el.textContent !== words) el.textContent = words; };

/** Fill `el` anew only when `from` is not what it was filled from: a button that is replaced under a finger is never pressed. */
const fill = (el, from, make) => {
  const now = JSON.stringify(from);
  if (el.madeFrom === now) return;
  el.madeFrom = now;
  el.replaceChildren(...make());
};

/** Which page of the book is open, when nothing is going on: 'log', 'themes' or null. */
let leaf = null;

// --- the pages

/** A shortcut: its item and, where there is room for it, its word. `least` is how wide it is at the least, in pixels of the picture. */
const shortcut = ({ icon, label, say }, least, named) => {
  const key = h('button', { do: 'say', arg: say, box: 'plain' }, h('i', { item: icon }), named && h('span', {}, label));
  key.setAttribute('aria-label', label);
  key.style.flexBasis = `${least / 10}rem`;
  return key;
};

/** The owner's buttons, in the order they were made, in `most` rows at the most. Says how many rows it took. */
const bag = (shortcuts, shape, across, most) => {
  const named = shape !== 'split', gap = shape === 'phone' ? 4 : 6, wide = across - 12;
  // As many as fit if each is 44 wide. Beside a map there is only room for what is on them, and for three.
  const some = shortcuts.slice(0, most * (named ? Math.floor((wide + gap) / (44 + gap)) : 3)), few = named && some.length < 4;
  // Each is as wide as its word needs. The few that share a row have their word beside their item.
  const ways = named ? rows(some.map(({ label }) => Math.max(38, width(label) + (few ? 44 : 6))), wide, gap, most) : [some.slice(0, 3), some.slice(3)].filter(row => row.length).map(row => row.map(() => 38));
  fill($('#bag'), [some, ways], () => {
    let next = 0;
    return ways.map(row => h('div', {}, ...row.map(least => shortcut(some[next++], least, named))));
  });
  $('#bag').classList.toggle('few', few);
  return ways.length;
};

const home = (state, look) => {
  const { nav, warnings, media, shortcuts } = state, { shape } = document.documentElement.dataset;
  const signed = Boolean(nav || warnings.length), both = Boolean(nav && warnings.length);
  // Signs and songs need room too, so then there are fewer shortcuts.
  const most = { wide: both ? 1 : 2, phone: signed ? 2 : 4, split: media || signed ? 1 : 2 }[shape];
  const count = bag(shortcuts, shape, look.across, most), full = count > { wide: 1, phone: 2, split: 2 }[shape];
  for (const [name, on] of Object.entries({ signed, both, full })) $('#home').classList.toggle(name, on);
  write('#talk b', shape === 'split' || signed ? 'Talk' : prompt(look));
  $('#talk i').dataset.item = shape === 'split' && media && media.playing ? 'headphoned' : 'mic';
  if (media) $('#toggle').dataset.item = media.playing ? 'pause' : 'play';
  return ['idle', { media: media && { playing: media.playing }, says: { talk: signed || shape === 'split' ? null : 'hero', song: shape === 'phone' ? null : 'bard' } }];
};

/** Of a long story the last words are what the driver wants to see: whether those were heard right. */
const latest = words => (words.length > 150 ? `… ${words.slice(-140).replace(/^\S*\s/, '')}` : words);

/** While something is asked, under way, told or done. */
const tale = (state, look) => {
  const { voice, alarm } = state, { phase, heard, prompt: question, text, command } = voice;
  // There is always something to press for as many answers as there is room for.
  const options = voice.options.slice(0, document.documentElement.dataset.shape === 'split' ? 6 : 11), crowded = options.length > 6;
  const fact = phase === 'listening' ? latest(heard) || question || 'Listening…' : text || (command && command.subject) || { working: 'Working on it…', done: 'Done.', failed: 'That didn’t work.', speaking: '…' }[phase];
  write('#asked', phase === 'listening' && heard && question ? question : phase === 'failed' && heard && look.silly !== 'full' ? `“${heard}”` : '');
  write('#wit', fact.length > 130 ? '' : wit(voice, look));
  write('#tag', command ? command.label : phase === 'listening' ? look.name : '');
  // What the label on the box says already needn't be said twice, if all of it can be read there.
  const tag = $('#tag'), twice = command && fact.startsWith(`${command.label}: `) && tag.scrollWidth <= tag.clientWidth;
  write('#fact', twice ? fact.slice(command.label.length + 2) : fact);
  const icon = command && command.appIcon;
  $('#who img').hidden = !icon;
  if (icon) $('#who img').src = icon;
  // Without a command there is nothing to show but the words, and they get the room.
  $('#who').hidden = !command;
  $('#who i').hidden = Boolean(icon);
  $('#who i').dataset.item = command ? command.kind : '';

  const kind = o => (/^yes$/i.test(o) ? 'yes' : /^no$/i.test(o) ? 'no' : 'plain');
  fill($('#choices'), options, () => options.map(o => h('button', { do: 'answer', arg: o, box: kind(o), room: '' }, h('b', { fit: options.length > 3 ? '15 10' : '25 10' }, o))));
  $('#choices').classList.toggle('many', options.length > 3);
  $('#tale').classList.toggle('crowded', crowded);
  $('#tale').classList.toggle('long', fact.length > 130);
  $('#fact').classList.toggle('heard', phase === 'listening' && Boolean(heard));

  // Whoever has said all there is to say, or wants to say it again, has a button for that. A ringing alarm can always be stopped.
  const next = $('#next'), [name, does, item] = alarm ? ['Stop alarm', 'stopAlarm', 'alarm'] : phase === 'listening' && !options.length ? ['That’s all', 'finish', 'check'] : phase === 'failed' ? ['Try again', 'listen', 'mic'] : [];
  next.hidden = !does;
  if (does) { next.dataset.do = does; next.dataset.box = alarm ? 'stop' : 'main'; next.firstElementChild.dataset.item = item; write(next.lastElementChild, name); }
  $('#cancel').hidden = phase === 'done' || phase === 'failed';
  return [crowded ? 'waves' : phase, { asked: Boolean(question), item: command ? command.kind : null, says: { say: phase === 'speaking' ? 'troll' : null } }];
};

const ringing = (state, look) => { write('#wild', appeared(look)); return ['ringing', {}]; };

/** One line of the log: what it was about. Only what went wrong has a mark, so that it stands out. In a wide list one line is enough for the name. */
const done = wide => ({ kind, label, subject, text, ok }) => h('div', { class: 'did' },
  h('i', { item: kind }),
  h('div', { room: '' }, h('b', wide ? { class: 'line', size: 15 } : { fit: '15 10' }, subject || text || label), h('span', {}, subject && text && text !== subject ? text : label)),
  !ok && h('i', { item: 'close' }));

/** A theme hangs there as a banner in its own colours. */
const choice = ({ id, name, swatch }, now) => h('button', { class: 'theme', do: 'theme', arg: id, box: id === now ? 'main' : 'plain' },
  h('p', {}, ...swatch.map(colour => { const i = h('i'); i.style.background = colour; return i; })),
  h('div', { room: '' }, h('b', { fit: '15 10' }, name)));

const book = (state, look) => {
  const list = $('#book section'), wide = document.documentElement.dataset.shape === 'wide';
  fill(list, leaf === 'log' ? [state.recent, innerWidth, innerHeight] : [state.themes, state.theme.id], () => {
    const lines = leaf === 'log' ? state.recent.slice(0, 12).map(done(wide)) : state.themes.map(t => choice(t, state.theme.id));
    return lines.length ? lines : [h('div', { class: 'none', room: '' }, h('b', { fit: '20 10' }, unwritten(look)))];
  });
  $('#book').classList.toggle('themes', leaf === 'themes');
  list.toggleAttribute('data-alike', leaf === 'themes' || !wide);
  for (const tab of document.querySelectorAll('#book header [data-turn]')) if (tab.dataset.turn !== 'home') tab.dataset.box = tab.dataset.turn === leaf ? 'main' : 'plain';
  // Half a line at the bottom says nothing to anybody.
  return ['page', {}, () => { while (list.children.length > 1 && list.scrollHeight > list.clientHeight + 1) list.lastElementChild.remove(); }];
};

const PAGES = { home, tale, ringing, book };

// --- all of it

let wanted = null; // the cover that is there, or on its way
const cover = async ({ art }, palette, few) => {
  const now = JSON.stringify([art, palette]), canvas = $('#cover canvas'), frame = $('#cover');
  if (now === wanted) return;
  wanted = now;
  canvas.hidden = true;
  frame.dataset.item = art ? '' : 'bard';
  if (!art) return;
  const { width, height } = canvas;
  try {
    const painting = await paint(art, width, height, few);
    if (now !== wanted) return; // another song has come since
    canvas.getContext('2d').putImageData(painting, 0, 0);
    canvas.hidden = false;
  } catch (e) {
    if (now === wanted) { frame.dataset.item = 'bard'; repaint(); }
    throw e;
  }
};

let before = '', repaint = () => {};
const render = state => {
  const { hero, name, world, palette, size, box, silly } = state.theme.knobs, look = { silly, name: name.trim() || 'YOU' };
  const { phase } = state.voice;
  const at = phase !== 'idle' ? 'tale' : state.alarm ? 'ringing' : leaf ? 'book' : 'home';
  if (at === 'tale' || at === 'ringing') leaf = null;
  for (const page of document.querySelectorAll('#screen > main')) page.hidden = page.id !== at;
  const pixel = measure(), page = $(`#${at}`);
  look.across = Math.floor(innerWidth / pixel + 0.01);
  const { few } = colour({ palette, world, box, phase: at === 'ringing' ? 'alarm' : phase, night: state.night });
  const [scene, how, after] = PAGES[at](state, look);
  if (after) after();
  if (at === 'home' && state.media) cover(state.media, palette, few);
  const bar = $('#bar');
  if (bar.offsetParent) bar.style.setProperty('--all', Math.round(bar.offsetWidth / pixel) - 2);
  fit(page, pixel, size);
  snap(page, pixel);
  repaint = () => draw(page, scene, { ...how, hero, world, night: state.night }, { palette, world, box, night: state.night, phase });
  const other = `${at} ${scene} ${leaf}`, first = !before, changed = other !== before;
  before = other;
  if (changed && !car.still && !first) dim([0.5, 0.75, 1], 45, () => repaint()); else repaint();
};

car.on('state', render);
addEventListener('resize', () => render(car.state));
document.fonts.addEventListener('loadingdone', () => { if (car.state) render(car.state); });
for (const size of [10, 15, 20, 25]) document.fonts.load(`10px "Jersey ${size}"`);

// The pages of the book are this theme's own affair.
document.addEventListener('click', e => {
  const tab = e.target.closest('[data-turn]');
  if (tab) { leaf = tab.dataset.turn === 'home' ? null : tab.dataset.turn; render(car.state); }
});

// How loud the driver is: nothing to four marks.
car.on('level', level => { $('#meter').dataset.level = Math.round(level * 4); });

// On the phone a key goes down under the finger, and the picture fades when another theme comes.
const press = key => { for (const old of document.querySelectorAll('.pressed')) old.classList.remove('pressed'); if (key) key.classList.add('pressed'); repaint(); };
addEventListener('pointerdown', e => { const key = e.target.closest('button'); if (key && !car.still) press(key); });
for (const end of ['pointerup', 'pointercancel']) addEventListener(end, () => { if (document.querySelector('.pressed')) press(null); });
car.on('leaving', ms => { if (!car.still) dim([0.7, 0.4, 0.15], ms / 4); });
