// The day's land as a model, when something is done: a sheet of card cut out along each contour line, one glued on the other,
// with the walk drawn over them up to the summit, and more ranges behind it in the haze.
// Each sheet hides only what is lower and behind it, so they are simply drawn from the lowest to the highest.
import { bumps, dice, rough } from './chance.js';
import { contours, run } from './contours.js';
import { ink, parts, ramp } from './inks.js';
import { NICE, open } from './map.js';
import { calm, ease, onFoot, ways } from './paths.js';

const TILT = .6;      // how flat the ground lies: 1 is a map, 0 is seen from the side
const BACK = -116;    // where the model is cut off behind the summit, in units of the land
const STEP = 6;       // how far apart heights are taken

/** `at` is where the summit comes, `floor` how low the lowest ground beside it is. */
export function printModel(canvas, land, { at: [sx, sy], size, floor, lines, isNight }) {
  const { ctx, width, height, fine } = open(canvas);
  // How much country is seen: enough to fill the width, but never so much that the mountain turns into a spike.
  const zoom = Math.max(sx, width - sx, (floor - sy) * 1.5) / 470;
  const whole = land.summit - land.foot, rise = (floor - sy) / whole;
  const every = NICE.find(metres => whole / metres <= 10 + lines * .6) || NICE.at(-1), peak = Math.floor(land.summit / every) * every;
  const left = -sx / zoom - 12, right = (width - sx) / zoom + 12, front = (height - sy) / zoom / TILT;
  const heightAt = heights(land);
  const sheetAt = (x, y) => Math.max(land.foot, Math.floor(heightAt(x, y) / every) * every);

  const across = Math.ceil((right - left) / STEP), down = Math.ceil((front - BACK) / STEP), grid = new Float32Array(across * down).fill(land.foot - every);
  for (let j = 1; j < down - 1; j++) for (let i = 1; i < across - 1; i++) grid[j * across + i] = heightAt(left + i * STEP, BACK + j * STEP);
  const cuts = contours(grid, across, STEP, every, Math.ceil(land.foot / every) * every);
  const sheets = [...cuts].filter(([metres]) => metres <= peak && (metres > land.foot || land.sea)).sort((a, b) => a[0] - b[0]);

  const under0 = land.sea ? -every * .5 : land.foot, horizon = sy + BACK * zoom * TILT + (peak - under0) * rise;
  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  for (const [far, name] of [[0, 'sky'], [.45, 'sky'], [1, 'dawn']]) sky.addColorStop(far, ink(name));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);
  if (isNight) {
    stars(ctx, land, { width, height: horizon, size });
    southernCross(ctx, width > height ? [sx - 31 * size, height * .2, 62 * size] : [width * .28, height * .53, width * .19]);     // between the words and the flag
  }
  ranges(ctx, land, { width, height, horizon, size });

  // The land is drawn by itself first, so that shadows fall on it and not on the sky.
  const table = new OffscreenCanvas(canvas.width, canvas.height), pen = table.getContext('2d');
  pen.scale(fine, fine);
  pen.lineJoin = pen.lineCap = 'round';
  const tints = ramp('low', 'mid', 'high', 'top'), card = parts('card');
  const along = x => sx + x * zoom, up = (y, metres) => sy + y * zoom * TILT + (peak - metres) * rise;

  const trees = plant(land, { left, right, front }).map(([x, y, tall]) => ({ x: along(x), y, tall: tall * size, on: sheetAt(x, y) }));

  let under = under0;
  pen.fillStyle = land.sea ? ink('sea') : tone(tints, 0, card, 0);
  pen.fillRect(0, up(BACK, under), width, height);
  if (!land.sea) stand(under);
  for (const [metres, lines] of sheets) {
    const path = outline(lines, left, zoom), thick = (metres - under) * rise, f = (metres + every / 2 - land.foot) / whole;
    const lay = (dx, dy, colour) => { pen.setTransform(fine, 0, 0, fine, (sx + dx) * fine, (up(0, metres) + dy) * fine); pen.fillStyle = colour; pen.fill(path, 'evenodd'); };
    pen.globalCompositeOperation = 'source-atop';
    lay(thick * .9, thick * 1.35, ink('dusk'));
    pen.globalCompositeOperation = 'source-over';
    const cut = tone(tints, f, card, .34), copies = Math.ceil(thick / 3);
    for (let n = copies; n > 0; n--) lay(0, thick * n / copies, cut);
    lay(0, 0, tone(tints, f, card, 0));
    pen.strokeStyle = ink('relief');
    pen.lineWidth = 1.3 * size;
    pen.stroke(path);
    pen.setTransform(fine, 0, 0, fine, 0, 0);
    stand(metres);
    under = metres;
  }
  // The walk lies over the edges like a string, halfway up each, and isn't seen where it goes behind higher ground.
  const sheetNear = (x, y) => { const high = grid[Math.round((y - BACK) / STEP) * across + Math.round((x - left) / STEP)]; return Math.floor(high / every) * every; };
  const isHidden = (x, y, py) => { if (Math.hypot(x, y) < 34) return false; for (let near = y + STEP * 2; near < front - STEP; near += STEP) if (up(near, sheetNear(x, near)) < py - every * rise * .8) return true; return false; };
  const track = walkUp(land, { left, right, front }).map(([x, y]) => [x, y, Math.min(peak, heightAt(x, y) - every * .4)]).filter(([x, y]) => Math.hypot(x, y) > 9).map(([x, y, metres]) => { const py = up(y, metres); return { x: along(x), y: py, isHidden: isHidden(x, y, py) }; });
  if (track.length) track.push({ x: sx, y: sy + 4 * size });
  for (const [name, wide] of [['halo', 8.4], ['track', 5]]) {
    pen.beginPath();
    track.forEach((spot, i) => { if (!spot.isHidden) { if (i && !track[i - 1].isHidden) pen.lineTo(spot.x, spot.y); else pen.moveTo(spot.x, spot.y); } });
    pen.strokeStyle = ink(name);
    pen.lineWidth = wide * size;
    pen.stroke();
  }
  if (track.length) for (const [name, r] of [['halo', 9.5], ['track', 7.7], ['halo', 4.4]]) { pen.fillStyle = ink(name); pen.beginPath(); pen.arc(track[0].x, track[0].y, r * size, 0, 7); pen.fill(); }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(table, 0, 0);

  /** The trees that stand on one sheet. */
  function stand(metres) {
    for (const { x, y, tall, on } of trees) {
      if (on !== metres) continue;
      const foot = up(y, metres);
      pen.fillStyle = ink('dusk');
      pen.beginPath(); pen.ellipse(x + 2.5 * tall, foot + tall, 4.5 * tall, 2 * tall, 0, 0, 7); pen.fill();
      pen.fillStyle = ink('wood');
      pen.beginPath(); pen.moveTo(x - 4 * tall, foot); pen.lineTo(x, foot - 12 * tall); pen.lineTo(x + 4 * tall, foot); pen.fill();
    }
  }
}

