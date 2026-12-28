// Shifty in a pose, as pixels. A pose moves parts of the one drawing in tapir-pixels.js and never adds a pixel to it.
//
//   legs    0 to 7, a step of the trot; null standing
//   snout   0 as drawn, up to 3 pixels raised
//   ears    'up', 'back', or null as drawn
//   eye     'back' as drawn, 'ahead', or 'shut'
//   down    lying on his belly, legs folded under him
//   over    on his back
//   lean    'up', reared on his hind legs, or 'low', nose to the ground
import { COLOURS, EYE, PIXELS } from './tapir-pixels.js';

// Room round the drawing for what sticks out of it when he moves.
export const PAD = { left: 3, right: 2, top: 9 };
export const WIDTH = PIXELS[0].length + PAD.left + PAD.right;
export const HEIGHT = PIXELS.length + PAD.top;

const KNEE = 13; // the row the legs start at
const LEGS = [
  { from: 8, to: 11, at: 0 }, // near, front
  { from: 13, to: 15, at: 0.5 }, // far, front
  { from: 18, to: 20, at: 0.75 }, // far, hind
  { from: 22, to: 25, at: 0.25 }, // near, hind
];
const EARS = [
  { from: 6, to: 8, top: 1 },
  { from: 10, to: 13, top: 0 },
];

/** How far up each column goes when he leans: his hind legs stay where they are, or all of his legs. */
const LEANS = {
  up: (x) => Math.max(0, Math.round((18 - x) * 0.4)),
  low: (x) => -Math.max(0, Math.round((12 - x) * 0.36)),
};

/** The pose as rows of characters, WIDTH by HEIGHT. */
function pixels({ legs = null, snout = 0, ears = null, eye = 'back', down = false, over = false, lean = null } = {}) {
  const out = Array.from({ length: HEIGHT }, () => new Array(WIDTH).fill('.'));
  const bob = legs !== null && legs % 4 < 2 ? 1 : 0;
  const drop = down ? 3 : -bob;
  const up = lean ? LEANS[lean] : () => 0;
  const put = (x, y, p) => {
    if (p && p !== '.' && out[y + PAD.top]?.[x + PAD.left] !== undefined) out[y + PAD.top][x + PAD.left] = p;
  };
  // Part of his body, moved as column `with` of it is.
  const body = (x, y, p, column = x) => put(x, y + drop - up(column), p);

  if (!down) LEGS.forEach((leg) => drawLeg(leg, legs, lean === 'up' ? (x, y, p) => put(x, y - up(leg.from), p) : put, bob));

  for (let y = 0; y < KNEE; y++) {
    for (let x = 0; x < PIXELS[0].length; x++) {
      const p = PIXELS[y][x];
      if (EARS.some((ear) => y < 3 && x >= ear.from && x <= ear.to)) continue;
      if (snout && isSnout(x, y)) continue;
      body(x, y, p);
    }
  }
  if (snout) {
    // The end of the snout swings up, and the muzzle behind it closes the gap.
    for (let y = 8; y < KNEE; y++) for (let x = 0; x < 4; x++) if (isSnout(x, y)) body(x - (snout > 2 ? 1 : 0), y - snout * 2, PIXELS[y][x], 3);
    for (let y = 8; y < 11; y++) for (let x = 2; x < 4; x++) if (y - x < 8) body(x, y, PIXELS[y][x], 3);
  }
  for (const ear of EARS) drawEar(ear, ears, (x, y, p) => put(x, y + drop - Math.min(up(ear.from), up(ear.to)), p));

  [...{ back: 'Ek', ahead: 'kE', shut: 'dd' }[eye]].forEach((p, i) => body(EYE.x + i, EYE.y, p, EYE.x));
  // His toes stick out from under him.
  if (down) for (let x = 0; x < PIXELS[0].length; x++) if (PIXELS[16][x] === 's' && out[16 + PAD.top][x + PAD.left] === '.') put(x, 16, 's');

  if (!over) return out;
  // Turned over, and let down until his back is on the ground.
  const lowest = out.findIndex((row) => row.some((p) => p !== '.'));
  return [...out.slice(0, lowest), ...out.slice(lowest).reverse()];
}

const isSnout = (x, y) => x < 3 && y >= 8;

function drawEar({ from, to, top }, ears, put) {
  for (let y = 0; y < 3; y++) {
    for (let x = from; x <= to; x++) {
      const p = PIXELS[y][x];
      if (ears === 'back') {
        if (y > top) put(x + (y < 2 ? 2 : 1), y, p);
      } else if (ears === 'up') {
        put(x, y - 1, p);
        if (y === 2) put(x, y, p);
      } else put(x, y, p);
    }
  }
}

// A leg swings from the hip: the further down, the further it goes. On its way forward the foot is off the ground.
function drawLeg({ from, to, at }, step, put, bob) {
  const turn = step === null ? null : (step / 8 + at) % 1;
  const swing = turn === null ? 0 : Math.cos(turn * 2 * Math.PI) * 2.6;
  const hip = KNEE - bob;
  const foot = turn !== null && turn > 0.5 ? 15 : 16;
  for (let y = hip; y <= foot; y++) {
    const down = (y - hip) / (foot - hip);
    const row = PIXELS[y === foot ? 16 : Math.min(15, KNEE + y - hip)];
    for (let x = from; x <= to; x++) put(x + Math.round(swing * down), y, row[x]);
  }
}

/** How many pixels high a pose is, from the ground to the top of him. */
export const tall = (pose) => HEIGHT - pixels(pose).findIndex((row) => row.some((p) => p !== '.'));

/** Paints a pose on a canvas of WIDTH by HEIGHT pixels. */
export function paint(context, pose) {
  context.clearRect(0, 0, WIDTH, HEIGHT);
  pixels(pose).forEach((row, y) =>
    row.forEach((p, x) => {
      if (p === '.') return;
      context.fillStyle = COLOURS[p];
      context.fillRect(x, y, 1, 1);
    }),
  );
}
