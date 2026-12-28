// What the deck does with the news from the car. One word on <html>, `data-scene`, says which picture it is; css/layout.css
// sets it out, and each part draws what it shows. Nothing here keeps a clock running but the one that waits for the next minute.
import './brushed.js';
import * as keys from './keys.js';
import * as more from './more.js';
import * as tangle from './tangle.js';
import * as tape from './tape.js';
import { clock, write } from './tube.js';
import { changed, forget, picture } from './small.js';

const root = document.documentElement;
const { car } = window;
const by = id => document.getElementById(id);

let refusal = '';     // why the car couldn't do what was tapped: until the next tap, command or direction

/** Which picture it is: home, more, listen (the driver talks), ask (a question with answers to tap), tell (all else that is said) or alarm. */
function which({ alarm, voice }) {
  if (alarm) return 'alarm';
  if (voice.phase === 'idle') return more.open() ? 'more' : 'home';
  return voice.options.length ? 'ask' : voice.phase === 'listening' ? 'listen' : 'tell';
}

/** What the display says. `tube` is how it is set out, `icon` whose app it is where there is no cassette to say so. */
function said({ voice, media, nav, warnings, alarm }, scene) {
  const { phase, prompt, text, heard, command } = voice;
  if (scene === 'alarm') return { tube: 'alarm', big: alarm.label };
  if (scene === 'home' || scene === 'more') {
    if (refusal) return { tube: 'warn', big: refusal };
    if (nav) return { tube: 'nav', turn: nav.title, big: nav.text, icon: nav.appIcon };
    if (warnings.length) return { tube: 'warn', big: warnings[0] };
    return { tube: 'time', big: media ? media.title : '' };
  }
  // The driver's own words take the place of the question.
  if (phase === 'listening') return { tube: scene, big: heard || prompt || 'Speak now', icon: command ? command.appIcon : null };
  if (scene === 'ask') return { tube: scene, big: prompt || text, icon: command ? command.appIcon : null };
  // The dots of "Finding…" are left out: the letters can be bigger.
  return { tube: scene, big: text.replace(/…$/, '') || (phase === 'done' ? 'Done' : command ? command.label : 'One moment') };
}

function display(state, scene, { tube, big, turn = '', icon = null }) {
  picture(by('source'), icon);
  if (changed('sign', tube)) by('sign').innerHTML = tube === 'warn' ? car.icon('warning') : '';

  const { battery, charging } = state.phone;
  by('battery').toggleAttribute('data-low', battery <= 20);
  if (changed('plug', charging)) by('plug').innerHTML = car.icon(charging ? 'charging' : 'battery');

  // Each field is drawn again only when it has something else to say, or looks different.
  const { display: colour, dimmer } = state.theme.knobs, { phase } = state.voice;
  const upright = innerHeight > innerWidth, phone = upright && innerHeight >= 600;
  const field = (id, value, draw) => {
    const el = by(id);
    if (el.offsetParent === null || !changed(id, [value, tube, phase, innerWidth, innerHeight, el.clientWidth, el.clientHeight, devicePixelRatio, colour, dimmer, state.night])) return;
    el.setAttribute('aria-label', value);
    draw(el, value);
  };
  // On the phone the display takes a moment to warm up when there is another scene.
  if (changed('warm', [scene, phase]) && !car.still) by('tube').animate({ opacity: [.4, 1] }, 160);
  const centre = scene === 'alarm' || (upright && !state.media);
  field('clock', car.time(), (el, value) => clock(el, value, centre));
  field('charge', `${battery}%`, (el, value) => write(el, value, { least: 20 }));
  field('turn', turn, (el, value) => write(el, value, { least: 20 }));
  // As big as it goes, but a title is no bigger than the time, and while words keep coming in they start at a size that has room for more of them.
  const rows = scene === 'home' && tube === 'time' ? 2 : scene === 'listen' ? (upright ? 4 : 3) : 1;
  field('words', big, (el, value) => write(el, value, { rows, least: scene === 'home' ? 24 : phone ? 26 : upright ? 28 : 34, centre, top: tube === 'time' || (upright && !!icon) }));
}

// --- all of it

let minute = 0;

function show() {
  const { state } = car;
  if (!state) return;     // the letters came before the first news did
  const { alarm, voice } = state;
  if (alarm || voice.phase !== 'idle') { more.shut(); refusal = ''; }
  const scene = which(state), saying = said(state, scene);
  root.dataset.scene = scene;
  root.dataset.tube = saying.tube;
  root.toggleAttribute('data-many', voice.options.length > 4);
  // A question without a "No" among its answers still needs a way out.
  root.toggleAttribute('data-out', scene === 'ask' && !voice.options.some(option => /^no$/i.test(option)));
  // So much to read that the cassette makes room for it.
  root.toggleAttribute('data-long', scene === 'tell' && saying.big.length > 100);
  by('tube').toggleAttribute('data-nav', saying.tube === 'nav');
  // The page is set out for this scene now, so what goes in it can be measured.
  tape.show(state);
  tangle.show(state);
  keys.show(state, scene);
  more.show(state);
  display(state, scene, saying);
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
  const key = e.target.closest('.key');
  if (!key || car.still) return;
  key.classList.add('hit');
  setTimeout(() => key.classList.remove('hit'), 180);
});
document.addEventListener('click', e => {
  const key = e.target.closest('[data-act]');
  if (!key) return;
  const { act, with: arg } = key.dataset;
  if (refusal) { refusal = ''; show(); }
  if (more.press(act, arg)) return show();
  car.do(act, arg).catch(({ message }) => { refusal = message; more.shut(); show(); });
});
