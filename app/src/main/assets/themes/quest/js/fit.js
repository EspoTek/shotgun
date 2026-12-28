// Words as large as they fit. The lettering comes in four heights, so a size is one of those, never something between: that would need other pixels.
const SIZES = [25, 20, 15, 10];

/**
 * Give every [data-fit="largest smallest"] in `page` the largest of those that fits the [data-room] around it. The first in a room has
 * the first pick, but leaves two lines for the next.
 */
export const fit = (page, pixel, wanted) => {
  const step = { small: 1, normal: 0, large: -1 }[wanted];
  const all = [...page.querySelectorAll('[data-fit]')].filter(el => el.offsetParent);
  const cut = (el, lines) => { el.classList.add('cut'); el.style.webkitLineClamp = Math.max(1, lines); };
  for (const el of all) { const smallest = el.dataset.fit.split(' ')[1]; el.dataset.size = smallest; if (all.some(other => other !== el && other.closest('[data-room]') === el.closest('[data-room]'))) cut(el, 2); }
  for (const el of all) {
    const [largest, smallest] = el.dataset.fit.split(' ').map(Number), room = el.closest('[data-room]');
    const from = Math.max(0, Math.min(SIZES.indexOf(smallest), SIZES.indexOf(largest) + step));
    // The letters' own box is taller than their line by a few pixels, and that counts as sticking out. A line too many is far more.
    const inside = getComputedStyle(room), high = room.clientHeight - parseFloat(inside.paddingTop) - parseFloat(inside.paddingBottom);
    const others = () => (inside.flexDirection === 'column' ? [...room.children].filter(c => c !== el && c.offsetParent).reduce((sum, c) => sum + c.offsetHeight, 0) : 0);
    const fits = () => el.offsetHeight + others() <= high + 1 && room.scrollWidth <= room.clientWidth + 1 && el.scrollWidth <= el.clientWidth + 1;
    el.classList.remove('cut');
    // Not even the smallest does: as many lines as go, and … at the end.
    if (!SIZES.slice(from, SIZES.indexOf(smallest) + 1).some(size => { el.dataset.size = size; return fits(); })) cut(el, Math.floor((high - others() + pixel) / (14 * pixel)));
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
  const all = [...page.querySelectorAll('b, span, p, img')].filter(el => el.offsetParent && (words(el) || el.matches('img')));
  all.forEach(el => { el.style.translate = ''; });
  const off = v => (Math.round(v / pixel) - v / pixel) * pixel;
  all.map(el => el.getBoundingClientRect()).forEach((r, i) => { const x = off(r.left), y = off(r.top); if (Math.abs(x) + Math.abs(y) > 0.05) all[i].style.translate = `${x}px ${y}px`; });
};
