// The cover of what is playing. Without one, a pattern of blocks made from the title: the same title, the same pattern.
import { grid } from './grid.js';
import { h } from './page.js';

export function cover(media, cells) {
  const frame = h('div.cover', { style: { '--cells': cells } });
  if (media.art) {
    const picture = h('img', { src: media.art, alt: '' });
    picture.addEventListener('error', () => picture.replaceWith(pattern(media.title + media.artist)), { once: true });
    frame.append(picture);
  } else frame.append(pattern(media.title + media.artist));
  return frame;
}

function pattern(name) {
  const across = 12;
  let seed = 7;
  for (const letter of name) seed = (Math.imul(seed, 31) + letter.codePointAt(0)) >>> 0;
  const next = () => (seed = (Math.imul(seed ^ (seed >>> 15), 0x2c1b3c6d) + 0x6d2b79f5) >>> 0) / 4294967296;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = across;
  const context = canvas.getContext('2d');
  const style = getComputedStyle(document.documentElement);
  const colours = ['--faint', '--ink', '--ink', '--bright', '--work'].map((c) => style.getPropertyValue(c));
  // Waves of two lengths, folded down the middle: it reads as a record's sleeve, not as noise.
  const [a, b, c, d] = [next() * 6, next() * 6, 0.35 + next() * 0.7, 0.35 + next() * 0.7];
  for (let y = 0; y < across; y++) {
    for (let x = 0; x < across / 2; x++) {
      const v = Math.sin(x * c + a) + Math.sin(y * d + b) + Math.sin((x + y) * 0.5 + a) + (next() - 0.5) * 0.7;
      if (v < -0.4) continue;
      context.fillStyle = colours[Math.min(4, Math.floor((v + 0.4) * 1.7))];
      context.fillRect(x, y, 1, 1);
      context.fillRect(across - 1 - x, y, 1, 1);
    }
  }
  canvas.className = 'pattern';
  canvas.style.setProperty('--dot', `${(grid.cw * 12) / across}px`);
  return canvas;
}
