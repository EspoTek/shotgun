// The song is a walk to the fire: a track over the real ridges of the map, as far walked as the song has played.
import { bumps } from './chance.js';
import { asPath, along, calm, ease, long, onFoot, ways } from './paths.js';
import { walker } from './pictures.js';
import { $ } from './small.js';

const { car } = window;

/**
 * Finds a good walk in a window: long enough to see how far it is, clear of the words, and ending at the edge of the fire.
 * `at` is where the summit is, `away` how far the fire reaches from it, `clear` where words stand.
 */
export function planWalk(land, about, { room = 27, isFerry = false } = {}) {
  const { width, height, at, away, clear, size } = about;
  const [sx, sy] = at, edge = 30 * size;
  // Clear of the name under the summit too.
  const taken = [...clear, [sx - away * .9, sy + away, sx + away * .9, sy + away + 36 * size]];
  const isOpen = (x, y, room) => x > edge && y > edge && x < width - edge && y < height - edge && !taken.some(([l, t, r, b]) => x > l - room && x < r + room && y > t - room && y < b + room);
  const wayTo = ways(land, [0, 0], {
    within: [-sx / size, -sy / size, (width - sx) / size, (height - sy) / size],
    cost: onFoot(land), isFerry,
    free: (x, y) => isOpen(sx + x * size, sy + y * size, room * size),
  });
  const wanted = Math.min(width * .95, (width + height) * .5);
  let best = null;
  for (let y = edge; y < height - edge; y += 24 * size) for (let x = edge; x < width - edge; x += 24 * size) {
    if (Math.hypot(x - sx, y - sy) < away * 1.6 || !isOpen(x, y, 24 * size)) continue;
    const way = wayTo([(x - sx) / size, (y - sy) / size]);
    if (!way) continue;
    const line = way.map(([wx, wy]) => [sx + wx * size, sy + wy * size]).filter(([px, py]) => Math.hypot(px - sx, py - sy) > away);
    if (line.length < 4) continue;
    // The best is about as long as wanted, starts well away from the fire, and doesn't turn back in its first steps.
    const start = line.at(-1), then = line[Math.max(0, line.length - 8)], turnsBack = Math.max(0, 48 * size - Math.hypot(start[0] - then[0], start[1] - then[1]));
    const score = -Math.abs(long(line) - wanted) + Math.hypot(x - sx, y - sy) * .7 - x * .15 - turnsBack * 4;
    if (!best || score > best.score) best = { score, line };
  }
  if (!best || long(best.line) < wanted * .4) {
    // Where cards leave little room it may go close by them. On a small piece of coast there may still be no way on foot, or hardly any: a dashed line over the water is a ferry, on any map.
    if (room > 14) return planWalk(land, about, { room: 14 });
    if (!isFerry) return planWalk(land, about, { room, isFerry: true });
  }
  if (!best) return null;
  // Nobody walks along the squares of a grid.
  const wander = bumps(land.seed + 4), bend = 3.4 * size, w = 24 * size;
  const line = ease(calm(best.line.reverse(), 5 * size, 3).map(([x, y]) => [x + wander(x / w, y / w) * bend, y + wander(x / w + 9, y / w) * bend]), 1);
  // The last bit goes on under the fire, so that it is seen to get there.
  return { line, end: [line.at(-1), [sx, sy + away * .4]] };
}

export function drawWalk(walk) {
  $('walk').toggleAttribute('hidden', !walk);
  $('walker').hidden = !walk;
  if (!walk) return;
  const { line, end } = walk, path = asPath(line), all = long(line), spotAt = along(line);
  $('walk').querySelector('.ahead').setAttribute('d', asPath([...line, ...end]));
  for (const part of $('walk').querySelectorAll('.case, .gone')) part.setAttribute('d', path);
  for (const part of $('walk').querySelectorAll('.case, .gone')) part.setAttribute('pathLength', 1);
  $('walk').querySelector('.posts').innerHTML = [0, .25, .5, .75].map(f => { const { x, y } = spotAt(all * f); return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${f ? '.45rem' : '.75rem'}"/>`; }).join('');
  $('walker').style.offsetPath = `path("${path}")`;
}

/** In the car the walker takes a step when the clock does, or when there is other news. */
export function step({ media }) {
  if (!media) return;
  const far = media.duration ? Math.min(1, Math.max(0, car.played / media.duration)) : 0;
  document.documentElement.style.setProperty('--walked', far.toFixed(4));
  $('walker').innerHTML = media.playing ? walker() : car.icon('coffee');
}
