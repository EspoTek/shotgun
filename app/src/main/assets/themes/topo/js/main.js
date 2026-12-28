// What the page does with the news from the car. Everything hangs on one word, `data-scene` on <html>:
// home, more, listening, working, speaking, done, failed or alarm. The css says where things are in each.
//
// Each scene is one still picture, printed in one go. Nothing here runs by itself: it all follows from news, from a touch,
// or from a new day, which has a new map. What moves on the phone is in css/motion.css.
import { seedOf } from './chance.js';
import * as home from './home.js';
import { mixInks } from './inks.js';
import { makeLand } from './land.js';
import * as more from './more.js';
import { $, forget } from './small.js';
import * as talk from './talk.js';

const root = document.documentElement;
const { car } = window;

/** Today's land. It is made once a day, or when another country is chosen. */
let land = null;
function landOf({ country }) {
  const today = new Date(), seed = seedOf(`${today.getFullYear()}-${today.getMonth()}-${today.getDate()}`);
  if (!land || land.country !== country || land.seed !== seed) land = makeLand(country, seed);
  return land;
}

let refusal = '';     // why the app couldn't do what was tapped: until the next tap or command

function show() {
  const { state } = car;
  if (!state) return;     // the letters came, or the screen turned, before the first news did
  const { voice, alarm } = state;
  if (voice.phase !== 'idle' || alarm) { more.shut(); refusal = ''; }
  const scene = voice.phase !== 'idle' ? voice.phase : alarm ? 'alarm' : more.open() ? 'more' : 'home';
  root.dataset.scene = scene;
  if (voice.phase === 'idle' || !voice.options.length) delete root.dataset.ask;
  mixInks();
  if (scene === 'home') home.show(state, refusal);
  more.show(state);
  talk.show(state, scene);
  if (scene === 'home') home.print(landOf(state.theme.knobs), state);
  else if (scene !== 'more') talk.print(landOf(state.theme.knobs), state, scene);
}

more.begin(show);
car.on('state', show);
addEventListener('resize', show);
// What was measured in another font has to be measured again.
document.fonts.addEventListener('loadingdone', () => { forget(); show(); });
// A new day has a new map: this looks each time the clock moves on.
new MutationObserver(show).observe($('time'), { childList: true });

document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  if (refusal) { refusal = ''; show(); }
  car.do(el.dataset.act, el.dataset.with).catch(({ message }) => {
    refusal = message;
    more.shut();
    show();
  });
});
