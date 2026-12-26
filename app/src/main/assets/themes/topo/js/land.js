// A piece of country that doesn't exist: heights on a square grid, worn into valleys by its own rain.
//
// The land is pushed up in the middle, and in each round every place is worn down by the water that runs through it, more so
// where more water comes together. After a dozen rounds there are ridges and valleys that branch the way real ones do, and every
// creek runs downhill to the edge. (The method is known as the stream power law, solved downstream first.)
import { bumps, rough } from './chance.js';

export const ACROSS = 144;     // places along one side
export const CELL = 8;         // how far apart they are, in the map's own units: one is a pixel on the car's screen
const MIDDLE = ACROSS / 2;
const AROUND = [-1, 1, -ACROSS, ACROSS, -ACROSS - 1, -ACROSS + 1, ACROSS - 1, ACROSS + 1];
const STEP = AROUND.map((_, i) => (i < 4 ? 1 : Math.SQRT2));

/** Gives its things back by their key, the smallest first (a heap). */
export class Queue {
  items = [];
  keys = [];
  get size() { return this.items.length; }
  add(item, key) {
    const { items, keys } = this;
    let at = items.length;
    while (at) {
      const up = (at - 1) >> 1;
      if (keys[up] <= key) break;
      items[at] = items[up]; keys[at] = keys[up]; at = up;
    }
    items[at] = item; keys[at] = key;
  }
  take() {
    const { items, keys } = this;
    const first = items[0], item = items.pop(), key = keys.pop();
    const { length } = items;
    if (!length) return first;
    let at = 0;
    for (;;) {
      let down = at * 2 + 1;
      if (down >= length) break;
      if (down + 1 < length && keys[down + 1] < keys[down]) down++;
      if (keys[down] >= key) break;
      items[at] = items[down]; keys[at] = keys[down]; at = down;
    }
    items[at] = item; keys[at] = key;
    return first;
  }
}
const isEdge = at => at < ACROSS || at >= ACROSS * (ACROSS - 1) || at % ACROSS === 0 || at % ACROSS === ACROSS - 1;

/** Which way the water goes from every place, and in what order to visit them so that downstream always comes first. A hollow fills up until it runs over. */
function drain(height, isOut) {
  const { length } = height;
  const to = new Int32Array(length).fill(-1), order = new Int32Array(length), seen = new Uint8Array(length);
  const queue = new Queue();
  for (let at = 0; at < length; at++) if (isOut(at)) { queue.add(at, height[at]); seen[at] = 1; }
  for (let n = 0; queue.size; n++) {
    const at = queue.take();
    order[n] = at;
    const x = at % ACROSS;
    for (let i = 0; i < 8; i++) {
      const next = at + AROUND[i];
      if (next < 0 || next >= length || seen[next] || Math.abs(next % ACROSS - x) > 1) continue;
      seen[next] = 1;
      to[next] = at;
      if (height[next] <= height[at]) height[next] = height[at] + 1e-5;
      queue.add(next, height[next]);
    }
  }
  // The steepest way down, rather than the way the flood came from.
  for (let at = 0; at < length; at++) {
    if (to[at] < 0 || isEdge(at)) continue;
    for (let i = 0, steepest = 0; i < 8; i++) {
      const slope = (height[at] - height[at + AROUND[i]]) / STEP[i];
      if (slope > steepest) { steepest = slope; to[at] = at + AROUND[i]; }
    }
  }
  return { to, order };
}

/** How much water comes past every place: its own rain, and all that runs into it. */
function gather({ to, order }) {
  const water = new Float32Array(to.length).fill(1);
  for (let n = order.length - 1; n >= 0; n--) { const at = order[n]; if (to[at] >= 0) water[to[at]] += water[at]; }
  return water;
}

function wear(height, lift, isOut, { rounds, bite, spread }) {
  for (let round = 0; round < rounds; round++) {
    const way = drain(height, isOut), water = gather(way);
    for (const at of way.order) {
      const down = way.to[at];
      if (down < 0) continue;
      const f = bite * water[at] ** spread;
      height[at] = (height[at] + lift[at] + f * height[down]) / (1 + f);
    }
  }
}

