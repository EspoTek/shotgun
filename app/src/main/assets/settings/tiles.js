// The themes, each as its own page in a small car screen. A tile's page runs against the made-up car in /_sdk/mock.js, so it does
// all that it does in the car, but reaches nothing: it has no bridge, and an address that is neither this page's nor the theme's own.
import { ask } from './bridge.js';
import { attempt, h, icon, sheet, sign, sure, toast } from './dom.js';
import { knobs } from './knobs.js';

const WIDE = 800, HIGH = 480;
const SHOW = [['idle', 5000], ['hearing', 1300], ['listening', 1900], ['working', 2400], ['done', 2800]];
const dark = matchMedia('(prefers-color-scheme: dark)');
const still = matchMedia('(prefers-reduced-motion: reduce)');

/** Where a theme's files are, for its tile. The browser that tools/preview.py serves has them beside this page. */
const home = id => (window.settingsBridge ? `https://${id}.preview.shotgun.invalid` : '');
export const picture = (id, value) => (value.startsWith('/') ? home(id) + value : value);

const place = document.querySelector('.tiles');
const tiles = new Map();
let state = null;

export const nameOf = id => state.themes.find(t => t.manifest.id === id).manifest.name;

// --- one tile

const make = theme => {
  const { manifest } = theme;
  const tile = { id: manifest.id, frame: null, ready: false, sent: {}, playing: 0 };
  tile.screen = h('button.screen', { 'aria-label': `Use ${manifest.name}`, onclick: () => use(tile) },
    h('span.waiting', { style: { background: manifest.background } }, h('b', {}, manifest.name), h('span.swatch', {}, manifest.swatch.map(c => h('i', { style: { background: c } })))));
  tile.about = h('p', {}, manifest.about);
  tile.el = h('figure.tile', {},
    h('figcaption', {}, h('div', {}, h('div.name', {}, h('b', {}, manifest.name), h('span.using', {}, icon('check'), 'In use')), tile.about),
      h('button.round', { 'aria-label': `More about ${manifest.name}`, onclick: () => moreAbout(tile.id) }, sign('dots'))),
    tile.screen);
  tile.el.tile = tile;
  near.observe(tile.el);
  return tile;
};

/** Set by the app after a page here crashed or hung: SettingsActivity.kt. */
const plain = new URLSearchParams(location.search).has('plain');

/** Its page, only while the tile can be seen: each is a whole page at work. */
const wake = tile => {
  if (tile.frame || plain) return;
  tile.ready = false;
  tile.sent = {};
  tile.frame = h('iframe', {
    src: `${home(tile.id)}/t/${tile.id}/index.html?surface=car&scene=idle&night=${dark.matches ? 'on' : 'off'}`,
    sandbox: 'allow-scripts allow-same-origin', tabindex: '-1', title: '', 'aria-hidden': 'true', scrolling: 'no',
  });
  tile.screen.append(tile.frame);
};
const sleep = tile => {
  clearTimeout(tile.playing);
  tile.frame?.remove();
  tile.frame = null;
  tile.screen.classList.remove('drawn');
};
const say = (tile, message) => { if (tile.ready) tile.frame.contentWindow.postMessage(message, '*'); };

const near = new IntersectionObserver(seen => seen.forEach(({ target, isIntersecting }) => (isIntersecting && !document.hidden ? wake : sleep)(target.tile)), { rootMargin: '0px 80px' });
document.addEventListener('visibilitychange', () => tiles.forEach(tile => { near.unobserve(tile.el); if (document.hidden) sleep(tile); else near.observe(tile.el); }));
dark.addEventListener('change', () => tiles.forEach(tile => say(tile, { night: dark.matches })));

// Only "I have drawn" is taken from a tile, and only as coming from that tile.
addEventListener('message', e => {
  const tile = [...tiles.values()].find(t => t.frame?.contentWindow === e.source);
  if (!tile || !e.data?.ready) return;
  tile.ready = true;
  tile.screen.classList.add('drawn');
  tune(tile);
  play(tile);
});

