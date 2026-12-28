// Where people walk: the easiest way from one place to another over the land.
import { ACROSS, CELL, Queue } from './land.js';

const WAYS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const grid = (land, [x, y]) => [Math.round(land.at0.x + x / CELL), Math.round(land.at0.y + y / CELL)];

/** A walking track keeps to the ridges: it minds steep ground, and gullies more. */
export const onFoot = land => (from, to, run) => {
  const slope = (land.height[to] - land.height[from]) / run;
  return run * (1 + slope * slope * .35 + Math.log(land.water[to]) * .55);
};

/**
 * The way from one place to all others, by what each step costs. `within` is [left, top, right, bottom].
 * Gives a function that says how to get to a place: a list of [x, y], or null where there is no way.
 */
export function ways(land, start, { within, cost }) {
  const [left, top] = grid(land, [within[0], within[1]]), [right, foot] = grid(land, [within[2], within[3]]);
  const spent = new Float32Array(ACROSS * ACROSS).fill(Infinity), back = new Int32Array(ACROSS * ACROSS).fill(-1);
  const queue = new Queue();
  const [sx, sy] = grid(land, start);
  spent[sy * ACROSS + sx] = 0;
  queue.add(sy * ACROSS + sx, 0);
  while (queue.size) {
    const at = queue.take(), x = at % ACROSS, y = Math.floor(at / ACROSS);
    for (const [dx, dy] of WAYS) {
      const nx = x + dx, ny = y + dy;
      if (nx < Math.max(1, left) || ny < Math.max(1, top) || nx > Math.min(ACROSS - 2, right) || ny > Math.min(ACROSS - 2, foot)) continue;
      const next = ny * ACROSS + nx;
      if (land.height[next] <= 0) continue;     // the sea
      const all = spent[at] + cost(at, next, CELL * (dx && dy ? Math.SQRT2 : 1));
      if (all >= spent[next]) continue;
      spent[next] = all;
      back[next] = at;
      queue.add(next, all);
    }
  }
  return end => {
    const [ex, ey] = grid(land, end);
    let at = ey * ACROSS + ex;
    if (!(spent[at] < Infinity)) return null;
    const list = [];
    for (; at >= 0; at = back[at]) list.push([(at % ACROSS - land.at0.x) * CELL, (Math.floor(at / ACROSS) - land.at0.y) * CELL]);
    return list.reverse();
  };
}

const long = line => line.reduce((sum, p, i) => (i ? sum + Math.hypot(p[0] - line[i - 1][0], p[1] - line[i - 1][1]) : 0), 0);

/** Takes the corners off a line. */
export function ease(line) {
  const next = [line[0]];
  for (let i = 0; i < line.length - 1; i++) {
    const [a, b] = [line[i], line[i + 1]];
    next.push([a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25], [a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]);
  }
  return [...next, line.at(-1)];
}

/** The same line without its small bends: each place moves to the middle of `around` others on both sides of it, `gap` apart. */
export function calm(line, gap, around) {
  const spotAt = along(line), points = [];
  for (let far = 0, all = long(line); far < all; far += gap) { const { x, y } = spotAt(far); points.push([x, y]); }
  points.push(line.at(-1));
  return points.map((_, i) => {
    const reach = Math.min(around, i, points.length - 1 - i), near = points.slice(i - reach, i + reach + 1);
    return [near.reduce((sum, [x]) => sum + x, 0) / near.length, near.reduce((sum, [, y]) => sum + y, 0) / near.length];
  });
}

/** Gives a function that says where a line is after some distance, { x, y }. */
function along(line) {
  const far = [0];
  for (let i = 1; i < line.length; i++) far.push(far[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  return distance => {
    let from = 0, to = line.length - 1;
    while (to - from > 1) { const middle = (from + to) >> 1; if (far[middle] <= distance) from = middle; else to = middle; }
    const [a, b] = [line[from], line[to]], piece = far[to] - far[from], f = piece ? Math.min(1, Math.max(0, (distance - far[from]) / piece)) : 0;
    return { x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f };
  };
}
