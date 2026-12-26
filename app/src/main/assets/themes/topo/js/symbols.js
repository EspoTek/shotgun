// What stands on a map besides its lines and its names: trees, cliffs, dunes, a road, the compass rose, the measured band round it, and the light of a torch.
import { bumps } from './chance.js';
import { ink } from './inks.js';
import { word } from './lettering.js';
import { ACROSS, CELL } from './land.js';
import { calm, ease, onWheels, ways } from './paths.js';

/** Puts a line of [x, y] in the path. */
export const trace = (pen, line) => line.forEach(([x, y], i) => (i ? pen.lineTo(x, y) : pen.moveTo(x, y)));

/** Which place in the survey a pixel is nearest to. */
const placeAt = ({ ground }, x, y) => Math.floor(Math.max(0, y) / ground.step) * ground.across + Math.floor(Math.max(0, x) / ground.step);

/** Dots for trees; in dry country tufts of spinifex, which are rarer. */
export function plants(map) {
  const { pen, land, ground, width, height, size, roll } = map, gap = (land.country === 'rain' ? 13 : 17) * size;
  pen.fillStyle = pen.strokeStyle = ink('wood');
  pen.lineWidth = 1.1 * size;
  pen.globalAlpha = land.dry ? .75 : .55;
  for (let y = gap / 2; y < height; y += gap) for (let x = gap / 2; x < width; x += gap) {
    const tx = x + (roll() - .5) * gap, ty = y + (roll() - .5) * gap, at = placeAt(map, tx, ty), chance = roll();
    if (land.sea && ground.heights[at] < 3) continue;
    pen.beginPath();
    if (land.dry) {
      if (chance > .24) continue;
      for (const [dx, dy] of [[-3, -3], [0, -5], [3, -3]]) { pen.moveTo(tx, ty); pen.lineTo(tx + dx * size, ty + dy * size); }
      pen.stroke();
    } else if (chance < .8 && ground.woods[at] > .03) {
      pen.arc(tx, ty, (1.3 + chance) * size, 0, 7);
      pen.fill();
    }
  }
  pen.globalAlpha = 1;
}

/** Cliffs, where the contour lines run closest: a thick line along the edge, with teeth on the side where one would fall. */
export function cliffs(map, found, every) {
  const { pen, land, ground: { across, heights }, width, height, size } = map;
  const steep = (land.top - land.foot) * (land.dry ? .105 : .062), room = 20 * size, tooth = 5.5 * size;
  // Two edges keep `room` apart: around each, the squares of a coarse grid are taken.
  const edges = [], square = room / 2, wide = Math.ceil(width / square) + 4, near = new Uint8Array(wide * (Math.ceil(height / square) + 4));
  const squareOf = ([x, y]) => (Math.floor(y / square) + 2) * wide + Math.floor(x / square) + 2;
  const take = edge => { edges.push(edge); for (const point of edge) for (let j = -2; j < 3; j++) for (let i = -2; i < 3; i++) near[squareOf(point) + j * wide + i] = 1; };
  const steepAt = (x, y) => {
    if (x < 10 || y < 10 || x > width - 10 || y > height - 10) return null;
    const at = placeAt(map, x, y), dx = heights[at + 1] - heights[at - 1], dy = heights[at + across] - heights[at - across], slope = Math.hypot(dx, dy);
    return slope > steep && heights[at] > 4 ? [x, y, -dx / slope, -dy / slope] : null;
  };
  // The thick contour lines first: an edge that lies on one of those is the clearest.
  for (const [, list] of [...found].sort(([a], [b]) => (a % (every * 5) ? 1 : 0) - (b % (every * 5) ? 1 : 0))) for (const line of list) {
    let edge = [];
    for (let i = 0; i <= line.length; i += 2) {
      const point = i < line.length && steepAt(line[i], line[i + 1]);
      if (point && !near[squareOf(point)]) { edge.push(point); continue; }
      if (edge.length > 8) take(edge);
      edge = [];
    }
  }
  pen.strokeStyle = ink('relief');
  pen.lineCap = 'butt';
  pen.beginPath();
  for (const edge of edges) trace(pen, edge);
  pen.lineWidth = 2.2 * size;
  pen.stroke();
  pen.beginPath();
  for (const edge of edges) {
    let since = 0;
    edge.forEach(([x, y, dx, dy], i) => {
      if (i) since += Math.hypot(x - edge[i - 1][0], y - edge[i - 1][1]);
      if (since < tooth * .8) return;
      since = 0;
      pen.moveTo(x, y);
      pen.lineTo(x + dx * tooth, y + dy * tooth);
    });
  }
  pen.lineWidth = 1.5 * size;
  pen.stroke();
  pen.lineCap = 'round';
}

/** Dunes on the plains, side by side, the way the wind blows. */
export function dunes(map) {
  const { pen, land, ground, width, height, size } = map, plain = land.foot + (land.top - land.foot) * .2, wave = bumps(land.seed + 21);
  pen.strokeStyle = ink('relief');
  pen.lineWidth = 1.6 * size;
  pen.globalAlpha = .8;
  pen.beginPath();
  for (let n = -40; n < 90; n++) {
    let isDrawing = false;
    for (let far = -400; far < width + 400; far += 6) {
      const x = far * .94 + n * 6, y = n * 15 * size + far * .34 + wave(far / 150, n / 3) * 12;
      const isDune = x > 2 && y > 2 && x < width - 2 && y < height - 2 && ground.heights[placeAt(map, x, y)] < plain && wave(far / 90 + 50, n * .8) > -.12 && wave(x / 200, y / 200 + 70) > -.18;
      if (isDune) { if (isDrawing) pen.lineTo(x, y); else pen.moveTo(x, y); }
      isDrawing = isDune;
    }
  }
  pen.stroke();
  pen.globalAlpha = 1;
}

