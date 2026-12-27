// What the deck does with the news from the car. One word on <html>, `data-scene`, says which picture it is; css/layout.css
// sets it out, and each part draws what it shows. Nothing here keeps a clock running but the one that waits for the next minute.
import './brushed.js';
import * as keys from './keys.js';
import * as more from './more.js';
import * as tangle from './tangle.js';
import * as tape from './tape.js';
import { clock, lights, write } from './tube.js';
import { changed, forget, picture } from './small.js';

const root = document.documentElement;
const { car } = window;
const by = id => document.getElementById(id);

let refusal = '';     // why the car couldn't do what was tapped: until the next tap, command or direction

// --- the signs in the display, one for each thing that can be going on

const SIGNS = {
  rec: ['REC', '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="currentColor"/></svg>'],
  wait: ['WAIT', '<svg viewBox="0 0 24 24"><path d="M1 3L12 12L1 21ZM12 3L23 12L12 21Z" fill="currentColor"/></svg>'],
  voice: ['VOICE', '<svg viewBox="0 0 24 24"><path d="M1 8H6L13 2V22L6 16H1Z" fill="currentColor"/><path d="M16.500 7.500Q19 12 16.500 16.500M19.500 4Q24.500 12 19.500 20" fill="none" stroke="currentColor" stroke-width="2.600"/></svg>'],
  ok: ['OK', '<svg viewBox="0 0 24 24"><path d="M2 13L9 20L22 4" fill="none" stroke="currentColor" stroke-width="4.500"/></svg>'],
  error: ['ERROR', '<svg viewBox="0 0 24 24"><path d="M4 4L20 20M20 4L4 20" fill="none" stroke="currentColor" stroke-width="4.500"/></svg>'],
};
const LIT = { listening: 'rec', working: 'wait', speaking: 'voice', done: 'ok', failed: 'error' };
by('lamps').innerHTML = Object.entries(SIGNS).map(([id, [word, sign]]) => `<span class="is-${id}">${sign}<b>${word}</b>${id === 'rec' ? '<i id="meter" data-meter><u></u><u></u><u></u><u></u></i>' : ''}</span>`).join('');

// The one mark that shows the driver is heard: four small bars beside REC.
const bars = [...by('meter').children];
const heard = level => bars.forEach((bar, n) => bar.classList.toggle('loud', level * 4 > n + .4));
// The last of it can come in after the driver has been heard out.
car.on('level', level => { if (car.state.voice.phase === 'listening') heard(level); });

// --- what the display says

/** What is written there: big, and in the field beside it. `sign` is the picture beside the words: a warning, or whose turn it is to talk. */
function said({ voice, media, nav, warnings, alarm, theme }, scene) {
  const { phase, prompt, text, heard: words, options, command } = voice;
  if (scene === 'alarm') return { tube: 'alarm', big: alarm.label };
  if (scene === 'home') {
    if (refusal) return { tube: 'warn', sign: 'warning', big: refusal };
    if (nav) return { tube: 'nav', turn: nav.title, big: nav.text, icon: nav.appIcon };
    if (warnings.length) return { tube: 'warn', sign: 'warning', big: warnings[0] };
    return { tube: 'time', big: media ? media.title : theme.knobs.hello };
  }
  // With answers to tap the question stays where it is, and what is heard has a line of its own below it.
  if (scene === 'ask') return { tube: 'ask', sign: phase === 'listening' ? 'mic' : 'voice', big: prompt || text, icon: command ? command.appIcon : null };
  if (phase === 'listening') return { tube: 'talk', big: words || prompt || 'Speak now', cursor: !!words || !!prompt };
  // While Gemini has the microphone its text is "Listening…", so it has to be said who is.
  if (command && command.kind === 'gemini' && phase === 'working') return { tube: 'talk', big: `${command.label}\n${text.replace(/…$/, '')}` };
  // The dots of "Finding…" are left out: the sign WAIT says as much, and the letters can be bigger.
  return { tube: 'talk', big: text.replace(/…$/, '') || (phase === 'done' ? 'Done' : command ? command.label : 'One moment') };
}

/** How loud a song is, as far as one picture can say: always the same for the same song. */
const loud = title => [...title].reduce((sum, c) => (sum * 31 + c.charCodeAt(0)) % 997, 7) / 997;

/** The level lights: one pattern for each thing that can be going on. Only what went wrong is in the red. */
function level({ voice, media }, scene) {
  if (scene === 'home') {
    if (!media || !media.playing) return [n => n < 1, n => n < 1];
    // The light on its own is the loudest it has been.
    const most = .42 + loud(media.title) * .2;
    return [0, 1].map(less => (n, of) => n < Math.round(of * most) - less || n === Math.round(of * most) + 1);
  }
  return {
    listening: [n => n < 0, n => n < 0],
    working: [n => n % 4 < 2, n => n % 4 < 2],
    speaking: [.3, .22].map(half => (n, of) => Math.abs(n + .5 - of / 2) < of * half),
    done: [() => true, () => true],
    failed: [(n, of) => n >= of * .75, (n, of) => n >= of * .75],
  }[voice.phase];
}

/** The day, on two lines: its name, and its date. */
const day = () => [{ weekday: 'long' }, { day: 'numeric', month: 'short' }].map(how => new Date().toLocaleDateString([], how)).join('\n');

