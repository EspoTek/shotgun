// Nothing is under way: the clock, the microphone, what is playing, and the owner's shortcuts.
import { ASK, TRY, ago, bar, clock, songOnly, tool } from './copy.js';
import { Lights } from './lights.js';
import { Small, shifty } from './shifty.js';
import { cover } from './cover.js';
import { grid, lampFor } from './grid.js';
import { h, slot } from './page.js';
import { icon } from './icon.js';
import { signFor } from './eggs.js';
import { signWidth } from './letters.js';
import { cut, fit, goes, put, width, write } from './text.js';

/** Nothing playing, nothing done, nothing wrong. */
const quiet = (state) => !state.media && !state.recent.length && !state.warnings.length && !state.nav;

/** He stands if he has the place to himself, lies down beside a song, and sleeps when there is none. */
const poseFor = (state) => (quiet(state) ? 'stand' : state.warnings.length ? 'worried' : state.media?.playing ? 'rest' : 'asleep');

export const home = {
  name: 'home',

  /** What a change of makes this another page. */
  key: (state) => `home ${quiet(state)} ${poseFor(state)} ${Boolean(state.nav)} ${Boolean(state.warnings.length)} ${state.shortcuts.length > 0}`,

  build(page, state, { openMenu }) {
    const { el } = page;
    const parts = Object.fromEntries(['hero', 'prompt', 'media', 'keys', 'lately'].map((name) => [name, h(`div.${name}`)]));
    const tall = grid.shape === 'tall';
    const { low, knobShifty } = document.documentElement.dataset;
    const alone = knobShifty === 'egg'; // he is out of sight, and his room can be used
    if (quiet(state)) el.classList.add('quiet');
    if (!state.shortcuts.length) el.classList.add('bare');
    if (state.nav) el.classList.add('driving');
    else if (state.warnings.length) el.classList.add('warned');
    el.append(parts.hero, parts.prompt, parts.media, parts.keys);
    if (tall) el.append(parts.lately);

    // --- the clock, or what matters more than it
    const facts = h('div.facts');
    const perch = h('i.perch');
    const hero = h('div.shown');
    // Beside a map there is no room for it, and by the clock only while the clock is there.
    const lists = shortcut({ icon: 'music', label: 'Playlists', say: 'show my playlists' }, tall ? grid.cols / 4 - 1.5 : 99);
    lists.classList.add('lists');
    const byClock = grid.shape === 'car' && !state.nav && !state.warnings.length;
    parts.hero.append(hero, facts, byClock ? lists : '', perch);
    const settle = () => {
      shifty.go(perch, poseFor(state), { phones: Boolean(state.media?.playing) });
      if (poseFor(state) === 'asleep') shifty.say('z Z z');
    };
    // When he keeps out of sight, the clock is where he is found, on the phone.
    hero.addEventListener('click', () => {
      if (!alone || car.still) return;
      perch.classList.add('out');
      shifty.go(perch, 'stand');
      page.after(5000, () => (perch.classList.remove('out'), settle()));
    });
    const drawClock = () => {
      const now = car.time();
      if (grid.shape === 'split') return put(hero, now);
      const panel = h('div.panel');
      // It leaves room for the date, and for him.
      const across = signWidth(now) + 2;
      const room = { car: grid.cols - 30, tall: grid.cols - 13 }[grid.shape];
      new Lights(panel, across, 9, lampFor(room, across)).sign(now);
      hero.replaceChildren(panel);
    };
    const drawFacts = (s) => {
      // "Saturday 26 December", or "Saturday, December 26": the day comes first either way.
      const [day, ...date] = car.date().replace(',', '').split(' ');
      // The battery is worth a look only when it is running out.
      const { battery, charging } = s.phone;
      const [full, empty] = bar(battery / 100, 6);
      slot(facts, [day, date, battery, charging], () => [
        h('p.bright', {}, h('b', {}, day)),
        // Ten letters fit beside the way to the playlists: "3 December", but "27 Dec".
        h('p', {}, date.join(' ').length > 10 ? date.map((word) => word.slice(0, 3)).join(' ') : date.join(' ')),
        battery <= 20 && !charging && h('p.bad', { 'aria-label': `Phone ${battery}%` }, full, h('span.faint', {}, empty), ` ${battery}%`),
      ]);
    };

    // --- the microphone, which is the prompt
    const hint = h('p.hint.dim');
    const words = h('p.asks');
    const mic = h('button.composer.box', { do: 'listen', 'aria-label': 'Speak' }, h('span.mic', {}, icon('mic', 16)), h('span.text', {}, words, hint));
    parts.prompt.append(mic, h('button.key.slash', { tap: openMenu, 'aria-label': 'Themes and more' }, h('b', {}, '/')));
    // The cells beside the microphone.
    const room = grid.cols - grid.mic - (grid.shape === 'car' ? 10 : 9);
    const asking = grid.shape === 'split' || tall ? 'Speak' : ASK;
    const lead = room >= (asking.length + 3) * 2 ? '❯ ' : '';
    write(words, lead + asking, { cols: room, rows: 2, sizes: [2, 1], cursor: true });

    const example = `“${TRY[Math.floor(Math.random() * TRY.length)]}”`;
    const drawHint = (s) => {
      const covered = (low !== undefined && !quiet(s)) || s.nav || (s.warnings.length && grid.shape !== 'split');
      // The clock has given up its place, so the time is told here, with as much of the date as goes.
      const date = [` · ${car.date()}`, ` · ${car.date().split(/[ ,]/)[0]}`, ''].find((d) => width(car.time() + d) <= room);
      const line = s.nav && s.warnings.length ? `⚠ ${s.warnings[0]}` : covered ? car.time() + date : car.still ? '' : example;
      hint.hidden = !line;
      put(hint, cut(line, room));
    };

    let small = null; // the one who walks along with the song, when they are everywhere
    const drawTrack = () => {
      const { media } = car.state;
      const track = parts.media.querySelector('.track');
      if (!track) return;
      const part = car.played / media.duration;
      const [full, empty] = bar(part, Number(track.dataset.cells));
      put(track.children[0], full);
      put(track.children[1], empty);
      small?.at(part, media.playing);
    };
    const update = (s) => {
      if (s.nav) slot(hero, [s.nav], () => directions(s.nav));
      else if (s.warnings.length) slot(hero, s.warnings, () => warning(s.warnings));
      else drawClock();
      drawFacts(s);
      drawHint(s);
      const { media } = s;
      const lately = s.recent.map((did) => [did.at, ago(did.at)]);
      parts.media.classList.toggle('paused', Boolean(media && !media.playing));
      parts.media.classList.toggle('empty', !media);
      if (media) {
        slot(parts.media, [media.title, media.artist, media.art, media.app, media.playing, media.duration], () => playing(media, tall && lists));
        const track = parts.media.querySelector('.track');
        if (track && s.theme.knobs.shifty === 'everywhere' && !track.querySelector('canvas')) small = new Small(track);
      } else slot(parts.media, lately, () => (quiet(s) ? [tall && lists] : [log(s.recent, grid.cols, 5), tall && lists].flat()));
      drawTrack();
      slot(parts.keys, s.shortcuts, () => shortcuts(parts.keys, s.shortcuts, openMenu));
      // As many rows as are left under everything else: known only once it is on the screen.
      const left = Math.floor(parts.lately.clientHeight / grid.ch);
      if (left) slot(parts.lately, [left, Boolean(media), lately], () => (media ? log(s.recent, grid.cols, left) : []));
    };

    page.tick = () => update(car.state);
    // Until another cell of the bar is full, on the phone.
    page.due = () => {
      const { media } = car.state;
      const track = parts.media.querySelector('.track');
      if (!track || !media.playing || car.played >= media.duration) return Infinity;
      const cell = media.duration / Number(track.dataset.cells);
      return (Math.floor(car.played / cell + 0.5) + 0.5) * cell - car.played;
    };
    if (quiet(state)) {
      const panel = h('div.panel.word');
      if (grid.shape === 'split') parts.media.append(panel);
      else hero.after(panel);
      // As wide as the room beside him, in whole pixels to a lamp.
      const word = signFor(new Date());
      const across = signWidth(word) + 2;
      const beside = grid.cols - (grid.shape === 'car' && !alone ? 30 : 0);
      new Lights(panel, across, 9, lampFor(beside, across)).sign(word);
    }
    page.up = () => {
      update(car.state);
      settle();
    };
    return update;
  },
};

