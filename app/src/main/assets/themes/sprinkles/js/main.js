// The party's host: it hears from the car (car.on) what is going on, and shows it. Each scene is one still picture:
// the star, and what there is to say. In the car it is there at once and stays until the next; the phone moves
// towards it for a moment (js/frame.js, css/motion.css), and then it is as still.
import './outline.js';
import { Bubble } from './bubble.js';
import { buzzer } from './buzzer.js';
import { leave, spell, unspell } from './entrance.js';
import { fit, narrow, unit } from './fit.js';
import * as more from './more.js';
import * as props from './props.js';
import { sky } from './sky.js';
import { play, quiet, volume } from './sound.js';
import { Star } from './star.js';
import * as words from './words.js';

// Words are measured to fit (js/fit.js), so the letters have to be there first.
await Promise.all(['Bagel', 'Grandstander'].map(name => document.fonts.load(`800 40px ${name}`)));

const $ = id => document.getElementById(id);
const body = document.body;

const star = new Star($('star'));
const bubble = new Bubble($('bubble'));
buzzer($('buzzer'));

// --- the scenes: the star's pose and the bubble's shape. What is behind them is in css/layout.css

const scenes = {
  idle: { mode: 'home' },
  listening: { mode: 'talk', pose: 'listening', bubble: 'heard' },
  working: { mode: 'talk', pose: 'working', bubble: 'think' },
  speaking: { mode: 'talk', pose: 'speaking', bubble: 'say' },
  done: { mode: 'talk', bubble: 'shout' },              // the pose goes by what was done: js/props.js
  failed: { mode: 'talk', pose: 'failed', bubble: 'oops' },
  alarm: { mode: 'talk', bubble: 'shout' },
  hello: { mode: 'hello', pose: 'grand' },
};
/** Whoever asked for this theme gets the theme for an answer: the party says hello. */
const isHello = s => s.voice.phase === 'done' && s.voice.command?.kind === 'theme' && s.themes.some(t => t.id === s.theme.id && t.name === s.voice.command.subject);
const sceneOf = s => (isHello(s) ? (s.alarm ? 'alarm' : 'hello') : s.voice.phase !== 'idle' ? s.voice.phase : s.alarm ? 'alarm' : greeting ? 'hello' : 'idle');

/** A note was taken and is read out: it isn't asked for any more. */
const isRead = v => v.phase === 'speaking' && !v.prompt && v.command?.kind === 'note';

/** The one thing in the bubble. */
const says = ({ voice: v, alarm }, scene) => {
  if (scene === 'alarm') return alarm.label;
  if (scene === 'listening') return v.heard || v.prompt || words.quiet;
  // It starts to work before there is anything to say about it: until then the driver's words stay.
  return v.text || (scene === 'done' ? words.nothing : v.heard);
};

// --- places

const upright = () => innerHeight > innerWidth;

/** Where the star stands. When it says hello that is half under the screen, and on a phone all of it on it. */
const place = mode => {
  const w = innerWidth, h = innerHeight;
  if (mode === 'hello') { const all = h > w * 1.6, wide = all ? w * 0.9 : Math.min(w * 0.94, h * 1.02), floor = all ? h * 0.9 : h + wide * 0.46; star.stand({ x: w / 2, top: floor - wide * 2, floor, width: wide }); return; }
  const r = document.querySelector(`[data-star-place=${mode}]`).getBoundingClientRect();
  star.stand({ x: r.left + r.width / 2, top: r.top, floor: r.bottom - (mode === 'home' ? $('buzzer').offsetHeight * 0.85 : 0), width: r.width });
};
/** The point the bubble's tail reaches for: the star's mouth. */
const mouth = () => { const b = $('bubble'), u = unit(); return upright() ? [star.middle.x - b.offsetLeft + 40 * u, -30 * u] : [-28 * u, b.offsetHeight * 0.52]; };

const write = (s, scene) => {
  const el = $('bubble'), big = el.querySelector('.big'), tag = document.querySelector('.tag'), { command } = s.voice;
  big.textContent = says(s, scene);
  tag.hidden = !command || scene === 'alarm';
  // "WhatsApp to Mum: …" needn't say so twice.
  const label = tag.lastElementChild;
  label.hidden = !!command?.label && big.textContent.startsWith(command.label);
  // Three letters of a name say less than the icon alone.
  if (label.offsetWidth) label.hidden = !narrow(label, 30 * unit(), 20 * unit());
  fit(big, el, 66, 24);
};

const answers = (s, scene) => {
  const box = $('answers'), corner = $('corner'), v = s.voice, options = [...box.querySelectorAll('[data-do=answer]')];
  options.forEach(el => { const what = el.textContent.trim().toLowerCase(); el.classList.toggle('yes', what === 'yes'); el.classList.toggle('no', what === 'no'); });
  $('talk').toggleAttribute('data-crowd', options.length > 2);
  box.toggleAttribute('data-long', options.length > 2 || options.some(el => el.textContent.trim().length > 8));
  // Large, unless it is the smaller matter of the moment: then it is in the corner.
  const to = (id, large) => { const el = $(id), there = large ? box : corner; if (el.parentElement !== there) { if (large) there.append(el); else $('cancel').before(el); } };
  to('finish', !options.length);
  to('stop', scene === 'alarm');
  $('finish').hidden = !(v.phase === 'listening' && v.heard);
};