function display(state, scene, { tube, sign = null, big, turn = day(), cursor = false, icon = null }) {
  picture(by('source'), icon);
  by('sign').className = sign ?? '';
  by('sign').hidden = !sign;
  if (sign && changed('sign', sign)) by('sign').innerHTML = sign === 'voice' ? SIGNS.voice[1] : car.icon(sign);
  for (const span of by('lamps').children) span.classList.toggle('on', span.className.includes(`is-${LIT[state.voice.phase]}`));
  by('tube').classList.toggle('wrong', state.voice.phase === 'failed');

  // Each field is drawn again only when it has something else to say, or looks different.
  const { display: colour, dimmer, unlit } = state.theme.knobs, upright = innerHeight > innerWidth, phone = upright && innerHeight >= 600, { phase, heard: words } = state.voice;
  const place = ['out', 'many', 'long'].filter(name => name in root.dataset);     // the fields have another size then
  const field = (id, value, draw) => {
    const el = by(id);
    if (el.offsetParent === null || !changed(id, [value, tube, place, innerWidth, innerHeight, el.clientWidth, el.clientHeight, devicePixelRatio, colour, dimmer, unlit, state.night, state.phone.clock24, phase])) return;
    if (id !== 'lights') el.setAttribute('aria-label', value);
    draw(el, value);
  };
  // On the phone the display takes a moment to warm up when there is another scene.
  if (changed('warm', [scene, phase]) && !car.still) by('tube').animate({ opacity: [.4, 1] }, 160);
  const time = car.time();
  field('clock', time, clock);
  field('small', time, clock);
  field('turn', turn, (el, value) => write(el, value, { least: 20 }));
  // As big as it goes, but while words keep coming in they start at a size that has room for more of them.
  const rows = scene === 'talk' && phase === 'listening' ? (phone ? 4 : upright ? 3 : 2) : 1;
  field('words', big, (el, value) => write(el, value, { rows, least: phone ? 22 : upright ? 26 : scene === 'home' ? 28 : 34, cursor, middle: scene === 'alarm' }));
  field('heard', words, (el, value) => write(el, value, { cursor: true }));
  field('lights', [state.media?.title, state.media?.playing], el => lights(el, level(state, scene), phase === 'failed'));
}

// --- all of it

let minute = 0;

function show() {
  const { state } = car;
  if (!state) return;     // the letters came before the first news did
  const { alarm, voice } = state;
  if (alarm || voice.phase !== 'idle') { more.shut(); refusal = ''; }
  const scene = alarm ? 'alarm' : voice.phase !== 'idle' ? (voice.options.length ? 'ask' : 'talk') : more.open() ? 'more' : 'home';
  root.dataset.scene = scene;
  root.toggleAttribute('data-many', voice.options.length > 4);
  // A question without a "No" among its answers still needs a way out.
  root.toggleAttribute('data-out', scene === 'ask' && !voice.options.some(option => /^no$/i.test(option)));
  const saying = said(state, scene);
  root.dataset.tube = saying.tube;
  by('tube').toggleAttribute('data-nav', saying.tube === 'nav');
  root.toggleAttribute('data-long', scene === 'talk' && saying.big.length > 100);
  // The phone has a second row of keys when there are enough to fill it.
  root.style.setProperty('--rows', state.shortcuts.length < 4 ? 1 : 2);
  root.toggleAttribute('data-bare', !state.shortcuts.length);
  // The page is set out for this scene now, so what goes in it can be measured.
  if (voice.phase !== 'listening') heard(0);
  if (scene === 'home' || scene === 'talk') tape.show(state, scene);
  keys.show(state, scene);
  more.show(state);
  display(state, scene, saying);
  if (by('earlier').clientHeight) more.inlay(by('earlier'), state.recent, Math.floor((by('earlier').clientHeight - 16) / 50));
  tangle.show(scene === 'talk' && voice.phase === 'failed', state.night);
  clearTimeout(minute);
  minute = setTimeout(show, 60000 - Date.now() % 60000 + 50);
}

car.on('state', (state, before) => {
  // Where to go is more use to a driver than why a key didn't work.
  if (before && JSON.stringify(state.nav) !== JSON.stringify(before.nav)) refusal = '';
  show();
});
car.on('leaving', ms => {
  if (car.still) return;
  root.style.setProperty('--leaving', `${ms}ms`);
  root.dataset.leaving = '';
  // Still here a while later: it came to nothing.
  setTimeout(() => delete root.dataset.leaving, ms + 2000);
});
addEventListener('resize', show);
document.addEventListener('visibilitychange', () => { if (!document.hidden) show(); });
// What was fitted to its place in another font is fitted again.
document.fonts.addEventListener('loadingdone', () => { forget(); show(); });

// --- fingers

// A key goes down and up again under a finger on the phone. In the car what it did is all there is to see.
document.addEventListener('pointerdown', e => {
  const key = e.target.closest('.key, .case');
  if (!key || car.still) return;
  key.classList.add('hit');
  setTimeout(() => key.classList.remove('hit'), 180);
});
document.addEventListener('click', e => {
  const key = e.target.closest('[data-act]');
  if (!key || key.disabled) return;
  const { act, with: arg } = key.dataset;
  if (refusal) { refusal = ''; show(); }
  if (more.press(act, arg)) return show();
  car.do(act, arg).catch(({ message }) => { refusal = message; more.shut(); show(); });
});
