// The party's host: it hears from the car (car.on) what is going on, and tells everyone what to do about it.
// Each scene is one still picture. In the car it is there at once and stays until the next; the phone moves
// towards it for a moment (js/frame.js, css/motion.css), and then it is as still.
import './outline.js';
import { Bubble } from './bubble.js';
import { dj, friend, guests } from './crew.js';
import { leave, spell, unspell } from './entrance.js';
import { fit, narrow } from './fit.js';
import * as gags from './gags.js';
import { Icing } from './icing.js';
import { balloon, buzzer, land } from './land.js';
import { sky } from './sky.js';
import { play, quiet, volume } from './sound.js';
import { Sprinkles } from './sprinkles.js';
import { Star } from './star.js';
import * as toybox from './toybox.js';
import * as words from './words.js';

const $ = id => document.getElementById(id);
const body = document.body, root = document.documentElement;

const star = new Star($('star'));
const bubble = new Bubble($('bubble'));
const sprinkles = new Sprinkles($('pile'), $('air'));
const icing = new Icing($('icing'));
const band = dj($('dj'));
friend($('rooster'), 'rooster', 'crowing');
friend($('lemon'), 'lemon', 'worried');
buzzer($('buzzer'));
balloon($('balloon'));
$('sung').append(...Array.from({ length: 12 }, () => document.createElement('i')));

/** How much there is to see. In the car it is less: nobody has to look past anything there. */
const amounts = {
  //    guests      sprinkles on 100 px of floor     and thrown up when it goes well
  tea: { guests: 2, floor: { car: 4, phone: 8 }, cheer: { car: 9, phone: 14 } },
  party: { guests: 3, floor: { car: 14, phone: 22 }, cheer: { car: 15, phone: 24 } },
  big: { guests: 4, floor: { car: 20, phone: 40 }, cheer: { car: 24, phone: 36 } },
  chaos: { guests: 5, floor: { car: 40, phone: 75 }, cheer: { car: 36, phone: 54 } },
};
const amount = () => amounts[car.state.theme.knobs.party];

// --- the scenes: the star's pose, the bubble's shape, and how the guests take it. What is behind them is in css/layout.css

const scenes = {
  idle: { mode: 'home' },
  listening: { mode: 'talk', pose: 'listening', bubble: 'heard', crowd: 'hush' },
  working: { mode: 'talk', pose: 'working', bubble: 'think', crowd: 'watch' },
  speaking: { mode: 'talk', pose: 'speaking', bubble: 'say', crowd: 'watch' },
  done: { mode: 'talk', pose: 'done', bubble: 'shout', crowd: 'cheer' },
  failed: { mode: 'talk', pose: 'failed', bubble: 'oops', crowd: 'gasp' },
  alarm: { mode: 'alarm' },
  hello: { mode: 'hello', pose: 'grand' },
};
/** Whoever asked for this theme gets the theme for an answer: the party says hello. */
const isHello = s => s.voice.phase === 'done' && s.voice.command?.kind === 'theme' && s.themes.some(t => t.id === s.theme.id && t.name === s.voice.command.subject);
const sceneOf = s => (isHello(s) ? (s.alarm ? 'alarm' : 'hello') : s.voice.phase !== 'idle' ? s.voice.phase : s.alarm ? 'alarm' : greeting ? 'hello' : 'idle');

/** A note was taken and is read out: it isn't asked for any more. */
const isRead = v => v.phase === 'speaking' && !v.prompt && v.command?.kind === 'note';

/** The words in the bubble: what matters most is big. */
const says = v => {
  if (v.phase === 'listening') return v.heard ? { big: v.heard, small: v.prompt || '' } : { big: v.prompt || words.quiet, small: '' };
  const heard = v.heard && (v.phase === 'working' || v.phase === 'failed') ? `“${v.heard}”` : '';
  return { big: v.text || (v.phase === 'done' ? words.nothing : v.command?.label || ''), small: heard };
};

// --- places

const unit = () => parseFloat(getComputedStyle($('clock')).fontSize) / 48;
const split = matchMedia('(max-aspect-ratio: 1/1) and (max-height: 640px)');
const upright = () => innerHeight > innerWidth;

