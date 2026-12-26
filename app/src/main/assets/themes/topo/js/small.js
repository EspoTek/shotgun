// Small helpers that every part of the page uses.
const { car } = window;

export const $ = id => document.getElementById(id);
export const escape = text => String(text).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const last = new Map();
/** Whether something is other than it was the last time this was asked under the same name. */
export function changed(name, value) {
  const now = JSON.stringify(value);
  if (last.get(name) === now) return false;
  last.set(name, now);
  return true;
}
/** So that everything is measured and drawn afresh. */
export const forget = () => last.clear();

/** How many pixels 1rem is: ten in the car, more on a bigger screen. */
export const rem = () => parseFloat(getComputedStyle(document.documentElement).fontSize);

/** Takes words off a text until it fits, and puts an ellipsis for them: off the end, or off the start where the last ones matter most. */
function shorten(el, fits, { isStart = false } = {}) {
  const words = el.textContent.split(isStart ? /(?<=\s)/ : '');
  let few = 1, many = words.length;     // the fewest that surely fit, and the most that might
  while (few < many) {
    const n = Math.ceil((few + many) / 2);
    el.textContent = isStart ? `… ${words.slice(-n).join('')}` : `${words.slice(0, n).join('').trimEnd()}…`;
    if (fits()) few = n; else many = n - 1;
  }
  el.textContent = isStart ? `… ${words.slice(-few).join('')}` : `${words.slice(0, few).join('').trimEnd()}…`;
}

/** Gives an element the biggest letters, from `most` rem down to `least`, with which it fits in the box it is in. What doesn't fit even then gets an ellipsis, at its end or at its start. */
export function fit(el, most, least, cut) {
  const box = el.parentElement;
  el.style.cssText = '';
  const fits = size => { el.style.fontSize = `${size}rem`; return el.scrollWidth <= box.clientWidth + 1 && el.scrollHeight <= box.clientHeight + 1; };
  for (let size = most; size > least; size -= Math.max(.1, size * .05)) if (fits(size)) return;
  if (!fits(least)) shorten(el, () => fits(least), cut);
}

/** Makes the labels in a list small enough for their places: --fit on each one that isn't, down to `least` of the size it should have. One of more words that is too long even then gets two lines (data-two), and then an ellipsis. With `isEven` they all get the size of the smallest. */
export function fitLabels(list, { least = .84, isEven = false } = {}) {
  const sizes = [];
  for (const label of list) {
    const words = document.createRange(), sides = 2 * parseFloat(getComputedStyle(label).paddingLeft);
    words.selectNodeContents(label);
    const fits = () => words.getBoundingClientRect().width <= label.clientWidth - sides + .5 && label.scrollHeight <= label.clientHeight + 1;
    for (const isTwo of /\s/.test(label.textContent) ? [false, true] : [false]) {
      label.parentElement.toggleAttribute('data-two', isTwo);
      for (let size = 1; size >= least; size -= .04) {
        label.style.setProperty('--fit', size.toFixed(2));
        if (fits()) break;
      }
      if (fits()) break;
    }
    if (!fits()) shorten(label, fits);
    sizes.push(label.style.getPropertyValue('--fit'));
  }
  if (isEven) for (const label of list) label.style.setProperty('--fit', Math.min(...sizes));
}

/** Lets the last thing in a grid have what is left of its row. */
export const fillRow = (box, across) => { const left = box.children.length % across; if (left) box.lastElementChild.style.gridColumn = `span ${across - left + 1}`; };

/** A sample from the legend: a shortcut. `kind` is what it is a sample of, 0 to 5. */
export const sample = ({ icon, label, say }, kind) => `<button class="sample" data-kind="${kind % 6}" data-act="say" data-with="${escape(say)}"><i>${car.icon(icon)}</i><span>${escape(label)}</span></button>`;

/** When something was, by the clock: "ten minutes ago" would have to change by itself. */
function when(at) {
  const then = new Date(at), days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(at).setHours(0, 0, 0, 0)) / 86400000);
  if (days > 1) return then.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' });
  const time = then.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: !car.state.phone.clock24 });
  return days ? `Yesterday, ${time}` : time;
}

/** What to say to have it done again, or null where that isn't enough. */
const againOrNull = ({ kind, subject }) => (!subject ? null : kind === 'music' || kind === 'bible' ? `play ${subject}` : kind === 'navigate' ? `navigate to ${subject}` : null);

/** One thing that was asked for before. Any of its words but the label can be missing. */
export function entry(item) {
  const { kind, label, subject, text, ok, at } = item;
  const say = againOrNull(item), tag = say ? 'button' : 'div';
  const about = !ok ? text || label : kind === 'message' ? label : subject || text || label;
  return `<${tag} class="entry${ok ? '' : ' failed'}"${say ? ` data-act="say" data-with="${escape(say)}"` : ''}>${car.icon(ok ? kind : 'warning')}<p><b>${escape(about)}</b><span>${escape(when(at))}</span></p></${tag}>`;
}

/** The plan of the sheets next to this one: themes in their own colours, or just answers. */
export const nextSheet = (label, theme, act, value) => `<button class="next${theme ? '' : ' plain'}" data-act="${act}" data-with="${escape(value)}"${theme && theme.id === car.state.theme.id ? ' aria-current="true"' : ''}>${theme ? `<i style="--one:${escape(theme.swatch[0])};--two:${escape(theme.swatch[1])};--three:${escape(theme.swatch.at(-1))}"></i>` : ''}<span>${escape(label)}</span></button>`;
