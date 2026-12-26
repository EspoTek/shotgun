// The land: two ridges and the small things on them, and before them the nearest hill, with the car. It draws one still picture for each scene
// (js/views.js says which) and is done. On the phone css/motion.css lets the hill and the car go from one to the next.
import { views, things, wide, upright, car as drawing } from './views.js';
import { changed } from './small.js';

const root = document.documentElement;
const SHADE = [2, 5, 9];     // how far the shadow of a sheet falls on the one behind it, in pixels
const sheet = '<path class="body"/><path class="edge" transform="translate(0 1)"/><g class="lower"><path class="shade" transform="translate(0 -3)"/><path class="fold"/></g>';
const layers = Object.fromEntries(['range', 'hill', 'near'].map(id => {
  const box = document.getElementById(id);
  box.innerHTML = `<svg class="ridge"><g>${SHADE.map(y => `<path class="shade" transform="translate(0 ${-y})"/>`).join('')}</g>${sheet}</svg><div class="things"></div>`;
  return [id, box];
}));
layers.near.lastChild.innerHTML = `<div id="car">${drawing}</div>`;
const car = document.getElementById('car');

/** The points of a ridge, each [x, y] in pixels, as a curve that goes on level past both ends: its outline, and its height at any x. */
function curve(points, sharp) {
  const all = [[points[0][0] - innerWidth * .3, points[0][1]], ...points, [points.at(-1)[0] + innerWidth * .3, points.at(-1)[1]]];
  const slope = i => (i === 0 || i === all.length - 1 ? 0 : (all[i + 1][1] - all[i - 1][1]) / (all[i + 1][0] - all[i - 1][0]));
  const n = v => v.toFixed(1);
  const line = all.map(([x, y], i) => {
    if (i === 0) return `M${n(x)} ${n(-y)}`;
    if (sharp) return `L${n(x)} ${n(-y)}`;
    const [X, Y] = all[i - 1], third = (x - X) / 3;
    return `C${n(X + third)} ${n(-Y - slope(i - 1) * third)} ${n(x - third)} ${n(-y + slope(i) * third)} ${n(x)} ${n(-y)}`;
  }).join('');
  const at = where => {
    const i = all.findIndex(([x]) => x > where) - 1;
    const [[X, Y], [x, y]] = [all[i], all[i + 1]], wide = x - X, t = (where - X) / wide, u = 1 - t;
    if (sharp) return Y + (y - Y) * t;
    return Y * (1 + 2 * t) * u * u + slope(i) * wide * t * u * u + y * t * t * (3 - 2 * t) - slope(i + 1) * wide * t * t * u;
  };
  return { path: `${line}V${(innerHeight * 1.3).toFixed()}H${n(all[0][0])}z`, at };
}

const shape = (box, { path }) => box.style.setProperty('--sheet', `path("${path}")`);

/** Snow on the tops of a sharp ridge. */
const snow = points => points.slice(1, -1).map(([x, y], i) => {
  const [X, Y] = points[i], [X2, Y2] = points[i + 2];
  const up = y - Y, down = y - Y2;
  if (up <= 0 || down <= 0) return '';
  const deep = Math.min(y * .34, up * .75, down * .75), l = (x - X) * deep / up, r = (X2 - x) * deep / down;
  return `M${x} ${-y}L${x + r} ${-(y - deep)}l${-r * .55} ${-deep * .28}l${-r * .4} ${deep * .42}l${-(l + r) * .28} ${-deep * .4}L${x - l} ${-(y - deep)}z`;
}).join('');

const isWide = () => innerWidth > innerHeight;
const unit = () => Math.min(1.5, Math.max(1, innerHeight / 480));

/** What is far away: the same in every scene. */
function behind(view) {
  const high = isWide() ? { range: .13, hill: .09 } : { range: .075, hill: .06 };
  const across = Math.max(innerWidth, 560);     // on a narrow screen only the first part of it is seen
  for (const id of ['range', 'hill']) {
    const { points, sharp, tall = 1, snow: hasSnow } = view[id];
    const at = points.map(([x, y]) => [x * across, y * high[id] * tall * innerHeight]);
    const ridge = curve(at, sharp);
    shape(layers[id], ridge);
    layers[id].querySelector('.snow')?.remove();
    if (hasSnow) layers[id].firstChild.insertAdjacentHTML('beforeend', `<path class="snow" d="${snow(at)}"/>`);
    if (id === 'hill') layers.hill.lastChild.innerHTML = view[isWide() ? 'wide' : 'upright'].map(([name, along, big]) => {
      const [w, h, thing] = things[name], k = big * unit(), x = along * innerWidth;
      return `<svg style="left:${x - w * k / 2}px;top:${-ridge.at(x) - h * k}px;width:${w * k}px;height:${(h + 4) * k}px" viewBox="${-w / 2} ${-h} ${w} ${h + 4}">${thing}</svg>`;
    }).join('');
  }
}

/** What the car is out for while nobody talks: the next turn, past the road sign, or a drive with the music on. Otherwise it is parked by the house. */
const errand = ({ media, nav }) => (nav ? 'turn' : media && media.playing ? 'drive' : 'none');
const along = { none: [.475, .44], drive: [.545, .56], turn: [.6, .65] };     // on a wide screen, and on an upright one

/** The nearest hill, and the car on it. */
function before(scene, errand) {
  const { ridge, car: pose = { at: along[errand][isWide() ? 0 : 1], lights: errand !== 'none' } } = (isWide() ? wide : upright)[scene];
  const near = curve(ridge.map(([x, y]) => [x * innerWidth, y * innerHeight]));
  shape(layers.near, near);
  const { at, up = 0, tilt = 0, lights = false } = pose;
  const size = unit() * (scene === 'home' ? 1.05 : isWide() ? 2.2 : 1.7), x = at * innerWidth;
  const back = near.at(x - 12 * size), front = near.at(x + 12 * size);
  const lean = Math.atan2(back - front, 24 * size) * 180 / Math.PI + tilt;
  car.style.transform = `translate(${x.toFixed(1)}px,${(-(back + front) / 2 - up * size + size).toFixed(1)}px) rotate(${lean.toFixed(1)}deg) scale(${size.toFixed(2)})`;
  car.classList.toggle('lit', lights);
}

export function draw(state, scene) {
  const { view } = state.theme.knobs, out = errand(state);
  if (changed('behind', [view, innerWidth, innerHeight])) behind(views[view]);
  if (changed('near', [scene, out, innerWidth, innerHeight])) before(scene, out);
}