/** Softens ridges and valley floors a little. */
function soften(height, times) {
  for (let n = 0; n < times; n++) {
    const was = height.slice();
    for (let at = ACROSS + 1; at < height.length - ACROSS - 1; at++) {
      if (isEdge(at)) continue;
      height[at] = was[at] * .5 + (was[at - 1] + was[at + 1] + was[at - ACROSS] + was[at + ACROSS]) * .125;
    }
  }
}

const smooth = (from, to, v) => { const t = Math.min(1, Math.max(0, (v - from) / (to - from))); return t * t * (3 - 2 * t); };

/** What makes each country the shape it is. `foot` and `top` are the heights of its lowest and highest places, in metres. */
export const COUNTRIES = {
  high: { foot: 620, top: 1880, rounds: 10, bite: .2, spread: .5, creeks: 30, fine: 26, woods: .02, treeline: .8 },
  coast: { foot: 0, top: 540, rounds: 9, bite: .25, spread: .45, creeks: 40, fine: 12, woods: -.05, treeline: 2, sea: true },
  red: { foot: 540, top: 1010, creeks: 90, fine: 7, woods: 9, treeline: 2, dry: true },
  rain: { foot: 40, top: 1180, rounds: 11, bite: .32, spread: .42, creeks: 18, fine: 20, woods: -.62, treeline: 2 },
};

export function makeLand(country, seed) {
  const about = COUNTRIES[country];
  const noise = bumps(seed), other = bumps(seed + 1);
  const height = new Float32Array(ACROSS * ACROSS), lift = new Float32Array(ACROSS * ACROSS), sea = new Uint8Array(ACROSS * ACROSS);
  const each = f => { for (let y = 0; y < ACROSS; y++) for (let x = 0; x < ACROSS; x++) f(y * ACROSS + x, (x - MIDDLE) / MIDDLE, (y - MIDDLE) / MIDDLE); };

  if (about.sea) {
    // The shore runs from the lower left to the upper right, with bays and heads in it. The summit is behind it.
    each((at, x, y) => { sea[at] = x * .6 + y * .8 + .24 + rough(noise, x * 2.6 + 5, y * 2.6, 4) * .22 < 0 ? 1 : 0; });
  }
  const isOut = at => isEdge(at) || sea[at] === 1;

  if (about.dry) {
    // Sand plains, with ranges standing up out of them: steep at the sides and flat on top. Little rain, so nothing is worn into valleys but gullies.
    each((at, x, y) => {
      const away = Math.hypot(x * .9, y * 1.25);
      const mass = 1.05 - away * 3.1 + rough(noise, x * 3.2, y * 3.2, 4) * .62;
      const far = rough(other, x * 1.7 + 9, y * 1.7, 4) * 1.25 - .42 + away * .3;
      const plain = .1 + rough(other, x * 2, y * 2 + 4, 3) * .07;
      height[at] = plain + smooth(.12, .5, mass) * .42 + smooth(.5, .95, mass) * .4 + Math.max(0, mass - .9) * .3 + smooth(.1, .5, far) * .34;
    });
    soften(height, 1);
    lift.fill(0);
    wear(height, lift, isOut, { rounds: 2, bite: .035, spread: .5 });
  } else {
    each((at, x, y) => {
      const away = Math.hypot(x, y);
      height[at] = Math.max(0, 1 - away) * .4 + rough(noise, x * 4, y * 4, 5) * .1 + .1;
      lift[at] = isOut(at) ? 0 : .012 + .1 * Math.exp(-away * away * 3.4) * (1 + rough(other, x * 2.2, y * 2.2, 3) * .8) + .03 * Math.max(0, rough(other, x * 3 + 7, y * 3, 3));
      if (isOut(at)) height[at] = 0;
    });
    wear(height, lift, isOut, about);
    soften(height, 1);
  }
  const way = drain(height, isOut), water = gather(way);

  // The summit is the highest place near the middle. Everything on a map is placed from there.
  let summit = MIDDLE * ACROSS + MIDDLE;
  each((at, x, y) => { if (Math.hypot(x, y) < .3 && height[at] > height[summit]) summit = at; });
  const low = Math.min(...height), high = height[summit];
  for (let at = 0; at < height.length; at++) height[at] = about.foot + (height[at] - low) / (high - low) * (about.top - about.foot);

  if (about.sea) {
    // The sea floor falls away from the shore.
    const deep = new Float32Array(height.length).fill(1e9), queue = new Queue();
    for (let at = 0; at < height.length; at++) if (!sea[at]) { deep[at] = 0; queue.add(at, 0); }
    while (queue.size) {
      const at = queue.take();
      AROUND.forEach((step, i) => {
        const next = at + step;
        if (next < 0 || next >= deep.length || Math.abs(next % ACROSS - at % ACROSS) > 1 || deep[next] <= deep[at] + STEP[i]) return;
        deep[next] = deep[at] + STEP[i];
        queue.add(next, deep[next]);
      });
    }
    for (let at = 0; at < height.length; at++) height[at] = sea[at] ? -deep[at] * 4.2 : height[at] + 5;
  }

  const at0 = { x: summit % ACROSS, y: Math.floor(summit / ACROSS) };
  const detail = bumps(seed + 2);

  /** The height at a place, in metres. The summit is at 0, 0. */
  function at(x, y) {
    const gx = Math.min(ACROSS - 2.01, Math.max(1, at0.x + x / CELL)), gy = Math.min(ACROSS - 2.01, Math.max(1, at0.y + y / CELL));
    const ix = Math.floor(gx), iy = Math.floor(gy), fx = gx - ix, fy = gy - iy;
    let sum = 0;
    for (let j = -1; j < 3; j++) {
      const wy = weight(j, fy), row = (iy + j) * ACROSS + ix;
      sum += wy * (weight(-1, fx) * height[row - 1] + weight(0, fx) * height[row] + weight(1, fx) * height[row + 1] + weight(2, fx) * height[row + 2]);
    }
    return sum + (detail(x / 34, y / 34) + detail(x / 15 + 40, y / 15) * .45) * about.fine;
  }

  return { ...about, country, seed, height, to: way.to, water, at0, at, summit: at(0, 0), woodsAt: (x, y) => rough(other, x / 150 + 3, y / 150 - 8, 4) };
}

