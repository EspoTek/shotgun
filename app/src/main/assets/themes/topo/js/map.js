// The map behind the fire and the compass. It isn't there to be read: a few steps of ground in flat colours, a faint line at each,
// and all of it goes over into plain paper where words stand.
import { contours, run } from './contours.js';
import { ink, parts, ramp } from './inks.js';

const NICE = [25, 50, 75, 100, 150, 200, 250];     // metres from one contour line to the next
const STEP = 8;       // how far apart heights are taken, in units of the land
const NEAR = [-26, 0, 26];

/** How many metres each step of ground takes, for no more than `most` of them. */
export const stepOf = (land, most) => NICE.find(metres => (land.top - land.foot) / metres <= most) || NICE.at(-1);

/** `at` is where the summit comes, `size` how many pixels one unit of the land is, `clear` how far from the summit the map begins to fade, and `gone` where there is only paper. */
export function printMap(canvas, land, { at: [sx, sy], size, clear, gone }) {
  const { ctx, width, height } = open(canvas), every = stepOf(land, 11), whole = land.top - land.foot;
  const left = -sx / size - STEP * 3, top = -sy / size - STEP * 3;
  // Each height is the middle of those near it, so that the lines run in long bends and not into every gully.
  const heightAt = (x, y) => NEAR.reduce((sum, dy) => NEAR.reduce((row, dx) => row + land.at(x + dx, y + dy), sum), 0) / 9;
  const { sheets } = slice(land, heightAt, { left, top, across: Math.ceil(width / size / STEP) + 6, down: Math.ceil(height / size / STEP) + 6, step: STEP, every });
  const tints = ramp('low', 'mid', 'high', 'top');
  ctx.fillStyle = land.sea ? ink('sea') : colour(tints, 0);
  ctx.fillRect(0, 0, width, height);
  ctx.save();
  ctx.translate(sx, sy);
  ctx.lineJoin = 'round';
  ctx.lineWidth = 1.6 * size;
  for (const [metres, lines] of sheets) {
    const path = outline(lines, [left, top], [size, size]);
    ctx.fillStyle = colour(tints, (metres + every / 2 - land.foot) / whole);
    ctx.fill(path, 'evenodd');
    ctx.strokeStyle = ink(metres ? 'relief' : 'water');     // the one at 0 is the shore
    ctx.globalAlpha = .6;
    ctx.stroke(path);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
  const fade = ctx.createRadialGradient(sx, sy, clear, sx, sy, gone);
  for (const [far, much] of [[0, 0], [.35, .3], [.7, .8], [1, 1]]) fade.addColorStop(far, `rgb(${parts('paper').join(' ')} / ${much})`);
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, width, height);
}

/** Makes a canvas as sharp as the screen, and empty. */
export function open(canvas) {
  const width = canvas.clientWidth, height = canvas.clientHeight, fine = Math.min(devicePixelRatio, 2.5);
  canvas.width = Math.round(width * fine);
  canvas.height = Math.round(height * fine);
  const ctx = canvas.getContext('2d');
  ctx.scale(fine, fine);
  return { ctx, width, height, fine };
}

/**
 * Cuts the land along its contour lines: `sheets` are [metres, lines], from the lowest to the highest. All round the edge it is made low,
 * so that every line comes back to where it began and can be filled in.
 */
export function slice(land, heightAt, { left, top, across, down, step, every }) {
  const grid = new Float32Array(across * down).fill(land.foot - every);
  for (let j = 1; j < down - 1; j++) for (let i = 1; i < across - 1; i++) grid[j * across + i] = heightAt(left + i * step, top + j * step);
  const cuts = contours(grid, across, step, every, Math.ceil(land.foot / every) * every);
  return { grid, sheets: [...cuts].filter(([metres]) => metres > land.foot || land.sea).sort((a, b) => a[0] - b[0]) };
}

/** The outline of one sheet, seen from the summit. */
export function outline(lines, [left, top], [wide, high]) {
  const path = new Path2D();
  for (const line of lines) {
    if (line.length < 20) continue;     // a crumb
    const placed = line.map((v, i) => (i % 2 ? (top + v) * high : (left + v) * wide));
    placed.closed = true;
    run(path, placed);
  }
  return path;
}

/** A colour from a ramp, 0 to 1, with some of another in it. */
export function colour(tints, f, other = [0, 0, 0], much = 0) {
  const at = Math.round(Math.max(0, Math.min(1, f)) * 255) * 4;
  return `rgb(${[0, 1, 2].map(c => Math.round(tints[at + c] + (other[c] - tints[at + c]) * much)).join(' ')})`;
}