function directions(nav) {
  const far = fit(nav.title, 18, 3, [3, 2, 1]);
  const left = far.size * Math.max(...far.lines.map(width)) + (nav.appIcon ? 5 : 0);
  // Beside how far it is, or under it on a narrow screen.
  const cols = grid.cols - (grid.shape === 'car' ? left + 1 : 0);
  const how = fit(nav.text, cols, grid.shape === 'split' ? 2 : 4, [2, 1]);
  return h(
    'div.nav',
    { 'data-nav': '', style: { '--left': left } },
    h('div.far', {}, nav.appIcon && h('img.app', { src: nav.appIcon, alt: nav.app }), h(`p.bright.x${far.size}`, {}, far.lines.join('\n'))),
    h(`p.how.x${how.size}`, {}, how.lines.join('\n')),
  );
}

function warning(warnings) {
  const cols = grid.cols - (grid.shape === 'car' ? 17 : 1);
  const rows = grid.shape === 'split' ? 4 : 5;
  const { size, lines } = fit(warnings.join(' · '), cols - 5, rows, [2, 1]);
  return h('p.warning.warn', {}, icon('warning', 16), h(`b.x${size}`, {}, lines.join('\n')));
}

function playing(media, lists) {
  const { shape } = grid;
  // As tall as what is beside it.
  const coverCells = { car: 4 + grid.key * 2, tall: 8, split: 0 }[shape];
  const cols = grid.cols - (coverCells ? coverCells + 1 : 0);
  const across = shape === 'tall' ? grid.cols : cols;
  // Large if it can be, if need be without what isn't the song. In the car it is large, if need be without its end.
  const large = [media.title, songOnly(media)].find((title) => goes(title, across, 2, 2)) ?? (car.still && cut(songOnly(media), Math.floor(across / 2)));
  const { size, lines } = large ? { size: 2, lines: [large] } : fit(goes(media.title, across, 2, 1) ? media.title : songOnly(media), across, 2, [1]);
  const keys = 3 * grid.thumb;
  const beside = shape === 'car' ? cols - keys - 2 : cols;
  const by = fit(media.artist || media.app, beside, 2, [2, 1]);
  const long = media.duration ? ` ${clock(media.duration)}` : '';
  return [
    coverCells && cover(media, coverCells),
    h(`p.title.bright.x${size}`, {}, lines.join('\n')),
    // How far it is, and what plays it, are for the phone: whoever drives needs neither.
    h(
      'div.meta',
      {},
      car.still
        ? h(`p.artist.x${by.size}`, {}, by.lines.join('\n'))
        : [
            h('p.artist', {}, cut(media.artist || media.app, beside)),
            long && h('p.track', { 'data-cells': beside - width(long) }, h('span'), h('span.faint'), h('span.dim', {}, long)),
            h('p.dim', {}, cut(media.app, beside)),
          ],
    ),
    h(
      'div.transport',
      {},
      h('button.key', { do: 'media', arg: 'previous', 'aria-label': 'Previous' }, icon('previous', 12)),
      h('button.key.solid.toggle', { do: 'media', arg: 'toggle', 'aria-label': media.playing ? 'Pause' : 'Play' }, icon(media.playing ? 'pause' : 'play', 12)),
      h('button.key', { do: 'media', arg: 'next', 'aria-label': 'Next' }, icon('next', 12)),
      lists,
    ),
  ];
}

