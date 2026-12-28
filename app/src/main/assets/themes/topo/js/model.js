// The day's land as a model, when something is done: a sheet of card cut out along each contour line, one glued on the other,
// with the walk drawn over them up to the summit, and more ranges behind it in the haze.
// Each sheet hides only what is lower and behind it, so they are simply drawn from the lowest to the highest.
import { bumps, rough } from './chance.js';
import { ink, parts, ramp } from './inks.js';
import { colour, open, outline, slice, stepOf } from './map.js';
import { calm, ease, onFoot, ways } from './paths.js';

const TILT = .6;      // how flat the ground lies: 1 is a map, 0 is seen from the side
const BACK = -116;    // where the model is cut off behind the summit, in units of the land
const STEP = 6;       // how far apart heights are taken

/** `at` is where the summit comes, `floor` how low the lowest ground beside it is. */
export function printModel(canvas, land, { at: [sx, sy], size, floor }) {
  const { ctx, width, height, fine } = open(canvas);
  // How much country is seen: enough to fill the width, but never so much that the mountain turns into a spike.
  const zoom = Math.max(sx, width - sx, (floor - sy) * 1.5) / 470;
  const whole = land.summit - land.foot, rise = (floor - sy) / whole;
  const every = stepOf(land, 13), peak = Math.floor(land.summit / every) * every;
  const left = -sx / zoom - 12, right = (width - sx) / zoom + 12, front = (height - sy) / zoom / TILT;
  const heightAt = heights(land), across = Math.ceil((right - left) / STEP);
  const { grid, sheets } = slice(land, heightAt, { left, top: BACK, across, down: Math.ceil((front - BACK) / STEP), step: STEP, every });

  const under0 = land.sea ? -every * .5 : land.foot, horizon = sy + BACK * zoom * TILT + (peak - under0) * rise;
  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  for (const [far, name] of [[0, 'sky'], [.45, 'sky'], [1, 'dawn']]) sky.addColorStop(far, ink(name));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);
  ranges(ctx, land, { width, height, horizon, size });

  // The land is drawn by itself first, so that shadows fall on it and not on the sky.
  const table = new OffscreenCanvas(canvas.width, canvas.height), pen = table.getContext('2d');
  pen.scale(fine, fine);
  pen.lineJoin = pen.lineCap = 'round';
  const tints = ramp('low', 'mid', 'high', 'top'), card = parts('card');
  const along = x => sx + x * zoom, up = (y, metres) => sy + y * zoom * TILT + (peak - metres) * rise;

  let under = under0;
  pen.fillStyle = land.sea ? ink('sea') : colour(tints, 0);
  pen.fillRect(0, up(BACK, under), width, height);
  for (const [metres, lines] of sheets) {
    if (metres > peak) break;
    const path = outline(lines, [left, BACK], [zoom, zoom * TILT]), thick = (metres - under) * rise, f = (metres + every / 2 - land.foot) / whole;
    const lay = (dx, dy, tone) => { pen.setTransform(fine, 0, 0, fine, (sx + dx) * fine, (up(0, metres) + dy) * fine); pen.fillStyle = tone; pen.fill(path, 'evenodd'); };
    pen.globalCompositeOperation = 'source-atop';
    lay(thick * .9, thick * 1.35, ink('dusk'));
    pen.globalCompositeOperation = 'source-over';
    const edge = colour(tints, f, card, .34), copies = Math.ceil(thick / 3);
    for (let n = copies; n > 0; n--) lay(0, thick * n / copies, edge);
    lay(0, 0, colour(tints, f));
    under = metres;
  }
  pen.setTransform(fine, 0, 0, fine, 0, 0);

  // The walk lies over the edges like a string, halfway up each, and isn't seen where it goes behind higher ground.
  const sheetNear = (x, y) => { const high = grid[Math.round((y - BACK) / STEP) * across + Math.round((x - left) / STEP)]; return Math.floor(high / every) * every; };
  const isHidden = (x, y, py) => { if (Math.hypot(x, y) < 34) return false; for (let near = y + STEP * 2; near < front - STEP; near += STEP) if (up(near, sheetNear(x, near)) < py - every * rise * .8) return true; return false; };
  const track = walkUp(land, { left, right, front }).map(([x, y]) => [x, y, Math.min(peak, heightAt(x, y) - every * .4)]).filter(([x, y]) => Math.hypot(x, y) > 9).map(([x, y, metres]) => { const py = up(y, metres); return { x: along(x), y: py, isHidden: isHidden(x, y, py) }; });
  if (track.length) track.push({ x: sx, y: sy + 4 * size });
  for (const [name, wide] of [['halo', 9], ['track', 5.4]]) {
    pen.beginPath();
    track.forEach((spot, i) => { if (!spot.isHidden) { if (i && !track[i - 1].isHidden) pen.lineTo(spot.x, spot.y); else pen.moveTo(spot.x, spot.y); } });
    pen.strokeStyle = ink(name);
    pen.lineWidth = wide * size;
    pen.stroke();
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(table, 0, 0);
}

/** Two ranges, the further one paler. In dry country they are flat on top, and at sea there are only a few islands. */
function ranges(ctx, land, { width, height, horizon, size }) {
  const noise = bumps(land.seed + 41);
  ctx.fillStyle = ink('haze');
  for (const [n, tall, strength] of [[0, 66, .35], [1, 32, .7]]) {
    ctx.beginPath();
    ctx.moveTo(0, height);
    for (let x = 0; x <= width + 3; x += 3) {
      const at = x / size / (land.dry ? 140 : 95) + n * 37, high = rough(noise, at, n * 7.3, land.dry ? 2 : 4), small = noise(at * 9, n) * .05;
      const f = land.sea ? Math.max(0, high * 1.3 - .35) : land.dry ? Math.max(.1, .14 + .8 * Math.min(1, Math.max(0, high * 2.6 + .1)) + small) : Math.max(.12, .56 + high * .62);
      ctx.lineTo(x, horizon + 2 - f * tall * size);
    }
    ctx.lineTo(width, height);
    ctx.globalAlpha = strength;
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** The heights of the model: the further from the summit, the lower they are made. So it is the one that stands out, and words have the sky beside it. */
const heights = land => (x, y) => {
  const high = land.at(x, y);
  if (land.sea && high < 0) return high;
  const far = Math.min(1, Math.hypot(x, y * (y < 0 ? 2.2 : .7)) / 480), edge = Math.min(1, (y - BACK) / 60);
  return land.foot + Math.max(0, high - land.foot) * (1 - far ** .7 * .5) * edge;
};

/** The way up to the summit, from the front. On a small island in the sea there may be none. */
function walkUp(land, { left, right, front }) {
  const wayTo = ways(land, [0, 0], { within: [left + 20, BACK + 50, right - 20, front], cost: onFoot(land) });
  for (const [x, y] of [[-250, 130], [-200, 150], [-150, 120], [-120, 90], [-60, 120], [60, 130], [30, 60]]) {
    const way = x > left + 30 && wayTo([x, y]);
    if (way) return ease(calm([...way.reverse().filter(([wx, wy]) => Math.hypot(wx, wy) > 14), [0, 5]], 5, 3));
  }
  return [];
}
