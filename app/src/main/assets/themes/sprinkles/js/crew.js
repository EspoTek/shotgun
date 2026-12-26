// Everyone but the star: the DJ, the rooster, the lemon who holds up a warning, and the guests in the pile.
import { friends } from './figures.js';
import { inked, flat, stroke, oval, shade, clip, name } from './ink.js';
import { poses } from './poses.js';
import { Puppet } from './puppet.js';

/** One of them in an element, in a pose. */
export const friend = (el, who, pose) => { const puppet = new Puppet(el, friends[who]()); puppet.pose(poses[pose]); return puppet; };

/** The DJ: `play(true)` while there is music. */
export const dj = el => { const one = friend(el, 'cupcake', 'slumped'); return { play: on => { el.toggleAttribute('data-playing', on); one.pose(poses[on ? 'mixing' : 'slumped']); } }; };

// --- the guests: gumdrops. What they think of it is up to css/parts.css; every face they have is in the drawing.

const drop = (colour, hat) => {
  const body = 'M8,98C6,60 20,8 52,8C84,8 98,60 96,98C74,106 30,106 8,98Z', all = name('clip');
  return `<svg viewBox="0 0 104 110"><g class="gum">`
    + `<g class="arms">${stroke('M12,72C-6,62 -12,44 -8,26M92,72C110,62 116,44 112,26', 7)}${inked(oval(-8, 22, 9), 'glove', 5)}${inked(oval(112, 22, 9), 'glove', 5)}</g>`
    + `${clip(all, body)}${inked(body, 'gumdrop', 7)}${shade(all, 46, 48, 38, 56)}${stroke('M22,58C22,40 28,28 36,22', 6, 'shine')}`
    + `<g class="looking">${[36, 66].map(x => `${inked(oval(x, 50, 12, 14), 'eye', 4.5)}<g class="gaze">${flat(oval(x, 50, 6.6, 8), 'pupil')}${flat(oval(x + 2.4, 46.6, 2.2), 'eye')}</g>`).join('')}</g>`
    + `<g class="laughing">${stroke('M25,54C29,42 41,42 46,54M57,54C61,42 73,42 78,54', 6)}</g>`
    + `<g class="mouth-o">${inked(oval(51, 76, 6, 7), 'mouth', 4)}</g><g class="mouth-d">${inked('M36,70C44,73 58,73 67,70C66,90 38,90 36,70Z', 'mouth', 4)}</g><g class="mouth-n">${stroke('M39,82C46,72 57,72 64,82', 5)}</g>`
    + (hat ? `<g transform="translate(54 14) rotate(8)">${inked('M-17,4C-8,10 8,10 17,4L2,-34Z', `c${colour % 6 + 1}`, 5)}${inked(oval(2, -36, 7), 'glove', 4)}</g>` : '')
    + '</g></svg>';
};

export const guests = (el, count) => {
  el.innerHTML = Array.from({ length: count }, (_, i) => `<div class="guest" data-sweet="${i * 5 % 6 + 1}" style="--at:${((i + 0.5) / count).toFixed(3)};--big:${[0.94, 1.12, 1][i % 3]};--n:${i}">${drop(i * 5 % 6 + 1, i % 2 === 0)}</div>`).join('');
};
