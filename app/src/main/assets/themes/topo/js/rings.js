// The summit seen from straight above, when the app listens: the rings that a map draws round a top, going out from the fire like sound.
import { bumps } from './chance.js';
import { ink, ramp } from './inks.js';
import { word } from './lettering.js';
import { open } from './map.js';
import { frame } from './symbols.js';

/**
 * Rings of contour lines round the summit, each closed, and each a step lower than the one inside it. They are wrinkled a little, as hills are.
 * They get thinner and paler on the way out, and to the left, where words are, there is only their ground: `quiet` is where they begin to fade, and where they are gone.
 */
export function printRings(canvas, land, { at: [sx, sy], size, away, lines, band, isNamed, quiet: [loud, gone] }) {
  const { ctx, width, height, fine } = open(canvas);
  const noise = bumps(land.seed + 31), grounds = ramp('low', 'mid', 'high', 'top');
  const reach = Math.hypot(Math.max(sx, width - sx), Math.max(sy, height - sy)), gap = 46 * size * (18 / lines) ** .55, most = Math.ceil((reach * 1.25 - away) / gap);
  /** Where ring `n` is, in the direction `turn`. */
  const on = (n, turn) => {
    const x = Math.cos(turn), y = Math.sin(turn);
    const spur = (noise(x * 1.5 + 7, y * 1.5 + n * .07) * .6 + noise(x * 3.4 + 3, y * 3.4 + 9 + n * .1) * .22) * Math.min(1, .35 + n * .14);
    const far = (away + gap * (n + n * n * .02)) * (1 + spur * .24);
    return [sx + x * far, sy + y * far];
  };
  const rings = Array.from({ length: most }, (_, n) => {
    const path = new Path2D();
    for (let i = 0; i < 120; i++) path.lineTo(...on(n, i / 60 * Math.PI));
    path.closePath();
    return path;
  });
  // The ground first, from the outside in: a colour to each step.
  const colour = f => { const n = Math.round(255 * Math.max(0, Math.min(1, f))) * 4; return `rgb(${grounds[n]} ${grounds[n + 1]} ${grounds[n + 2]})`; };
  const high = n => (1 - (away + gap * n) / (reach * .82));
  ctx.fillStyle = colour(0);
  ctx.fillRect(0, 0, width, height);
  for (let n = most - 1; n >= 0; n--) { ctx.fillStyle = colour(high(n)); ctx.fill(rings[n]); }

  const sheet = new OffscreenCanvas(canvas.width, canvas.height), pen = sheet.getContext('2d');
  pen.scale(fine, fine);
  pen.strokeStyle = ink('relief');
  rings.forEach((path, n) => {
    pen.lineWidth = Math.max(1.4, (n % 5 === 1 ? 5.5 : 3.6) - n * .28) * size;
    pen.globalAlpha = Math.max(.3, 1 - n * .08);
    pen.stroke(path);
  });
  pen.globalAlpha = 1;
  // How high it is, on some of them, as on any map.
  const step = Math.max(5, Math.round((land.summit - land.foot) / 100) * 5), first = Math.floor(land.summit / step) * step;
  for (const [n, turn] of isNamed ? [[1, -.8], [1, 2.5], [3, 1.15], [5, 2]] : []) {
    if (n >= most) continue;
    const [x, y] = on(n, turn), [x2, y2] = on(n, turn + .05), room = 40 * size;
    const isUnderFire = Math.abs(x - sx) < 110 * size && y > sy + away * .7;     // there is a button
    if (isUnderFire || x < room || y < room || x > width - room || y > height - room) continue;
    word(pen, String(first - n * step), x, y, { colour: ink('relief'), size: 17 * size, turn: Math.atan((y2 - y) / (x2 - x)), edge: 7 * size });
  }
  pen.globalCompositeOperation = 'destination-out';
  const fade = pen.createLinearGradient(...loud, ...gone);
  for (const [far, much] of [[0, 0], [.6, .75], [1, .93]]) fade.addColorStop(far, `rgb(0 0 0 / ${much})`);
  pen.fillStyle = fade;
  pen.fillRect(0, 0, width, height);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(sheet, 0, 0);
  ctx.scale(fine, fine);
  frame(ctx, { width, height, thick: band, every: 48 * size });
}
