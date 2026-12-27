// What the page does with the news from the car. Everything on the screen hangs on one word, `data-scene` on <html>:
// home, more, listening, working, speaking, done, failed or alarm. css/view.css says where the sun and the land are in each.
//
// Each scene is a still picture, drawn whole in one go. Nothing here keeps a clock running but the one that waits for the next hour.
// In the car that is all there is to it. What moves on the phone, from one picture to the next, is in css/motion.css.
import { paint } from './daylight.js';
import * as moon from './sun.js';
import './meadow.js';
import * as land from './land.js';
import * as home from './home.js';
import * as talk from './talk.js';
import * as more from './more.js';
import { forget, press } from './small.js';

const root = document.documentElement;
const { car } = window;

// Set out by hand: chance makes clumps.
document.getElementById('stars').innerHTML = [[43, 5], [63, 3], [55, 9], [62, 27], [97, 5], [95.5, 31]].map(([x, y], i) => `<i style="left:${x}vw;top:${y}vh;scale:${[1, .7, 1.25][i % 3]}"></i>`).join('');

/** A note has just been taken, rather than asked for. */
const isNoted = ({ phase, prompt, command }) => !!command && command.kind === 'note' && (phase === 'done' || (phase === 'speaking' && !prompt));

const sceneFor = ({ alarm, voice }) => (alarm ? 'alarm' : voice.phase !== 'idle' ? voice.phase : more.open() ? 'more' : 'home');

// The one mark that shows the driver is heard: the light inside the sun.
const light = document.querySelector('#ear i');
const heard = level => { light.style.opacity = level; };
car.on('level', heard);

let refusal = '';     // why the app couldn't do what was tapped: until the next tap or command
let hourly = 0;

function show() {
  const { state } = car;
  if (!state) return;     // the letters came, or the screen turned, before the first news did
  if (state.voice.phase !== 'idle' || state.alarm) { more.shut(); refusal = ''; }
  const scene = sceneFor(state);
  root.toggleAttribute('data-photo', !!state.theme.knobs.photo);
  paint(state);
  moon.rise(new Date());
  root.dataset.scene = scene;
  root.toggleAttribute('data-noted', isNoted(state.voice));
  land.draw(state, scene);
  home.show(state, refusal);
  talk.show(state, scene);
  more.show(state);
  if (scene !== 'listening') heard(0);
  // The light, the greeting and the day are the hour's. They change with it, in one step.
  clearTimeout(hourly);
  const now = new Date();
  hourly = setTimeout(show, (60 - now.getMinutes()) * 60000 - now.getSeconds() * 1000 + 500);
}

car.on('state', show);
addEventListener('resize', show);
// A clock that was asleep comes round late.
document.addEventListener('visibilitychange', () => { if (!document.hidden) show(); });
// What was fitted to its place in another font has to be fitted again.
document.fonts.addEventListener('loadingdone', () => { forget('greeting', 'notice', 'title', 'words', 'fields', 'answers', 'more'); show(); });

// The one mark that shows the driver is heard: the light inside the sun.

// --- taps

more.begin(show);
document.getElementById('unfold').addEventListener('click', more.unfold);
document.addEventListener('click', e => {
  const el = e.target.closest('button');
  if (!el) return;
  press(el);
  if (refusal) { refusal = ''; show(); }
  if (!el.dataset.act) return;
  car.do(el.dataset.act, el.dataset.with).catch(({ message }) => {
    // The home screen has room to say why.
    refusal = message;
    more.shut();
    show();
  });
});
