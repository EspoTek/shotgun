// Hello: the name of the party, on icing from edge to edge, and the star, enormous, holds it high. In the
// car that is a picture of its own, for as long as the car says that this theme was chosen. The phone begins with it:
// the letters hop in and the star comes up under them, once, and then it leaps to its place.
// And the way out of the phone: eaten, in three bites.
import { arrive, depart } from './frame.js';
import { play } from './sound.js';

const title = document.getElementById('title');

/** The name, a letter at a time, as big as fits. Words stay whole when it runs over more lines. */
export const spell = (name, wait = 0) => {
  const big = document.createElement('b'), high = innerHeight * (innerWidth > innerHeight ? 0.26 : innerHeight > innerWidth * 1.6 ? 0.36 : 0.47), letters = [];
  big.append(...name.split(' ').flatMap(word => {
    const whole = document.createElement('span');
    whole.append(...[...word].map(letter => { const i = document.createElement('i'); i.textContent = letter; letters.push(i); return i; }));
    return [whole, ' '];
  }));
  title.replaceChildren(big);
  let size = 1;
  const fits = () => { big.style.setProperty('--size', size.toFixed(2)); return big.offsetHeight <= high && big.scrollWidth <= innerWidth * 0.95; };
  while (!fits() && size > 0.3) size -= 0.04;
  letters.forEach((i, n) => arrive(i, { scale: [0, 1], rotate: ['-40deg', '0deg'], translate: ['0 .8em', '0 0'] }, { duration: 420, delay: wait + n * Math.min(18, 300 / letters.length) }));
};
export const unspell = () => [...title.children].forEach(depart);

/** A mouthful: a circle whose edge is toothmarks, with the cake showing. */
const bite = (x, y, r) => {
  const teeth = Math.round(r / 26), points = Array.from({ length: teeth }, (_, i) => { const a = i / teeth * Math.PI * 2; return `${(x + Math.cos(a) * r).toFixed(1)},${(y + Math.sin(a) * r).toFixed(1)}`; });
  const d = `M${points[0]}${[...points.slice(1), points[0]].map(p => `A${(r * 3.3 / teeth).toFixed(1)},${(r * 3.3 / teeth).toFixed(1)} 0 0 1 ${p}`).join('')}Z`;
  return `<path class="stroke ink" stroke-width="34" d="${d}"/><path class="stroke dough" stroke-width="24" d="${d}"/><path class="eaten" d="${d}"/>`;
};

/** The page fades while this goes on, so it is over well before the end of `ms`. The last to go is the star. */
export const leave = (ms, star) => {
  play('chomp');
  const w = innerWidth, h = innerHeight, far = Math.hypot(w, h), layer = document.getElementById('bites');
  star.act('failed');
  const mouths = [[w * 1.1, h * 0.12, far * 0.42, 1, -0.4], [-w * 0.1, h * 0.94, far * 0.46, -1, 0.4], [w * 0.4, h * 0.4, far * 0.86, -0.3, -1]], when = [0, 0.18, 0.42];
  layer.innerHTML = `<svg width="${w}" height="${h}">${mouths.map(([x, y, r]) => `<g>${bite(x, y, r)}</g>`).join('')}</svg>`;
  [...layer.firstChild.children].forEach((g, i) => {
    const [, , r, dx, dy] = mouths[i];
    arrive(g, { transform: [`translate(${dx * r * 1.3}px, ${dy * r * 1.3}px)`, 'translate(0, 0)'] }, { duration: ms * 0.3, delay: ms * when[i], easing: 'cubic-bezier(.4,0,.3,1.2)' });
  });
};