/** A road through the low ground, in at the lower left and out at the right. It goes round the summit and its name. In some windows there is no way for one. */
export function road(map, away) {
  const { pen, land, width, height, at, size, taken } = map, round = away * 1.15 / size;
  const left = -at[0] / size - 16, top = -at[1] / size - 16, right = left + width / size + 32, foot = top + height / size + 32;
  const lowest = side => {
    let best = null;
    for (let f = .1; f < .95; f += .05) { const place = side(f), high = land.at(...place); if (high > 6 && (!best || high < best.high)) best = { place, high }; }
    return best && best.place;
  };
  const from = lowest(f => (f < .5 ? [left, foot - (foot - top) * f] : [left + (right - left) * (f - .5), foot])), to = lowest(f => [right, top + (foot - top) * f]);
  if (!from || !to) return;
  // It leaves the map only where it comes in and goes out, and keeps off words, and off the walk but where it has to cross it.
  const drive = onWheels(land), isBad = new Uint8Array(ACROSS * ACROSS).fill(1);
  const paint = (l, t, r, b, value) => {
    const column = x => Math.min(ACROSS - 1, Math.max(0, Math.round(land.at0.x + x / CELL))), row = y => Math.min(ACROSS - 1, Math.max(0, Math.round(land.at0.y + y / CELL)));
    for (let j = row(t); j <= row(b); j++) isBad.fill(value, j * ACROSS + column(l), j * ACROSS + column(r) + 1);
  };
  paint(left + 28, top + 28, right - 28, foot - 34, 0);
  for (const [l, t, r, b] of taken) paint((l - at[0]) / size, (t - at[1]) / size, (r - at[0]) / size, (b - at[1]) / size, 1);
  const way = ways(land, from, { within: [left, top, right, foot], cost: (a, b, run) => drive(a, b, run) * (isBad[b] ? 6 : 1), free: (x, y) => Math.abs(x) > round || y < -round || y > round * 1.6 })(to);
  if (!way) return;
  const line = ease(calm(way.map(([x, y]) => [at[0] + x * size, at[1] + y * size]), 5 * size, 4), 1);
  for (const [name, wide] of [['road', 5], ['surface', 2.6]]) {
    pen.beginPath();
    trace(pen, line);
    pen.strokeStyle = ink(name);
    pen.lineWidth = wide * size;
    pen.stroke();
  }
  taken.push(...line.filter((_, i) => i % 4 === 0).map(([x, y]) => [x - 5, y - 5, x + 5, y + 5]));
}

/** The compass rose: a star with four points, each half dark and half pale, and an N. */
export function rose({ pen, taken }, [x, y, r]) {
  const half = (turn, side) => { pen.save(); pen.rotate(turn); pen.beginPath(); pen.moveTo(0, -r); pen.lineTo(side * r * .2, -r * .2); pen.lineTo(0, 0); pen.closePath(); pen.restore(); };
  const quarters = [0, 1, 2, 3].map(n => n * Math.PI / 2);
  pen.save();
  pen.translate(x, y);
  pen.lineJoin = 'round';
  pen.strokeStyle = ink('halo');
  pen.lineWidth = r * .34;
  for (const turn of quarters) for (const side of [-1, 1]) { half(turn, side); pen.stroke(); }
  pen.strokeStyle = ink('ink');
  pen.lineWidth = r * .06;
  for (const turn of quarters) for (const side of [-1, 1]) { half(turn, side); pen.fillStyle = ink(side > 0 ? 'halo' : 'ink'); pen.fill(); pen.stroke(); }
  pen.restore();
  word(pen, 'N', x, y - r * 1.34, { size: r * .72, weight: 800 });
  taken.push([x - r, y - r * 1.6, x + r, y + r]);
}

/** A black and white band round the map, that measures it. */
export function frame(ctx, { width, height, thick, every }) {
  ctx.fillStyle = ink('paper');
  for (const box of [[0, 0, width, thick], [0, height - thick, width, thick], [0, 0, thick, height], [width - thick, 0, thick, height]]) ctx.fillRect(...box);
  ctx.fillStyle = ctx.strokeStyle = ink('rule');
  for (let x = 0; x < width; x += every * 2) { ctx.fillRect(x, 0, every, thick); ctx.fillRect(x + every, height - thick, every, thick); }
  for (let y = 0; y < height; y += every * 2) { ctx.fillRect(0, y + every, thick, every); ctx.fillRect(width - thick, y, thick, every); }
  ctx.lineWidth = 1.5;
  ctx.strokeRect(thick, thick, width - thick * 2, height - thick * 2);
}

/** What a torch does: a bright spot, a ring of weaker light round it, and hardly any beyond its edge. */
export function torchlight(ctx, { width, height, torch: [x, y, reach] }) {
  const shine = (how, stops) => {
    const light = ctx.createRadialGradient(x, y, 0, x, y, reach);
    for (const [far, colour] of stops) light.addColorStop(far, colour);
    ctx.globalCompositeOperation = how;
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, width, height);
  };
  ctx.save();
  shine('multiply', [[0, '#ffffff'], [.4, '#f4eeee'], [.52, '#c9bebe'], [.72, '#a89c9c'], [.79, '#574c4c'], [1, '#2c2525']]);
  const lit = ink('lit');
  shine('lighter', [[0, `color-mix(in srgb, ${lit} 36%, transparent)`], [.42, `color-mix(in srgb, ${lit} 16%, transparent)`], [.54, `color-mix(in srgb, ${lit} 0%, transparent)`]]);
  ctx.restore();
}
