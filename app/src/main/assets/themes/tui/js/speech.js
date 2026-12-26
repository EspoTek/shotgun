// The two sides of a conversation, as pictures: his voice, and the driver's.
import { grid } from './grid.js';
import { h } from './page.js';
import { icon } from './icon.js';

/** Where the end of his snout is as he talks: a part of his height, down from the top. */
const MOUTH = 0.55;

/**
 * His voice: rings from the end of his snout, in the dots of braille, on a canvas behind the words. `el` is where they go
 * and `above` how many rows over it they can have too; they keep under `words`, a place on the page.
 */
export function rings(el, perch, { above, words }) {
  const size = grid.cw / 2;
  const box = el.getBoundingClientRect();
  const him = perch.getClientRects().length ? perch.getBoundingClientRect() : null;
  const across = Math.floor(box.width / size + 0.01);
  const down = Math.floor((box.height + above * grid.ch) / size + 0.01);
  const [left, top] = [box.left, box.bottom - down * size];
  // Three pixels to a dot, two of them lit, and stretched to size.
  const canvas = h('canvas', { width: across * 3, height: down * 3, style: { width: `${across * size}px`, height: `${down * size}px` } });
  const context = canvas.getContext('2d');
  context.fillStyle = getComputedStyle(el).getPropertyValue('--ask');
  const mouth = him ? { x: (him.left - left) / size, y: (him.top + him.height * MOUTH - top) / size } : { x: across + 2, y: down / 2 };
  // With no room before him they go up, over his head.
  const up = mouth.x < across * 0.6;
  const most = up ? 52 : Math.min(mouth.x, 58);
  for (let y = Math.max(0, Math.ceil((words - top) / size) + 1); y < down; y++) {
    for (let x = 0; x < across; x++) {
      const [dx, dy] = [mouth.x - x - 0.5, y + 0.5 - mouth.y];
      const far = Math.hypot(dx, dy);
      if (far > most || far % 10 < 7.2) continue;
      if (up ? dy > -dx * 0.1 || dx < dy * 0.9 : dx < 1.5 || Math.abs(dy) > dx * 0.72 + 0.5) continue;
      context.globalAlpha = Math.pow(1 - far / most, 0.6);
      context.fillRect(x * 3, y * 3, 2, 2);
    }
  }
  el.append(canvas);
}

/** The driver's: a microphone that fills with light, a quarter at a time, as they are heard. It is all that changes by itself in the car. */
export function meter(page, small) {
  // Only what there is of it in the icon's 16 pixels: 12 across and 14 down, each of them whole ones of the screen's.
  const pixel = Math.round(grid.cw * devicePixelRatio * (small ? 0.34 : 0.55)) / devicePixelRatio;
  const picture = () => {
    const svg = icon('mic', 16);
    svg.setAttribute('viewBox', '2 1 12 14');
    return svg;
  };
  const full = h('span.full', {}, picture());
  const el = h('div.meter', { 'data-meter': '', 'aria-hidden': 'true', style: { width: `${12 * pixel}px`, height: `${14 * pixel}px` } }, picture(), full);
  const hear = (level) => full.style.setProperty('--heard', Math.round(level * 4) / 4);
  hear(Number(document.documentElement.style.getPropertyValue('--level'))); // it goes on where another page left off
  page.on('level', hear);
  return el;
}
