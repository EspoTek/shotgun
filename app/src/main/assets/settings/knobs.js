// What the owner can set in a theme, from its theme.json. Each change shows in the tile at once and in the running theme a moment later.
import { ask } from './bridge.js';
import { attempt, h, sheet, sure } from './dom.js';
import { picture } from './tiles.js';

const place = document.querySelector('.knobs');
/** Colours that go with most things, after the theme's own. */
const COLOURS = ['#ffffff', '#ffd43b', '#ff8800', '#ff4d4d', '#ff6ad5', '#a78bfa', '#4aa8ff', '#2dd4bf', '#28fe14', '#101418'];

let theme = null;
let preview = null;
/** For each knob: puts a value in its control. */
let puts = {};

/** The last value of each knob that is on its way, so that they arrive in order and one at a time however fast a slider moves. */
const waiting = new Map();
const set = (knob, value) => {
  const id = theme.manifest.id, key = `${id} ${knob.id}`;
  theme.knobs[knob.id] = value;
  preview(id, knob, value);
  untouched();
  if (waiting.has(key)) { waiting.get(key).next = { value }; return; }
  const turn = { next: { value } };
  waiting.set(key, turn);
  attempt(async () => {
    try {
      while (turn.next) {
        const now = turn.next.value;
        turn.next = null;
        await ask('knob', { theme: id, knob: knob.id, value: now });
      }
    } finally {
      waiting.delete(key);
    }
  });
};

export const knobs = (next, show) => {
  preview = show;
  const same = theme && JSON.stringify(theme.manifest) === JSON.stringify(next.manifest);
  // What is still on its way is newer than what the app says.
  const values = Object.fromEntries(next.manifest.knobs.map(k => {
    const key = `${next.manifest.id} ${k.id}`;
    return [k.id, waiting.has(key) ? theme.knobs[k.id] : next.knobs[k.id] ?? k.default ?? null];
  }));
  theme = { manifest: next.manifest, knobs: values };
  if (!same) draw();
  for (const knob of next.manifest.knobs) puts[knob.id](values[knob.id]);
  untouched();
};

const untouched = () => {
  const back = place.querySelector('.back');
  if (back) back.disabled = theme.manifest.knobs.every(k => (theme.knobs[k.id] ?? null) === (k.default ?? null));
};

const draw = () => {
  const { id, name, knobs: all } = theme.manifest;
  puts = {};
  if (!all.length) {
    place.replaceChildren(h('p.none', {}, `${name} comes as it is. There is nothing to set.`));
    return;
  }
  place.replaceChildren(
    h('div.knobs-top', {}, h('h3', {}, `Make ${name} yours`), h('button.back', {
      onclick: () => sure('Put it back?', `${name} goes back to how it came. What you set here is lost.`, 'Put back', () => attempt(() => ask('resetKnobs', id)), false),
    }, 'Put back')),
    ...all.map(knob => {
      const { el, put } = controls[knob.type](knob);
      puts[knob.id] = put;
      return el;
    }));
};

const labelled = (knob, ...inside) => h('div.knob', { role: 'group', 'aria-label': knob.label }, h('div.knob-top', {}, h('b', {}, knob.label), inside.shift()), ...inside);

