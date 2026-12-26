// One screenful. Everything a page starts (listeners, frames, timeouts) ends with it, so nothing of it is left behind.
//
// home.js, talk.js and the others each have a `name`, a `key` that says which page a state needs, and a `build` that
// fills one and returns what to call when the state changes and the page doesn't. main.js does the rest.

export class Page {
  constructor(name) {
    this.el = document.createElement('section');
    this.el.className = `page ${name}`;
    this.ends = [];
    /** Set by `build`, if there is anything to do then: once it is on the screen and has a size. */
    this.up = () => {};
    /** Set by `build`: what the time changes on the page, and how many ms from now it does, if that is before the minute is over. */
    this.tick = () => {};
    this.due = () => Infinity;
  }

  /** Hears from the car while this page is up. See docs/THEMES.md for the kinds. */
  on(kind, f) {
    this.ends.push(car.on(kind, f));
  }

  after(ms, f) {
    const id = setTimeout(f, ms);
    this.ends.push(() => clearTimeout(id));
  }

  /** Draws something: in the car its end, and on the phone everything up to it, `draw(0…1)`, in `ms`. */
  draw(ms, draw) {
    if (car.still) return draw(1);
    const start = performance.now();
    let id = 0;
    const turn = () => {
      const part = Math.min(1, (performance.now() - start) / ms);
      draw(part);
      if (part < 1) id = requestAnimationFrame(turn);
    };
    turn();
    this.ends.push(() => cancelAnimationFrame(id));
  }

  close() {
    this.ends.splice(0).forEach((end) => end());
  }
}

/**
 * Makes an element: h('button.key.big', { do: 'say', arg: 'play' }, 'Play').
 * `do` and `arg` are what a tap asks the car for; `tap` is a function of our own instead. `style` sets css variables.
 */
export function h(what, about = {}, ...inside) {
  const [tag, ...classes] = what.split('.');
  const el = document.createElement(tag || 'div');
  el.classList.add(...classes);
  const { do: doing, arg, tap, style = {}, ...rest } = about;
  for (const [name, value] of Object.entries(style)) el.style.setProperty(name, value);
  for (const [name, value] of Object.entries(rest)) el.setAttribute(name, value);
  if (doing || tap) {
    el.classList.add('tap');
    el.addEventListener('click', () => (tap ? tap() : ask(doing, arg)));
  }
  el.append(...inside.flat().filter((part) => part !== null && part !== undefined && part !== false));
  return el;
}

/** Fills an element again only when what it shows has changed. */
export function slot(el, about, make) {
  const now = JSON.stringify(about);
  if (el.__shows === now) return;
  el.__shows = now;
  el.replaceChildren(...[make()].flat().filter(Boolean));
}

let complain = () => {};
/** Who is told, in the car's own words, that something asked for can't be done. */
export const onRefusal = (f) => (complain = f);
export const ask = (name, arg) => car.do(name, arg).catch((e) => complain(e.message));