// --- from one state to the next

let shown = null;           // the scene on screen; for something done, with its kind
let greeting = false;       // the phone is saying hello

const show = (s, before) => {
  const v = s.voice, to = sceneOf(s), look = scenes[to], now = to === 'done' ? `done ${v.command?.kind}` : isRead(v) ? 'note' : to, changed = now !== shown, was = shown, comes = !before;
  shown = now;
  // What couldn't be done was said long enough.
  if (before) say('');
  if (to !== 'idle' && more.isOpen()) more.close();
  // The microphone must not hear the party.
  quiet(v.phase === 'listening' || v.phase === 'speaking');

  body.dataset.mode = look.mode;
  body.dataset.scene = to;
  if (more.isOpen()) more.draw(s, act);
  $('battery').toggleAttribute('data-low', s.phone.battery <= 20);
  if (to === 'idle') {
    for (const box of document.querySelectorAll('#home .slot:not([hidden]) .words')) fit(box.firstElementChild, box, 56, 27);
  }
  if (look.bubble) { answers(s, to); write(s, to); }
  if (to !== 'listening') star.hear(0);

  if (to === 'idle') { props.clear(star); star.act(s.media?.playing ? 'dance' : 'home'); } else if (changed) {
    if (to === 'done') props.done(star, v.command?.kind);
    else if (to === 'alarm') props.ringing(star);
    else if (now === 'note') props.reading(star);
    else { props.clear(star); star.act(look.pose); }
  }
  $('star').toggleAttribute('data-phones', to === 'idle' ? !!s.media?.playing : now === 'done music');
  // The phone's first picture is under the theme before it for a moment: the star waits for that, and for its name.
  if (to === 'hello' && comes && !car.still) setTimeout(() => { if (shown === 'hello') place('hello'); }, FADE + 160); else place(look.mode);
  if (look.bubble) bubble.become(look.bubble, mouth()); else bubble.close();
  if (!changed) return;

  sky(to, star.middle);
  if (to === 'hello') spell(words.title(s.theme.knobs), comes ? FADE : 0); else unspell();
  // With the same state again it is only the screen that has another size, or the phone that is done with its hello.
  if (to in sounds && before !== s) { if (comes && !car.still) setTimeout(play, FADE, sounds[to]); else play(sounds[to]); }
  if (!car.still && was === 'hello' && to === 'idle') play('leap');
};
const sounds = { done: 'hooray', failed: 'oops', hello: 'arrive' };
/** The app fades the theme before this one away on top of this page for 350 ms, once this one has drawn. What happens under that is lost. */
const FADE = 230;

// --- the knobs

let knobs = {};
const set = s => {
  const k = s.theme.knobs, changed = key => knobs[key] !== k[key];
  if (changed('sounds')) volume(s.surface === 'car' ? k.sounds / 2 : k.sounds);
  if (changed('flavour') || changed('star') || changed('birthday')) { star.choose(k.star, k.birthday ? 'party' : k.flavour); redraw(); }
  knobs = k;
};
/** The next `show` starts from nothing. */
const redraw = () => { shown = null; };

// --- coming and going

car.on('state', (s, before) => {
  // The phone says hello first, unless something is going on already.
  if (!before && !car.still && sceneOf(s) === 'idle') {
    greeting = true;
    setTimeout(() => { greeting = false; if (shown === 'hello') show(car.state, car.state); }, FADE + 1100);
  } else if (before && sceneOf(s) !== 'hello') greeting = false;
  set(s);
  show(s, before);
});

car.on('level', level => star.hear(level));
car.on('leaving', ms => { if (!car.still) leave(ms, star); });

// --- fingers

/** Why something couldn't be done, until something else happens. */
const say = what => { $('trouble').textContent = what; };
const act = (name, arg) => car.do(name, arg).catch(e => { say(e.message); play('oops'); });

$('speak').onclick = () => { star.tickle(); act('listen'); };
$('open').onclick = () => more.open(car.state, act);

car.on('touch', ({ kind }) => { if (kind === 'tap') say(''); });
addEventListener('pointerdown', e => {
  const bean = e.target.closest('.bean');
  if (e.target.closest('#speak')) body.dataset.pressed = '';
  if (bean) play('bean', [...bean.parentElement.children].indexOf(bean));
});
for (const end of ['pointerup', 'pointercancel']) addEventListener(end, () => { delete body.dataset.pressed; });

addEventListener('resize', () => { if (!car.state) return; redraw(); show(car.state, car.state); });