/** Where the star stands. When it says hello that is half under the screen, and on a phone all of it on it. */
const place = mode => {
  const w = innerWidth, h = innerHeight;
  if (mode === 'hello') { const all = h > w * 1.6, wide = all ? w * 0.9 : Math.min(w * 0.94, h * 1.02), floor = all ? h * 0.9 : h + wide * 0.4; star.stand({ x: w / 2, top: floor - wide * 2, floor, width: wide }); return; }
  const at = document.querySelector(`[data-star-place=${mode}]`);
  if (!at) { star.leave(); return; }
  const r = at.getBoundingClientRect(), u = unit();
  star.stand({ x: r.left + r.width / 2, top: r.top, floor: r.bottom - (mode === 'home' ? $('buzzer').offsetHeight * 0.85 : 0), width: Math.min(r.width, 390 * u) });
};
/** The point the bubble's tail reaches for: the star's mouth. */
const mouth = () => { const b = $('bubble'), u = unit(); return upright() ? [star.middle.x - b.offsetLeft + 40 * u, -30 * u] : [-28 * u, b.offsetHeight * 0.52]; };

const write = v => {
  const { big, small } = says(v), el = $('bubble'), bigEl = el.querySelector('.big'), smallEl = el.querySelector('.small'), tag = el.querySelector('.tag'), u = unit();
  $('talk').toggleAttribute('data-wordy', big.length > 120);
  $('talk').toggleAttribute('data-long', big.length > 32);
  bigEl.textContent = big;
  smallEl.textContent = small;
  tag.hidden = !v.command || (v.phase === 'listening' && !!v.heard);
  // "WhatsApp to Mum: …" needn't say so twice.
  tag.lastElementChild.hidden = !!v.command?.label && big.startsWith(v.command.label);
  fit(bigEl, el, 66 * u, 23 * u, car.state.theme.knobs.size / 100);
};

const answers = v => {
  const box = $('answers'), options = [...box.querySelectorAll('[data-do=answer]')];
  options.forEach(el => { const what = el.textContent.trim().toLowerCase(); el.classList.toggle('yes', what === 'yes'); el.classList.toggle('no', what === 'no'); });
  box.toggleAttribute('data-crowd', options.length > 3);
  box.toggleAttribute('data-long', options.length > 2 || options.some(el => el.textContent.trim().length > 8));
  // With answers to tap, there is no need for it.
  $('finish').hidden = !(v.phase === 'listening' && v.heard && !options.length);
  $('again').hidden = v.phase !== 'failed';
};

// --- from one state to the next

let shown = null;           // the scene on screen; for something done, with its kind
let greeting = false;       // the phone is saying hello