const controls = {
  range(knob) {
    const said = h('output', {});
    const input = h('input', { type: 'range', min: knob.min, max: knob.max, step: knob.step ?? 'any', 'aria-label': knob.label });
    const put = value => {
      if (Number(input.value) !== value) input.value = value;
      said.textContent = `${value}${knob.unit}`;
      input.style.setProperty('--at', (value - knob.min) / (knob.max - knob.min));
    };
    input.oninput = () => { put(Number(input.value)); set(knob, Number(input.value)); };
    return { el: labelled(knob, said, input), put };
  },

  choice(knob) {
    const strip = h('div.strip', { role: 'radiogroup', 'aria-label': knob.label });
    const chips = knob.options.map(option => h('button.chip', { role: 'radio', onclick: () => { put(option.value); set(knob, option.value); } }, option.label));
    strip.append(...chips);
    let shown = null;
    const put = value => {
      if (shown === value) return;
      const first = shown === null;
      shown = value;
      chips.forEach((chip, i) => {
        const on = knob.options[i].value === value;
        chip.setAttribute('aria-checked', on);
        if (on) requestAnimationFrame(() => strip.scrollTo({ left: chip.offsetLeft - strip.offsetLeft - (strip.clientWidth - chip.offsetWidth) / 2, behavior: first ? 'instant' : 'smooth' }));
      });
    };
    return { el: labelled(knob, null, strip), put };
  },

  switch(knob) {
    const input = h('input', { type: 'checkbox', role: 'switch', onchange: () => set(knob, input.checked) });
    return { el: h('label.knob.switch', {}, h('b', {}, knob.label), input), put: value => { input.checked = value; } };
  },

  text(knob) {
    const left = h('small', {});
    const input = h('input', { type: 'text', maxlength: knob.max, 'aria-label': knob.label, autocomplete: 'off', placeholder: 'Nothing yet' });
    const count = () => { left.textContent = knob.max ? `${knob.max - input.value.length} left` : ''; };
    input.oninput = () => { count(); set(knob, input.value); };
    return { el: labelled(knob, left, input), put: value => { if (document.activeElement !== input && input.value !== value) input.value = value; count(); } };
  },

  color(knob) {
    const own = [...new Set([knob.default, ...theme.manifest.swatch, ...COLOURS].map(c => c.toLowerCase()))].filter(c => /^#[0-9a-f]{6}$/.test(c)).slice(0, 14);
    const name = h('small', {});
    const dots = own.map(c => h('button.dot', { style: { '--c': c }, 'aria-label': c, onclick: () => { put(c); set(knob, c); } }));
    const any = h('button.dot.any', { 'aria-label': 'Any colour', onclick: () => anyColour(knob, theme.knobs[knob.id], value => { put(value); set(knob, value); }) });
    const put = value => {
      name.textContent = value;
      let known = false;
      dots.forEach((dot, i) => { const on = own[i] === value.toLowerCase(); known ||= on; dot.setAttribute('aria-pressed', on); });
      any.setAttribute('aria-pressed', !known);
      any.style.setProperty('--c', value);
    };
    return { el: labelled(knob, name, h('div.strip.dots', {}, any, dots)), put };
  },

  image(knob) {
    const id = theme.manifest.id;
    const shown = h('img', { alt: '', hidden: true });
    const pick = h('button.chip', { onclick: () => attempt(() => ask('pickPicture', { theme: id, knob: knob.id })) });
    const gone = h('button.chip', { onclick: () => attempt(() => ask('clearPicture', { theme: id, knob: knob.id })) }, 'Remove');
    return {
      el: h('div.knob.image', { role: 'group', 'aria-label': knob.label }, shown, h('b', {}, knob.label), pick, gone),
      put: value => {
        shown.hidden = gone.hidden = value === null;
        pick.textContent = value === null ? 'Choose' : 'Change';
        if (value !== null) shown.src = picture(id, value); else shown.removeAttribute('src');
      },
    };
  },
};

// --- any colour at all

const toHsv = hex => {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
  const most = Math.max(r, g, b), spread = most - Math.min(r, g, b);
  const turn = !spread ? 0 : most === r ? ((g - b) / spread + 6) % 6 : most === g ? (b - r) / spread + 2 : (r - g) / spread + 4;
  return { h: turn * 60, s: most ? spread / most : 0, v: most };
};
const toHex = ({ h: hue, s, v }) => '#' + [5, 3, 1].map(n => {
  const k = (n + hue / 60) % 6;
  return Math.round((v - v * s * Math.max(0, Math.min(k, 4 - k, 1))) * 255).toString(16).padStart(2, '0');
}).join('');

const anyColour = (knob, from, change) => sheet(knob.label, close => {
  let now = toHsv(/^#[0-9a-f]{6}$/i.test(from) ? from : '#ff8800');
  const thumb = h('i.thumb', {});
  const field = h('div.shade', { role: 'img', 'aria-label': 'Shade: drag to choose' }, thumb);
  const hue = h('input.hue', { type: 'range', min: 0, max: 360, step: 1, 'aria-label': 'Colour' });
  const hex = h('input', { type: 'text', maxlength: 7, 'aria-label': 'The colour in numbers', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false' });
  const sample = h('i.sample', {});
  const show = typed => {
    const colour = toHex(now);
    field.style.setProperty('--hue', now.h);
    thumb.style.left = `${now.s * 100}%`;
    thumb.style.top = `${(1 - now.v) * 100}%`;
    thumb.style.setProperty('--c', colour);
    sample.style.setProperty('--c', colour);
    hue.value = now.h;
    hue.style.setProperty('--hue', now.h);
    if (!typed) hex.value = colour;
  };
  const moved = typed => { show(typed); change(toHex(now)); };
  const at = e => {
    const r = field.getBoundingClientRect(), part = (v, from, size) => Math.max(0, Math.min(1, (v - from) / size));
    now = { ...now, s: part(e.clientX, r.left, r.width), v: 1 - part(e.clientY, r.top, r.height) };
    moved();
  };
  field.onpointerdown = e => { field.setPointerCapture(e.pointerId); at(e); };
  field.onpointermove = e => { if (field.hasPointerCapture(e.pointerId)) at(e); };
  hue.oninput = () => { now = { ...now, h: Number(hue.value) }; moved(); };
  hex.oninput = () => { const typed = hex.value.replace(/^#?/, '#'); if (/^#[0-9a-f]{6}$/i.test(typed)) { now = toHsv(typed); moved(true); } };
  show();
  return [field, hue, h('div.colour-end', {}, sample, hex, h('button.plate', { onclick: close }, 'Done'))];
}, 'clear');
