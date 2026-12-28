// Whose turn it is to talk, before Shifty's snout: a microphone for the driver, or the sound of his own voice. They are one size.
import { grid } from './grid.js';
import { h } from './page.js';
import { icon, pathOf, picture } from './icon.js';
import { shifty } from './shifty.js';

const [ACROSS, DOWN] = [12, 14];

/** An element of that many pixels, each of them whole ones of the screen's. */
const frame = (what, about, ...inside) => {
  const pixel = Math.round(grid.cw * devicePixelRatio * (grid.shape === 'split' ? 0.34 : 0.55)) / devicePixelRatio;
  return h(what, { 'aria-hidden': 'true', style: { width: `${ACROSS * pixel}px`, height: `${DOWN * pixel}px` }, ...about }, ...inside);
};

/** His voice: three rings, from the end of his snout. */
export function voice() {
  const lit = (x, y) => {
    const [dx, dy] = [ACROSS + 1 - x - 0.5, y + 0.5 - DOWN / 2];
    const far = Math.hypot(dx, dy);
    return far % 4 > 2.4 && Math.abs(dy) < dx * 0.85;
  };
  return frame('div.voice', {}, picture(pathOf(lit, ACROSS, DOWN), ACROSS, DOWN));
}

/** The driver's: a microphone that fills with light, a quarter at a time, as they are heard. It is all that changes by itself in the car. */
export function meter(page) {
  // Only what there is of it in the icon's 16 pixels.
  const mic = () => {
    const svg = icon('mic');
    svg.setAttribute('viewBox', `2 1 ${ACROSS} ${DOWN}`);
    return svg;
  };
  const full = h('span.full', {}, mic());
  const hear = (level) => full.style.setProperty('--heard', Math.round(level * 4) / 4);
  hear(Number(document.documentElement.style.getPropertyValue('--level'))); // it goes on where another page left off
  page.on('level', hear);
  return frame('div.meter', { 'data-meter': '' }, mic(), full);
}

/** Moves the mark in `turn` right before his snout, as far as the room there goes up and down. It stays where it is without him. */
export function bySnout(turn) {
  if (!shifty.at) return;
  const [room, mark] = [turn.getBoundingClientRect(), turn.firstChild.getBoundingClientRect()];
  const { x, y } = shifty.snout;
  const top = Math.min(room.bottom - mark.height, Math.max(room.top, y - mark.height / 2));
  turn.firstChild.style.translate = `${Math.round(x - grid.cw - mark.right)}px ${Math.round(top - mark.top)}px`;
}
