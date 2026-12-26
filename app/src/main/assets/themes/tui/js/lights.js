// A panel of round lamps, with words on it: t3tui's pinball display, as a picture.
import { AMBER, RAMPS, TALL, eachLamp, signWidth } from './letters.js';
import { BEHIND } from './posters.js';
import { grid } from './grid.js';

/** Lit from inside: a lamp is a bright middle, and a softer edge that stays within its own square. */
const lamps = new Map();
function lamp(colour, size) {
  const key = `${colour}${size}`;
  if (!lamps.has(key)) {
    const canvas = new OffscreenCanvas(size, size);
    const context = canvas.getContext('2d');
    const r = size / 2;
    const light = context.createRadialGradient(r, r, 0, r, r, r);
    light.addColorStop(0, `color-mix(in srgb, ${colour} 55%, white)`);
    light.addColorStop(0.45, colour);
    light.addColorStop(0.8, colour);
    light.addColorStop(0.92, 'transparent');
    context.fillStyle = light;
    context.fillRect(0, 0, size, size);
    lamps.set(key, canvas);
  }
  return lamps.get(key);
}

/** How long a panel takes to light up on the phone. */
export const LIGHT_MS = 600;

export class Lights {
  /** A panel in `el`, so many lamps across and down. `lampCells` is how many cells wide one is. */
  constructor(el, across, down, lampCells = 1) {
    Object.assign(this, { el, across, down });
    this.lamp = grid.cw * lampCells;
    this.size = Math.round(this.lamp * devicePixelRatio);
    el.classList.add('lights');
    el.setAttribute('aria-hidden', 'true');
    el.style.width = `${across * this.lamp}px`;
    el.style.height = `${down * this.lamp}px`;
    el.style.setProperty('--lamp', `${this.lamp}px`);
    this.bloom = this.layer('bloom', 1);
    this.front = this.layer('front', this.size);
    el.style.setProperty('--bloom', car.state.theme.knobs.glow / 100 + 0.2);
  }

  layer(name, size) {
    const canvas = document.createElement('canvas');
    canvas.className = name;
    canvas.width = this.across * size;
    canvas.height = this.down * size;
    this.el.append(canvas);
    return canvas.getContext('2d');
  }

  clear() {
    this.front.clearRect(0, 0, this.across * this.size, this.down * this.size);
    this.bloom.clearRect(0, 0, this.across, this.down);
  }

  light(x, y, colour, part = 1) {
    if (x < 0 || y < 0 || x >= this.across || y >= this.down) return;
    const size = this.size * part;
    const edge = (this.size - size) / 2;
    this.front.drawImage(lamp(colour, this.size), x * this.size + edge, y * this.size + edge, size, size);
    this.bloom.fillStyle = colour;
    this.bloom.fillRect(x, y, 1, 1);
  }

  /** One word in the middle. `off` is how many lamps each letter of it is out of line. */
  sign(text, colours = AMBER, off = []) {
    const [left, top] = [Math.floor((this.across - signWidth(text)) / 2), Math.floor((this.down - TALL) / 2)];
    eachLamp(text, (x, y, i) => this.light(left + x, top + y + (off[i] ?? 0), colours[y]));
  }

  /** Two rows of bulbs, above and below. */
  bulbs(colour) {
    for (let x = this.across % 2; x < this.across; x += 2) for (const y of [0, this.down - 1]) this.light(x, y, colour, 0.6);
  }

  /**
   * Two words, with a picture of light behind them (one of BEHIND, or null for none) and bulbs all round.
   * `part` of it is lit, from the middle out: all of it at 1.
   */
  poster([first, second], behind, part = 1) {
    const { across, down } = this;
    this.clear();
    const middle = across / 2;
    const reach = part * (middle + 3);
    const lit = (x) => Math.abs(x + 0.5 - middle) < reach;
    const top = Math.floor((down - TALL * 2 - 2) / 2);
    const words = new Map();
    for (const [word, from] of [[first, top], [second, top + TALL + 2]]) {
      const left = Math.floor((across - signWidth(word)) / 2);
      eachLamp(word, (x, y) => words.set((from + y) * across + left + x, AMBER[y]));
    }
    // It keeps a lamp away from the words, so that they are read first.
    const near = (x, y) => [-1, 0, 1].some((j) => [-1, 0, 1].some((i) => x + i >= 0 && x + i < across && words.has((y + j) * across + x + i)));
    const paint = behind && BEHIND[behind](across, down);
    for (let y = 0; y < down; y++) {
      for (let x = 0; x < across; x++) {
        if (!lit(x)) continue;
        const word = words.get(y * across + x);
        if (word) this.light(x, y, part < 1 && Math.abs(x + 0.5 - middle) > reach - 3 ? '#ffffff' : word);
        else if (y === 0 || y === down - 1 || x === 0 || x === across - 1) {
          const n = y === 0 || y === down - 1 ? Math.min(x, across - 1 - x) : Math.min(y, down - 1 - y);
          this.light(x, y, n % 4 ? '#8a3d00' : n ? '#ffa800' : '#ffd84d', n % 4 ? 0.4 : 0.85);
        } else if (paint && !near(x, y)) {
          const [ramp, bright] = paint(x, y) || [];
          if (bright > 0.05) this.light(x, y, RAMPS[ramp][Math.min(6, Math.floor(bright * 7))]);
        }
      }
    }
  }
}
