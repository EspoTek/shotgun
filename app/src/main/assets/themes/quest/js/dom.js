// Small tools for the page.
export const $ = what => document.querySelector(what);

/** An element: h('b', { class: 'x', do: 'say' }, 'words', …). What isn't its class becomes a data- attribute. */
export const h = (tag, about = {}, ...inside) => {
  const el = document.createElement(tag);
  for (const [name, value] of Object.entries(about)) if (name === 'class') el.className = value; else el.dataset[name] = value;
  el.append(...inside.filter(Boolean));
  return el;
};
export const write = (el, words) => { if (el.textContent !== words) el.textContent = words; };

/** Fill `el` anew only when `from` is not what it was filled from: a button that is replaced under a finger is never pressed. */
export const fill = (el, from, make) => {
  const now = JSON.stringify(from);
  if (el.madeFrom === now) return;
  el.madeFrom = now;
  el.replaceChildren(...make());
};