/** A curve through the middle that is smooth where the pieces meet (a cubic B-spline). */
function weight(i, f) {
  if (i === -1) { const g = 1 - f; return g * g * g / 6; }
  if (i === 0) return (3 * f * f * f - 6 * f * f + 4) / 6;
  if (i === 1) return (-3 * f * f * f + 3 * f * f + 3 * f + 1) / 6;
  return f * f * f / 6;
}

/** Where a place on the grid is, seen from the summit. */
export const place = (land, at) => [(at % ACROSS - land.at0.x) * CELL, (Math.floor(at / ACROSS) - land.at0.y) * CELL];

/** The creeks, from spring to where each joins another or leaves: { points: [[x, y], …], size: how much water it carries at its end }. */
export function creeks(land) {
  const { to, water, height } = land;
  const wander = bumps(land.seed + 3);
  const isCreek = at => water[at] >= land.creeks && height[at] > (land.sea ? 0 : -Infinity);
  const isFed = new Uint8Array(to.length), isTaken = new Uint8Array(to.length);
  const springs = [];
  for (let at = 0; at < to.length; at++) if (to[at] >= 0 && isCreek(at)) isFed[to[at]] = 1;
  for (let at = 0; at < to.length; at++) if (isCreek(at) && !isFed[at]) springs.push(at);
  const long = at => { let n = 0; while (to[at] >= 0) { at = to[at]; n++; } return n; };
  const found = [];
  // The longest first, so that a side creek ends where it meets the main one.
  for (const { spring } of springs.map(spring => ({ spring, n: long(spring) })).sort((a, b) => b.n - a.n)) {
    const run = [];
    let size = 0;
    for (let at = spring; at >= 0; at = to[at]) {
      run.push(at);
      if (isTaken[at]) break;
      isTaken[at] = 1;
      size = water[at];
      if (!isCreek(at)) break;     // into the sea
    }
    if (run.length < 5) continue;
    // Water doesn't run along the squares of a grid.
    const points = run.map(at => place(land, at)).map(([x, y]) => [x + wander(x / 22, y / 22) * 5, y + wander(x / 22 + 9, y / 22) * 5]);
    found.push({ points, size });
  }
  return found;
}
