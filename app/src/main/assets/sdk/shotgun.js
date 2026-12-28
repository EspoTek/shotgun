// The car, for a theme's page. docs/THEMES.md says how to use it.
//
// In the app, messages go to and from Kotlin (stage/Bridge.kt) through `shotgunBridge`, which only the
// app's own pages are given. In a browser there is none, and mock.js plays the car instead.
(() => {
  'use strict';
  const root = document.documentElement;
  const here = document.currentScript.src.replace(/[^/]*$/, '');
  const listeners = { state: new Set(), level: new Set(), leaving: new Set(), touch: new Set() };
  const waiting = new Map();
  let state = null;
  let asked = 0;
  let bridge = null;
  const early = [];

  // The page gets narrower when the map comes up beside it. What was laid out for the old width would have the browser zoom out to show all of it,
  // and say that the page is that wide: then it is laid out for that, and stays too big.
  const viewport = document.querySelector('meta[name=viewport]');
  if (viewport) viewport.content += ', minimum-scale=1';

  const send = message => (bridge ? bridge.postMessage(JSON.stringify(message)) : early.push(message));
  // One listener's mistake must not keep the others, or the page, from the news. It still reaches the console.
  const tell = (kind, ...news) => listeners[kind].forEach(f => { try { f(...news); } catch (e) { console.error(e); } });

  const receive = message => {
    if ('state' in message) take(message.state);
    if ('level' in message) hear(message.level);
    if ('leaving' in message) tell('leaving', message.leaving);
    if ('touch' in message) tell('touch', message.touch);
    if ('reply' in message) {
      const { resolve, reject } = waiting.get(message.reply);
      waiting.delete(message.reply);
      if (message.error == null) resolve(); else reject(new Error(message.error));
    }
  };

  // --- how loud the driver is

  let loud = 0;
  let loudAt = 0;
  const hear = level => {
    // In the car a few steps, now and then: enough to see that it hears you, and nothing to watch.
    if (still) {
      level = Math.round(level * 4) / 4;
      if (level === loud || performance.now() - loudAt < 250) return;
    }
    loud = level;
    loudAt = performance.now();
    root.style.setProperty('--level', level.toFixed(3));
    tell('level', level);
  };

  // --- nothing moves in the car

  /** Set from the first state on: a page is in the car, or on the phone, for all its life. */
  let still = null;

  /** Whatever a stylesheet or element.animate() would play is at its end at once, so what it leads up to is still shown. */
  const settle = () => {
    root.dataset.motion = still ? 'off' : 'on';
    if (!still) return;
    const style = document.createElement('style');
    style.textContent = '*,*::before,*::after,::view-transition-group(*),::view-transition-old(*),::view-transition-new(*){animation-duration:.01ms!important;animation-delay:0s!important;animation-iteration-count:1!important;transition:none!important;scroll-behavior:auto!important}';
    root.append(style);
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (frames, options) {
      const how = typeof options === 'number' ? {} : { ...options };
      return animate.call(this, frames, { ...how, duration: 0, delay: 0, endDelay: 0, iterations: 1 });
    };
  };

  // --- the state, on <html> and in the page

  const take = next => {
    const before = state;
    state = Object.freeze(next);
    if (still === null) { still = next.surface === 'car'; settle(); }
    root.dataset.phase = next.voice.phase;
    root.dataset.surface = next.surface;
    root.dataset.night = next.night ? 'on' : 'off';
    root.dataset.command = next.voice.command ? next.voice.command.kind : 'none';
    root.dataset.media = next.media ? (next.media.playing ? 'playing' : 'paused') : 'none';
    if (next.voice.phase !== 'listening') { loud = 0; root.style.setProperty('--level', '0'); }
    knobs(next.theme.knobs);
    progress();
    if (document.body) fill(document.body);
    tell('state', next, before);
    if (!before) arrived();
  };

  let manifest = [];
  const knobs = values => {
    for (const knob of manifest) {
      const value = values[knob.id];
      const css = knob.type === 'range' ? `${value}${knob.unit || ''}`
        : knob.type === 'switch' ? (value ? 'on' : 'off')
        : knob.type === 'text' ? JSON.stringify(value)
        : knob.type === 'image' ? (value ? `url(${JSON.stringify(value)})` : 'none')
        : value;
      root.style.setProperty(`--knob-${knob.id}`, css);
      if (knob.type === 'choice' || knob.type === 'switch') root.setAttribute(`data-knob-${knob.id}`, css);
    }
  };

  const played = () => {
    const m = state && state.media;
    if (!m) return 0;
    return m.playing ? m.position + (Date.now() - m.at) : m.position;
  };
  const progress = () => {
    const m = state && state.media;
    root.style.setProperty('--progress', m && m.duration ? Math.min(1, Math.max(0, played() / m.duration)).toFixed(4) : '0');
  };

  const orient = () => { root.dataset.orient = innerWidth >= innerHeight ? 'landscape' : 'portrait'; };
  addEventListener('resize', orient);
  orient();

  // --- filling in ordinary HTML

  const empty = v => v == null || v === '' || v === false || v === 0 || (Array.isArray(v) && !v.length);
  const look = (path, item) => {
    let value = path.startsWith('.') ? item : state;
    for (const key of path.split('.')) if (key) value = value == null ? null : value[key];
    return value;
  };
  const holds = (test, item) => test.split('&&').every(part => {
    const [, not, path, wanted] = part.trim().match(/^(!?)\s*([\w.]+)(?:=(.*))?$/) || [];
    if (path === undefined) throw new Error(`data-show="${test}" isn't a path, !path or path=a,b`);
    const value = look(path, item);
    const yes = wanted === undefined ? !empty(value) : wanted.split(',').includes(String(value));
    return not ? !yes : yes;
  });

  const set = (el, attribute, value) => { if (el[attribute] !== value) el[attribute] = value; };

  const fillOne = (el, item) => {
    const d = el.dataset;
    if (d.show !== undefined) set(el, 'hidden', !holds(d.show, item));
    if (d.text !== undefined) {
      const value = look(d.text, item);
      set(el, 'textContent', empty(value) && value !== 0 ? d.or || '' : String(value));
    }
    if (d.src !== undefined) {
      const value = look(d.src, item);
      if (empty(value)) { el.removeAttribute('src'); set(el, 'hidden', true); } else {
        if (el.getAttribute('src') !== value) el.setAttribute('src', value);
        if (d.show === undefined) set(el, 'hidden', false);
      }
    }
    if (d.icon !== undefined) {
      const name = /[.]/.test(d.icon) ? look(d.icon, item) : d.icon;
      const drawn = name === 'battery' ? name + bars() : name;
      if (el.__icon !== drawn) { el.__icon = drawn; el.innerHTML = name ? icon(name) : ''; }
    }
    if (d.time !== undefined) set(el, 'textContent', time());
    if (d.date !== undefined) set(el, 'textContent', date());
  };

  const fill = (el, item) => {
    if (el.tagName === 'TEMPLATE') { if (el.dataset.each !== undefined) each(el, item); return; }
    if (el.dataset && Object.keys(el.dataset).length) fillOne(el, item);
    if (el.dataset && el.dataset.icon !== undefined) return;
    for (const child of [...el.children]) if (!child.__each) fill(child, item);
  };

  const each = (template, item) => {
    const items = look(template.dataset.each, item) || [];
    const made = template.__made || (template.__made = []);
    items.forEach((one, i) => {
      if (!made[i]) {
        const nodes = [...template.content.cloneNode(true).children];
        nodes.forEach(node => { node.__each = true; });
        const last = i ? made[i - 1].nodes.at(-1) : template;
        last.after(...nodes);
        made[i] = { nodes };
      }
      made[i].nodes.forEach(node => { node.__item = one; node.style.setProperty('--i', i); fill(node, one); });
    });
    made.splice(items.length).forEach(({ nodes }) => nodes.forEach(node => node.remove()));
  };

  document.addEventListener('click', e => {
    const el = e.target.closest('[data-do]');
    // What shows the directions is the way to the map. On the phone, and with directions that aren't in the car, there is none to go to.
    if (!el && state.nav && e.target.closest('[data-nav],[data-show=nav],[data-text^="nav."],[data-src^="nav."]')) act('map').catch(e => console.log(`map: ${e.message}`));
    if (!el) return;
    let one = el;
    while (one && one.__item === undefined) one = one.parentElement;
    const arg = el.dataset.argFrom !== undefined ? look(el.dataset.argFrom, one && one.__item) : el.dataset.arg;
    act(el.dataset.do, arg).catch(e => console.error(`${el.dataset.do}: ${e.message}`));
  });

  // Every second: the clock, and how far the media is. In the car that goes on in steps, too few to catch the eye.
  let second = 0;
  setInterval(() => {
    if (!state || document.hidden) return;
    second++;
    if (state.media && state.media.playing && (!still || second % 10 === 0)) progress();
    document.querySelectorAll('[data-time],[data-date]').forEach(el => fillOne(el, null));
  }, 1000);

  // --- what a page is given

  /** How many of the battery's three bars are full. */
  const bars = () => { const { battery } = state.phone; return battery > 66 ? 3 : battery > 33 ? 2 : battery > 10 ? 1 : 0; };
  const icon = name => {
    const full = name === 'battery' ? [64, 104, 144].slice(0, bars()).map(x => `<path d="M${x},104v48a12,12,0,0,1-24,0V104a12,12,0,0,1,24,0Z"/>`).join('') : '';
    const inside = (window.__carIcons[name] || window.__carIcons.star) + full;
    return `<svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">${inside}</svg>`;
  };
  const time = () => new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: !(state && state.phone.clock24) }).replace(/\s?[ap]\.?m\.?$/i, '');
  const date = () => new Date().toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' });

  const act = (name, arg) => new Promise((resolve, reject) => {
    const id = ++asked;
    waiting.set(id, { resolve, reject });
    send({ id, do: name, arg: arg === undefined ? null : arg });
  });

  window.car = {
    get state() { return state; },
    /** In the car: nothing on the page moves. */
    get still() { return state ? state.surface === 'car' : false; },
    on(kind, f) {
      if (!listeners[kind]) throw new Error(`There is no "${kind}" to listen for. There are: ${Object.keys(listeners).join(', ')}`);
      listeners[kind].add(f);
      if (kind === 'state' && state) f(state, null);
      return () => listeners[kind].delete(f);
    },
    do: act,
    icon, time, date,
    /** How far the media is now, in ms. */
    get played() { return played(); },
  };

  // --- touches: the app sends taps and drags to the page as a finger's, so this hears both

  let from = null;
  addEventListener('pointerdown', e => { from = { x: e.clientX, y: e.clientY }; tell('touch', { x: e.clientX, y: e.clientY, kind: 'tap' }); }, true);
  addEventListener('pointermove', e => { if (from) tell('touch', { x: e.clientX, y: e.clientY, kind: 'drag' }); }, true);
  addEventListener('pointerup', () => { from = null; }, true);
  addEventListener('pointercancel', () => { from = null; }, true);

  // --- the start

  const loaded = new Promise(done => (document.readyState === 'loading' ? addEventListener('DOMContentLoaded', done) : done()));
  const script = src => new Promise((done, failed) => {
    const s = document.createElement('script');
    s.src = here + src;
    s.onload = done;
    s.onerror = () => failed(new Error(`${src} didn't load`));
    document.head.append(s);
  });

  /** The app keeps the theme before this one up until the page has drawn itself. */
  const arrived = () => {
    const fonts = Promise.race([document.fonts.ready, new Promise(done => setTimeout(done, 1500))]);
    loaded.then(() => fonts).then(() => requestAnimationFrame(() => requestAnimationFrame(() => send({ ready: true }))));
  };

  Promise.all([script('icons.js'), fetch(new URL('theme.json', location.href)).then(r => r.json()).then(m => { manifest = m.knobs || []; }), loaded])
    .then(() => window.shotgunBridge || script('mock.js').then(() => window.shotgunMock(location, manifest)))
    .then(found => {
      bridge = found;
      bridge.onmessage = e => receive(JSON.parse(e.data));
      send({ hello: 1 });
      early.splice(0).forEach(send);
    });
})();