/** Its knobs as the owner has them. */
const tune = tile => {
  const theme = state.themes.find(t => t.manifest.id === tile.id);
  for (const knob of theme.manifest.knobs) turn(tile, knob, theme.knobs[knob.id]);
};
const turn = (tile, knob, value) => {
  const before = tile.sent[knob.id] === undefined ? knob.default ?? null : tile.sent[knob.id];
  if (!tile.ready || value === undefined || value === before) return;
  tile.sent[knob.id] = value;
  say(tile, { knob: knob.id, value: knob.type === 'image' && value ? picture(tile.id, value) : value });
};

/** Shows a knob's new value in the tile before the app has it. */
export const preview = (id, knob, value) => {
  const tile = tiles.get(id);
  turn(tile, knob, value);
  // Most knobs show best on the home screen, so stay there while they are turned.
  if (tile.scene) { tile.scene = 0; say(tile, { scene: 'idle' }); }
  play(tile);
};

/** The one in use goes through a command, over and over. */
const play = tile => {
  clearTimeout(tile.playing);
  if (!tile.ready || still.matches || tile.id !== state.theme) return;
  tile.scene ??= 0;
  tile.playing = setTimeout(() => {
    tile.scene = (tile.scene + 1) % SHOW.length;
    say(tile, { scene: SHOW[tile.scene][0] });
    play(tile);
  }, SHOW[tile.scene][1]);
};

// --- all of them

/** Said each time before one is added. */
const TRUST = 'A theme sees what you say, your messages and where you are going, and could send that on. It can also press the app’s buttons. Only add one from someone you trust.';

const add = h('figure.tile.add', {},
  h('figcaption', {}, h('div', {}, h('b', {}, 'Add a theme'), h('p', {}, 'A theme is a web page in a .zip.'))),
  h('div.screen', {},
    h('button', { onclick: () => sure('Add a theme from a file?', TRUST, 'Choose the file', () => attempt(() => ask('pickTheme')), false) }, sign('folder'), 'From a file'),
    h('button', { onclick: () => fromAddress() }, sign('link'), 'From an address'),
    // The bare one is there to be copied, and isn't among those that can be used.
    h('button', { onclick: () => copy({ id: 'blank', name: 'Blank' }, 'My theme') }, sign('plus'), 'Start a new one')));

export const showTiles = next => {
  const before = state;
  state = next;
  for (const [id, tile] of tiles) {
    const theme = next.themes.find(t => t.manifest.id === id);
    if (theme && JSON.stringify(theme.manifest) === JSON.stringify(before.themes.find(t => t.manifest.id === id).manifest)) continue;
    near.unobserve(tile.el);
    sleep(tile);
    tile.el.remove();
    tiles.delete(id);
  }
  for (const theme of next.themes) {
    const { id } = theme.manifest;
    if (!tiles.has(id)) tiles.set(id, make(theme));
    const tile = tiles.get(id), using = id === next.theme;
    tile.el.classList.toggle('used', using);
    tile.screen.setAttribute('aria-pressed', using);
    tune(tile);
  }
  // Moving a tile that is in its place already would load its page again.
  const wanted = [...next.themes.map(t => tiles.get(t.manifest.id).el), add];
  wanted.forEach((el, i) => { if (place.children[i] !== el) place.insertBefore(el, place.children[i] || null); });
  coming.filter(([id]) => tiles.has(id)).forEach(one => { coming.splice(coming.indexOf(one), 1); one[1](); });
  if (before?.theme !== next.theme) {
    if (before) { const old = tiles.get(before.theme); if (old) { clearTimeout(old.playing); if (old.scene) say(old, { scene: 'idle' }); old.scene = 0; } }
    play(tiles.get(next.theme));
    goTo(next.theme, before !== null);
  }
};

/** Once there is a tile for it: the app may answer before it says what there is now. */
const coming = [];
const arrival = id => (tiles.has(id) ? Promise.resolve() : new Promise(done => coming.push([id, done])));

const goTo = (id, smoothly = true) => {
  const { el } = tiles.get(id);
  place.scrollTo({ left: el.offsetLeft - (place.clientWidth - el.offsetWidth) / 2, behavior: smoothly && !still.matches ? 'smooth' : 'instant' });
};

const use = tile => { if (tile.id === state.theme) goTo(tile.id); else attempt(() => ask('use', tile.id)); };

/** A theme that has just come. It isn't used by itself: the owner says so. */
export const added = async id => {
  await arrival(id);
  goTo(id);
  document.querySelector('#themes').scrollIntoView({ block: 'start' });
  if (id === state.theme) toast(`${nameOf(id)} is up to date.`);
  else toast(`Added ${nameOf(id)}.`, 'Use it', () => attempt(() => ask('use', id)));
};