/** Range behind range, each paler than the one before it. In dry country they are flat on top, and at sea there are only a few islands. */
function ranges(ctx, land, { width, height, horizon, size }) {
  const noise = bumps(land.seed + 41), haze = ink('haze');
  for (const [n, tall, strength] of [[0, 74, .3], [1, 50, .5], [2, 27, .8]]) {
    ctx.beginPath();
    ctx.moveTo(0, height);
    for (let x = 0; x <= width + 3; x += 3) {
      const at = x / size / (land.dry ? 140 : 95) + n * 37, high = rough(noise, at, n * 7.3, land.dry ? 2 : 5), small = noise(at * 9, n) * .05;
      const f = land.sea ? Math.max(0, high * 1.3 - .35) : land.dry ? Math.max(.1, .14 + .8 * Math.min(1, Math.max(0, high * 2.6 + .1)) + small) : Math.max(.12, .56 + high * .62);
      ctx.lineTo(x, horizon + 2 - f * tall * size);
    }
    ctx.lineTo(width, height);
    ctx.globalAlpha = strength;
    ctx.fillStyle = haze;
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** Small stars, away from where the words are. */
function stars(ctx, land, { width, height, size }) {
  const roll = dice(land.seed + 12), isWide = width > height * 1.2;
  ctx.fillStyle = ink('star');
  for (let n = 0; n < 60; n++) {
    const x = isWide ? width * (.56 + roll() * .44) : width * roll(), y = isWide ? height * roll() : height * (.45 + roll() * .55);
    ctx.globalAlpha = .25 + roll() * .5;
    ctx.beginPath(); ctx.arc(x, y, (.6 + roll() * .7) * size, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** A colour from the ramp, 0 to 1, with some of the card's in it. */
function tone(tints, f, card, much) {
  const at = Math.round(Math.max(0, Math.min(1, f)) * 255) * 4;
  return `rgb(${[0, 1, 2].map(c => Math.round(tints[at + c] + (card[c] - tints[at + c]) * much)).join(' ')})`;
}

/** The heights of the model: the further from the summit, the lower they are made. So it is the one that stands out, and words have the sky beside it. */
const heights = land => (x, y) => {
  const high = land.at(x, y);
  if (land.sea && high < 0) return high;
  const far = Math.min(1, Math.hypot(x, y * (y < 0 ? 2.2 : .7)) / 480), edge = Math.min(1, (y - BACK) / 60);
  return land.foot + Math.max(0, high - land.foot) * (1 - far ** .7 * .5) * edge;
};

/** The outline of one sheet of card, lying down. */
function outline(lines, left, zoom) {
  const path = new Path2D();
  for (const line of lines) {
    if (line.length < 20) continue;     // a crumb
    const lying = line.map((v, i) => (i % 2 ? (BACK + v) * zoom * TILT : (left + v) * zoom));
    lying.closed = true;
    run(path, lying);
  }
  return path;
}

/** The way up to the summit, from the front. On a small island in the sea there may be none. */
function walkUp(land, { left, right, front }) {
  const wayTo = ways(land, [0, 0], { within: [left + 20, BACK + 50, right - 20, front], cost: onFoot(land) });
  for (const [x, y] of [[-250, 130], [-200, 150], [-150, 120], [-120, 90], [-60, 120], [60, 130], [30, 60]]) {
    const way = x > left + 30 && wayTo([x, y]);
    if (way) return ease(calm([...way.reverse().filter(([wx, wy]) => Math.hypot(wx, wy) > 14), [0, 5]], 5, 3), 1);
  }
  return [];
}

/** Where trees stand: [x, y, how tall]. Not near the top, and the front ones last. */
function plant(land, { left, right, front }) {
  if (land.dry) return [];
  const roll = dice(land.seed + 8), found = [], line = land.foot + (land.top - land.foot) * Math.min(.62, land.treeline);
  for (let n = 0; n < 260; n++) {
    const x = left + roll() * (right - left), y = BACK + 30 + roll() * (front - BACK - 30), tall = 1 + roll() * .6, metres = land.at(x, y);
    if (metres > land.foot + 8 && metres < line && land.woodsAt(x, y) - land.woods > .02) found.push([x, y, tall]);
  }
  return found.sort((a, b) => a[1] - b[1]);
}

/** The five stars that everybody in the south looks for, and the two that point to them. */
function southernCross(ctx, [x, y, size]) {
  ctx.fillStyle = ink('star');
  for (const [dx, dy, r] of [[.06, .55, 3.4], [-.42, .02, 3], [-.04, -.52, 3], [.3, -.12, 2.5], [.2, .16, 1.5], [-1.1, .62, 3.4], [-.86, .3, 2.7]]) {
    const cx = x + dx * size, cy = y + dy * size, reach = r * size / 40;
    ctx.beginPath();
    for (let n = 0; n < 8; n++) { const far = n % 2 ? reach * .5 : reach * 1.7, turn = n * Math.PI / 4; ctx.lineTo(cx + Math.sin(turn) * far, cy - Math.cos(turn) * far); }
    ctx.fill();
  }
}
