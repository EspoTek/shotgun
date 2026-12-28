// The tape that came out of the cassette: a flat brown ribbon in loops, drawn once when something goes wrong.
import { changed } from './small.js';

const canvas = document.getElementById('tangle');
const tape = document.getElementById('tape');
const { PI, sin, cos, atan2, abs } = Math;

/** A line that goes through `stops` ([x, y, how big its loops are there]) and turns `turns` times on its way. */
function loops(stops, turns, start) {
  const points = [], many = turns * 110, last = stops.length - 1;
  for (let n = 0; n <= many; n++) {
    const t = n / many, leg = Math.min(last - 1, Math.floor(t * last)), u = t * last - leg, ease = u * u * (3 - 2 * u);
    const [x, y, size] = [0, 1, 2].map(k => stops[leg][k] + (stops[leg + 1][k] - stops[leg][k]) * ease);
    const turn = start + t * turns * 2 * PI + .9 * sin(t * 11 + start), grow = size * (.72 + .28 * sin(t * 17 + start * 3));
    points.push([x + grow * cos(turn), y + grow * (.6 + .3 * sin(t * 7 + start)) * sin(turn + .5 * sin(t * 5))]);
  }
  return points;
}

/** The ribbon is wide where its flat side is seen and narrow where it is seen from the edge, and shines where it faces the light. */
function ribbon(ink, points, wide, night) {
  const last = points.length - 1, [dark, bright] = night ? ['#4a2816', '#c98a5b'] : ['#54301c', '#eec09a'];
  // For each point: where it is, which way is across the ribbon there, half its width, and how much it shines.
  const cuts = points.map(([x, y], n) => {
    const [from, to] = [points[Math.max(0, n - 1)], points[Math.min(last, n + 1)]], way = atan2(to[1] - from[1], to[0] - from[0]), along = n / last;
    return { x, y, across: [-sin(way), cos(way)], half: wide * (.15 + .35 * abs(sin(way - .4 + along * 1.7))), shine: (.5 + .5 * cos(2 * way + 1.2 + along * 3.8)) ** 6 };
  });
  const bit = (a, b, more, colour) => {
    ink.beginPath();
    for (const [{ x, y, across: [u, v], half }, side] of [[a, 1], [b, 1], [b, -1], [a, -1]]) ink.lineTo(x + u * side * (half + more), y + v * side * (half + more));
    ink.closePath();
    ink.fillStyle = colour; ink.fill();
    return colour;
  };
  ink.lineWidth = .7;
  for (let n = 0; n < last; n++) {
    // What is under it is darkened a little ahead, so that it shows which of two loops is on top.
    if (n + 6 <= last) bit(cuts[n + 3], cuts[n + 6], 2, 'rgb(0 0 0 / .4)');
    ink.strokeStyle = bit(cuts[n], cuts[n + 1], 0, `color-mix(in oklab, ${dark}, ${bright} ${Math.round(8 + cuts[n].shine * 80)}%)`);
    ink.stroke();     // no seam between one bit and the next
  }
}

export function show({ night }) {
  const { width, height, left, top } = canvas.getBoundingClientRect(), sharp = devicePixelRatio;
  if (!height) return;
  const at = tape.getBoundingClientRect();
  if (!changed('tangle', [width, height, sharp, night, at.x, at.y, at.width])) return;
  [canvas.width, canvas.height] = [width * sharp, height * sharp];
  const ink = canvas.getContext('2d');
  ink.scale(sharp, sharp);
  ink.lineJoin = 'round';
  // It comes out at the foot of the cassette, and lies in a heap below it.
  const u = at.width / 100, x = at.x - left, foot = at.bottom - top, low = height - u * 13;
  ribbon(ink, loops([[x + u * 45, foot - u * 12, u * 3], [x + u * 18, low - u * 2, u * 12], [x + u * 60, low, u * 17], [x + u * 92, low - u * 4, u * 14], [x + u * 100, foot - u * 26, u * 7]], 7, 1.2), Math.max(6, u * 3.8), night);
}
