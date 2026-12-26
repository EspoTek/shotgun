// Words as large as they fit. The lettering comes in four heights, so a size is one of those, never something between: that would need other pixels.
const SIZES = [25, 20, 15, 10];

/** How wide a word is in the smallest letters, in pixels of the picture. */
const ruler = document.createElement('canvas').getContext('2d');
export const width = words => { ruler.font = '18.6667px "Jersey 10"'; return Math.ceil(ruler.measureText(words).width); };

/**
 * Things of these widths, in as few rows as have room for them, and `most` at the most: [[width, width, …], …]. They stay in their order.
 * If a row is still too long, its widest are made narrower, and the others are left alone.
 */
export const rows = (widths, wide, gap, most) => {
  const over = row => Math.max(0, row.reduce((sum, w) => sum + w + gap, -gap) - wide);
  const best = (list, count) => {
    if (count === 1) return [list];
    let least = null;
    for (let to = 1; to <= list.length - count + 1; to++) {
      const way = [list.slice(0, to), ...best(list.slice(to), count - 1)], much = [way.reduce((sum, row) => sum + over(row), 0), Math.max(...way.map(row => row.length))];
      if (!least || much[0] < least.much[0] || (much[0] === least.much[0] && much[1] < least.much[1])) least = { way, much };
    }
    return least.way;
  };
  if (!widths.length) return [];
  let way = [];
  for (let count = 1; count <= Math.min(most, widths.length); count++) { way = best(widths, count); if (!way.some(over)) return way; }
  return way.map(row => { let widest = Math.max(...row), narrow = row; while (over(narrow)) { widest--; narrow = row.map(w => Math.min(w, widest)); } return narrow; });
};

/**
 * Give every [data-fit="largest smallest"] in `page` the largest of those that fits the [data-room] around it. The first in a room has
 * the first pick, but leaves two lines for the next. What is marked data-spare there, the joke under a fact, goes when it would make the fact small.
 */
export const fit = (page, pixel, wanted) => {
  const [step, enough] = { small: [1, 15], normal: [0, 15], large: [-1, 20] }[wanted];
  const all = [...page.querySelectorAll('[data-fit]')].filter(el => el.offsetParent);
  const cut = (el, lines) => { el.classList.add('cut'); el.style.webkitLineClamp = Math.max(1, lines); };
  for (const el of all) { const smallest = el.dataset.fit.split(' ')[1]; el.dataset.size = smallest; if (all.some(other => other !== el && other.closest('[data-room]') === el.closest('[data-room]'))) cut(el, 2); }
  for (const el of all) {
    const [largest, smallest] = el.dataset.fit.split(' ').map(Number), room = el.closest('[data-room]'), spare = room.querySelector('[data-spare]');
    const from = Math.max(0, Math.min(SIZES.indexOf(smallest), SIZES.indexOf(largest) + step));
    // The letters' own box is taller than their line by a few pixels, and that counts as sticking out. A line too many is far more.
    const inside = getComputedStyle(room), high = room.clientHeight - parseFloat(inside.paddingTop) - parseFloat(inside.paddingBottom);
    const others = () => (inside.flexDirection === 'column' ? [...room.children].filter(c => c !== el && c.offsetParent).reduce((sum, c) => sum + c.offsetHeight + parseFloat(getComputedStyle(c).marginTop), 0) : 0);
    const fits = () => el.offsetHeight + others() <= high + 1 && room.scrollWidth <= room.clientWidth + 1 && el.scrollWidth <= el.clientWidth + 1;
    const largestThatFits = () => SIZES.slice(from).find(size => { el.dataset.size = size; return fits(); });
    el.classList.remove('cut');
    if (spare) spare.hidden = false;
    let size = largestThatFits();
    if (spare && !spare.hidden && (size || 0) < enough) {
      spare.hidden = true;
      const alone = largestThatFits();
      if (alone > (size || 0)) size = alone; else { spare.hidden = false; if (size) el.dataset.size = size; }
    }
    // Not even the smallest does: as many lines as go, and … at the end.
    if (!size) cut(el, Math.floor((high - others() + pixel) / (14 * pixel)));
  }
  // Things side by side look odd in two sizes, so with data-alike around them they all get the smallest.
  for (const group of page.querySelectorAll('[data-alike]')) {
    const all = [...group.querySelectorAll('[data-fit]')], least = Math.min(...all.map(el => el.dataset.size));
    all.forEach(el => { el.dataset.size = least; });
  }
};

/** What is in the middle of something can end up half a pixel off the grid. This puts it back on it. */
export const snap = (page, pixel) => {
  const words = el => [...el.childNodes].some(n => n.nodeType === 3);
  const all = [...page.querySelectorAll('b, span, p, img, canvas, #bar i')].filter(el => el.offsetParent && (words(el) || el.matches('img, canvas, #bar i')));
  all.forEach(el => { el.style.translate = ''; });
  const off = v => (Math.round(v / pixel) - v / pixel) * pixel;
  all.map(el => el.getBoundingClientRect()).forEach((r, i) => { const x = off(r.left), y = off(r.top); if (Math.abs(x) + Math.abs(y) > 0.05) all[i].style.translate = `${x}px ${y}px`; });
};
