// What the page does with the news from the car. One word hangs over it all, `data-scene` on <html>: css/grid.css says
// what stands where in each, and js/palettes.js in what colours. Every scene is one still picture, drawn in one go.
import { forget } from './fit.js';
import { face } from './faces.js';
import { inks } from './palettes.js';
import * as home from './home.js';
import * as talk from './talk.js';
import * as more from './more.js';
import { flood, unfold, press } from './motion.js';

const root = document.documentElement;
const { car } = window;

const YES_NO = /^(yes|no)$/i;

/** Which picture it is to be. */
function sceneFor({ alarm, voice }) {
  if (alarm) return 'alarm';
  if (voice.phase === 'idle') return more.open() ? 'more' : 'home';
  if (voice.options.length) return voice.options.length === 2 && voice.options.every(o => YES_NO.test(o)) ? 'asking' : 'choosing';
  return voice.phase;
}

function colour({ night, theme: { knobs } }, scene, phase) {
  const { dark, bright } = inks(knobs.palette, scene === 'alarm' ? 'alarm' : phase, night);
  const talking = inks(knobs.palette, 'listening', night);
  const set = (name, value) => root.style.setProperty(`--${name}`, value);
  set('ground', night ? dark : bright);
  set('ink', night ? bright : dark);
  // The button to talk has the colour of what comes next. By day the dot is the dark one of the two, to stand out in the sun.
  set('talk', night ? talking.bright : dark);
  set('on-talk', night ? dark : talking.bright);
  // What is wrong while nothing else is: the red of what failed at night, and by day the darker one of an alarm, to be read on a bright ground.
  set('trouble', night ? inks(knobs.palette, 'failed', night).bright : inks(knobs.palette, 'alarm', night).dark);
}

let minute = 0;

function show() {
  const { state } = car;
  if (!state) return;     // the letters came, or the screen turned, before the first news did
  if (state.voice.phase !== 'idle' || state.alarm) more.shut();
  const scene = sceneFor(state);
  const next = root.dataset.scene && root.dataset.scene !== scene;
  // How everything is set: `least` is the smallest letters may be, in px, and `big` the smallest that are read at a glance.
  const { knobs } = state.theme;
  const type = { face: face(knobs), align: knobs.align, caps: knobs.caps, least: state.surface === 'car' ? 24 : 18, big: 46 };
  if (next) flood();
  root.dataset.scene = scene;
  colour(state, scene, state.voice.phase);
  if (scene === 'home') home.show(state, type);
  else if (scene === 'more') more.show(state, type);
  else { home.forgive(); talk.show(state, scene, type); }
  if (next) unfold();
  // The clock moves on once a minute, in one step.
  clearTimeout(minute);
  minute = setTimeout(show, 60000 - Date.now() % 60000 + 50);
}

car.on('state', show);
addEventListener('resize', show);
document.addEventListener('visibilitychange', () => { if (!document.hidden) show(); });     // a clock that was asleep comes round late
document.fonts.addEventListener('loadingdone', () => { forget(); show(); });

document.addEventListener('click', e => {
  const el = e.target.closest('button');
  if (!el) return;
  press(el);
  if (more.tap(el)) { show(); return; }
  const { act, with: what } = el.dataset;
  if (!act) return;
  // Home has a place to say why something can't be done.
  car.do(act, what).catch(({ message }) => { home.refuse(message); more.shut(); show(); });
});