/** What was asked for lately, as a transcript. */
function log(recent, cols, rows) {
  return recent.slice(0, rows).map((did) => {
    const when = ago(did.at);
    const name = did.kind === 'message' ? did.label.replace(/ to .*$/, '') : tool({ ...did, app: did.label });
    const subject = did.subject || did.text;
    const text = cut(subject ? `${name}(${subject})` : name, cols - when.length - 4);
    return h(
      'p.did',
      {},
      h(`span.${did.ok ? 'good' : 'bad'}`, {}, '⏺ '),
      h('span', {}, h('b', {}, text.slice(0, name.length)), text.slice(name.length)),
      h('span.dim.when', {}, when),
    );
  });
}

/** Keys as wide as their words when they all go in a row, or as many as fit; the rest are behind the last one. */
function shortcuts(el, list, openMenu) {
  const { cols } = grid;
  const least = grid.thumb;
  const tall = grid.shape === 'tall';
  // Upright they are three to a row while there are two rows of them, so that their words go under them.
  const threes = tall && list.length <= 6;
  const named = threes || list.reduce((sum, s) => sum + Math.max(least, width(s.label) + 2), 0) <= cols;
  const across = Math.min(list.length, threes ? 3 : Math.floor(cols / least));
  const room = across * (tall ? 2 : 1);
  const shown = named || list.length <= room ? list : list.slice(0, room - 1);
  el.classList.toggle('named', named);
  el.classList.toggle('row', named && !threes);
  el.style.setProperty('--across', across);
  const keys = shown.map((s) => shortcut(s, threes ? cols / across - 1.5 : 99));
  if (shown.length < list.length) keys.push(h('button.key', { tap: () => openMenu('shortcuts'), 'aria-label': 'More' }, h('b.x2', {}, `+${list.length - shown.length}`)));
  return keys;
}

function shortcut({ icon: name, label, say }, cols) {
  // On the phone, large cells leave a long word too little room: its letters get smaller, down to a point.
  const small = Math.max(0.75, Math.min(1, cols / width(label)));
  return h(
    'button.key.shortcut',
    { do: 'say', arg: say, 'aria-label': label, style: { '--letters': width(label) } },
    icon(name, 16),
    h('span.label', { style: { '--small': small } }, cut(label, Math.floor(cols / small))),
  );
}