const show = (s, before) => {
  const v = s.voice, to = sceneOf(s), look = scenes[to], now = to === 'done' ? `done ${v.command?.kind}` : isRead(v) ? 'note' : to, changed = now !== shown, was = shown, comes = !before;
  shown = now;
  // What couldn't be done was said long enough.
  if (before) trouble = '';
  if (to !== 'idle' && toybox.isOpen()) toybox.close();
  // The microphone must not hear the party.
  quiet(v.phase === 'listening' || v.phase === 'speaking');

  body.dataset.mode = look.mode;
  body.dataset.scene = to;
  if (before?.recent !== s.recent) toybox.stickers($('recents'), s.recent);
  if (toybox.isOpen()) toybox.draw(s, act);
  room(s);
  answers(v);
  buttons(s);
  sign(banner(s, to));
  labels(s);
  band.play(!!s.media?.playing);
  if (look.bubble) write(v);
  if (to !== 'listening') star.hear(0);

  if (changed) gags.clear();
  if (to === 'idle') star.act(s.media?.playing ? 'dance' : 'home'); else if (changed && now === 'note') gags.reading(star); else if (changed && look.pose) star.act(look.pose);
  $('star').toggleAttribute('data-phones', to === 'idle' && !!s.media?.playing);
  // The phone's first picture is under the theme before it for a moment: the star waits for that, and for its name.
  if (to === 'hello' && comes && !car.still) setTimeout(() => { if (shown === 'hello') place('hello'); }, FADE + 160); else place(look.mode);
  if (changed && to === 'done') {
    const r = $('answers').getBoundingClientRect();
    gags.gag(v.command?.kind, { w: innerWidth, h: innerHeight, box: { x: r.left, y: r.top, w: r.width, h: r.height }, star });
  }
  if (look.bubble) bubble.become(look.bubble, mouth()); else bubble.close();
  if (!changed) return;

  $('guests').dataset.crowd = look.crowd || '';
  const behind = look.mode === 'alarm' ? { x: innerWidth * 0.3, y: innerHeight * 0.6 } : star.middle;
  sky(to, Math.round(behind.x), Math.round(behind.y));
  icing.cover(to === 'hello');
  if (to === 'hello') spell(titled(s), comes ? FADE : 0); else unspell();
  // A book gives light enough of its own.
  sprinkles.cheer(to === 'done' && v.command?.kind !== 'bible' ? { ...star.middle, reach: star.wide.to * 0.56 } : null, amount().cheer[s.surface]);
  // With the same state again it is only the screen that has another size, or the phone that is done with its hello.
  if (to in sounds && before !== s) { if (comes && !car.still) setTimeout(play, FADE, sounds[to]); else play(sounds[to]); }
  // On the phone the sprinkles fall when hello has been said; in the car they lie there.
  if (!car.still && was === 'hello' && to === 'idle') { sprinkles.pour(); play('leap'); }
};
const sounds = { done: 'hooray', failed: 'oops', hello: 'arrive' };
/** The app fades the theme before this one away on top of this page for 350 ms, once this one has drawn. What happens under that is lost. */
const FADE = 230;

/** How much room the cards have, by how many there are. */
const room = s => {
  const n = s.shortcuts.length, many = n > 6, lately = !s.media && s.recent.length && (s.nav || s.warnings.length), cards = [s.nav, s.warnings.length, s.media, lately, many].filter(Boolean).length;
  body.toggleAttribute('data-many', many);
  $('cards').dataset.room = split.matches ? 'mini' : cards < 2 ? 'full' : cards < 3 ? 'compact' : 'mini';
  body.toggleAttribute('data-tight', cards > 1);
  $('sung').hidden = !s.media?.duration;
  $('booth').toggleAttribute('data-long', (s.media?.title.length || 0) > 26);
  $('ringing').toggleAttribute('data-long', (s.alarm?.label.length || 0) > 16);
  $('beans').style.setProperty('--columns', many ? 4 : n > 4 ? 3 : n || 1);
  $('beans').style.setProperty('--across', Math.ceil(n / 2));
  $('recents').hidden = !s.recent.length || !!s.media;
  body.toggleAttribute('data-alone', !cards && !s.recent.length);
};

const buttons = s => {
  const busy = ['listening', 'working', 'speaking'].includes(s.voice.phase), open = toybox.isOpen(), talks = s.voice.phase !== 'idle', ringing = !!s.alarm && body.dataset.mode === 'talk';
  const gone = (id, yes) => $(id).classList.toggle('gone', yes);
  gone('cancel', !busy);
  gone('toys', talks || (!!s.alarm && !open));
  gone('lists', talks || !!s.alarm || open || body.dataset.mode !== 'home');
  gone('settings', talks || !!s.alarm || open);
  gone('hush', !ringing);
  gone('clock', ringing);
  $('toys').querySelector('i').innerHTML = car.icon(open ? 'close' : 'theme');
  $('star').disabled = ['working', 'speaking'].includes(s.voice.phase);
};

// --- what is written on the icing

let trouble = '';
const banner = (s, to) => {
  body.toggleAttribute('data-trouble', !!trouble);
  if (trouble) return [trouble];
  const names = words.names(s.theme.knobs.child);
  if (to === 'done') return words.cheer(names, s.voice.text);
  if (toybox.isOpen()) return [words.dressing];
  if (to !== 'idle') return [''];
  return s.theme.knobs.birthday || names.length ? [titled(s), titled(s, true)] : [''];
};
const titled = (s, short = false) => { const names = words.names(s.theme.knobs.child); return s.theme.knobs.birthday ? words.birthday(short ? names.slice(0, 1) : names) : words.title(names); };

