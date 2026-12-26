// What the sun and the moon are made of: the rays or the stars round it while something is being done, and the moon's face,
// which is as full as the real one is tonight.
import { isSouth } from './daylight.js';

const ray = turn => { const far = turn % 60 ? 75 : 84; return `<path transform="rotate(${turn})" d="M-9.5-58Q0-63 9.5-58L2.6-${far}Q0-${far + 4}-2.6-${far}z"/>`; };
const star = (turn, i) => `<path transform="rotate(${turn}) translate(0 -68) scale(${[1, .55, .75][i % 3]})" d="M0-9Q1.4-1.4 9 0 1.4 1.4 0 9-1.4 1.4-9 0-1.4-1.4 0-9z"/>`;
const around = (many, draw) => Array.from({ length: many }, (_, i) => draw(i * 360 / many, i)).join('');
document.getElementById('rays').innerHTML = `<g class="byday">${around(12, ray)}</g><g class="bynight">${around(9, star)}</g>`;

const MONTH = 29.530588853;                       // from one new moon to the next, in days
const NEW_MOON = Date.UTC(2000, 0, 6, 18, 14);

/** How far the moon is through its month: 0 is new, .5 is full. */
const age = now => (((now - NEW_MOON) / 86400000 / MONTH) % 1 + 1) % 1;

const moon = document.getElementById('moon');
let day = null;
export function rise(now) {
  if (day === now.toDateString()) return;
  day = now.toDateString();
  const old = age(now), wide = Math.cos(2 * Math.PI * old) * 50, waning = old > .5;
  // The part without light: half the disc, more or less what the curve down the middle adds or takes. From the south it is the other way round.
  const dark = `M0-50A50 50 0 0 0 0 50A${Math.abs(wide).toFixed(1)} 50 0 0 ${wide > 0 ? 0 : 1} 0-50z`;
  moon.innerHTML = `<path class="seas" d="M-39-14a11 9 0 1 1 20-5a10 7 0 0 1-20 5zM17-35a8 5 0 1 1 13 6a8 5 0 0 1-13-6zM27 12a10 12 0 1 1 13 12a11 9 0 0 1-13-12zM-34 21a6 6 0 1 1 10 6a6 5 0 0 1-10-6zM-8 39a9 5 0 1 1 15 3a9 4 0 0 1-15-3z"/><path class="unlit" transform="scale(${waning !== isSouth ? -1 : 1} 1)" d="${dark}"/>`;
}
