// The keys: what is on each, and what it asks the car for.
import { changed, escape, fit } from './small.js';

const root = document.documentElement;
const { car } = window;
const by = id => document.getElementById(id);

/** The sign for the song that plays. */
const cassette = '<svg viewBox="0 0 256 256" fill="none" stroke="currentColor" stroke-width="22" stroke-linejoin="round" aria-hidden="true"><rect x="19" y="51" width="218" height="154" rx="16"/><circle cx="88" cy="120" r="20"/><circle cx="168" cy="120" r="20"/><path d="M76 205L90 170H166L180 205"/></svg>';

/** What is in a key: its cap with a sign and a word, each of which can be left out. */
const cap = (sign, word) => `<span class="cap">${sign ? (sign === 'cassette' ? cassette : car.icon(sign)) : ''}${word ? `<b>${escape(word)}</b>` : ''}</span>`;
export const key = ({ act, arg = '', sign, word, kind = '', name = '' }) => `<button class="key ${kind}" data-act="${act}" data-with="${escape(arg)}"${name ? ` aria-label="${escape(name)}"` : ''}>${cap(sign, word)}</button>`;

/** The red key, by what is going on. */
function talk({ voice }, scene) {
  const el = by('talk'), listening = voice.phase === 'listening';
  const [sign, word, act] = scene === 'alarm' ? ['alarm', 'Stop', 'stopAlarm']
    : listening ? ['mic', 'That’s all', 'finish']
      : voice.phase === 'failed' ? ['mic', 'Try again', 'listen'] : ['mic', 'Talk', 'listen'];
  el.dataset.act = act;
  el.className = `key ${scene === 'alarm' ? 'stop' : listening ? 'down' : ''}`;
  if (changed('talk', [sign, word])) el.innerHTML = cap(sign, word);
}

function cancel({ voice }) {
  const word = voice.phase === 'speaking' ? 'Stop' : 'Cancel';
  if (changed('cancel', word)) by('cancel').innerHTML = cap(null, word);
}

function toggle({ media }) {
  const playing = !!media && media.playing;
  if (changed('toggle', playing)) by('toggle').innerHTML = cap(playing ? 'pause' : 'play');
  by('toggle').setAttribute('aria-label', playing ? 'Pause' : 'Play');
}

/** Makes the words go on their keys. All of them get narrower letters if one has to, so that they stay alike; a name of several words can go on two lines. */
export function shrink(el) {
  const names = [...el.querySelectorAll('.cap > b')];
  // Where the key is low and wide its sign is beside the word.
  const room = name => {
    const { clientWidth } = name.parentElement, { flexDirection, columnGap } = getComputedStyle(name.parentElement), sign = name.previousElementSibling;
    return clientWidth * (root.dataset.knobKeys === 'round' ? .86 : 1) - 8 - (flexDirection === 'row' && sign ? sign.clientWidth + parseFloat(columnGap) : 0);
  };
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
    let size = Math.min(parseFloat(fontSize), Math.max(20, (high - 26) / 1.8));
    for (name.style.fontSize = `${size}px`; size > 20 && !fits(); name.style.fontSize = `${size}px`) size -= 1;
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
  el.innerHTML = options.slice(0, many).map(option => key({ act: 'answer', arg: option, word: option, kind: /^yes$/i.test(option) ? 'yes' : '' })).join('');
  // The last one takes what is left of its row.
  el.lastElementChild.style.gridColumn = `span ${columns - (many - 1) % columns}`;
  // One size for all: the one at which the longest goes on its key.
  const words = [...el.querySelectorAll('b')], sizes = words.map(word => { const high = word.closest('.key').clientHeight; return fit(word, Math.min(many <= 2 ? 120 : innerHeight > 640 ? 56 : 46, high * (many <= 2 ? .5 : .46)), 20, high - 24); });
  words.forEach(word => { word.style.fontSize = `${Math.min(...sizes)}px`; });
}

export function show(state, scene) {
  // Not before the first news: until then the icons may not be there.
  if (changed('fixed', true)) {
    by('open').innerHTML = cap(null, 'More');
    for (const id of ['settings', 'previous', 'next']) by(id).innerHTML = cap(id);
  }
  talk(state, scene);
  cancel(state);
  toggle(state);
  answers(state);
}