/** Nobody's name is ever cut short: it gets smaller, or something shorter is said. */
const sign = ([full, short = full]) => {
  const el = $('banner'), u = unit();
  el.textContent = full;
  el.style.fontSize = '';
  if (trouble || !full || narrow(el, 30 * u, 23 * u)) return;
  el.textContent = short;
  narrow(el, 30 * u, 17 * u);
};

/** The beans' words, each as big as there is room for. */
const labels = s => {
  const spans = [...document.querySelectorAll('#beans .bean span')].filter(el => el.offsetWidth), u = unit(), small = s.shortcuts.length > 6 && upright() && !split.matches;
  spans.forEach(el => { el.style.fontSize = ''; });
  spans.forEach(el => narrow(el, parseFloat(getComputedStyle(el).fontSize), (small ? 15 : 18) * u));
};

/** How far the song is: one sprinkle more for every twelfth of it. shotgun.js puts it on <html>, in the car every ten
    seconds; css/layout.css keeps it from every drawing on the page, so it is handed on here. */
new MutationObserver(() => {
  const sung = root.style.getPropertyValue('--progress') * 12;
  [...$('sung').children].forEach((el, i) => el.classList.toggle('sung', i < sung));
}).observe(root, { attributeFilter: ['style'] });

// --- the knobs

let knobs = {};
const set = (s, before) => {
  const k = s.theme.knobs, changed = key => knobs[key] !== k[key], night = !before || before.night !== s.night;
  if (changed('sounds')) volume(s.surface === 'car' ? k.sounds / 2 : k.sounds);
  if (changed('size')) body.style.setProperty('--type', k.size / 100);
  if (changed('party')) { sprinkles.fill(amount().floor[s.surface]); guests($('guests'), amount().guests); }
  if (changed('flavour')) land($('land'), k.flavour);
  if (changed('flavour') || changed('star') || changed('birthday')) { star.choose(k.star, k.birthday ? 'party' : k.flavour); redraw(); }
  if (changed('flavour') || night) sprinkles.paint(k.flavour);
  knobs = k;
};
/** The next `show` starts from nothing. */
const redraw = () => { gags.clear(); shown = null; };

// --- coming and going

car.on('state', (s, before) => {
  // The phone says hello first, unless something is going on already.
  if (!before && !car.still && sceneOf(s) === 'idle') {
    greeting = true;
    setTimeout(() => { greeting = false; if (shown === 'hello') show(car.state, car.state); }, FADE + 1100);
  } else if (before && sceneOf(s) !== 'hello') greeting = false;
  set(s, before);
  show(s, before);
});

car.on('level', level => star.hear(level));
car.on('leaving', ms => { if (!car.still) leave(ms, star); });

// --- fingers

/** Do it; and if it can't be done, say why, until something else happens. */
const act = (name, arg) => car.do(name, arg).catch(e => { trouble = e.message; sign(banner(car.state, body.dataset.scene)); play('oops'); });

// The star, the big button it stands on, and whatever is around the two: nobody has to aim.
$('star').onclick = document.querySelector('[data-star-place=home]').onclick = () => { star.tickle(); act(car.state.voice.phase === 'listening' ? 'finish' : 'listen'); };
$('toys').onclick = () => { if (toybox.isOpen()) toybox.close(); else toybox.open(car.state, act); buttons(car.state); sign(banner(car.state, body.dataset.scene)); };

car.on('touch', ({ x, y, kind }) => {
  if (kind !== 'tap') return;
  if (trouble) { trouble = ''; sign(banner(car.state, body.dataset.scene)); }
  sprinkles.burst(x, y);
});
addEventListener('pointerdown', e => {
  const bean = e.target.closest('.bean');
  if (e.target.closest('#star, [data-star-place=home]')) body.dataset.pressed = '';
  if (bean) play('bean', [...bean.parentElement.children].indexOf(bean));
});
for (const end of ['pointerup', 'pointercancel']) addEventListener(end, () => { delete body.dataset.pressed; });

addEventListener('resize', () => { if (!car.state) return; icing.size(); sprinkles.size(); redraw(); show(car.state, car.state); });
