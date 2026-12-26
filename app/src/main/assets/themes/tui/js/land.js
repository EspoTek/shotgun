// Where he forages while something is worked on: a jungle under a moon, in the dots of braille.
import { grid } from './grid.js';

/** The same numbers every time: the same jungle for every errand. */
const numbers = (seed) => () => {
  seed = (Math.imul(seed ^ (seed >>> 15), 0x2c1b3c6d) + 0x6d2b79f5) >>> 0;
  return seed / 4294967296;
};

/** Which dots a drawing covers: `draw` gets a context where a dot is one unit. */
function dots(across, down, draw) {
  const canvas = new OffscreenCanvas(across, down);
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.lineCap = 'round';
  draw(context);
  const { data } = context.getImageData(0, 0, across, down);
  return (x, y) => data[(y * across + x) * 4 + 3] > 100;
}

/** Leaves that spring from one place and hang over, `long` dots each. */
function fronds(context, x, y, many, long, droop, next) {
  for (let i = 0; i < many; i++) {
    const turn = Math.PI * (0.03 + (0.94 * i) / (many - 1));
    const reach = long * (0.85 + next() * 0.3);
    const [dx, dy] = [Math.cos(turn) * reach, -Math.sin(turn) * reach];
    context.beginPath();
    context.moveTo(x, y);
    context.quadraticCurveTo(x + dx * 0.55, y + dy * 0.9 - 2, x + dx, y + dy * 0.45 + droop * Math.abs(Math.cos(turn)));
    context.stroke();
  }
}

function palm(context, x, foot, high, size, next) {
  const lean = (next() - 0.5) * 9 * size;
  context.lineWidth = 1.7;
  context.beginPath();
  context.moveTo(x, foot);
  context.quadraticCurveTo(x, foot - high * 0.6, x + lean, foot - high);
  context.stroke();
  context.lineWidth = 1.25;
  fronds(context, x + lean, foot - high, 7, 9.5 * size, 6 * size, next);
}

function fern(context, x, foot, high, size, next) {
  context.lineWidth = 1.15;
  fronds(context, x, foot, 6, high, 2 * size, next);
}

/** Fills `el` with it. `perch` is the box he is in and `words` where the words end, on the page: the moon goes between that and his back. */
export function land(el, { perch, words }) {
  const dot = grid.cw / 2;
  const box = el.getBoundingClientRect();
  const across = Math.ceil(box.width / dot);
  const down = Math.round(box.height / dot);
  const style = getComputedStyle(el);
  const [ink, ground] = ['--ink', '--ground'].map((name) => style.getPropertyValue(name));
  const shades = new Map();
  const shade = (part) => {
    if (!shades.has(part)) shades.set(part, `color-mix(in oklab, ${ink} ${part}%, ${ground})`);
    return shades.get(part);
  };
  const next = numbers(20);

  // Three pixels to a dot, and stretched to size.
  const canvas = document.createElement('canvas');
  canvas.width = across * 3;
  canvas.height = down * 3;
  Object.assign(canvas.style, { width: `${across * dot}px`, height: `${down * dot}px` });
  const context = canvas.getContext('2d');
  /** Paints dots from the `from`th row down. `lit` gives a dot's colour, as a part of the ink, and how many of its three pixels it fills. */
  const layer = (from, lit) => {
    for (let y = Math.max(0, from); y < down; y++) {
      for (let x = 0; x < across; x++) {
        const about = lit(x, y);
        if (!about) continue;
        context.fillStyle = shade(about[0]);
        context.fillRect(x * 3, y * 3, about[1], about[1]);
      }
    }
  };

  // Without him the jungle has the room to itself.
  const him = perch.width ? { x: (perch.left - box.left) / dot, back: (perch.top - box.top) / dot, size: Math.min(1, 0.25 + (perch.width / grid.cw / 29) * 0.75) } : { x: across * 0.55, back: down - 34, size: 1 };
  const { size } = him;

  // --- the moon, behind his back, and some stars
  const r = Math.min(Math.round(13 * size), Math.floor((him.back - (words - box.top) / dot) / 2 + 3));
  const [mx, my] = [Math.min(across - r - 4, Math.round(him.x + 44 * size)), Math.round(him.back + 5 - r)];
  const craters = Array.from({ length: 6 }, () => [(next() - 0.5) * 1.5 * r, (next() - 0.5) * 1.5 * r, 1 + next() * 1.8]);
  layer(0, (x, y) => {
    const far = Math.hypot(x - mx, y - my);
    if (r >= 5 && far <= r + 0.2) return [craters.some(([cx, cy, cr]) => Math.hypot(x - mx - cx, y - my - cy) < cr) ? 30 : 62, 2];
    return y < down - 26 * size && far > r + 3 && next() > 0.994 ? [x % 3 ? 45 : 90, 1] : null;
  });

  // --- hills: a bright line along the top, and lost in mist below it
  const turn = (x, times) => Math.sin((x / across) * Math.PI * 2 * times + times);
  const tops = Array.from({ length: across }, (_, x) => Math.round(down - (21 + turn(x, 1.5) * 5 + turn(x, 4) * 2.6) * size));
  layer(Math.min(...tops), (x, y) => {
    const under = y - tops[x];
    if (under < 0) return null;
    // Nothing is seen through a hill.
    context.clearRect(x * 3, y * 3, 3, 3);
    if (under === 0) return [40, 2];
    return [0.1, 0.6, 0.3, 0.8][(x % 2) + (y % 2) * 2] * 14 > under ? [20, 2] : null;
  });

  // --- palms and ferns, and before his nose the one he is after
  const trees = dots(across, down, (tree) => {
    for (let x = 6, n = 0; x < across; n++) {
      const tall = n % 3 === 0;
      (tall ? palm : fern)(tree, x, down - 1, (tall ? 17 + next() * 9 : 5.5 + next() * 4) * size, size, numbers(100 + n * 7));
      x += tall ? 13 + next() * 6 : 11 + next() * 13;
    }
  });
  layer(down - 36, (x, y) => (trees(x, y) ? [y > down - 9 ? 30 : 42, 2] : null));
  const find = dots(across, down, (tree) => fern(tree, him.x - 5 * size, down - 1, 12 * size, size, numbers(5)));
  layer(down - 20, (x, y) => (find(x, y) ? [100, 2] : null));

  // --- the ground, and grass on it
  const blades = new Array(across).fill(0);
  for (let x = 2; x < across - 6; x += 5 + Math.floor(next() * 13)) [[2, 4, 3], [2, 5, 3, 4, 1], [1, 3, 2], [4, 2, 5, 3]][Math.floor(next() * 4)].forEach((high, i) => (blades[x + i] = high));
  layer(down - 6, (x, y) => {
    const up = down - 1 - y;
    if (up === 0) return [30, 3];
    return up <= blades[x] ? [up === blades[x] ? 80 : 48, 3] : null;
  });
  el.append(canvas);
}
