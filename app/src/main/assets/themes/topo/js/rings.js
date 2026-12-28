// The summit seen from straight above, when the app listens: the rings that a map draws round a top, going out from the fire like sound.
import { bumps } from './chance.js';
import { ink, ramp } from './inks.js';
import { colour, open } from './map.js';

/** A few rings round the summit, each closed, and a step lower than the one inside it. They are wrinkled a little, as hills are, and get paler on the way out. */
export function printRings(canvas, land, { at: [sx, sy], size, away }) {
  const { ctx, width, height } = open(canvas);
  const noise = bumps(land.seed + 31), grounds = ramp('low', 'mid', 'high', 'top');
  const reach = Math.hypot(Math.max(sx, width - sx), Math.max(sy, height - sy)) * .8, gap = 62 * size, most = Math.ceil((reach - away) / gap);
  ctx.fillStyle = colour(grounds, 0);
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = ink('relief');
  // From the outside in: a colour to each step.
  for (let n = most - 1; n >= 0; n--) {
    const path = new Path2D(), left = 1 - (away + gap * n) / reach;
    for (let i = 0; i < 120; i++) {
      const x = Math.cos(i / 60 * Math.PI), y = Math.sin(i / 60 * Math.PI);
      const spur = (noise(x * 1.5 + 7, y * 1.5 + n * .07) * .6 + noise(x * 3.4 + 3, y * 3.4 + 9 + n * .1) * .15) * Math.min(1, .35 + n * .14);
      const far = (away + gap * n) * (1 + spur * .24);
      path.lineTo(sx + x * far, sy + y * far);
    }
    path.closePath();
    ctx.fillStyle = colour(grounds, left);
    ctx.fill(path);
    ctx.lineWidth = (1.4 + left * 2.8) * size;
    ctx.globalAlpha = left ** 2;
    ctx.stroke(path);
    ctx.globalAlpha = 1;
  }
}
