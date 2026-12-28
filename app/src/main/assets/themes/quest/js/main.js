// From what is going on (car.state) to what is on the screen: which page, the words on it, and the scene behind it.
import { $, fill, h, write } from './dom.js';
import { fit, snap } from './fit.js';
import * as more from './more.js';
import { colour, dim, draw, measure } from './picture.js';

// --- the pages. Each says which scene is behind it, and what that has to know.

const home = ({ media, warnings, phone: { battery, charging } }) => {
  // Nearly empty, it has the colour of trouble behind it.
  const el = $('#battery'), sign = el.firstElementChild, low = battery <= 20;
  write(el.lastElementChild, `${battery}%`);
  sign.dataset.item = charging ? 'charging' : 'battery';
  sign.dataset.full = battery;
  el.classList.toggle('quiet', !low);
  if (low) el.dataset.box = 'name'; else delete el.dataset.box;
  return ['idle', { alone: Boolean(warnings.length), phones: Boolean(media && media.playing) }];
};

/** Of a long story the last words are what the driver wants to see: whether those were heard right. */
const latest = words => (words.length > 150 ? `… ${words.slice(-140).replace(/^\S*\s/, '')}` : words);
const isLong = words => words.length > 130;

/** While something is asked, under way, told or done. */
const tale = ({ voice, alarm }) => {
  const { phase, heard, prompt: question, text, command } = voice;
  // There is always something to press for as many answers as there is room for.
  const options = voice.options.slice(0, document.documentElement.dataset.shape === 'split' ? 6 : 11), crowded = options.length > 6;
  const fact = phase === 'listening' ? latest(heard) || question || 'Listening…' : text || (command && command.subject) || { working: 'Working on it…', done: 'Done.', failed: 'That didn’t work.', speaking: '…' }[phase];
  const tag = $('#tale .tag'), name = tag.lastElementChild, icon = tag.firstElementChild;
  tag.hidden = !command;
  if (command) {
    write(name, command.label);
    icon.hidden = !command.appIcon;
    if (command.appIcon) icon.src = command.appIcon;
  }

  const kind = o => (/^yes$/i.test(o) ? 'yes' : /^no$/i.test(o) ? 'no' : 'plain');
  fill($('#choices'), options, () => options.map(o => h('button', { do: 'answer', arg: o, box: kind(o), room: '' }, h('b', { fit: options.length > 3 ? '15 10' : '25 10' }, o))));
  $('#choices').classList.toggle('many', options.length > 3);
  $('#tale').classList.toggle('crowded', crowded);
  $('#tale').classList.toggle('long', isLong(fact));
  $('#fact').classList.toggle('heard', phase === 'listening' && Boolean(heard));

  // Whoever has said all there is to say, or wants to say it again, has a button for that. A ringing alarm can always be stopped.
  const next = $('#next'), [words, does, item] = alarm ? ['Stop alarm', 'stopAlarm', 'alarm'] : phase === 'listening' && !options.length ? ['That’s all', 'finish', 'check'] : phase === 'failed' ? ['Try again', 'listen', 'mic'] : [];
  next.hidden = !does;
  if (does) { next.dataset.do = does; next.dataset.box = alarm ? 'stop' : 'main'; next.firstElementChild.dataset.item = item; write(next.lastElementChild, words); }
  // It also stops what is being read out, and a call that is about to be made.
  $('#cancel').hidden = phase === 'done' || phase === 'failed';
  // What the label on the box says already needn't be said twice, if all of it can be read there. The buttons say how wide the box is, so they come first.
  const twice = command && fact.startsWith(`${command.label}: `) && name.scrollWidth <= name.clientWidth + 1;
  write($('#fact'), twice ? fact.slice(command.label.length + 2) : fact);

  const about = command && command.kind;
  if (crowded) return ['waves', {}];
  if (phase === 'speaking') return question ? ['asking', {}] : ['telling', { holds: about === 'note' ? 'note' : null }];
  return [phase, phase === 'done' ? { item: about } : {}];
};

const letter = ({ message }) => { $('#letter').classList.toggle('long', isLong(message.text)); return ['telling', { holds: 'message' }]; };
const ringing = () => ['ringing', {}];

// --- all of it

let before = '', repaint = () => {};
const render = state => {
  const { hero, world, palette, size, box } = state.theme.knobs, { night, media } = state, { phase } = state.voice;
  const rings = phase === 'idle' && Boolean(state.alarm);
  if (phase !== 'idle' || rings) more.shut();
  const at = phase !== 'idle' ? 'tale' : rings ? 'ringing' : state.message ? 'letter' : more.isOpen() ? 'more' : 'home';
  for (const page of document.querySelectorAll('#screen > main')) page.hidden = page.id !== at;
  const pixel = measure(), page = $(`#${at}`);
  colour({ palette, world, box, phase: rings ? 'alarm' : phase, night });
  if (media) for (const key of document.querySelectorAll('[data-arg=toggle]')) key.dataset.item = media.playing ? 'pause' : 'play';
  const [scene, how] = { home, tale, letter, ringing, more: () => { more.show(state, pixel); return ['page', {}]; } }[at](state);
  fit(page, pixel, size);
  snap(page, pixel);
  repaint = () => draw(page, scene, { ...how, hero, world, night }, { palette, world, box, night, phase });
  const other = `${at} ${scene} ${more.where()}`, first = !before, changed = other !== before;
  before = other;
  if (changed && !car.still && !first) dim([0.5, 0.75, 1], 45, () => repaint()); else repaint();
};

car.on('state', render);
more.listen(() => render(car.state));
addEventListener('resize', () => render(car.state));
document.fonts.addEventListener('loadingdone', () => { if (car.state) render(car.state); });
for (const size of [10, 15, 20, 25]) document.fonts.load(`10px "Jersey ${size}"`);

// How loud the driver is: nothing to four marks.
car.on('level', level => { $('#meter').dataset.level = Math.round(level * 4); });

// On the phone a key goes down under the finger, and the picture fades when another theme comes.
const press = key => { for (const old of document.querySelectorAll('.pressed')) old.classList.remove('pressed'); if (key) key.classList.add('pressed'); repaint(); };
addEventListener('pointerdown', e => { const key = e.target.closest('button'); if (key && !car.still) press(key); });
for (const end of ['pointerup', 'pointercancel']) addEventListener(end, () => { if (document.querySelector('.pressed')) press(null); });
car.on('leaving', ms => { if (!car.still) dim([0.7, 0.4, 0.15], ms / 4); });
