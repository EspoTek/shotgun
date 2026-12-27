// The keys: what is on each, and what it asks the car for.
import { changed, escape, fit } from './small.js';

const root = document.documentElement;
const { car } = window;
const by = id => document.getElementById(id);

/** What is in a key: its cap with a lamp, a sign and a word, each of which can be left out. */
export const cap = (sign, word) => `<span class="cap"><i class="lamp"></i>${sign ? car.icon(sign) : ''}${word ? `<b>${escape(word)}</b>` : ''}</span>`;
export const key = ({ act, arg = '', sign, word, kind = 'lit', name = '' }) => `<button class="key ${kind}" data-act="${act}" data-with="${escape(arg)}"${name ? ` aria-label="${escape(name)}"` : ''}>${cap(sign, word)}</button>`;

/** The square that stops a tape. */
const square = `<svg viewBox="0 0 256 256" aria-hidden="true"><rect x="44" y="44" width="168" height="168" rx="14" fill="currentColor"/></svg>`;

const [back, toggle, on] = by('transport').children;
back.innerHTML = cap('previous');
on.innerHTML = cap('next');
by('settings').innerHTML = cap('settings');
by('lists').innerHTML = cap('music', 'Playlists');

/** The red key, by what is going on. */
function talk({ alarm, voice }, scene) {
  const { phase, command } = voice;
  const el = by('talk');
  const [sign, word, act] = scene === 'alarm' ? ['alarm', 'Stop', 'stopAlarm']
    : phase === 'listening' ? ['mic', 'That’s all', 'finish']
      : phase === 'failed' ? ['mic', 'Try again', 'listen'] : ['mic', 'Talk', 'listen'];
  el.dataset.act = act;
  el.className = `key ${scene === 'alarm' ? 'stop' : ''} ${phase === 'listening' ? 'down' : ''}`;
  if (changed('talk', [sign, word])) el.innerHTML = cap(sign, word);
  el.classList.toggle('low', el.clientWidth > el.clientHeight * (scene === 'home' || scene === 'more' ? 1.2 : 1.5));
}

function cancel({ voice }) {
  const word = voice.phase === 'speaking' ? 'Stop' : 'Cancel';
  if (changed('cancel', word)) by('cancel').innerHTML = `<span class="cap"><i class="lamp"></i>${square}<b>${word}</b></span>`;
  by('cancel').classList.add('lit');
}

function transport({ media }) {
  const playing = !!media && media.playing;
  if (changed('toggle', playing)) toggle.innerHTML = cap(playing ? 'pause' : 'play');
  toggle.setAttribute('aria-label', playing ? 'Pause' : 'Play');
  toggle.classList.toggle('lit', playing);
  for (const el of [back, toggle, on]) el.disabled = !media;
}

// --- the owner's own

/** How many keys go in a row of the home screen, and how many rows, with 12 pixels between them and none too small to hit. */
function grid(el) {
  const across = Math.max(1, Math.floor((el.clientWidth + 12) / (76 + 12))), down = Math.max(1, Math.floor((el.clientHeight + 12) / (76 + 12)));
  return { across, down };
}

function shortcuts({ shortcuts: all }) {
  const el = by('shortcuts'), { across, down } = grid(el);
  if (!changed('shortcuts', [all, across, down, root.dataset.knobKeys])) return;
  // The last one is for all that isn't on the home screen: the rest of them, what was asked for before, the themes.
  const shown = all.slice(0, across * down - 1), rows = Math.min(down, Math.ceil((shown.length + 1) / across));
  const columns = rows === 1 ? shown.length + 1 : Math.max(3, Math.ceil((shown.length + 1) / rows));
  el.style.gridTemplateColumns = `repeat(${columns}, minmax(0, 1fr))`;
  el.innerHTML = shown.map(({ icon, label, say }) => key({ act: 'say', arg: say, sign: icon, word: label })).join('') + key({ act: 'more', sign: 'more', word: 'More' }).replace(car.icon('more'), dots);
  // More takes what is left of the last row.
  el.lastElementChild.style.gridColumn = `span ${columns * rows - shown.length}`;
  shrink(el);
}
const dots = '<svg viewBox="0 0 256 256" aria-hidden="true" fill="currentColor"><rect x="24" y="40" width="208" height="28" rx="6"/><rect x="24" y="114" width="208" height="28" rx="6"/><rect x="24" y="188" width="208" height="28" rx="6"/></svg>';

