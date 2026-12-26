// Puts the right page up for what the car says is going on, and keeps the time.
//
// In the car a page is a still picture: it is there at once, and changes only with the state and the minute.
// On the phone one page is written over another, and Shifty walks to his next place.
import { POKED } from './eggs.js';
import { PARTY_MS, party } from './party.js';
import { Page, onRefusal } from './page.js';
import { alarm } from './alarm.js';
import { grid, measure } from './grid.js';
import { home } from './home.js';
import { menu } from './menu.js';
import { shifty } from './shifty.js';
import { talk } from './talk.js';
import { fit } from './text.js';

const root = document.documentElement;
const screen = document.getElementById('screen');
const notice = document.getElementById('notice');

// What this page knows that the car doesn't.
const own = { menu: null, party: null };
let up = null; // the page that is up, and how to tell it of a change
let look = ''; // the grid and the knobs it was drawn for

const kindOf = (state) => {
  if (state.alarm) return alarm;
  if (state.voice.phase !== 'idle') return talk;
  if (own.party) return party;
  return own.menu ? menu : home;
};

/** What a page is told besides the car's state, and what it can ask of this one. */
const about = () => ({
  ...own.menu,
  egg: own.party,
  openMenu: (tab = 'themes') => ((own.menu = { tab, from: 0 }), draw()),
  showTab: (tab, from = 0) => ((own.menu = { tab, from }), draw()),
  closeMenu: () => ((own.menu = null), draw()),
});

function draw() {
  const { state } = car;
  const kind = kindOf(state);
  const more = about();
  const key = `${look} ${kind.key(state, more)}`;
  if (up?.key === key) {
    up.update(state);
    return keepTime();
  }
  // Whatever was still on its way out goes at once: there are never more than two.
  screen.querySelectorAll('.goes').forEach((el) => el.remove());
  const old = up?.page;
  const page = new Page(kind.name);
  const update = kind.build(page, state, more);
  up = { key, page, update };
  notice.hidden = true;
  old?.close();
  if (car.still) screen.replaceChildren(page.el);
  else screen.append(page.el);
  if (old && !car.still) {
    old.el.classList.remove('comes');
    old.el.classList.add('goes');
    old.el.inert = true;
    page.el.classList.add('comes');
    setTimeout(() => old.el.remove(), 210);
  }
  page.up();
  keepTime();
}

// --- the time: one timeout, for when it next changes something that is on the screen

let waiting = 0;
function keepTime() {
  clearTimeout(waiting);
  waiting = setTimeout(tell, Math.min(60000 - (Date.now() % 60000), up.page.due()) + 20);
}
function tell() {
  up.page.tick();
  up.page.el.querySelectorAll('.now').forEach((el) => (el.textContent = car.time()));
  keepTime();
}
document.addEventListener('visibilitychange', () => document.hidden || tell());

// --- what changes the grid or the colours changes everything

function restyle() {
  const { knobs } = car.state.theme;
  measure(knobs);
  look = JSON.stringify([grid, knobs, car.state.night]);
  draw();
}
addEventListener('resize', restyle);

// --- touches

// A key lights as it is touched, for long enough to be seen in the car.
addEventListener(
  'pointerdown',
  (e) => {
    const key = e.target.closest('.tap');
    if (!key) return;
    key.classList.add('hit');
    setTimeout(() => key.classList.remove('hit'), 180);
  },
  true,
);

// What was asked for can't be done: the car's own words for it, over whatever is up, until the next touch or page.
onRefusal((message) => {
  const { size, lines } = fit(message, grid.cols - 4, 4, [2, 1]);
  notice.className = `x${size}`;
  notice.textContent = lines.join('\n');
  notice.hidden = false;
});

// He can be played with on the phone, and only there.
let partying = 0;
function endParty() {
  clearTimeout(partying);
  own.party = null;
  draw();
}
car.on('touch', ({ x, y, kind }) => {
  if (kind === 'tap') notice.hidden = true;
  if (car.still) return;
  shifty.look(x);
  if (kind !== 'tap') return;
  if (own.party) return endParty();
  if (kindOf(car.state) !== home || !shifty.has(x, y) || !shifty.poke()) return;
  own.party = POKED;
  draw();
  partying = setTimeout(endParty, PARTY_MS);
});

car.on('state', (state) => {
  if (state.voice.phase !== 'idle' || state.alarm) [own.menu, own.party] = [null, null];
  restyle();
});
car.on('leaving', (ms) => {
  if (car.still) return;
  root.style.setProperty('--leaving', `${ms}ms`);
  root.dataset.leaving = '';
  // Still here a while later: it didn't come to anything.
  setTimeout(() => delete root.dataset.leaving, ms + 2000);
});
