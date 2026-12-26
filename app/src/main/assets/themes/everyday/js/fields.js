// The owner's buttons, as fields: a patchwork that runs away towards the horizon.
// The sides lean to one spot above the middle, and each row is deeper than the one behind it.
import { icon } from './small.js';

const GAP = 12;      // the hedge between two fields, in pixels
const ROUND = 14;
const LEAN = .11;    // how much wider the front of a field is than its back, in parts of its distance from the middle

/** A closed shape through these points, with its corners rounded. */
function cut(points) {
  const toward = ([x, y], [X, Y]) => {
    const long = Math.hypot(X - x, Y - y), r = Math.min(ROUND, long / 2);
    return [x + (X - x) * r / long, y + (Y - y) * r / long];
  };
  const write = point => point.map(n => n.toFixed(1)).join(' ');
  return points.map((p, i) => {
    const before = points.at(i - 1), after = points[(i + 1) % points.length];
    return `${i ? 'L' : 'M'}${write(toward(p, before))}Q${write(p)} ${write(toward(p, after))}`;
  }).join('') + 'z';
}

/** How many fields go in each row, the back one first: evenly, and the odd ones at the back, where they are smallest. */
const share = (count, rows) => Array.from({ length: rows }, (_, r) => Math.floor(count / rows) + (r < count % rows ? 1 : 0));

/** Puts a field for each item into `box`, in this many rows. An item is { label }, an { icon } if it has one, and either { act, with } or { tap }. A `plain` one lies fallow: it isn't the owner's. */
export function lay(box, items, rows) {
  const width = box.clientWidth, height = box.clientHeight;
  // The rows get deeper towards the front, unless there is only just room for them.
  const deeper = rows > 1 ? Math.max(0, Math.min(.14, (height / 78 - rows) * 2 / (rows * (rows - 1)))) : 0;
  const depths = Array.from({ length: rows }, (_, r) => 1 + r * deeper), all = depths.reduce((a, b) => a + b, 0);
  const fields = [];
  let top = 0, next = 0;
  box.classList.toggle('tight', depths[0] / all * height < parseFloat(getComputedStyle(document.documentElement).fontSize) * 4.4);
  share(items.length, rows).forEach((inRow, row) => {
    const deep = depths[row] / all * height, last = row === rows - 1;
    const y0 = top + (row ? GAP / 2 : 0), y1 = top + deep + (last ? 30 : -GAP / 2);     // the front row runs off the screen
    const middle = top + deep / 2;
    // The side between two fields, at a height. The outermost are off the screen.
    const side = k => (k === 0 ? () => -40 : k === inRow ? () => width + 40 : y => width / 2 + (k / inRow - .5) * width * (1 + LEAN * (y - middle) / deep * 2));
    const roll = x => -Math.sin(Math.max(0, Math.min(1, x / width)) * Math.PI) * 5;     // the ground isn't quite flat
    for (let k = 0; k < inRow; k++, next++) {
      const l = side(k), r = side(k + 1), half = GAP / 2;
      const corners = [[l(y0) + half, y0], [r(y0) - half, y0], [r(y1) - half, y1], [l(y1) + half, y1]].map(([x, y]) => [x, y + roll(x)]);
      const at = middle + deep * .1;
      fields.push(field(items[next], {
        shape: cut(corners),
        x: (Math.max(0, l(at)) + Math.min(width, r(at))) / 2, y: middle, room: Math.min(width, r(at)) - Math.max(0, l(at)) - GAP * 1.5,
        crop: (next + (inRow % 5 === 0 ? row : 0)) % 5,
      }));
    }
    top += deep;
  });
  box.style.removeProperty('--fit');
  box.replaceChildren(...fields);
  // One size for all the words: the one at which the longest fits.
  const fits = Math.min(1, ...[...box.querySelectorAll('.label b')].map(word => word.clientWidth / word.scrollWidth));
  box.style.setProperty('--fit', fits.toFixed(3));
}

function field(item, { shape, x, y, room, crop }) {
  const el = document.createElement('button');
  el.className = item.plain ? 'field plain' : 'field';
  el.style.cssText = `clip-path:path("${shape}");${item.plain ? '' : `--crop:var(--crop-${crop});`}transform-origin:${x}px ${y}px`;
  el.innerHTML = `<svg class="shape"><path d="${shape}"/><path class="lit" d="${shape}"/></svg><span class="label" style="left:${x}px;top:${y}px;width:${room}px">${item.icon ? icon(item.icon) : ''}<b></b></span>`;
  el.querySelector('b').textContent = item.label;
  if (item.act) { el.dataset.act = item.act; el.dataset.with = item.with; } else el.addEventListener('click', item.tap);
  return el;
}

/** How many fields fit across this box, and how many rows of them. Big letters want wider ones, but never fewer than three in a row. */
export function room(box) {
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
  const { clientWidth: width, clientHeight: height } = box;
  return { across: Math.max(Math.min(3, Math.floor(width / 100)), Math.floor(width / Math.max(88, rem * 6.7)), 1), rows: Math.max(1, Math.floor(height / Math.max(84, Math.min(100, rem * 5.4)))) };
}