/** Makes the words go on their keys. All of them get narrower letters if one has to, so that they stay alike; a name of several words can go on two lines. */
export function shrink(el) {
  const names = [...el.querySelectorAll('.cap > b')];
  const room = name => name.parentElement.clientWidth * (root.dataset.knobKeys === 'round' ? .86 : 1) - 4;
  const goes = name => name.scrollWidth <= room(name);
  for (const width of [75, 68, 62, 57]) {
    names.forEach(name => { name.style.fontStretch = `${width}%`; });
    if (names.every(name => goes(name) || (width < 68 && name.textContent.trim().includes(' ')))) break;
  }
  for (const name of names) {
    if (goes(name)) continue;
    name.style.fontStretch = '50%';
    if (goes(name)) continue;
    // On two lines then, and smaller if need be. Its sign gets what is left of the key, or nothing.
    const cap = name.parentElement, { paddingTop, paddingBottom, fontSize } = getComputedStyle(cap), high = cap.clientHeight - parseFloat(paddingTop) - parseFloat(paddingBottom);
    const fits = () => name.scrollWidth <= name.clientWidth + 1;
    name.classList.add('two');
    name.style.width = `${room(name)}px`;
    let size = Math.min(parseFloat(fontSize), Math.max(18, (high - 26) / 1.8));
    for (name.style.fontSize = `${size}px`; size > 18 && !fits(); name.style.fontSize = `${size}px`) size -= 1;
    if (!fits()) name.style.overflowWrap = 'anywhere';
    cap.classList.toggle('bare', high - name.offsetHeight < 20);
  }
}

// --- answers

function answers({ voice: { options } }) {
  const el = by('answers');
  if (!options.length || !changed('answers', [options, innerWidth, innerHeight, root.dataset.knobKeys])) return;
  const upright = innerWidth < innerHeight;
  // As many as there is room for. The others can still be said.
  const rows = Math.floor((el.clientHeight + 12) / 88), most = !upright ? 4 : options.length > rows * 2 ? 3 : 2, many = Math.min(options.length, rows * most);
  const columns = many <= 3 ? (upright && many === 3 ? 1 : many) : upright ? most : Math.min(4, Math.ceil(many / Math.ceil(many / 4)));
  el.style.gridTemplateColumns = `repeat(${columns}, minmax(0, 1fr))`;
  el.innerHTML = options.slice(0, many).map(option => key({ act: 'answer', arg: option, word: option, kind: /^(yes|no)$/i.test(option) ? `lit ${option.toLowerCase()}` : 'lit' })).join('');
  // The last one takes what is left of its row.
  el.lastElementChild.style.gridColumn = `span ${columns - (many - 1) % columns}`;
  // One size for all: the one at which the longest goes on its key.
  const words = [...el.querySelectorAll('b')], sizes = words.map(word => { const high = word.closest('.key').clientHeight; return fit(word, Math.min(many <= 2 ? 150 : innerHeight > 640 ? 56 : 46, high * (many <= 2 ? .62 : .46)), 20, high - 40); });
  words.forEach(word => { word.style.fontSize = `${Math.min(...sizes)}px`; });
}

export function show(state, scene) {
  talk(state, scene);
  cancel(state);
  transport(state);
  answers(state);
  if (scene === 'home') { shortcuts(state); shrink(by('lists')); }
}
