// Prints a map of a piece of land on a canvas, one ink after another, the way a printer does: the colours of the ground, then the
// grid, the contour lines, the water, what grows and stands there, and the names. At night the light of a torch goes over it last.
import { dice } from './chance.js';
import { contours, run } from './contours.js';
import { survey, tint } from './ground.js';
import { ink } from './inks.js';
import { creeks } from './land.js';
import { nameCreek, nameHeights, namePlaces, nameSpots, nameSquares, nameSummit } from './lettering.js';
import { ease } from './paths.js';
import { cliffs, dunes, frame, plants, road, rose, torchlight, trace } from './symbols.js';

export const NICE = [5, 10, 20, 25, 40, 50, 75, 100, 150, 200, 250];     // metres from one contour line to the next

/**
 * What a map is printed with:
 *   at        where the summit comes, [x, y]
 *   size      how many pixels one unit of the land is; everything on the map grows with it
 *   lines     about how many contour lines there are from the lowest ground to the highest
 *   layers    how many of those to one colour
 *   thick     how thick the lines are: 1 is a map to read, 2 is one to see from far away
 *   shading   how dark the shaded side of a hill is, 0 to 1
 *   grid      whether there is one
 *   clear     where words will stand, each [left, top, right, bottom]: no line runs there
 *   veil      how much paler it is there, 0 to 1, and `soft` over how many pixels that begins
 *   names     what places are called (js/names.js). With them come trees, cliffs and a road. Without them it is a plain map
 *   away      how far what stands on the summit reaches from it, so that its name comes below
 *   keep      more boxes where no name may come
 *   compass   where the compass rose stands, [x, y, how big]
 *   torch     where the light falls, [x, y, how far]
 *   band      how thick the measured band round the map is
 */
export function printMap(canvas, land, { at, size, lines, layers = 2.5, thick = 1, shading, grid = false, clear = [], veil = 0, soft = 16, names = null, away = 0, keep = [], compass = null, torch = null, band = 0 }) {
  const { ctx, width, height, fine } = open(canvas);
  const every = NICE.find(metres => (land.top - land.foot) / metres <= lines * 1.15) || NICE.at(-1);
  const ground = survey(land, { width, height, at, size });
  tint(ctx, land, ground, { width, height, layer: every * layers, shading, dots: names && fine > 1.5 ? 4 : 2 });
  if (veil) wipe(ctx, clear, ink('halo'), veil, soft * 2 * fine);

  // The lines go on a sheet of their own, so that they can be taken off again where words come.
  const sheet = new OffscreenCanvas(canvas.width, canvas.height), pen = sheet.getContext('2d');
  pen.scale(fine, fine);
  pen.lineJoin = pen.lineCap = 'round';
  const map = { pen, land, ground, width, height, at, size, roll: dice(land.seed + 5), clear, keep, taken: [...clear, ...keep] };

  const squared = grid && squares(map);
  const found = contours(ground.heights, ground.across, ground.step, every);
  relief(map, found, every, thick);
  const streams = land.to ? water(map) : [];
  if (names) {
    plants(map);
    cliffs(map, found, every);
    if (land.dry) dunes(map);
    road(map, away);
  }
  pen.globalCompositeOperation = 'destination-out';
  for (let n = 0; n < 2; n++) wipe(pen, clear, '#000', 1, soft * fine);
  pen.globalCompositeOperation = 'source-over';

  if (compass) rose(map, compass);
  if (names) {
    map.taken.push([at[0] - away * .8, at[1] - away, at[0] + away * .8, at[1] + away]);
    if (at[1] + away + 48 * size < height) nameSummit(map, names.tops, away);
  }
  if (names) {
    if (squared) nameSquares(map, squared, band);
    nameCreek(map, names.creeks, streams);
  }
  nameHeights(map, found, every, names ? 4 : 9);
  if (names) {
    nameSpots(map, Math.round(width * height / 70000 / size));
    namePlaces(map, names);
  }

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(sheet, 0, 0);
  ctx.scale(fine, fine);
  if (torch) torchlight(ctx, { width, height, torch });
  if (band) frame(ctx, { width, height, thick: band, every: 48 * size });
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

/** Fills boxes with a colour that fades out at their edges. Only their shadows are seen: the boxes themselves are far off to the left. */
function wipe(ctx, boxes, colour, strength, blur) {
  const off = 5000;
  ctx.save();
  ctx.globalAlpha = strength;
  ctx.fillStyle = ctx.shadowColor = colour;
  ctx.shadowBlur = blur;
  ctx.shadowOffsetX = off;     // in pixels of the canvas, whatever its scale
  for (const [left, top, right, foot] of boxes) ctx.fillRect(left - off / ctx.getTransform().a, top, right - left, foot - top);
  ctx.restore();
}

function squares({ pen, width, height, at, size }) {
  const square = 96 * size, across = [], down = [];
  pen.strokeStyle = ink('grid');
  pen.lineWidth = size;
  pen.globalAlpha = .7;
  pen.beginPath();
  for (let x = (at[0] + square * .35) % square; x < width; x += square) { across.push(x); pen.moveTo(x, 0); pen.lineTo(x, height); }
  for (let y = (at[1] + square * .6) % square; y < height; y += square) { down.push(y); pen.moveTo(0, y); pen.lineTo(width, y); }
  pen.stroke();
  pen.globalAlpha = 1;
  return { across, down };
}

/** The contour lines. Every fifth is thicker, those under the sea are blue, and the one at 0 is the shore. */
function relief({ pen, land, size }, found, every, thick) {
  const isDeep = metres => !!land.sea && metres < 0, isMain = metres => metres % (every * 5) === 0;
  const print = (which, colour, wide, strength) => {
    pen.beginPath();
    for (const [metres, list] of found) if (which(metres)) list.forEach(line => run(pen, line));
    pen.strokeStyle = ink(colour);
    pen.lineWidth = wide * size;
    pen.globalAlpha = strength;
    pen.stroke();
    pen.globalAlpha = 1;
  };
  if (land.sea) print(isDeep, 'water', 1, .5);
  print(metres => !isDeep(metres) && !isMain(metres), 'relief', thick * (.4 + thick * .5), .75);
  print(metres => !isDeep(metres) && isMain(metres), 'relief', thick * 2, .95);
  if (land.sea) print(metres => metres === 0, 'water', 2.6, 1);
}

/** The creeks: thin at the spring, and wider as more water comes in. In dry country there is only sometimes any, which a map shows with dashes. */
function water({ pen, land, at, size }) {
  const streams = creeks(land).map(({ points, size: carries }) => ({ carries, line: ease(points.map(([x, y]) => [at[0] + x * size, at[1] + y * size]), 2) }));
  pen.strokeStyle = ink('water');
  if (land.dry) pen.setLineDash([9 * size, 5 * size]);
  for (const { line, carries } of streams) {
    const wide = Math.min(4.2, 1 + Math.sqrt(carries) / 13), third = Math.ceil(line.length / 3);
    for (let n = 0; n < 3; n++) {
      pen.lineWidth = (land.dry ? 2 : 1 + (wide - 1) * (n + 1) / 3) * size;
      pen.beginPath();
      trace(pen, line.slice(n * third, (n + 1) * third + 1));
      pen.stroke();
    }
  }
  pen.setLineDash([]);
  return streams;
}