// --- what can be done with one

const moreAbout = id => {
  const { manifest, builtIn } = state.themes.find(t => t.manifest.id === id);
  sheet(manifest.name, close => {
    const then = what => () => { close(); what(); };
    return [
      h('p.soft', {}, manifest.about, manifest.author ? h('span.by', {}, ` By ${manifest.author}.`) : null),
      h('div.list', {},
        id === state.theme ? null : h('button.row', { onclick: then(() => attempt(() => ask('use', id))) }, icon('check'), h('span.words', {}, h('b', {}, 'Use it'))),
        h('button.row', { onclick: then(() => attempt(() => ask('shareTheme', id))) }, sign('share'), h('span.words', {}, h('b', {}, 'Share'), h('small', {}, 'Sends it as a .zip that anyone with Shotgun can add.'))),
        h('button.row', { onclick: then(() => copy(manifest)) }, sign('copy'), h('span.words', {}, h('b', {}, 'Copy to change'), h('small', {}, 'Makes one of your own from it. Its pages are HTML and CSS.'))),
        builtIn ? null : h('button.row.stop', { onclick: then(() => sure(`Remove ${manifest.name}?`, 'It goes from this phone, with what you set in it.', 'Remove', () => attempt(() => ask('removeTheme', id)))) }, sign('bin'), h('span.words', {}, h('b', {}, 'Remove')))),
    ];
  });
};

const copy = ({ id, name }, called = `My ${name}`) => sheet(id === 'blank' ? 'A new theme' : `Copy ${name}`, close => {
  const field = h('input', { type: 'text', maxlength: 30, value: called, id: 'copy-name', autocomplete: 'off' });
  const go = async e => {
    e.preventDefault();
    let made;
    if (await attempt(async () => { made = await ask('copyTheme', { theme: id, name: field.value.trim() }); })) {
      close();
      await arrival(made);
      goTo(made);
      toast(`${nameOf(made)} is yours to change.`, 'Share it', () => attempt(() => ask('shareTheme', made)));
    }
  };
  return h('form', { onsubmit: go },
    h('label.field', { for: 'copy-name' }, 'What to call it', field),
    h('p.soft', {}, 'Then send it to a computer, change its files there, and add it here again. The new one takes its place.'),
    h('button.plate.wide', {}, 'Make it'));
});

const fromAddress = () => sheet('Add from an address', close => {
  const field = h('input', { type: 'url', inputmode: 'url', placeholder: 'https://…/theme.zip', id: 'theme-address', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false' });
  const button = h('button.plate.wide', {}, 'Add it');
  const go = async e => {
    e.preventDefault();
    button.disabled = true;
    button.textContent = 'Fetching it…';
    let id;
    if (await attempt(async () => { id = await ask('fetchTheme', field.value.trim()); })) { close(); added(id); }
    button.disabled = false;
    button.textContent = 'Add it';
  };
  return h('form', { onsubmit: go },
    h('label.field', { for: 'theme-address' }, 'Where the .zip is', field),
    h('p.soft', {}, TRUST), button);
});

let withdraw = null;
/** A .zip that was opened in another app. The app keeps only the last, so the question about the one before goes. */
export const offered = file => {
  withdraw?.();
  withdraw = sheet('Add this theme?', close => [
    h('p.file', {}, icon('theme'), h('b', {}, file || 'A theme')),
    h('p.soft', {}, `It came from another app. ${TRUST}`),
    h('div.answers', {}, h('button.plain', { onclick: close }, 'No'), h('button.plate', {
      onclick: async () => { let id; if (await attempt(async () => { id = await ask('takeOffer'); })) { close(); added(id); } },
    }, 'Add it')),
  ]);
};

/** The one in use, and what can be set in it. */
export const showThemes = next => {
  showTiles(next);
  knobs(next.themes.find(t => t.manifest.id === next.theme), preview);
};

const fit = new ResizeObserver(() => {
  const width = place.querySelector('.screen')?.clientWidth;
  if (!width) return;
  place.style.setProperty('--scale', width / WIDE);
  place.style.setProperty('--high', `${width * HIGH / WIDE}px`);
});
fit.observe(place);
fit.observe(add);
